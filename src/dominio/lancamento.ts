import { diaValido, type Dia } from './datas.ts'
import { lerValor, type Centavos } from './dinheiro.ts'

export type Tipo = 'despesa' | 'receita'

export const CATEGORIAS = {
  despesa: ['Mercado', 'Moradia', 'Transporte', 'Saúde', 'Lazer', 'Outras despesas'],
  receita: ['Salário', 'Trabalho extra', 'Outras receitas'],
} as const satisfies Record<Tipo, readonly string[]>

export interface Lancamento {
  readonly id: string
  readonly tipo: Tipo
  readonly descricao: string
  readonly valor: Centavos
  readonly categoria: string
  readonly dia: Dia
  /** Instantes em ISO 8601. `alteradoEm` decide conflitos entre aparelhos (ADR 0002). */
  readonly criadoEm: string
  readonly alteradoEm: string
  /** Exclusões ficam marcadas, para poderem ser desfeitas e sincronizadas. */
  readonly excluidoEm: string | null
}

/** O formulário como a pessoa preencheu, ainda sem validação. */
export interface Rascunho {
  tipo: Tipo
  descricao: string
  valor: string
  categoria: string
  dia: string
}

export type Erros = Partial<Record<keyof Rascunho, string>>

export type DadosValidos = Pick<Lancamento, 'tipo' | 'descricao' | 'valor' | 'categoria' | 'dia'>

export type Validacao = { ok: true; dados: DadosValidos } | { ok: false; erros: Erros }

export function validar(rascunho: Rascunho): Validacao {
  const erros: Erros = {}
  const descricao = rascunho.descricao.trim()
  const valor = lerValor(rascunho.valor)
  const categorias: readonly string[] = CATEGORIAS[rascunho.tipo]

  if (!descricao) erros.descricao = 'Escreva uma descrição.'
  if (valor === null) erros.valor = 'Digite um valor maior que zero, como 45,90.'
  if (!categorias.includes(rascunho.categoria)) erros.categoria = 'Escolha uma categoria.'
  if (!diaValido(rascunho.dia)) erros.dia = 'Escolha uma data válida.'

  if (valor === null || Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    dados: { tipo: rascunho.tipo, descricao, valor, categoria: rascunho.categoria, dia: rascunho.dia },
  }
}

export function criar(dados: DadosValidos, id: string, agora: Date): Lancamento {
  const instante = agora.toISOString()
  return { ...dados, id, criadoEm: instante, alteradoEm: instante, excluidoEm: null }
}

/** Uma alteração é sempre posterior à versão que ela altera, mesmo com o relógio atrasado. */
function instanteApos(atual: Lancamento, agora: Date): string {
  return new Date(Math.max(agora.getTime(), Date.parse(atual.alteradoEm) + 1)).toISOString()
}

export function editar(atual: Lancamento, dados: DadosValidos, agora: Date): Lancamento {
  return { ...atual, ...dados, alteradoEm: instanteApos(atual, agora) }
}

export function excluir(atual: Lancamento, agora: Date): Lancamento {
  const instante = instanteApos(atual, agora)
  return { ...atual, alteradoEm: instante, excluidoEm: instante }
}

export function restaurar(atual: Lancamento, agora: Date): Lancamento {
  return { ...atual, alteradoEm: instanteApos(atual, agora), excluidoEm: null }
}
