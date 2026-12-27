import { nomeDoDia } from '../dominio/datas.ts'
import { formatar } from '../dominio/dinheiro.ts'
import type { Lancamento } from '../dominio/lancamento.ts'
import type { Resumo } from '../dominio/resumo.ts'

interface Props {
  dias: Resumo['dias']
  editandoId: string | undefined
  aoEditar: (lancamento: Lancamento) => void
  aoExcluir: (lancamento: Lancamento) => void
}

export function Extrato({ dias, editandoId, aoEditar, aoExcluir }: Props) {
  return (
    <section className="extrato" aria-label="Lançamentos do mês">
      {dias.map(({ dia, lancamentos }) => (
        <div className="dia" key={dia}>
          <h3>{nomeDoDia(dia)}</h3>
          <ul>
            {lancamentos.map((l) => (
              <li key={l.id} className={l.id === editandoId ? 'em-edicao' : undefined}>
                <div className="texto">
                  <span className="descricao">{l.descricao}</span>
                  <span className="categoria">{l.categoria}</span>
                </div>
                <span className={`valor ${l.tipo}`}>
                  {l.tipo === 'receita' ? '+' : '−'} {formatar(l.valor)}
                </span>
                <div className="botoes">
                  <button
                    type="button"
                    id={`editar-${l.id}`}
                    onClick={() => aoEditar(l)}
                    aria-label={`Editar ${l.descricao}`}
                  >
                    Editar
                  </button>
                  <button type="button" onClick={() => aoExcluir(l)} aria-label={`Excluir ${l.descricao}`}>
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
