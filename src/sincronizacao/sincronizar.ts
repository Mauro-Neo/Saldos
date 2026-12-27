import type { Lancamento } from '../dominio/lancamento.ts'

export const LOTE = 500

export interface Resposta {
  revisao: number
  lancamentos: Lancamento[]
}

/** Envia mudanças e devolve o que mudou no servidor desde a revisão informada. */
export type Servidor = (mudancas: Lancamento[], desde: number) => Promise<Resposta>

export interface Fila {
  /** Até `limite` lançamentos ainda não enviados e a última revisão recebida. */
  proximoLote(limite: number): Promise<{ mudancas: Lancamento[]; desde: number }>
  /** Tira da fila o que foi enviado e aplica a resposta, tudo ou nada. */
  concluir(enviados: readonly Lancamento[], resposta: Resposta): Promise<void>
  /**
   * Associa os dados deste aparelho a uma conta. Dados já enviados de outra conta são trocados.
   * Devolve false, sem mudar nada, se a outra conta ainda tiver algo por enviar.
   */
  vincular(usuarioId: string): Promise<boolean>
  /** Apaga os dados do aparelho. Devolve false, sem apagar, se houver algo por enviar. */
  limparSeEnviado(): Promise<boolean>
}

/**
 * Se a rede cair no meio, a fila continua intacta e basta chamar de novo:
 * enviar a mesma mudança duas vezes não tem efeito no servidor.
 */
export async function sincronizar(fila: Fila, servidor: Servidor): Promise<void> {
  let enviados: number
  do {
    const { mudancas, desde } = await fila.proximoLote(LOTE)
    const resposta = await servidor(mudancas, desde)
    await fila.concluir(mudancas, resposta)
    enviados = mudancas.length
  } while (enviados === LOTE)
}
