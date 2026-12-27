import type { Centavos } from '../dominio/dinheiro.ts'
import { formatar } from '../dominio/dinheiro.ts'

const LARGURA = 1000
const ALTURA = 200
const FOLGA = 8

/** O saldo fica parado até um lançamento o mover, por isso degraus e não uma curva. */
export function LinhaDoSaldo({ saldoPorDia }: { saldoPorDia: Centavos[] }) {
  const maximo = Math.max(0, ...saldoPorDia)
  const minimo = Math.min(0, ...saldoPorDia)
  const faixa = maximo - minimo || 1
  const passo = LARGURA / saldoPorDia.length
  const y = (valor: Centavos) => FOLGA + ((maximo - valor) / faixa) * (ALTURA - 2 * FOLGA)

  const degraus = saldoPorDia.map((valor, i) => `V${y(valor)}H${(i + 1) * passo}`).join('')
  const linha = `M0 ${y(0)}${degraus}`

  return (
    <figure className="linha-do-saldo">
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Saldo ao longo do mês: mínimo de ${formatar(minimo)}, máximo de ${formatar(maximo)}.`}
      >
        <path className="area" d={`${linha}V${y(0)}Z`} />
        <line className="zero" x1="0" x2={LARGURA} y1={y(0)} y2={y(0)} />
        <path className="traco" d={linha} />
      </svg>
      <figcaption>
        <span>Dia 1</span>
        <span>Dia {saldoPorDia.length}</span>
      </figcaption>
    </figure>
  )
}
