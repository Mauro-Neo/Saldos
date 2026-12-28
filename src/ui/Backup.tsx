import { useRef } from 'react'
import { escreverBackup, lerBackup, mesclarBackup, nomeDoArquivo } from '../dominio/backup.ts'
import { hoje } from '../dominio/datas.ts'
import type { Lancamento } from '../dominio/lancamento.ts'

interface Props {
  lancamentos: Lancamento[]
  aoImportar: (novos: Lancamento[]) => Promise<boolean>
  aoAvisar: (texto: string) => void
}

function baixar(nome: string, conteudo: string) {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = endereco
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 10_000)
}

export function Backup({ lancamentos, aoImportar, aoAvisar }: Props) {
  const seletor = useRef<HTMLInputElement>(null)
  const temAtivos = lancamentos.some((l) => l.excluidoEm === null)

  async function importar(arquivo: File) {
    const backup = lerBackup(await arquivo.text().catch(() => ''))
    if (!backup) {
      aoAvisar('Este arquivo não é um backup válido do Saldo. Nada foi importado.')
      return
    }
    const novos = mesclarBackup(lancamentos, backup, new Date())
    if (novos.length === 0) aoAvisar('Tudo o que está neste backup já está aqui.')
    else await aoImportar(novos)
  }

  return (
    <footer className="backup">
      <h2>Backup</h2>
      <p>O arquivo tem todos os seus lançamentos e não é criptografado. Guarde em um lugar seguro.</p>
      <div className="acoes">
        <button
          type="button"
          disabled={!temAtivos}
          onClick={() => baixar(nomeDoArquivo(hoje()), escreverBackup(lancamentos, new Date()))}
        >
          Exportar backup
        </button>
        <button type="button" onClick={() => seletor.current?.click()}>
          Importar backup
        </button>
      </div>
      <input
        ref={seletor}
        hidden
        type="file"
        accept=".json,application/json"
        aria-label="Arquivo de backup"
        onChange={(evento) => {
          const campo = evento.target
          const arquivo = campo.files?.[0]
          if (arquivo) void importar(arquivo)
          campo.value = '' // permite escolher o mesmo arquivo de novo
        }}
      />
    </footer>
  )
}
