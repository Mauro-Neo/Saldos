import { AuthClient, type Session } from '@supabase/auth-js'
import type { Resposta } from '../sincronizacao/sincronizar.ts'
import type { Conta, Usuario } from './conta.ts'

export interface Configuracao {
  url: string
  chavePublicavel: string
}

function usuarioDe(sessao: Session | null): Usuario | null {
  if (!sessao) return null
  const nome: unknown = sessao.user.user_metadata.user_name
  return { id: sessao.user.id, nome: typeof nome === 'string' ? nome : 'sua conta' }
}

export function criarConta({ url, chavePublicavel }: Configuracao): Conta {
  const auth = new AuthClient({
    url: `${url}/auth/v1`,
    headers: { apikey: chavePublicavel },
    storageKey: 'saldo-conta',
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  })

  return {
    observar(avisar) {
      const { data } = auth.onAuthStateChange((_, sessao) => avisar(usuarioDe(sessao)))
      return () => data.subscription.unsubscribe()
    },

    async entrar() {
      const { error } = await auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: `${location.origin}${location.pathname}` },
      })
      if (error) throw error
    },

    async sair() {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error) throw error
    },

    async servidor(mudancas, desde) {
      const { data, error } = await auth.getSession()
      if (error) throw error
      if (!data.session) throw new Error('Sem sessão')
      const resposta = await fetch(`${url}/rest/v1/rpc/sincronizar`, {
        method: 'POST',
        headers: {
          apikey: chavePublicavel,
          Authorization: `Bearer ${data.session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mudancas, desde }),
      })
      if (!resposta.ok) throw new Error(`Sincronização recusada: ${resposta.status}`)
      return (await resposta.json()) as Resposta
    },
  }
}
