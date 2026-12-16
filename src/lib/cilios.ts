import { amostrarPorArco, dist, dot, media, mulberry32, norm, soma, sub, mult } from './geometria'
import type { Ponto } from './tipos'

/**
 * Pálpebra superior, do canto EXTERNO para o INTERNO (índices do MediaPipe).
 */
const OLHOS = {
  direito: {
    superior: [33, 246, 161, 160, 159, 158, 157, 173, 133],
    inferior: [33, 7, 163, 144, 145, 153, 154, 155, 133],
  },
  esquerdo: {
    superior: [263, 466, 388, 387, 386, 385, 384, 398, 362],
    inferior: [263, 249, 390, 373, 374, 380, 381, 382, 362],
  },
} as const

export type EstiloCilios = {
  id: string
  nome: string
  quantidade: number
  /** Comprimento (proporção da largura do olho) em função da posição 0 (canto externo) a 1 (interno). */
  comprimento: (t: number) => number
  /** Inclinação para o canto externo (0 = reto, 1 = bem inclinado). */
  inclinacao: (t: number) => number
  espessura: number
}

export const ESTILOS_CILIOS: EstiloCilios[] = [
  {
    id: 'natural', nome: 'Natural', quantidade: 30,
    comprimento: (t) => 0.1 + 0.05 * Math.sin(t * Math.PI),
    inclinacao: () => 0.15, espessura: 0.9,
  },
  {
    id: 'gatinho', nome: 'Gatinho', quantidade: 34,
    comprimento: (t) => 0.07 + 0.2 * Math.pow(1 - t, 1.6),
    inclinacao: (t) => 0.2 + 0.6 * (1 - t), espessura: 1,
  },
  {
    id: 'boneca', nome: 'Boneca', quantidade: 36,
    comprimento: (t) => 0.08 + 0.17 * Math.sin(t * Math.PI) ** 1.4,
    inclinacao: () => 0.1, espessura: 1,
  },
  {
    id: 'volume', nome: 'Volume', quantidade: 56,
    comprimento: (t) => 0.13 + 0.09 * Math.sin(t * Math.PI) + 0.05 * (1 - t),
    inclinacao: (t) => 0.25 + 0.2 * (1 - t), espessura: 1.1,
  },
]

export const CORES_CILIOS = [
  { nome: 'Preto', valor: '#17110f' },
  { nome: 'Castanho', valor: '#3a2820' },
  { nome: 'Grafite', valor: '#3d3d42' },
]

export function desenharCilios(
  ctx: CanvasRenderingContext2D,
  lm: Ponto[],
  estilo: EstiloCilios,
  cor: string,
  comprimentoSlider: number,
) {
  ;(['direito', 'esquerdo'] as const).forEach((lado, idx) => {
    const { superior, inferior } = OLHOS[lado]
    const lid = superior.map((i) => lm[i])
    const larguraOlho = dist(lm[superior[0]], lm[superior[8]])
    const centro = media(...lid, ...inferior.map((i) => lm[i]))
    const externoDir = norm(sub(lm[superior[0]], lm[superior[8]])) // do canto interno para o externo
    const rnd = mulberry32(55 + idx * 313)

    const amostras = amostrarPorArco(lid, estilo.quantidade)
    ctx.save()
    ctx.strokeStyle = cor
    ctx.lineCap = 'round'
    amostras.forEach(({ p, tang }, i) => {
      const t = i / (amostras.length - 1) // 0 externo -> 1 interno
      let n = norm({ x: tang.y, y: -tang.x })
      if (dot(n, sub(p, centro)) < 0) n = mult(n, -1) // aponta para fora do olho

      const len = larguraOlho * estilo.comprimento(t) * comprimentoSlider * (0.88 + rnd() * 0.24)
      const incl = estilo.inclinacao(t)
      const dir = norm(soma(n, mult(externoDir, incl)))
      const ponta = soma(p, mult(dir, len))
      const controle = soma(soma(p, mult(n, len * 0.62)), mult(externoDir, len * 0.1 * (1 + incl)))

      ctx.lineWidth = Math.max(1.1, larguraOlho * 0.014 * estilo.espessura)
      ctx.globalAlpha = 0.82 + rnd() * 0.16
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.quadraticCurveTo(controle.x, controle.y, ponta.x, ponta.y)
      ctx.stroke()
    })

    // linha fina na raiz dos cílios, deixa o olhar mais definido
    ctx.globalAlpha = 0.55
    ctx.lineWidth = Math.max(1.2, larguraOlho * 0.02)
    ctx.beginPath()
    lid.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)))
    ctx.stroke()
    ctx.restore()
  })
}
