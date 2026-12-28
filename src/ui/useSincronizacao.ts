import { useCallback, useEffect, useRef, useState } from 'react'
import type { Conta, Usuario } from '../conta/conta.ts'
import { sincronizar, type Fila } from '../sincronizacao/sincronizar.ts'

export type Situacao = 'parada' | 'sincronizando' | 'em-dia' | 'sem-internet' | 'falhou' | 'outra-conta'

interface Opcoes {
  conta: Conta | null
  fila: Fila
  /** Chamado quando os dados do aparelho podem ter mudado. */
  aoMudar: () => Promise<void>
}

export function useSincronizacao({ conta, fila, aoMudar }: Opcoes) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [situacao, setSituacao] = useState<Situacao>('parada')
  const usuarioId = usuario?.id
  const andamento = useRef<Promise<boolean> | null>(null)
  const repetir = useRef(false)

  useEffect(() => {
    if (!conta) return
    return conta.observar((novo) =>
      setUsuario((atual) => (atual?.id === novo?.id && atual?.nome === novo?.nome ? atual : novo)),
    )
  }, [conta])

  /** Uma sincronização por vez. Pedidos feitos durante uma viram uma única repetição ao final. */
  const sincronizarAgora = useCallback((): Promise<boolean> => {
    if (!conta || !usuarioId) return Promise.resolve(false)
    if (andamento.current) {
      repetir.current = true
      return andamento.current
    }

    const rodar = async (): Promise<boolean> => {
      setSituacao('sincronizando')
      try {
        do {
          repetir.current = false
          if (!(await fila.vincular(usuarioId))) {
            setSituacao('outra-conta')
            return false
          }
          await sincronizar(fila, conta.servidor)
          await aoMudar()
        } while (repetir.current)
        setSituacao('em-dia')
        return true
      } catch {
        // Nada se perde: o que não foi enviado continua na fila.
        setSituacao(navigator.onLine ? 'falhou' : 'sem-internet')
        return false
      }
    }
    andamento.current = rodar().finally(() => (andamento.current = null))
    return andamento.current
  }, [conta, usuarioId, fila, aoMudar])

  useEffect(() => {
    if (!usuarioId) return
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') void sincronizarAgora()
    }
    void sincronizarAgora()
    addEventListener('online', aoVoltar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      removeEventListener('online', aoVoltar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [usuarioId, sincronizarAgora])

  /**
   * Sai e apaga os dados do aparelho, mas só se o servidor já tiver tudo.
   * Se os dados forem de outra conta, sai sem tocar neles, para a dona poder entrar e enviá-los.
   */
  const sair = useCallback(async (): Promise<boolean> => {
    if (!conta) return false
    try {
      if (situacao !== 'outra-conta') {
        if (!(await sincronizarAgora()) || !(await fila.limparSeEnviado())) return false
      }
      await conta.sair()
    } finally {
      await aoMudar()
    }
    setSituacao('parada')
    return true
  }, [conta, fila, situacao, aoMudar, sincronizarAgora])

  return { usuario, situacao, sincronizarAgora, sair }
}
