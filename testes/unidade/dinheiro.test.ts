import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatar, lerValor, paraCampo } from '../../src/dominio/dinheiro.ts'

test('lê os formatos que as pessoas digitam', () => {
  const casos: [string, number][] = [
    ['45,90', 4590], ['45,9', 4590], ['45', 4500], ['1.234,56', 123456], ['1234,56', 123456],
    ['12.50', 1250], ['1.234', 123400], ['R$ 10', 1000], ['0,01', 1], ['1.234.567,89', 123456789],
  ]
  for (const [texto, esperado] of casos) assert.equal(lerValor(texto), esperado, texto)
})

test('recusa o que não é um valor positivo', () => {
  for (const texto of ['', 'abc', '0', '0,00', '-5', '1,234', '12,34,56', '1.23.4', '1e5', '999999999999'])
    assert.equal(lerValor(texto), null, texto)
})

test('o valor sobrevive à ida e volta pelo campo de edição', () => {
  for (const valor of [1, 99, 100, 4590, 123456789]) assert.equal(lerValor(paraCampo(valor)), valor)
})

test('formata em reais', () => {
  assert.equal(formatar(-123456).replace(/\s/g, ' '), '-R$ 1.234,56')
})
