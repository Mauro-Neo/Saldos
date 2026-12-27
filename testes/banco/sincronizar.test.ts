import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { after, before, beforeEach, test } from 'node:test'
import { build } from 'esbuild'
import { chromium, type Browser, type Page } from 'playwright'
import { criar, editar, excluir, type DadosValidos, type Lancamento } from '../../src/dominio/lancamento.ts'
import type { Resposta } from '../../src/sincronizacao/sincronizar.ts'

const BANCO = 'saldo_teste'
const ANA = '00000000-0000-0000-0000-00000000000a'
const BIA = '00000000-0000-0000-0000-00000000000b'

const psql = (sql: string, banco = BANCO) =>
  execFileSync('psql', ['-d', banco, '-XqAt', '-v', 'ON_ERROR_STOP=1'], {
    input: sql,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim()

const como = (usuario: string | null, sql: string) =>
  psql(`begin; set local role ${usuario ? 'authenticated' : 'anon'};
    set local request.jwt.claim.sub = '${usuario ?? ''}'; ${sql}; commit;`)

const chamar = (usuario: string | null, mudancas: Lancamento[], desde = 0): Resposta =>
  JSON.parse(como(usuario, `select public.sincronizar($json$${JSON.stringify(mudancas)}$json$, ${desde})`))

const dados: DadosValidos = {
  tipo: 'despesa', descricao: 'Feira', valor: 1000, categoria: 'Mercado', dia: '2026-12-01',
}
const em = (minuto: number) => new Date(Date.UTC(2026, 0, 1, 10, minuto))

before(() => {
  psql(`drop database if exists ${BANCO}`, 'postgres')
  psql(`create database ${BANCO}`, 'postgres')
  psql(readFileSync('testes/banco/supabase-falso.sql', 'utf8'))
  psql(readFileSync('supabase/migrations/20261227000000_lancamentos.sql', 'utf8'))
  psql(`insert into auth.users values ('${ANA}'), ('${BIA}')`)
})
beforeEach(() => void psql('delete from public.lancamentos'))
after(() => void psql(`drop database ${BANCO}`, 'postgres'))

test('devolve exatamente o que recebeu, e só uma vez', () => {
  const feira = criar(dados, 'a', em(0))
  const primeira = chamar(ANA, [feira])
  assert.deepEqual(primeira.lancamentos, [feira])
  assert.deepEqual(chamar(ANA, [feira], primeira.revisao), { revisao: primeira.revisao, lancamentos: [] })
})

test('a última alteração vence, em qualquer ordem de chegada', () => {
  const original = criar(dados, 'a', em(0))
  const nova = editar(original, { ...dados, valor: 2 }, em(2))
  chamar(ANA, [nova])
  assert.equal(chamar(ANA, [excluir(original, em(1))]).lancamentos[0]?.valor, 2)
})

test('uma pessoa não vê nem altera os dados de outra', () => {
  chamar(ANA, [criar(dados, 'a', em(0))])
  assert.deepEqual(chamar(BIA, []).lancamentos, [])
  chamar(BIA, [criar({ ...dados, valor: 9 }, 'a', em(5))])
  assert.equal(chamar(ANA, []).lancamentos[0]?.valor, 1000)
  assert.equal(como(BIA, 'select count(*) from public.lancamentos'), '1')
  assert.throws(() => como(BIA, `update public.lancamentos set usuario_id = '${ANA}'`), /row-level security/)
})

test('sem conta, nada é acessível', () => {
  assert.throws(() => chamar(null, []), /permission denied/)
  assert.throws(() => como(null, 'select * from public.lancamentos'), /permission denied/)
})

test('um relógio adiantado não vence para sempre', () => {
  const futuro = criar(dados, 'a', new Date(Date.now() + 86_400_000 * 365))
  const guardado = chamar(ANA, [futuro]).lancamentos[0]
  assert.ok(guardado && Date.parse(guardado.alteradoEm) <= Date.now() + 6 * 60_000)
})

test('dois aparelhos com IndexedDB chegam ao mesmo resultado', async (t) => {
  const { outputFiles } = await build({
    stdin: {
      contents: `export * from './src/armazenamento/indexeddb.ts'
        export * from './src/sincronizacao/sincronizar.ts'
        export * from './src/dominio/lancamento.ts'`,
      resolveDir: process.cwd(),
    },
    bundle: true, write: false, format: 'iife', globalName: 'saldo',
  })
  const codigo = outputFiles[0]?.text ?? ''
  const servidor = createServer((_, r) => r.end('<!doctype html>')).listen(4181)
  const navegador: Browser = await chromium.launch()
  t.after(async () => {
    await navegador.close()
    servidor.closeAllConnections()
    servidor.close()
  })

  let semRede = false
  async function aparelho(preparo = ''): Promise<Page> {
    const pagina = await (await navegador.newContext()).newPage()
    await pagina.exposeFunction('chamar', (mudancas: Lancamento[], desde: number) => {
      const resposta = chamar(ANA, mudancas, desde)
      if (semRede) throw new Error('a resposta se perdeu')
      return resposta
    })
    await pagina.goto('http://localhost:4181/')
    if (preparo) await pagina.evaluate(preparo)
    await pagina.addScriptTag({ content: `${codigo}; var banco = saldo.criarRepositorio()` })
    return pagina
  }
  const salvar = (p: Page, l: Lancamento[]) => p.evaluate(`banco.salvar(${JSON.stringify(l)})`)
  const enviar = (p: Page) => p.evaluate('saldo.sincronizar(banco, chamar)')
  const listar = async (p: Page) => (await p.evaluate('banco.listar()')) as Lancamento[]
  const pendentes = (p: Page) => p.evaluate('banco.proximoLote(999).then((l) => l.mudancas.length)')

  const celular = await aparelho()
  const computador = await aparelho()

  // Mais de um lote, para passar pela repetição.
  const muitos = Array.from({ length: 620 }, (_, i) => criar(dados, `n${String(i).padStart(3, '0')}`, em(0)))
  await salvar(celular, muitos)
  await enviar(celular)
  await enviar(computador)
  assert.equal((await listar(computador)).length, 620)

  // Os dois editam o mesmo lançamento; a alteração mais nova chega primeiro ao servidor.
  const [alvo, outro] = muitos
  assert.ok(alvo && outro)
  await salvar(celular, [editar(alvo, { ...dados, valor: 111 }, em(1)), excluir(outro, em(1))])
  await salvar(computador, [editar(alvo, { ...dados, valor: 222 }, em(2))])
  await enviar(computador)

  // O servidor gravou, mas a resposta não chegou: a fila deve continuar cheia.
  semRede = true
  await assert.rejects(enviar(celular), /a resposta se perdeu/)
  assert.equal(await pendentes(celular), 2)
  semRede = false
  await enviar(celular)
  await enviar(computador)

  const final = await listar(celular)
  assert.deepEqual(await listar(computador), final)
  assert.equal(final[0]?.valor, 222)
  assert.ok(final[1]?.excluidoEm)
  assert.equal(await pendentes(celular), 0)

  // Uma edição feita durante o envio não pode ser perdida.
  const durante = editar(alvo, { ...dados, valor: 333 }, em(4))
  await salvar(celular, [editar(alvo, { ...dados, valor: 300 }, em(3))])
  await celular.evaluate(`saldo.sincronizar(banco, async (m, d) => {
    const resposta = await chamar(m, d)
    if (m.length) await banco.salvar([${JSON.stringify(durante)}])
    return resposta
  })`)
  assert.equal((await listar(celular))[0]?.valor, 333)
  assert.equal(await pendentes(celular), 1)

  // Quem já usava a versão sem conta tem os lançamentos antigos colocados na fila.
  const antigo = await aparelho(`new Promise((pronto) => {
    const pedido = indexedDB.open('saldo', 1)
    pedido.onupgradeneeded = () =>
      pedido.result.createObjectStore('lancamentos', { keyPath: 'id' }).put(${JSON.stringify(alvo)})
    pedido.onsuccess = () => { pedido.result.close(); pronto() }
  })`)
  assert.equal(await pendentes(antigo), 1)
})
