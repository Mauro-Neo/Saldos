import { useEffect, useMemo, useRef, useState } from 'react'
import type { Repositorio } from '../armazenamento/repositorio.ts'
import type { Conta } from '../conta/conta.ts'
import { hoje, mesDe, nomeDoMes, somarMeses, type Mes } from '../dominio/datas.ts'
import { formatar } from '../dominio/dinheiro.ts'
import { exemplo } from '../dominio/exemplo.ts'
import { criar, editar, excluir, restaurar, type DadosValidos, type Lancamento } from '../dominio/lancamento.ts'
import { resumir } from '../dominio/resumo.ts'
import type { Fila } from '../sincronizacao/sincronizar.ts'
import { Backup } from './Backup.tsx'
import { Extrato } from './Extrato.tsx'
import { Formulario } from './Formulario.tsx'
import { LinhaDoSaldo } from './LinhaDoSaldo.tsx'
import { PainelDaConta } from './PainelDaConta.tsx'
import { useLancamentos } from './useLancamentos.ts'
import { useSincronizacao } from './useSincronizacao.ts'

interface Aviso {
  texto: string
  excluido?: Lancamento
}

const FALHA = 'Não foi possível salvar. Verifique o espaço livre no aparelho e tente de novo.'
const FALHA_AO_ENTRAR = 'Não foi possível abrir o login. Verifique a internet e tente de novo.'
const FALHA_AO_SAIR = 'Para sair sem perder lançamentos, conecte-se à internet e espere sincronizar.'
const novoId = () => crypto.randomUUID()

interface Props {
  repositorio: Repositorio & Fila
  carregarConta: () => Promise<Conta | null>
}

