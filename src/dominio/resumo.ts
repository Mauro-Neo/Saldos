import { diasNoMes, mesDe, numeroDoDia, type Dia, type Mes } from './datas.ts'
import type { Centavos } from './dinheiro.ts'
import type { Lancamento } from './lancamento.ts'

export interface Resumo {
  receitas: Centavos
  despesas: Centavos
  saldo: Centavos
  /** Saldo acumulado ao fim de cada dia; a posição 0 é o dia 1. */
  saldoPorDia: Centavos[]
  /** Dias com lançamentos, do mais recente para o mais antigo. */
  dias: { dia: Dia; lancamentos: Lancamento[] }[]
  /** Despesas por categoria, da maior para a menor. */
  categorias: { nome: string; total: Centavos }[]
}

const comSinal = (l: Lancamento): Centavos => (l.tipo === 'receita' ? l.valor : -l.valor)

export function resumir(todos: readonly Lancamento[], mes: Mes): Resumo {
  const doMes = todos
    .filter((l) => l.excluidoEm === null && mesDe(l.dia) === mes)
    .sort((a, b) => b.dia.localeCompare(a.dia) || b.criadoEm.localeCompare(a.criadoEm))

  const movimento = new Array<Centavos>(diasNoMes(mes)).fill(0)
  const porDia = new Map<Dia, Lancamento[]>()
  const porCategoria = new Map<string, Centavos>()
  let receitas = 0
  let despesas = 0

  for (const l of doMes) {
    const posicao = numeroDoDia(l.dia) - 1
    movimento[posicao] = (movimento[posicao] ?? 0) + comSinal(l)
    porDia.set(l.dia, [...(porDia.get(l.dia) ?? []), l])
    if (l.tipo === 'receita') receitas += l.valor
    else {
      despesas += l.valor
      porCategoria.set(l.categoria, (porCategoria.get(l.categoria) ?? 0) + l.valor)
    }
  }

  let acumulado = 0
  return {
    receitas,
    despesas,
    saldo: receitas - despesas,
    saldoPorDia: movimento.map((valor) => (acumulado += valor)),
    dias: [...porDia].map(([dia, lancamentos]) => ({ dia, lancamentos })),
    categorias: [...porCategoria]
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => b.total - a.total),
  }
}
