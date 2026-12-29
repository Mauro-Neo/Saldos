// O build troca ARQUIVOS e VERSAO. Uma versão nova assume quando todas as abas antigas fecham.
const PREFIXO = 'saldo-'
const CACHE = PREFIXO + VERSAO

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS)))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE).map((n) => caches.delete(n)),
        ),
      ),
  )
})

self.addEventListener('fetch', (evento) => {
  const { request } = evento
  if (request.method !== 'GET') {
    // Sem uma resposta explícita, o Chromium descarta o que a página envia ao sair, como as medições
    // de desempenho, mesmo com keepalive.
    evento.respondWith(fetch(request))
    return
  }
  if (new URL(request.url).origin !== location.origin) return
  const chave = request.mode === 'navigate' ? './' : request
  evento.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(chave))
      .then((guardado) => guardado ?? fetch(request)),
  )
})
