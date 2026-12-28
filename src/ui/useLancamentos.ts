import { useCallback, useEffect, useState } from 'react'
import type { Repositorio } from '../armazenamento/repositorio.ts'
import type { Lancamento } from '../dominio/lancamento.ts'

export type Estado = 'carregando' | 'pronto' | 'indisponivel'

export function useLancamentos(repositorio: Repositorio) {
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [estado, setEstado] = useState<Estado>('carregando')

  const recarregar = useCallback(async () => {
    try {
      setLancamentos(await repositorio.listar())
      setEstado('pronto')
    } catch {
      setEstado('indisponivel')
    }
  }, [repositorio])

  useEffect(() => {
    void recarregar()
    return repositorio.observar(() => void recarregar())
  }, [repositorio, recarregar])

  /** A tela só muda depois que o banco confirma. Devolve false se não conseguiu gravar. */
  const salvar = useCallback(
    async (novos: readonly Lancamento[]): Promise<boolean> => {
      try {
        await repositorio.salvar(novos)
      } catch {
        return false
      }
      await recarregar()
      return true
    },
    [repositorio, recarregar],
  )

  return { lancamentos, estado, salvar, recarregar }
}
