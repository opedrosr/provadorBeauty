import {
  dist, dot, interpolar, interpolarValores, media, mulberry32, norm, perp, soma, sub, mult,
} from './geometria'
import type { Ponto } from './tipos'

/**
 * Índices do MediaPipe Face Landmarker (malha de 478 pontos).
 * Listas na ordem da CAUDA (ponta externa) para a CABEÇA (ponta interna).
 * "Direita"/"esquerda" são do ponto de vista da pessoa.
 */
const SOBRANCELHAS = {
  direita: { cima: [70, 63, 105, 66, 107], baixo: [46, 53, 52, 65, 55] },
  esquerda: { cima: [300, 293, 334, 296, 336], baixo: [276, 283, 282, 295, 285] },
} as const

const TESTA_TOPO = 10
const QUEIXO = 152

export type EstiloSobrancelha = {
  id: string
  nome: string
  real?: boolean // segue a linha da sobrancelha real da pessoa
  pico: number // posição do ponto mais alto (0 = cabeça, 1 = cauda)
  altura: number // altura do arco, em proporção do comprimento
  agudo: number // 0 = arco redondo, 1 = pico angulado
  inclinacao: number // levanta a cauda
  espessura: number // espessura relativa na cabeça
  afinamento: number // quanto afina até a cauda (0..1)
}

export const ESTILOS_SOBRANCELHA: EstiloSobrancelha[] = [
  { id: 'natural', nome: 'Natural', real: true, pico: 0.6, altura: 0, agudo: 0, inclinacao: 0, espessura: 1, afinamento: 0 },
  { id: 'reta', nome: 'Reta', pico: 0.5, altura: 0.02, agudo: 0, inclinacao: 0, espessura: 1.08, afinamento: 0.45 },
  { id: 'suave', nome: 'Curva suave', pico: 0.55, altura: 0.075, agudo: 0, inclinacao: 0.01, espessura: 1, afinamento: 0.55 },
  { id: 'arqueada', nome: 'Arqueada', pico: 0.62, altura: 0.13, agudo: 0.35, inclinacao: 0, espessura: 0.95, afinamento: 0.6 },
  { id: 'angulada', nome: 'Angulada', pico: 0.6, altura: 0.15, agudo: 1, inclinacao: 0, espessura: 0.95, afinamento: 0.6 },
  { id: 'elevada', nome: 'Cauda elevada', pico: 0.7, altura: 0.09, agudo: 0.5, inclinacao: 0.05, espessura: 0.9, afinamento: 0.6 },
  { id: 'fina', nome: 'Fina', pico: 0.62, altura: 0.11, agudo: 0.4, inclinacao: 0, espessura: 0.6, afinamento: 0.65 },
]

export const CORES_SOBRANCELHA = [
  { nome: 'Castanho claro', valor: '#8a6a4f' },
  { nome: 'Castanho', valor: '#5b4030' },
  { nome: 'Castanho escuro', valor: '#3b2a20' },
  { nome: 'Preto', valor: '#1d1a19' },
  { nome: 'Ruivo', valor: '#8a4b2b' },
  { nome: 'Grafite', valor: '#4a4a4d' },
]

type Lado = keyof typeof SOBRANCELHAS
const N = 36

type Faixa = { centro: Ponto[]; larg: number[]; up: Ponto }

function construirFaixa(lm: Ponto[], lado: Lado, estilo: EstiloSobrancelha, espessuraSlider: number): Faixa {
  const { cima, baixo } = SOBRANCELHAS[lado]
  const up = norm(sub(lm[TESTA_TOPO], lm[QUEIXO]))

  const cauda = media(lm[cima[0]], lm[baixo[0]])
  const cabeca = media(lm[cima[4]], lm[baixo[4]])

  if (estilo.real) {
    // do cabeça -> cauda
    const meio = [4, 3, 2, 1, 0].map((i) => media(lm[cima[i]], lm[baixo[i]]))
    const esp = [4, 3, 2, 1, 0].map((i) => dist(lm[cima[i]], lm[baixo[i]]))
    return {
      centro: interpolar(meio, N),
      larg: interpolarValores(esp, N).map((w) => w * espessuraSlider),
      up,
    }
  }

  const u = sub(cauda, cabeca)
  const L = Math.hypot(u.x, u.y)
  let v = norm(perp(u))
  if (dot(v, up) < 0) v = mult(v, -1)

  const centro: Ponto[] = []
  const larg: number[] = []
  const wCabeca = L * 0.19 * estilo.espessura * espessuraSlider
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = estilo.pico
    const s = t < p ? t / p : (1 - t) / (1 - p)
    const suave = s * s * (3 - 2 * s)
    const f = suave * (1 - estilo.agudo) + s * estilo.agudo
    const h = estilo.altura * f + estilo.inclinacao * t
    centro.push(soma(soma(cabeca, mult(u, t)), mult(v, h * L)))
    larg.push(wCabeca * (1 - estilo.afinamento * Math.pow(t, 1.4)))
  }
  return { centro, larg, up }
}

