import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import { after, afterEach, before, beforeEach, test } from 'node:test'
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'

const ENDERECO = 'http://localhost:4180/'
let servidor: Server
let navegador: Browser
let contexto: BrowserContext
let pagina: Page
let errosDaPagina: string[]

before(async () => {
  servidor = await servir(4180)
  navegador = await chromium.launch()
})
after(async () => {
  await navegador.close()
  servidor.closeAllConnections()
  servidor.close()
})
beforeEach(async () => {
  contexto = await navegador.newContext({ locale: 'pt-BR', viewport: { width: 1280, height: 900 } })
  pagina = await contexto.newPage()
  errosDaPagina = []
  pagina.on('pageerror', (erro) => errosDaPagina.push(erro.message))
  await pagina.goto(ENDERECO)
  await pagina.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()
})
afterEach(async () => {
  await contexto.close()
  assert.deepEqual(errosDaPagina, [])
})

async function adicionar(descricao: string, valor: string, tipo = 'Despesa') {
  await pagina.getByRole('radio', { name: tipo }).check()
  await pagina.getByLabel('Valor em reais').fill(valor)
  await pagina.getByLabel('Descrição').fill(descricao)
  await pagina.getByRole('button', { name: 'Adicionar' }).click()
  await pagina.getByRole('button', { name: `Editar ${descricao}` }).waitFor()
}

const esperarSaldo = (texto: string) =>
  pagina.locator('.saldo strong', { hasText: new RegExp(`^${texto.replace('$', '\\$')}$`) }).waitFor({ timeout: 3000 })

test('adiciona, edita, exclui e desfaz', async () => {
  await adicionar('Salário', '1.000,00', 'Receita')
  await adicionar('Feira', '45,90')
  await esperarSaldo('R$\\s954,10')

  await pagina.getByRole('button', { name: 'Editar Feira' }).click()
  assert.equal(await pagina.getByLabel('Valor em reais').inputValue(), '45,90')
  await pagina.getByLabel('Valor em reais').fill('50')
  await pagina.getByRole('button', { name: 'Salvar alterações' }).click()
  await esperarSaldo('R$\\s950,00')
  await pagina.locator(':focus[aria-label="Editar Feira"]').waitFor()

  await pagina.getByRole('button', { name: 'Excluir Feira' }).click()
  await esperarSaldo('R$\\s1.000,00')
  await pagina.locator(':focus', { hasText: 'Desfazer' }).press('Enter')
  await esperarSaldo('R$\\s950,00')
})

test('mostra os erros e leva o foco ao primeiro campo', async () => {
  await pagina.getByRole('button', { name: 'Adicionar' }).click()
  await pagina.getByText('Escreva uma descrição.').waitFor()
  assert.equal(await pagina.locator(':focus').getAttribute('id'), 'valor')
  assert.equal(await pagina.getByLabel('Descrição').getAttribute('aria-invalid'), 'true')
})

test('abre, grava e recarrega sem internet', async () => {
  await pagina.evaluate(async () => void (await navigator.serviceWorker.ready))
  await pagina.reload()
  await pagina.waitForFunction(() => navigator.serviceWorker.controller !== null)

  servidor.closeAllConnections()
  await new Promise((pronto) => servidor.close(pronto)) // derruba o servidor de verdade
  try {
    await pagina.reload()
    await adicionar('Padaria', '12,50')
    await pagina.reload()
    await pagina.getByRole('button', { name: 'Editar Padaria' }).waitFor()
    await esperarSaldo('-R$\\s12,50')
  } finally {
    servidor = await servir(4180)
  }
})

test('não cria rolagem horizontal no celular', async () => {
  await pagina.setViewportSize({ width: 320, height: 700 })
  await pagina.getByRole('button', { name: 'Carregar exemplo' }).click()
  await pagina.getByRole('button', { name: 'Editar Aluguel' }).waitFor()
  assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 320)
})
