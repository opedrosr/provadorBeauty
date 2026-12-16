export type Ponto = { x: number; y: number }

export type Aba = 'sobrancelha' | 'cilios'

export type Estado = {
  aba: Aba
  sobrancelhaId: string // 'nenhuma' desliga
  corSobrancelha: string
  espessura: number // 0.6 a 1.5
  cobrirReal: boolean
  ciliosId: string // 'nenhum' desliga
  corCilios: string
  comprimento: number // 0.7 a 1.4
}

export const ESTADO_INICIAL: Estado = {
  aba: 'sobrancelha',
  sobrancelhaId: 'arqueada',
  corSobrancelha: '#5b4030',
  espessura: 1,
  cobrirReal: true,
  ciliosId: 'natural',
  corCilios: '#17110f',
  comprimento: 1,
}
