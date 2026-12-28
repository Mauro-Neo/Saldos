# Saldo

Controle financeiro pessoal que funciona sem internet. Os lançamentos ficam guardados no próprio aparelho.

![Tela do Saldo com o extrato de um mês fictício](./docs/tela.png)

## O que faz

- Registra, edita e exclui receitas e despesas, com opção de desfazer a exclusão
- Mostra o saldo do mês dia a dia e o total por categoria
- Exporta e importa um backup em arquivo
- Abre, grava e recarrega sem internet, e pode ser instalado como aplicativo
- Sincroniza entre aparelhos para quem entra com o GitHub; sem conta, tudo continua no aparelho

Sem conta, limpar os dados do navegador apaga os lançamentos. Exporte um backup de vez em quando: o arquivo não é criptografado.

## Como rodar

É preciso ter Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

O modo de desenvolvimento não usa o service worker. Para testar sem internet, rode `npm run build` e `npm run preview`.

| Comando | O que faz |
|---|---|
| `npm run typecheck` | Verifica os tipos |
| `npm test` | Roda os testes das regras de negócio |
| `npm run test:banco` | Testa a sincronização com um PostgreSQL local (usa `PGHOST`, `PGUSER` e `PGPASSWORD`) |
| `npm run test:e2e` | Gera o build e testa no Chromium (antes, rode `npx playwright install chromium`) |

### Login e sincronização

O app não oferece login enquanto `supabase.json` estiver vazio. Para ativar em um projeto do Supabase:

1. Rode `supabase/migrations/20261227000000_lancamentos.sql` no SQL Editor.
2. Ative o provedor GitHub e inclua o endereço do app nas URLs de redirecionamento.
3. Preencha `supabase.json` com a URL e a chave publicável. Ela pode ser pública: quem protege os dados é o Row Level Security.

### Medição de desempenho

O site publicado mede carregamento, resposta e estabilidade com o [monitor de Web Vitals](https://github.com/Mauro-Neo/monitor-web-vitals). Nenhum valor, descrição ou dado da conta é enviado, e quem visita não é identificado.

## Como está organizado

- `src/dominio`: regras de negócio em funções puras, sem React nem navegador
- `src/armazenamento`: contrato do repositório e a implementação em IndexedDB
- `src/sincronizacao`: envio e recebimento de mudanças, sem conhecer o banco nem o servidor
- `src/conta`: login com GitHub pelo Supabase, carregado à parte
- `src/ui`: componentes React
- `src/sw.js`: cache dos arquivos para uso offline

O teste offline derruba o servidor de verdade, em vez de simular a falta de rede.

## Decisões

- [Guardar os dados no aparelho, com IndexedDB](./docs/adr/0001-dados-no-aparelho.md)
- [Em conflito, vale a última alteração](./docs/adr/0002-conflitos-entre-aparelhos.md)
- [Build com esbuild e um script próprio](./docs/adr/0003-esbuild-sem-framework-de-build.md)
- [Supabase para login e sincronização](./docs/adr/0004-supabase-na-sincronizacao.md)

## Autor

Mauro Silva: [LinkedIn](https://www.linkedin.com/in/mauro-silva-2a5677184/) | [GitHub](https://github.com/Mauro-Neo)
