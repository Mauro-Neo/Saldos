import { test } from 'node:test'
import { chromium } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'

test('uma aba mostra na hora o que a outra gravou', async (t) => {
  const servidor = await servir(4184)
  const navegador = await chromium.launch()
  t.after(async () => {
    await navegador.close()
    servidor.closeAllConnections()
    servidor.close()
  })
  const contexto = await navegador.newContext({ locale: 'pt-BR' })
  contexto.setDefaultTimeout(5000)
  const [primeira, segunda] = [await contexto.newPage(), await contexto.newPage()]
  for (const aba of [primeira, segunda]) {
    await aba.goto('http://localhost:4184/')
    await aba.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()
  }

  await primeira.getByLabel('Valor em reais').fill('10')
  await primeira.getByLabel('Descrição').fill('Feira')
  await primeira.getByRole('button', { name: 'Adicionar' }).click()
  await segunda.getByRole('button', { name: 'Excluir Feira' }).click()
  await primeira.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()
})
