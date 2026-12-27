import type { Servidor } from '../sincronizacao/sincronizar.ts'

export interface Usuario {
  id: string
  nome: string
}

/** O que o app precisa de um serviço de contas. */
export interface Conta {
  /** Avisa agora e a cada mudança; `null` quando ninguém entrou. Devolve como parar de observar. */
  observar(avisar: (usuario: Usuario | null) => void): () => void
  entrar(): Promise<void>
  sair(): Promise<void>
  servidor: Servidor
}
