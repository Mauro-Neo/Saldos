import type { Usuario } from '../conta/conta.ts'
import type { Situacao } from './useSincronizacao.ts'

const TEXTOS: Record<Situacao, string> = {
  parada: '',
  sincronizando: 'Sincronizando…',
  'em-dia': 'Tudo sincronizado.',
  'sem-internet': 'Sem internet. Suas alterações serão enviadas quando a conexão voltar.',
  falhou: 'Não foi possível sincronizar. Suas alterações continuam guardadas neste aparelho.',
  'outra-conta':
    'Este aparelho tem lançamentos de outra conta que ainda não foram enviados. Saia e entre com ela para não perdê-los.',
}

interface Props {
  usuario: Usuario | null
  situacao: Situacao
  aoEntrar: () => void
  aoSair: () => void
  aoTentarDeNovo: () => void
}

export function PainelDaConta({ usuario, situacao, aoEntrar, aoSair, aoTentarDeNovo }: Props) {
  if (!usuario) {
    return (
      <section className="conta" aria-label="Conta">
        <p>Entre para ver os mesmos lançamentos em outros aparelhos.</p>
        <button type="button" onClick={aoEntrar}>
          Entrar com GitHub
        </button>
      </section>
    )
  }
  return (
    <section className="conta" aria-label="Conta">
      <p>
        <strong>{usuario.nome}</strong>
        <span role="status">{TEXTOS[situacao]}</span>
      </p>
      <div className="acoes">
        {situacao === 'falhou' && (
          <button type="button" onClick={aoTentarDeNovo}>
            Tentar de novo
          </button>
        )}
        <button type="button" onClick={aoSair}>
          Sair
        </button>
      </div>
    </section>
  )
}
