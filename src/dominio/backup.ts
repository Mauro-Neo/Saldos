import { diaValido, type Dia } from './datas.ts'
import { MAXIMO } from './dinheiro.ts'
import { CATEGORIAS, restaurar, type Lancamento, type Tipo } from './lancamento.ts'

const FORMATO = 'saldo-backup'
const VERSAO = 1

/** Só os lançamentos ativos: quem exporta não espera levar o que excluiu. */
export function escreverBackup(lancamentos: readonly Lancamento[], agora: Date): string {
  return JSON.stringify(
    {
      formato: FORMATO,
      versao: VERSAO,
      exportadoEm: agora.toISOString(),
      lancamentos: lancamentos.filter((l) => l.excluidoEm === null),
    },
    null,
    2,
  )
}

export const nomeDoArquivo = (dia: Dia) => `saldo-${dia}.json`

type Objeto = Record<string, unknown>
const ehObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null
const ehTexto = (valor: unknown, maximo: number): valor is string =>
  typeof valor === 'string' && valor.trim().length > 0 && valor.length <= maximo
const ehTipo = (valor: unknown): valor is Tipo => valor === 'despesa' || valor === 'receita'
const ehInstante = (valor: unknown): valor is string =>
  typeof valor === 'string' && !Number.isNaN(Date.parse(valor))

function lerLancamento(l: unknown): Lancamento | null {
  if (!ehObjeto(l) || !ehTexto(l.id, 64) || !ehTipo(l.tipo) || !ehTexto(l.descricao, 80)) return null
  const categorias: readonly unknown[] = CATEGORIAS[l.tipo]
  if (typeof l.categoria !== 'string' || !categorias.includes(l.categoria)) return null
  if (typeof l.valor !== 'number' || !Number.isInteger(l.valor) || l.valor < 1 || l.valor > MAXIMO) return null
  if (typeof l.dia !== 'string' || !diaValido(l.dia)) return null
  if (!ehInstante(l.criadoEm) || !ehInstante(l.alteradoEm)) return null
  return {
    id: l.id,
    tipo: l.tipo,
    descricao: l.descricao.trim(),
    valor: l.valor,
    categoria: l.categoria,
    dia: l.dia,
    criadoEm: new Date(l.criadoEm).toISOString(),
    alteradoEm: new Date(l.alteradoEm).toISOString(),
    excluidoEm: null,
  }
}

/** Um registro inválido recusa o arquivo inteiro: importar pela metade esconderia o problema. */
export function lerBackup(texto: string): Lancamento[] | null {
  let conteudo: unknown
  try {
    conteudo = JSON.parse(texto)
  } catch {
    return null
  }
  if (!ehObjeto(conteudo) || conteudo.formato !== FORMATO || conteudo.versao !== VERSAO) return null
  if (!Array.isArray(conteudo.lancamentos)) return null

  const porId = new Map<string, Lancamento>()
  for (const item of conteudo.lancamentos as unknown[]) {
    const lancamento = lerLancamento(item)
    if (!lancamento) return null
    porId.set(lancamento.id, lancamento)
  }
  return [...porId.values()]
}

/**
 * O que precisa ser gravado para recuperar o backup. O que já está no aparelho fica como está;
 * o que foi excluído volta.
 */
export function mesclarBackup(
  atuais: readonly Lancamento[],
  backup: readonly Lancamento[],
  agora: Date,
): Lancamento[] {
  const porId = new Map(atuais.map((l) => [l.id, l]))
  return backup.flatMap((l) => {
    const atual = porId.get(l.id)
    if (!atual) return [l]
    if (atual.excluidoEm === null) return []
    // Posterior à exclusão, para vencer também nos outros aparelhos.
    return [{ ...l, alteradoEm: restaurar(atual, agora).alteradoEm }]
  })
}
