import type { Lancamento } from '../dominio/lancamento.ts'
import type { Repositorio } from './repositorio.ts'

const VERSAO = 1
const TABELA = 'lancamentos'

function abrir(nome: string): Promise<IDBDatabase> {
  return new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(nome, VERSAO)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABELA, { keyPath: 'id' })
    pedido.onerror = () => rejeitar(pedido.error)
    pedido.onsuccess = () => {
      const banco = pedido.result
      // Sem isto, uma aba antiga impediria outra de atualizar a estrutura do banco.
      banco.onversionchange = () => banco.close()
      resolver(banco)
    }
  })
}

export function criarRepositorio(nome = 'saldo'): Repositorio {
  let conexao: Promise<IDBDatabase> | undefined

  const conectar = () => {
    conexao ??= abrir(nome).catch((erro: unknown) => {
      conexao = undefined // permite tentar de novo
      throw erro
    })
    return conexao
  }

  return {
    async listar() {
      const banco = await conectar()
      return new Promise((resolver, rejeitar) => {
        const pedido = banco.transaction(TABELA).objectStore(TABELA).getAll()
        pedido.onsuccess = () => resolver(pedido.result as Lancamento[])
        pedido.onerror = () => rejeitar(pedido.error)
      })
    },

    async salvar(lancamentos) {
      const banco = await conectar()
      return new Promise((resolver, rejeitar) => {
        const transacao = banco.transaction(TABELA, 'readwrite')
        const tabela = transacao.objectStore(TABELA)
        for (const lancamento of lancamentos) tabela.put(lancamento)
        transacao.oncomplete = () => resolver()
        transacao.onabort = () => rejeitar(transacao.error)
      })
    },
  }
}
