import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { chromium } from 'playwright'
import { servir } from '../../scripts/servidor.mjs'

test('um envio feito ao sair da página chega ao servidor, mesmo com o service worker', async (t) => {
  let chegou = false
  const destino = createServer((pedido, resposta) => {
    if (pedido.method === 'POST') chegou = true
    resposta.setHeader('Access-Control-Allow-Origin', '*')
    resposta.setHeader('Access-Control-Allow-Headers', '*')
    resposta.end()
  }).listen(4188)
  const servidor = await servir(4187)
  const navegador = await chromium.launch()
  t.after(async () => {
    await navegador.close()
    for (const s of [servidor, destino]) {
      s.closeAllConnections()
      s.close()
    }
  })

  const pagina = await navegador.newPage()
  await pagina.goto('http://localhost:4187/')
  await pagina.evaluate(async () => void (await navigator.serviceWorker.ready))
  await pagina.reload()
  await pagina.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await pagina.evaluate(() =>
    addEventListener('visibilitychange', () => {
      void fetch('http://localhost:4188/', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
    }),
  )
  await pagina.goto('http://localhost:4187/manifest.webmanifest')

  for (let i = 0; i < 30 && !chegou; i++) await pagina.waitForTimeout(100)
  assert.ok(chegou)
})
