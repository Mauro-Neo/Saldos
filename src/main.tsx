import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { criarRepositorio } from './armazenamento/indexeddb.ts'
import { App } from './ui/App.tsx'
import './ui/estilo.css'

declare const PRODUCAO: boolean

const raiz = document.getElementById('raiz')
if (!raiz) throw new Error('Elemento #raiz não encontrado')

createRoot(raiz).render(
  <StrictMode>
    <App repositorio={criarRepositorio()} />
  </StrictMode>,
)

if (PRODUCAO && 'serviceWorker' in navigator) {
  // Sem service worker o app ainda funciona, só não abre sem internet.
  navigator.serviceWorker.register('./sw.js').catch(console.error)
}
