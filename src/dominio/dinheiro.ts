/** Valores são sempre inteiros em centavos, para não somar erros de ponto flutuante. */
export type Centavos = number

export const MAXIMO: Centavos = 100_000_000_00

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatar(valor: Centavos): string {
  return formatador.format(valor / 100)
}

/** Formato aceito de volta por `lerValor`, usado para preencher o campo ao editar. */
export function paraCampo(valor: Centavos): string {
  return `${Math.trunc(valor / 100)},${String(valor % 100).padStart(2, '0')}`
}

/**
 * Lê o que a pessoa digitou: "1.234,56", "1234,5", "R$ 12" ou "12.50".
 * Devolve null quando o texto não é um valor positivo reconhecível.
 */
export function lerValor(texto: string): Centavos | null {
  const limpo = texto.replace(/^\s*R\$/, '').replace(/\s/g, '')
  const partes =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(limpo) ?? /^(\d+)\.(\d{1,2})$/.exec(limpo)
  if (!partes) return null

  const reais = Number((partes[1] ?? '').replaceAll('.', ''))
  const centavos = Number((partes[2] ?? '').padEnd(2, '0'))
  const total = reais * 100 + centavos
  return total > 0 && total <= MAXIMO ? total : null
}
