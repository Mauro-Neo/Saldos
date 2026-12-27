import { useEffect, useRef, useState, type FormEvent } from 'react'
import { hoje, mesDe, type Mes } from '../dominio/datas.ts'
import { paraCampo } from '../dominio/dinheiro.ts'
import {
  CATEGORIAS,
  validar,
  type DadosValidos,
  type Erros,
  type Lancamento,
  type Rascunho,
  type Tipo,
} from '../dominio/lancamento.ts'

interface Props {
  mes: Mes
  editando: Lancamento | null
  aoSalvar: (dados: DadosValidos) => Promise<boolean>
  aoCancelar: () => void
}

const ORDEM: (keyof Rascunho)[] = ['valor', 'descricao', 'categoria', 'dia']

function rascunhoInicial(mes: Mes, editando: Lancamento | null, tipo: Tipo = 'despesa'): Rascunho {
  if (editando) return { ...editando, valor: paraCampo(editando.valor) }
  const dia = mesDe(hoje()) === mes ? hoje() : `${mes}-01`
  return { tipo, descricao: '', valor: '', categoria: CATEGORIAS[tipo][0], dia }
}

/** Quem usa deve trocar a `key` ao mudar de mês ou de lançamento, para recomeçar o rascunho. */
export function Formulario({ mes, editando, aoSalvar, aoCancelar }: Props) {
  const [rascunho, setRascunho] = useState(() => rascunhoInicial(mes, editando))
  const [erros, setErros] = useState<Erros>({})
  const [salvando, setSalvando] = useState(false)
  const formulario = useRef<HTMLFormElement>(null)

  const focar = (campo: keyof Rascunho) =>
    formulario.current?.querySelector<HTMLElement>(`#${campo}`)?.focus()

  useEffect(() => {
    if (editando) focar('valor')
  }, [editando])

  const mudar = (parte: Partial<Rascunho>) => setRascunho((atual) => ({ ...atual, ...parte }))

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (salvando) return
    const resultado = validar(rascunho)
    if (!resultado.ok) {
      setErros(resultado.erros)
      const primeiro = ORDEM.find((campo) => resultado.erros[campo])
      if (primeiro) focar(primeiro)
      return
    }
    setErros({})
    setSalvando(true)
    const salvou = await aoSalvar(resultado.dados)
    setSalvando(false)
    if (salvou && !editando) {
      setRascunho({ ...rascunhoInicial(mes, null, rascunho.tipo), dia: rascunho.dia })
      focar('valor')
    }
  }

  const erro = (campo: keyof Rascunho) =>
    erros[campo] && (
      <p className="erro" id={`erro-${campo}`}>
        {erros[campo]}
      </p>
    )
  const acessivel = (campo: keyof Rascunho) => ({
    id: campo,
    'aria-invalid': Boolean(erros[campo]),
    'aria-describedby': erros[campo] ? `erro-${campo}` : undefined,
  })

  return (
    <form ref={formulario} className="formulario" onSubmit={enviar} noValidate>
      <h2>{editando ? 'Editar lançamento' : 'Novo lançamento'}</h2>

      <fieldset className="tipos">
        <legend className="so-leitor">Tipo</legend>
        {(['despesa', 'receita'] as const).map((tipo) => (
          <label key={tipo}>
            <input
              type="radio"
              name="tipo"
              checked={rascunho.tipo === tipo}
              onChange={() => mudar({ tipo, categoria: CATEGORIAS[tipo][0] })}
            />
            <span>{tipo === 'despesa' ? 'Despesa' : 'Receita'}</span>
          </label>
        ))}
      </fieldset>

      <div className="campo campo-valor">
        <label htmlFor="valor">Valor em reais</label>
        <input
          {...acessivel('valor')}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={rascunho.valor}
          onChange={(e) => mudar({ valor: e.target.value })}
        />
        {erro('valor')}
      </div>

      <div className="campo">
        <label htmlFor="descricao">Descrição</label>
        <input
          {...acessivel('descricao')}
          autoComplete="off"
          maxLength={80}
          value={rascunho.descricao}
          onChange={(e) => mudar({ descricao: e.target.value })}
        />
        {erro('descricao')}
      </div>

      <div className="dupla">
        <div className="campo">
          <label htmlFor="categoria">Categoria</label>
          <select
            {...acessivel('categoria')}
            value={rascunho.categoria}
            onChange={(e) => mudar({ categoria: e.target.value })}
          >
            {CATEGORIAS[rascunho.tipo].map((nome) => (
              <option key={nome}>{nome}</option>
            ))}
          </select>
          {erro('categoria')}
        </div>
        <div className="campo">
          <label htmlFor="dia">Data</label>
          <input
            {...acessivel('dia')}
            type="date"
            value={rascunho.dia}
            onChange={(e) => mudar({ dia: e.target.value })}
          />
          {erro('dia')}
        </div>
      </div>

      <div className="acoes">
        <button className="principal" type="submit" disabled={salvando}>
          {editando ? 'Salvar alterações' : 'Adicionar'}
        </button>
        {editando && (
          <button type="button" onClick={aoCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
