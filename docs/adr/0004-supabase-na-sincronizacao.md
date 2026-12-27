# 0004: Supabase para login e sincronização

Situação: aceita

## Contexto

A sincronização precisa de contas, de um banco e de regras que impeçam uma pessoa de ver os dados
de outra. O foco do projeto é o front-end.

## Decisão

Usar o Supabase. Toda a sincronização passa por uma função do PostgreSQL, `sincronizar`, que recebe
as mudanças do aparelho e devolve o que mudou desde a última revisão conhecida, em uma transação.
O isolamento entre contas é feito no banco, com Row Level Security.

## Alternativas descartadas

- **API própria em Node:** mostra mais back-end, mas exige escrever login e manter hospedagem.

## Consequências

- A regra de conflito fica em SQL e é testada com um PostgreSQL de verdade.
- O login depende de um fornecedor. O banco é PostgreSQL comum e pode ser levado para outro lugar.
