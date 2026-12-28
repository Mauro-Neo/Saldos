import type { Lancamento } from '../dominio/lancamento.ts'

/** O que a interface precisa saber sobre armazenamento. Quem implementa decide onde guardar. */
export interface Repositorio {
  listar(): Promise<Lancamento[]>
  /** Grava todos ou nenhum. */
  salvar(lancamentos: readonly Lancamento[]): Promise<void>
  /** Avisa quando outra aba muda os dados. Devolve como parar de observar. */
  observar(avisar: () => void): () => void
}
