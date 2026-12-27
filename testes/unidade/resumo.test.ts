import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criar, excluir, type DadosValidos } from '../../src/dominio/lancamento.ts'
import { resumir } from '../../src/dominio/resumo.ts'

let id = 0
const agora = new Date('2026-12-27T10:00:00Z')
const novo = (dia: string, tipo: DadosValidos['tipo'], valor: number, categoria = 'Mercado') =>
  criar({ dia, tipo, valor, categoria, descricao: 'x' }, String(id++), agora)

test('soma só os lançamentos ativos do mês', () => {
  const resumo = resumir(
    [
      novo('2026-12-01', 'despesa', 1000),
      novo('2026-12-03', 'receita', 5000, 'Salário'),
      novo('2026-12-31', 'despesa', 2000, 'Lazer'),
      novo('2026-11-30', 'receita', 9999, 'Salário'),
      excluir(novo('2026-12-03', 'despesa', 700), agora),
    ],
    '2026-12',
  )
  assert.equal(resumo.saldo, 2000)
  assert.equal(resumo.saldoPorDia.length, 31)
  assert.deepEqual(resumo.saldoPorDia.slice(0, 3), [-1000, -1000, 4000])
  assert.equal(resumo.saldoPorDia.at(-1), resumo.saldo)
  assert.deepEqual(resumo.dias.map((d) => d.dia), ['2026-12-31', '2026-12-03', '2026-12-01'])
  assert.deepEqual(resumo.categorias.map((c) => c.nome), ['Lazer', 'Mercado'])
})

test('centavos não acumulam erro', () => {
  const muitos = Array.from({ length: 1000 }, () => novo('2026-12-10', 'despesa', 10))
  assert.equal(resumir(muitos, '2026-12').saldo, -10000)
})
