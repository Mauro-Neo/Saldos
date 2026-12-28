import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { chromium, type Page } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'

const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')

async function problemas(pagina: Page): Promise<string[]> {
  await pagina.evaluate(axe)
  return pagina.evaluate(`axe.run().then(({ violations }) =>
    violations.flatMap((v) => v.nodes.map((n) => v.id + ': ' + n.target + ' ' + n.failureSummary)))`)
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe não encontra problemas no tema ${colorScheme === 'light' ? 'claro' : 'escuro'}`, async (t) => {
    const servidor = await servir(4186)
    const navegador = await chromium.launch()
    t.after(async () => {
      await navegador.close()
      servidor.closeAllConnections()
      await new Promise((pronto) => servidor.close(pronto))
    })
    const pagina = await (await navegador.newContext({ locale: 'pt-BR', colorScheme })).newPage()
    pagina.setDefaultTimeout(5000)
    await pagina.goto('http://localhost:4186/')
    await pagina.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()
    assert.deepEqual(await problemas(pagina), [], 'mês vazio')

    await pagina.getByRole('button', { name: 'Adicionar' }).click()
    await pagina.getByText('Escreva uma descrição.').waitFor()
    assert.deepEqual(await problemas(pagina), [], 'formulário com erros')

    await pagina.getByRole('button', { name: 'Carregar exemplo' }).click()
    await pagina.getByRole('button', { name: 'Excluir Aluguel' }).click()
    await pagina.getByRole('button', { name: 'Desfazer' }).waitFor()
    assert.deepEqual(await problemas(pagina), [], 'mês preenchido e aviso')
  })
}
