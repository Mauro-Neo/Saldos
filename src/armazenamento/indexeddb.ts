import type { Lancamento } from '../dominio/lancamento.ts'
import type { Fila } from '../sincronizacao/sincronizar.ts'
import type { Repositorio } from './repositorio.ts'

const VERSAO = 2
const LANCAMENTOS = 'lancamentos'
/** Ids dos lançamentos que o servidor ainda não recebeu. */
const PENDENTES = 'pendentes'
const CONTROLE = 'controle'
const REVISAO = 'revisao'
const USUARIO = 'usuario'
const TODAS = [LANCAMENTOS, PENDENTES, CONTROLE]

function atualizarEstrutura(banco: IDBDatabase, transacao: IDBTransaction, anterior: number) {
  if (anterior < 1) banco.createObjectStore(LANCAMENTOS, { keyPath: 'id' })
  if (anterior < 2) {
    const pendentes = banco.createObjectStore(PENDENTES)
    banco.createObjectStore(CONTROLE)
    // Quem já usava o app sem conta tem tudo por enviar.
    const ids = transacao.objectStore(LANCAMENTOS).getAllKeys()
    ids.onsuccess = () => ids.result.forEach((id) => pendentes.put(true, id))
  }
}

function abrir(nome: string): Promise<IDBDatabase> {
  return new Promise((resolver, rejeitar) => {
    const pedido = indexedDB.open(nome, VERSAO)
    pedido.onupgradeneeded = (evento) => {
      if (pedido.transaction) atualizarEstrutura(pedido.result, pedido.transaction, evento.oldVersion)
    }
    pedido.onerror = () => rejeitar(pedido.error)
    pedido.onsuccess = () => {
      const banco = pedido.result
      // Sem isto, uma aba antiga impediria outra de atualizar a estrutura do banco.
      banco.onversionchange = () => banco.close()
      resolver(banco)
    }
  })
}

const esperar = <T>(pedido: IDBRequest<T>): Promise<T> =>
  new Promise((resolver, rejeitar) => {
    pedido.onsuccess = () => resolver(pedido.result)
    pedido.onerror = () => rejeitar(pedido.error)
  })

const terminar = (transacao: IDBTransaction): Promise<void> =>
  new Promise((resolver, rejeitar) => {
    transacao.oncomplete = () => resolver()
    transacao.onabort = () => rejeitar(transacao.error)
  })

export function criarRepositorio(nome = 'saldo'): Repositorio & Fila {
  let conexao: Promise<IDBDatabase> | undefined

  // Um canal não recebe as próprias mensagens, então só as outras abas são avisadas.
  const canal = new BroadcastChannel(`${nome}-mudou`)
  const avisarOutrasAbas = () => canal.postMessage(null)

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
      return esperar<Lancamento[]>(banco.transaction(LANCAMENTOS).objectStore(LANCAMENTOS).getAll())
    },

    async salvar(lancamentos) {
      const transacao = (await conectar()).transaction([LANCAMENTOS, PENDENTES], 'readwrite')
      for (const lancamento of lancamentos) {
        transacao.objectStore(LANCAMENTOS).put(lancamento)
        transacao.objectStore(PENDENTES).put(true, lancamento.id)
      }
      await terminar(transacao)
      avisarOutrasAbas()
    },

    observar(avisar) {
      canal.addEventListener('message', avisar)
      return () => canal.removeEventListener('message', avisar)
    },

    async proximoLote(limite) {
      const transacao = (await conectar()).transaction(TODAS)
      const lancamentos = transacao.objectStore(LANCAMENTOS)
      const [ids, desde] = await Promise.all([
        esperar(transacao.objectStore(PENDENTES).getAllKeys(null, limite)),
        esperar<number | undefined>(transacao.objectStore(CONTROLE).get(REVISAO)),
      ])
      const mudancas = await Promise.all(ids.map((id) => esperar<Lancamento>(lancamentos.get(id))))
      return { mudancas, desde: desde ?? 0 }
    },

    async concluir(enviados, resposta) {
      const transacao = (await conectar()).transaction(TODAS, 'readwrite')
      const fim = terminar(transacao)
      const lancamentos = transacao.objectStore(LANCAMENTOS)
      const pendentes = transacao.objectStore(PENDENTES)

      for (const enviado of enviados) {
        const pedido = lancamentos.get(enviado.id)
        pedido.onsuccess = () => {
          // Se mudou durante o envio, a versão nova ainda precisa ir.
          const atual = pedido.result as Lancamento
          if (atual.alteradoEm === enviado.alteradoEm) pendentes.delete(enviado.id)
        }
      }

      for (const recebido of resposta.lancamentos) {
        const pendente = pendentes.getKey(recebido.id)
        const local = lancamentos.get(recebido.id)
        local.onsuccess = () => {
          const atual = local.result as Lancamento | undefined
          const localVence =
            pendente.result !== undefined && atual && atual.alteradoEm > recebido.alteradoEm
          if (localVence) return
          lancamentos.put(recebido)
          pendentes.delete(recebido.id)
        }
      }

      const controle = transacao.objectStore(CONTROLE)
      const conhecida = controle.get(REVISAO)
      conhecida.onsuccess = () =>
        controle.put(Math.max((conhecida.result as number | undefined) ?? 0, resposta.revisao), REVISAO)
      await fim
      if (resposta.lancamentos.length > 0) avisarOutrasAbas()
    },

    async vincular(usuarioId) {
      const transacao = (await conectar()).transaction(TODAS, 'readwrite')
      const fim = terminar(transacao)
      const controle = transacao.objectStore(CONTROLE)
      const [dono, porEnviar] = await Promise.all([
        esperar<string | undefined>(controle.get(USUARIO)),
        esperar(transacao.objectStore(PENDENTES).count()),
      ])
      const deOutraConta = dono !== undefined && dono !== usuarioId
      const pode = !deOutraConta || porEnviar === 0
      if (pode) {
        if (deOutraConta) for (const tabela of TODAS) transacao.objectStore(tabela).clear()
        controle.put(usuarioId, USUARIO)
      }
      await fim
      if (pode && deOutraConta) avisarOutrasAbas()
      return pode
    },

    async limparSeEnviado() {
      const transacao = (await conectar()).transaction(TODAS, 'readwrite')
      const fim = terminar(transacao)
      const pode = (await esperar(transacao.objectStore(PENDENTES).count())) === 0
      if (pode) for (const tabela of TODAS) transacao.objectStore(tabela).clear()
      await fim
      if (pode) avisarOutrasAbas()
      return pode
    },
  }
}
