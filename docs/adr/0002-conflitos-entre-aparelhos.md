# 0002: Em conflito, vale a última alteração

Situação: proposta

## Contexto

Dois aparelhos podem editar o mesmo lançamento sem internet e sincronizar depois.

## Decisão

Vale o lançamento com o `alteradoEm` mais recente, por inteiro. Em empate, vale o que já está no
servidor. Exclusões são marcadas em `excluidoEm`, para que um aparelho desatualizado não traga de
volta algo excluído.

## Alternativas descartadas

- **Perguntar à pessoa:** não perde nada, mas interrompe por um caso raro em um app de uso individual.
- **Juntar campo a campo:** pode criar um lançamento que ninguém escreveu, como o valor de um aparelho com a descrição do outro.
- **CRDT:** resolve edição simultânea de texto, que não é o caso aqui, e aumenta bastante a complexidade.

## Consequências

- A edição mais antiga é perdida sem aviso.
- Um aparelho com o relógio adiantado ainda pode vencer indevidamente, mas o servidor limita a vantagem a 5 minutos.
- Os registros excluídos ocupam espaço até existir uma limpeza.
