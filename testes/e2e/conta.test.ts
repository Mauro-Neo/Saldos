import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import type { Server } from 'node:http'
import { after, before, test } from 'node:test'
import { chromium, type Browser, type Page } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'
import { supabaseFalso } from './supabase-falso.ts'

const PORTA_SUPABASE = 4183
let servidor: Server
let navegador: Browser
let supabase: ReturnType<typeof supabaseFalso>

const construir = (ambiente: Record<string, string>) =>
  execFileSync(process.execPath, ['scripts/build.mjs'], { env: { ...process.env, ...ambiente } })

before(async () => {
  construir({ SUPABASE_URL: `http://localhost:${PORTA_SUPABASE}`, SUPABASE_CHAVE_PUBLICAVEL: 'teste' })
  supabase = supabaseFalso(PORTA_SUPABASE)
  servidor = await servir(4182)
  navegador = await chromium.launch()
})
after(async () => {
  await navegador.close()
  servidor.closeAllConnections()
  servidor.close()
  supabase.fechar()
  construir({}) // o que vai ao ar não pode apontar para o servidor de teste
})

async function aparelho(): Promise<Page> {
  const pagina = await (await navegador.newContext({ locale: 'pt-BR' })).newPage()
  pagina.setDefaultTimeout(5000)
  await pagina.goto('http://localhost:4182/')
  return pagina
}

async function adicionar(pagina: Page, descricao: string) {
  await pagina.getByLabel('Valor em reais').fill('10')
  await pagina.getByLabel('Descrição').fill(descricao)
  await pagina.getByRole('button', { name: 'Adicionar' }).click()
  await pagina.getByRole('button', { name: `Editar ${descricao}` }).waitFor()
}

async function entrar(pagina: Page) {
  await pagina.getByRole('button', { name: 'Entrar com GitHub' }).click()
  await pagina.getByText('Tudo sincronizado.').waitFor()
}

test('o que foi lançado sem conta aparece em outro aparelho depois do login', async () => {
  const celular = await aparelho()
  await adicionar(celular, 'Feira')
  await entrar(celular)
  assert.equal(new URL(celular.url()).search, '', 'o código de login não pode ficar no endereço')

  const computador = await aparelho()
  await entrar(computador)
  await computador.getByRole('button', { name: 'Editar Feira' }).waitFor()

  // Alterações seguintes vão sozinhas; o outro aparelho recebe ao abrir.
  await adicionar(computador, 'Padaria')
  await computador.getByText('Tudo sincronizado.').waitFor()
  await celular.reload()
  await celular.getByRole('button', { name: 'Editar Padaria' }).waitFor()
})

test('não deixa sair com lançamentos por enviar e limpa o aparelho ao sair', async () => {
  const pagina = await aparelho()
  await entrar(pagina)
  supabase.estado.fora = true
  await adicionar(pagina, 'Farmácia')
  await pagina.getByText('Não foi possível sincronizar.').waitFor()
  await pagina.getByRole('button', { name: 'Sair' }).click()
  await pagina.getByText('Para sair sem perder lançamentos').waitFor()
  await pagina.getByRole('button', { name: 'Editar Farmácia' }).waitFor()

  supabase.estado.fora = false
  await pagina.getByRole('button', { name: 'Tentar de novo' }).click()
  await pagina.getByText('Tudo sincronizado.').waitFor()
  await pagina.getByRole('button', { name: 'Sair' }).click()
  await pagina.getByRole('heading', { name: 'Nenhum lançamento neste mês' }).waitFor()

  // Outra pessoa no mesmo aparelho não vê nada da primeira.
  supabase.estado.pessoa = 'bia'
  await entrar(pagina)
  assert.equal(await pagina.getByRole('button', { name: /^Editar/ }).count(), 0)
  assert.equal(supabase.estado.dados.get('bia')?.size, 0)
})

test('quem entra com outra conta consegue sair sem perder o que a primeira não enviou', async () => {
  supabase.estado.pessoa = 'caio'
  const pagina = await aparelho()
  await entrar(pagina)
  supabase.estado.fora = true
  await adicionar(pagina, 'Mercado do Caio')
  await pagina.getByText('Não foi possível sincronizar.').waitFor()

  // A sessão do Caio some sem ele ter saído, como quando ela é revogada.
  await pagina.evaluate(() => localStorage.clear())
  supabase.estado.fora = false
  supabase.estado.pessoa = 'duda'
  await pagina.reload()
  await pagina.getByRole('button', { name: 'Entrar com GitHub' }).click()
  await pagina.getByText('Este aparelho tem lançamentos de outra conta').waitFor()
  await pagina.getByRole('button', { name: 'Sair' }).click()

  supabase.estado.pessoa = 'caio'
  await entrar(pagina)
  await pagina.getByRole('button', { name: 'Editar Mercado do Caio' }).waitFor()
  assert.equal(supabase.estado.dados.get('caio')?.size, 1)
  assert.equal(supabase.estado.dados.get('duda'), undefined)
})