export function App({ repositorio, carregarConta }: Props) {
  const { lancamentos, estado, salvar, recarregar } = useLancamentos(repositorio)
  const [conta, setConta] = useState<Conta | null>(null)
  const { usuario, situacao, sincronizarAgora, sair } = useSincronizacao({
    conta,
    fila: repositorio,
    aoMudar: recarregar,
  })
  const [mes, setMes] = useState<Mes>(() => mesDe(hoje()))
  const [editando, setEditando] = useState<Lancamento | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const desfazer = useRef<HTMLButtonElement>(null)
  const voltarPara = useRef<string | null>(null)
  const resumo = useMemo(() => resumir(lancamentos, mes), [lancamentos, mes])

  useEffect(() => {
    // Sem o módulo de conta o app continua funcionando, só não sincroniza.
    carregarConta().then(setConta, console.error)
  }, [carregarConta])

  // O botão "Excluir" some junto com a linha; o foco vai para a ação que faz sentido em seguida.
  useEffect(() => {
    if (aviso?.excluido) desfazer.current?.focus()
  }, [aviso])

  // Ao terminar de editar ou desfazer, o foco volta para o lançamento, e não para o topo da página.
  useEffect(() => {
    if (!voltarPara.current || editando) return
    document.getElementById(`editar-${voltarPara.current}`)?.focus()
    voltarPara.current = null
  }, [editando, lancamentos])

  async function gravar(novos: Lancamento[], sucesso: Aviso): Promise<boolean> {
    const salvou = await salvar(novos)
    setAviso(salvou ? sucesso : { texto: FALHA })
    if (salvou) void sincronizarAgora()
    return salvou
  }

  function mudarMes(quantidade: number) {
    setMes(somarMeses(mes, quantidade))
    setEditando(null)
    setAviso(null)
  }

  async function salvarFormulario(dados: DadosValidos): Promise<boolean> {
    const agora = new Date()
    const novo = editando ? editar(editando, dados, agora) : criar(dados, novoId(), agora)
    const salvou = await gravar([novo], {
      texto: editando ? 'Alterações salvas.' : `${dados.descricao}: lançamento adicionado.`,
    })
    if (salvou) {
      if (editando) voltarPara.current = editando.id
      setEditando(null)
      setMes(mesDe(dados.dia))
      // Pede ao navegador para não apagar os dados quando faltar espaço.
      void navigator.storage?.persist?.()
    }
    return salvou
  }

  async function excluirLancamento(alvo: Lancamento) {
    const excluido = excluir(alvo, new Date())
    const salvou = await gravar([excluido], { texto: `${alvo.descricao}: lançamento excluído.`, excluido })
    if (salvou && editando?.id === alvo.id) setEditando(null)
  }

  if (estado === 'indisponivel') {
    return (
      <main className="mensagem">
        <h1>Saldo</h1>
        <p>
          Este navegador não permitiu guardar dados. Saia da navegação privada ou libere o
          armazenamento para este site e recarregue a página.
        </p>
      </main>
    )
  }

  return (
    <>
      <header className="topo">
        <h1>Saldo</h1>
        <nav aria-label="Mês">
          <button type="button" onClick={() => mudarMes(-1)} aria-label="Mês anterior">
            <span aria-hidden="true">‹</span>
          </button>
          <strong aria-live="polite">{nomeDoMes(mes)}</strong>
          <button type="button" onClick={() => mudarMes(1)} aria-label="Próximo mês">
            <span aria-hidden="true">›</span>
          </button>
        </nav>
      </header>

      <main className="grade" aria-busy={estado === 'carregando'}>
        <section className="mes" aria-label="Resumo do mês">
          <p className="saldo">
            <span>Saldo do mês</span>
            <strong className={resumo.saldo < 0 ? 'negativo' : undefined}>{formatar(resumo.saldo)}</strong>
          </p>
          <LinhaDoSaldo saldoPorDia={resumo.saldoPorDia} />
          <dl className="totais">
            <div>
              <dt>Receitas</dt>
              <dd>{formatar(resumo.receitas)}</dd>
            </div>
            <div>
              <dt>Despesas</dt>
              <dd>{formatar(resumo.despesas)}</dd>
            </div>
          </dl>
        </section>

        <aside className="lateral">
          <Formulario
            key={`${mes}-${editando?.id ?? 'novo'}`}
            mes={mes}
            editando={editando}
            aoSalvar={salvarFormulario}
            aoCancelar={() => {
              voltarPara.current = editando?.id ?? null
              setEditando(null)
            }}
          />
          {conta && (
            <PainelDaConta
              usuario={usuario}
              situacao={situacao}
              aoEntrar={() => conta.entrar().catch(() => setAviso({ texto: FALHA_AO_ENTRAR }))}
              aoSair={async () => {
                const saiu = await sair().catch(() => false)
                setEditando(null)
                setAviso({ texto: saiu ? 'Você saiu. Seus lançamentos continuam na sua conta.' : FALHA_AO_SAIR })
              }}
              aoTentarDeNovo={() => void sincronizarAgora()}
            />
          )}
        </aside>

        <div className="detalhes">
          {resumo.categorias.length > 0 && (
            <section className="categorias">
              <h2>Para onde foi</h2>
              <ul>
                {resumo.categorias.map(({ nome, total }) => (
                  <li key={nome}>
                    <span>{nome}</span>
                    <span>{formatar(total)}</span>
                    <i style={{ width: `${(total / resumo.despesas) * 100}%` }} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {estado === 'pronto' && resumo.dias.length === 0 && (
            <div className="vazio">
              <h2>Nenhum lançamento neste mês</h2>
              <p>Adicione o primeiro pelo formulário ou veja como fica com dados fictícios.</p>
              <button
                type="button"
                onClick={() => gravar(exemplo(mes, new Date()), { texto: 'Exemplo carregado.' })}
              >
                Carregar exemplo
              </button>
            </div>
          )}

          <Extrato
            dias={resumo.dias}
            editandoId={editando?.id}
            aoEditar={setEditando}
            aoExcluir={excluirLancamento}
          />
        </div>
      </main>

      <Backup
        lancamentos={lancamentos}
        aoImportar={(novos) => gravar(novos, { texto: `Lançamentos importados: ${novos.length}.` })}
        aoAvisar={(texto) => setAviso({ texto })}
      />

      <div className="aviso" role="status">
        {aviso && (
          <p>
            <span>{aviso.texto}</span>
            {aviso.excluido && (
              <button
                ref={desfazer}
                type="button"
                onClick={() => {
                  const alvo = aviso.excluido
                  if (!alvo) return
                  voltarPara.current = alvo.id
                  void gravar([restaurar(alvo, new Date())], { texto: 'Exclusão desfeita.' })
                }}
              >
                Desfazer
              </button>
            )}
            <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso">
              Fechar
            </button>
          </p>
        )}
      </div>
    </>
  )
}
