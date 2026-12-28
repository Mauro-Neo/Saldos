import assert from 'node:assert/strict'
import { test } from 'node:test'
import { escreverBackup, lerBackup, mesclarBackup } from '../../src/dominio/backup.ts'
import { criar, editar, excluir, type DadosValidos } from '../../src/dominio/lancamento.ts'

const dados: DadosValidos = {
  tipo: 'despesa', descricao: 'Feira', valor: 1000, categoria: 'Mercado', dia: '2026-12-01',
}
const em = (hora: number) => new Date(Date.UTC(2026, 11, 28, hora))
const feira = criar(dados, 'a', em(1))

test('o backup volta igual e não leva o que foi excluído', () => {
  const texto = escreverBackup([feira, excluir(criar(dados, 'b', em(1)), em(2))], em(3))
  assert.deepEqual(lerBackup(texto), [feira])
})

test('recusa arquivos que não são um backup íntegro', () => {
  const com = (parte: object) =>
    JSON.stringify({ formato: 'saldo-backup', versao: 1, lancamentos: [feira, { ...feira, ...parte }] })
  assert.ok(lerBackup(com({})))
  for (const parte of [
    { valor: 10.5 }, { valor: -1 }, { valor: '10' }, { dia: '2026-02-30' }, { tipo: 'outro' },
    { categoria: 'Salário' }, { descricao: ' ' }, { descricao: 'x'.repeat(81) }, { id: '' }, { alteradoEm: 'ontem' },
  ])
    assert.equal(lerBackup(com(parte)), null, JSON.stringify(parte))
  for (const texto of ['', 'null', '[]', '{}', '{"formato":"saldo-backup","versao":2,"lancamentos":[]}'])
    assert.equal(lerBackup(texto), null, texto)
})

test('importar não duplica nem desfaz edições, mas recupera o que foi excluído', () => {
  const editada = editar(feira, { ...dados, valor: 5 }, em(4))
  assert.deepEqual(mesclarBackup([], [feira], em(5)), [feira])
  assert.deepEqual(mesclarBackup([editada], [feira], em(5)), [])
  const [recuperada] = mesclarBackup([excluir(editada, em(6))], [feira], em(5))
  assert.equal(recuperada?.excluidoEm, null)
  assert.ok(recuperada && recuperada.alteradoEm > em(6).toISOString())
})
