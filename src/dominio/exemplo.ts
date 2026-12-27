import { type Mes } from './datas.ts'
import { criar, type DadosValidos, type Lancamento } from './lancamento.ts'

type Linha = [dia: string, tipo: DadosValidos['tipo'], descricao: string, valor: number, categoria: string]

const LINHAS: Linha[] = [
  ['02', 'despesa', 'Compra da semana', 312_45, 'Mercado'],
  ['05', 'receita', 'Salário', 5_200_00, 'Salário'],
  ['06', 'despesa', 'Aluguel', 1_650_00, 'Moradia'],
  ['08', 'despesa', 'Recarga do bilhete', 120_00, 'Transporte'],
  ['11', 'despesa', 'Cinema', 68_00, 'Lazer'],
  ['14', 'despesa', 'Farmácia', 94_30, 'Saúde'],
  ['16', 'despesa', 'Compra da semana', 287_90, 'Mercado'],
  ['19', 'receita', 'Site para cliente', 850_00, 'Trabalho extra'],
  ['23', 'despesa', 'Conta de luz', 176_52, 'Moradia'],
]

/** Dados fictícios para quem quer conhecer o app sem digitar nada. O id é fixo para um clique duplo não duplicar. */
export function exemplo(mes: Mes, agora: Date): Lancamento[] {
  return LINHAS.map(([dia, tipo, descricao, valor, categoria]) =>
    criar({ dia: `${mes}-${dia}`, tipo, descricao, valor, categoria }, `exemplo-${mes}-${dia}`, agora),
  )
}
