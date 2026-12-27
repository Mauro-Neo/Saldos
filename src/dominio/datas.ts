/** "2026-12-27". Texto, e não Date, para o dia não mudar com o fuso horário. */
export type Dia = string
/** "2026-12" */
export type Mes = string

const dois = (n: number) => String(n).padStart(2, '0')

export function hoje(agora = new Date()): Dia {
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`
}

export const mesDe = (dia: Dia): Mes => dia.slice(0, 7)

export const numeroDoDia = (dia: Dia): number => Number(dia.slice(8))

function partesDoMes(mes: Mes): [ano: number, mes: number] {
  return [Number(mes.slice(0, 4)), Number(mes.slice(5, 7))]
}

export function somarMeses(mes: Mes, quantidade: number): Mes {
  const [ano, numero] = partesDoMes(mes)
  const total = ano * 12 + (numero - 1) + quantidade
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${dois((total % 12) + 1)}`
}

export function diasNoMes(mes: Mes): number {
  const [ano, numero] = partesDoMes(mes)
  return new Date(Date.UTC(ano, numero, 0)).getUTCDate()
}

export function diaValido(dia: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dia)) return false
  const numero = numeroDoDia(dia)
  return numero >= 1 && numero <= diasNoMes(mesDe(dia))
}

export function nomeDoMes(mes: Mes): string {
  const [ano, numero] = partesDoMes(mes)
  const nome = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(ano, numero - 1, 1)),
  )
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`
}

export function nomeDoDia(dia: Dia): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dia}T00:00:00Z`))
}
