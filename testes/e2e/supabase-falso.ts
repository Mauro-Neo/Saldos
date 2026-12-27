import { createServer, type Server } from 'node:http'
import type { Lancamento } from '../../src/dominio/lancamento.ts'

/** Imita só os endereços do Supabase que o app usa. As regras do banco têm testes próprios. */
export function supabaseFalso(porta: number) {
  const estado = { fora: false, pessoa: 'ana', dados: new Map<string, Map<string, Lancamento & { revisao: number }>>() }
  let revisao = 0
  const base64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')

  const servidor: Server = createServer(async (pedido, resposta) => {
    if (estado.fora) return void pedido.socket.destroy()
    let corpo = ''
    for await (const parte of pedido) corpo += String(parte)
    const url = new URL(pedido.url ?? '/', 'http://local')
    resposta.setHeader('Access-Control-Allow-Origin', '*')
    resposta.setHeader('Access-Control-Allow-Headers', pedido.headers['access-control-request-headers'] ?? '*')
    if (pedido.method === 'OPTIONS') return void resposta.end()
    const json = (dados: object) => {
      resposta.setHeader('Content-Type', 'application/json')
      resposta.end(JSON.stringify(dados))
    }

    if (url.pathname === '/auth/v1/authorize') {
      const volta = new URL(url.searchParams.get('redirect_to') ?? '')
      volta.searchParams.set('code', 'codigo')
      return void resposta.writeHead(302, { Location: volta.href }).end()
    }
    if (url.pathname === '/auth/v1/token') {
      const vence = Math.floor(Date.now() / 1000) + 3600
      return json({
        access_token: `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: estado.pessoa, exp: vence })}.eA`,
        token_type: 'bearer', expires_in: 3600, expires_at: vence, refresh_token: 'r',
        user: {
          id: estado.pessoa, aud: 'authenticated', app_metadata: {},
          user_metadata: { user_name: estado.pessoa }, created_at: '2026-01-01T00:00:00Z',
        },
      })
    }
    if (url.pathname === '/auth/v1/logout') return void resposta.writeHead(204).end()
    if (url.pathname === '/rest/v1/rpc/sincronizar') {
      const token = pedido.headers.authorization?.split('.')[1] ?? ''
      const { sub } = JSON.parse(Buffer.from(token, 'base64url').toString()) as { sub: string }
      const { mudancas, desde } = JSON.parse(corpo) as { mudancas: Lancamento[]; desde: number }
      const tabela = estado.dados.get(sub) ?? new Map()
      estado.dados.set(sub, tabela)
      for (const m of mudancas) {
        const atual = tabela.get(m.id)
        if (!atual || m.alteradoEm > atual.alteradoEm) tabela.set(m.id, { ...m, revisao: ++revisao })
      }
      const novas = [...tabela.values()].filter((l) => l.revisao > desde)
      return json({
        revisao: Math.max(desde, ...novas.map((l) => l.revisao)),
        lancamentos: novas.map(({ revisao: _, ...l }) => l),
      })
    }
    resposta.writeHead(404).end()
  }).listen(porta)
  return { estado, fechar: () => { servidor.closeAllConnections(); servidor.close() } }
}
