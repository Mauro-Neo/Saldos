create sequence public.revisao_lancamentos;

create table public.lancamentos (
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  tipo text not null check (tipo in ('despesa', 'receita')),
  descricao text not null check (length(descricao) between 1 and 80),
  valor bigint not null check (valor between 1 and 10000000000),
  categoria text not null check (length(categoria) between 1 and 40),
  dia date not null,
  criado_em timestamptz not null,
  alterado_em timestamptz not null,
  excluido_em timestamptz,
  -- Ordem de chegada ao servidor. Cada aparelho pede só o que veio depois da última que conhece.
  revisao bigint not null,
  primary key (usuario_id, id)
);

create index lancamentos_por_revisao on public.lancamentos (usuario_id, revisao);

alter table public.lancamentos enable row level security;

create policy "Cada pessoa lê só os seus" on public.lancamentos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "Cada pessoa cria só os seus" on public.lancamentos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "Cada pessoa altera só os seus" on public.lancamentos
  for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

revoke all on public.lancamentos from anon, authenticated;
grant select, insert, update on public.lancamentos to authenticated;
revoke all on sequence public.revisao_lancamentos from anon, authenticated;
grant usage on sequence public.revisao_lancamentos to authenticated;

-- Recebe as mudanças de um aparelho e devolve tudo o que mudou desde a revisão informada (ADR 0002).
create function public.sincronizar(mudancas jsonb, desde bigint) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  resposta jsonb;
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta para sincronizar' using errcode = '42501';
  end if;
  if jsonb_array_length(mudancas) > 500 then
    raise exception 'Envie no máximo 500 lançamentos por vez' using errcode = '22023';
  end if;

  -- Uma sincronização por pessoa de cada vez. Sem isto, uma revisão menor poderia ser confirmada
  -- depois de uma maior, e o outro aparelho nunca a veria.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text, 0));

  insert into public.lancamentos as atual
    (id, tipo, descricao, valor, categoria, dia, criado_em, alterado_em, excluido_em, revisao)
  select
    m.id, m.tipo, m.descricao, m.valor, m.categoria, m.dia, m."criadoEm",
    -- Um relógio adiantado não pode vencer todas as edições futuras.
    least(m."alteradoEm", now() + interval '5 minutes'),
    m."excluidoEm", nextval('public.revisao_lancamentos')
  from jsonb_to_recordset(mudancas) as m (
    id text, tipo text, descricao text, valor bigint, categoria text, dia date,
    "criadoEm" timestamptz, "alteradoEm" timestamptz, "excluidoEm" timestamptz
  )
  on conflict (usuario_id, id) do update set
    tipo = excluded.tipo, descricao = excluded.descricao, valor = excluded.valor,
    categoria = excluded.categoria, dia = excluded.dia, alterado_em = excluded.alterado_em,
    excluido_em = excluded.excluido_em, revisao = excluded.revisao
  where excluded.alterado_em > atual.alterado_em;

  select jsonb_build_object(
    'revisao', coalesce(max(l.revisao), desde),
    'lancamentos', coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'tipo', l.tipo, 'descricao', l.descricao, 'valor', l.valor,
      'categoria', l.categoria, 'dia', l.dia,
      'criadoEm', to_char(l.criado_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'alteradoEm', to_char(l.alterado_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'excluidoEm', to_char(l.excluido_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )), '[]'::jsonb))
  into resposta
  from public.lancamentos l
  where l.usuario_id = auth.uid() and l.revisao > desde;

  return resposta;
end
$$;

revoke execute on function public.sincronizar(jsonb, bigint) from public, anon;
grant execute on function public.sincronizar(jsonb, bigint) to authenticated;
