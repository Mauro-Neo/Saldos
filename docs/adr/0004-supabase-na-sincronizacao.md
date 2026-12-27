# 0004: Supabase para login e sincronização

Situação: aceita

## Contexto

A sincronização precisa de contas, de um banco e de regras que impeçam uma pessoa de ver os dados
de outra. O foco do projeto é o front-end.

## Decisão

Usar o Supabase. Toda a sincronização passa por uma função do PostgreSQL, `sincronizar`, que recebe
as mudanças do aparelho e devolve o que mudou desde a última revisão conhecida, em uma transação.
O isolamento entre contas é feito no banco, com Row Level Security.

O login é só com GitHub, e o app continua completo sem conta. Usamos apenas `@supabase/auth-js`, e
não o `supabase-js` inteiro, porque o app chama uma única função do banco.

Ao sair, os dados são apagados do aparelho, que pode ser compartilhado. Se houver algo por enviar, o
app não deixa sair.

## Alternativas descartadas

- **API própria em Node:** mostra mais back-end, mas exige escrever login e manter hospedagem.
- **Link por e-mail:** atende quem não tem GitHub, mas precisa de um serviço de envio.

## Consequências

- A regra de conflito fica em SQL e é testada com um PostgreSQL de verdade.
- O login depende de um fornecedor. O banco é PostgreSQL comum e pode ser levado para outro lugar.
