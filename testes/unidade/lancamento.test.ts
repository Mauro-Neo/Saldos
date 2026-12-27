import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criar, editar, excluir, restaurar, validar, type Rascunho } from '../../src/dominio/lancamento.ts'

const rascunho: Rascunho = {
  tipo: 'despesa', descricao: '  Feira ', valor: '45,90', categoria: 'Mercado', dia: '2026-12-27',
}

function dadosValidos() {
  const resultado = validar(rascunho)
  assert.ok(resultado.ok)
  return resultado.dados
}

test('valida e converte o rascunho', () => {
  assert.deepEqual(dadosValidos(), {
    tipo: 'despesa', descricao: 'Feira', valor: 4590, categoria: 'Mercado', dia: '2026-12-27',
  })
})

test('aponta todos os campos com problema de uma vez', () => {
  const resultado = validar({ tipo: 'receita', descricao: ' ', valor: 'x', categoria: 'Mercado', dia: '' })
  assert.ok(!resultado.ok)
  assert.deepEqual(Object.keys(resultado.erros).sort(), ['categoria', 'descricao', 'dia', 'valor'])
})

test('editar, excluir e restaurar preservam a identidade e atualizam o instante', () => {
  const original = criar(dadosValidos(), 'a', new Date('2026-12-27T10:00:00Z'))
  const editado = editar(original, { ...dadosValidos(), valor: 1 }, new Date('2026-12-27T11:00:00Z'))
  const excluido = excluir(editado, new Date('2026-12-27T12:00:00Z'))
  const restaurado = restaurar(excluido, new Date('2026-12-27T13:00:00Z'))

  assert.equal(excluido.excluidoEm, '2026-12-27T12:00:00.000Z')
  assert.deepEqual(restaurado, { ...original, valor: 1, alteradoEm: '2026-12-27T13:00:00.000Z' })
})

test('com o relógio atrasado, a edição ainda é posterior ao original', () => {
  const original = criar(dadosValidos(), 'a', new Date('2026-12-27T10:00:00Z'))
  const editado = editar(original, dadosValidos(), new Date('2026-12-27T09:00:00Z'))
  assert.equal(editado.alteradoEm, '2026-12-27T10:00:00.001Z')
})
