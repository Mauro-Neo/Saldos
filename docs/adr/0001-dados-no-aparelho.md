# 0001: Guardar os dados no aparelho, com IndexedDB

Situação: proposta

## Contexto

O app precisa abrir, mostrar e gravar lançamentos sem internet. Os dados são pessoais e financeiros.

## Decisão

O IndexedDB do navegador é a fonte dos dados que a tela mostra. Um servidor, quando existir, será
usado para sincronizar, e nunca para liberar uma gravação. A interface conhece só o contrato
`Repositorio`, e não o IndexedDB.

## Alternativas descartadas

- **localStorage:** síncrono, guarda só texto e não tem transações.
- **Servidor como fonte principal, com cache:** mais simples de manter coerente, mas gravar sem internet vira exceção.

## Consequências

- Gravar não depende da rede, e nada sai do aparelho nesta versão.
- Limpar os dados do navegador apaga tudo. O app pede armazenamento persistente, mas o navegador pode recusar. Por isso existe a exportação de backup.
- Quem tem acesso ao aparelho desbloqueado consegue ler os dados, que não são criptografados pelo app.
