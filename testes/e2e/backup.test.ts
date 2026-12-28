import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium, type FileChooser } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'

test('exporta em um aparelho e importa em outro, sem duplicar', async (t) => {
  const servidor = await servir(4185)
  const navegador = await chromium.launch()
  t.after(async () => {
    await navegador.close()
    servidor.closeAllConnections()
    servidor.close()
  })
  const abrir = async () => {
    const pagina = await (await navegador.newContext({ locale: 'pt-BR' })).newPage()
    pagina.setDefaultTimeout(5000)
    await pagina.goto('http://localhost:4185/')
    await pagina.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()
    return pagina
  }

  const antigo = await abrir()
  assert.ok(await antigo.getByRole('button', { name: 'Exportar backup' }).isDisabled())
  await antigo.getByRole('button', { name: 'Carregar exemplo' }).click()
  const baixando = antigo.waitForEvent('download')
  await antigo.getByRole('button', { name: 'Exportar backup' }).click()
  const arquivo = await baixando
  assert.match(arquivo.suggestedFilename(), /^saldo-\d{4}-\d{2}-\d{2}\.json$/)

  const novo = await abrir()
  const importar = async (conteudo: Parameters<FileChooser['setFiles']>[0]) => {
    const escolhendo = novo.waitForEvent('filechooser')
    await novo.getByRole('button', { name: 'Importar backup' }).click()
    await (await escolhendo).setFiles(conteudo)
  }
  await importar({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await novo.getByText('não é um backup válido').waitFor()

  await importar(await arquivo.path())
  await novo.getByText('Lançamentos importados: 9.').waitFor()
  await importar(await arquivo.path())
  await novo.getByText('já está aqui').waitFor()
  assert.equal(await novo.getByRole('button', { name: /^Editar/ }).count(), 9)
})
