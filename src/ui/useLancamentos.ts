import { useCallback, useEffect, useState } from 'react'
import type { Repositorio } from '../armazenamento/repositorio.ts'
import type { Lancamento } from '../dominio/lancamento.ts'

export type Estado = 'carregando' | 'pronto' | 'indisponivel'

export function useLancamentos(repositorio: Repositorio) {
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([])
  const [estado, setEstado] = useState<Estado>('carregando')

  useEffect(() => {
    let ativo = true
    repositorio.listar().then(
      (lista) => {
        if (!ativo) return
        setLancamentos(lista)
        setEstado('pronto')
      },
      () => ativo && setEstado('indisponivel'),
    )
    return () => {
      ativo = false
    }
  }, [repositorio])

  /** A tela só muda depois que o banco confirma. Devolve false se não conseguiu gravar. */
  const salvar = useCallback(
    async (novos: readonly Lancamento[]): Promise<boolean> => {
      try {
        await repositorio.salvar(novos)
      } catch {
        return false
      }
      setLancamentos((atuais) => {
        const porId = new Map(atuais.map((l) => [l.id, l]))
        for (const novo of novos) porId.set(novo.id, novo)
        return [...porId.values()]
      })
      return true
    },
    [repositorio],
  )

  return { lancamentos, estado, salvar }
}
