import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { criarRepositorio } from './armazenamento/indexeddb.ts'
import type { Conta } from './conta/conta.ts'
import type { Configuracao } from './conta/supabase.ts'
import { App } from './ui/App.tsx'
import './ui/estilo.css'

declare const PRODUCAO: boolean
/** Vem de supabase.json; null enquanto o arquivo estiver vazio, e então o app não oferece login. */
declare const SUPABASE: Configuracao | null

/** Commit publicado, para comparar o desempenho entre versões. */
declare const COMMIT: string

const PUBLICADO = 'https://mauro-neo.github.io'
const COLETOR: string = `${PUBLICADO}/monitor-web-vitals/coletor.js`

// Carregado à parte, para não atrasar a abertura do app.
const carregarConta = async (): Promise<Conta | null> =>
  SUPABASE && (await import('./conta/supabase.ts')).criarConta(SUPABASE)

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Elemento #raiz não encontrado')

const repositorio = criarRepositorio()

createRoot(raiz).render(
  <StrictMode>
    <App repositorio={repositorio} carregarConta={carregarConta} />
  </StrictMode>,
)

if (PRODUCAO && 'serviceWorker' in navigator) {
  // Sem service worker o app ainda funciona, só não abre sem internet.
  navigator.serviceWorker.register('./sw.js').catch(console.error)
}

// Só no site publicado: desenvolvimento e testes distorceriam os números. Sem internet, o app segue sem medir.
if (SUPABASE && location.origin === PUBLICADO) {
  const opcoes = { app: 'saldo', versao: COMMIT, ...SUPABASE }
  import(COLETOR).then(({ medir }) => medir(opcoes)).catch(() => {})
}