function poligonoFaixa(f: Faixa) {
  const cima: Ponto[] = []
  const baixo: Ponto[] = []
  const normais: Ponto[] = []
  for (let i = 0; i <= N; i++) {
    const a = f.centro[Math.max(i - 1, 0)]
    const b = f.centro[Math.min(i + 1, N)]
    let n = norm(perp(sub(b, a)))
    if (dot(n, f.up) < 0) n = mult(n, -1)
    normais.push(n)
    cima.push(soma(f.centro[i], mult(n, f.larg[i] / 2)))
    baixo.push(soma(f.centro[i], mult(n, -f.larg[i] / 2)))
  }
  return { cima, baixo, normais }
}

function caminho(ctx: CanvasRenderingContext2D, cima: Ponto[], baixo: Ponto[]) {
  ctx.beginPath()
  ctx.moveTo(cima[0].x, cima[0].y)
  for (let i = 1; i < cima.length; i++) ctx.lineTo(cima[i].x, cima[i].y)
  for (let i = baixo.length - 1; i >= 0; i--) ctx.lineTo(baixo[i].x, baixo[i].y)
  ctx.closePath()
}

/** Cobre a sobrancelha real com a cor da pele (bordas suavizadas). */
function cobrirReal(ctx: CanvasRenderingContext2D, lm: Ponto[], lado: Lado, pele: string) {
  const { cima, baixo } = SOBRANCELHAS[lado]
  const pts = [...cima, ...[...baixo].reverse()].map((i) => lm[i])
  const c = media(...pts)
  const L = dist(lm[cima[0]], lm[cima[4]])
  const exp = pts.map((p) => soma(c, mult(sub(p, c), 1.16)))
  ctx.save()
  ctx.fillStyle = pele
  ctx.shadowColor = pele
  ctx.shadowBlur = L * 0.12
  ctx.beginPath()
  ctx.moveTo(exp[0].x, exp[0].y)
  for (let i = 1; i < exp.length; i++) ctx.lineTo(exp[i].x, exp[i].y)
  ctx.closePath()
  ctx.fill()
  ctx.fill()
  ctx.restore()
}

export function desenharSobrancelhas(
  ctx: CanvasRenderingContext2D,
  lm: Ponto[],
  estilo: EstiloSobrancelha,
  cor: string,
  espessura: number,
  cobrir: boolean,
  pele: string,
) {
  (['direita', 'esquerda'] as Lado[]).forEach((lado, idx) => {
    const L = dist(lm[SOBRANCELHAS[lado].cima[0]], lm[SOBRANCELHAS[lado].cima[4]])
    if (cobrir && !estilo.real) cobrirReal(ctx, lm, lado, pele)

    const faixa = construirFaixa(lm, lado, estilo, espessura)
    const { cima, baixo, normais } = poligonoFaixa(faixa)

    // corpo da sobrancelha (multiplicado sobre a pele para parecer pigmento)
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = cor
    ctx.globalAlpha = 0.72
    ctx.shadowColor = cor
    ctx.shadowBlur = L * 0.035
    caminho(ctx, cima, baixo)
    ctx.fill()
    ctx.restore()

    // fios: dão textura e direção de crescimento
    const rnd = mulberry32(101 + idx * 977)
    ctx.save()
    ctx.strokeStyle = cor
    ctx.lineCap = 'round'
    ctx.lineWidth = Math.max(1, L * 0.011)
    const fios = 90
    for (let k = 0; k < fios; k++) {
      const t = 0.02 + rnd() * 0.96
      const i = Math.min(N - 1, Math.floor(t * N))
      const w = faixa.larg[i]
      const r = (rnd() - 0.5) * 0.9
      const base = soma(faixa.centro[i], mult(normais[i], r * w))
      const tang = norm(sub(faixa.centro[i + 1], faixa.centro[i]))
      const ang = (1 - t) * 0.85 - 0.05
      const dir = norm(soma(mult(tang, Math.cos(ang)), mult(normais[i], Math.sin(ang))))
      const len = w * 0.85 + L * 0.05
      ctx.globalAlpha = 0.35 + rnd() * 0.3
      ctx.beginPath()
      ctx.moveTo(base.x, base.y)
      ctx.lineTo(base.x + dir.x * len, base.y + dir.y * len)
      ctx.stroke()
    }
    ctx.restore()
  })
}
