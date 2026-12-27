# 0003: Build com esbuild e um script próprio

Situação: proposta

## Contexto

O app é uma página única, sem renderização no servidor. O service worker precisa da lista exata de
arquivos do build, e o tamanho do pacote deve ser controlado no CI.

## Decisão

Usar o esbuild diretamente, em `scripts/build.mjs`, que também gera o service worker e falha quando
JS e CSS passam de 75 KB com gzip.

## Alternativas descartadas

- **Vite com plugin de PWA:** é a escolha mais comum e tem recarga automática. Acrescenta dependências e esconde como o cache offline funciona.

## Consequências

- São poucas dependências, e o cache offline fica legível em um arquivo.
- Não há atualização automática da tela no desenvolvimento, e o script é nosso para manter.
- Se o app ganhar várias rotas ou mais pessoas, vale migrar para o Vite.
