import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diaValido, diasNoMes, hoje, nomeDoDia, nomeDoMes, somarMeses } from '../../src/dominio/datas.ts'

test('muda de mês atravessando o ano', () => {
  assert.equal(somarMeses('2026-12', 1), '2027-01')
  assert.equal(somarMeses('2026-01', -1), '2025-12')
  assert.equal(somarMeses('2026-05', -17), '2024-12')
})

test('conhece anos bissextos', () => {
  assert.equal(diasNoMes('2028-02'), 29)
  assert.equal(diaValido('2028-02-29'), true)
  assert.equal(diaValido('2026-02-29'), false)
  assert.equal(diaValido(''), false)
  assert.equal(diaValido('2026-13-01'), false)
})

test('hoje usa o calendário do aparelho, não o UTC', () => {
  assert.equal(hoje(new Date(2026, 11, 31, 23, 59)), '2026-12-31')
})

test('escreve datas em português', () => {
  assert.equal(nomeDoMes('2026-12'), 'Dezembro de 2026')
  assert.match(nomeDoDia('2026-12-27'), /domingo/)
})
