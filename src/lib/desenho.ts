import { ESTILOS_SOBRANCELHA, desenharSobrancelhas } from './sobrancelhas'
import { ESTILOS_CILIOS, desenharCilios } from './cilios'
import type { Estado, Ponto } from './tipos'

const amostra = document.createElement('canvas')
amostra.width = 8
amostra.height = 8
const actx = amostra.getContext('2d', { willReadFrequently: true })!

let peleCache = '#d9b8a0'
let quadro = 0

/** Cor média da pele entre as sobrancelhas e na testa (atualizada de tempos em tempos). */
function corDaPele(fonte: CanvasImageSource, lm: Ponto[]): string {
  quadro++
  if (quadro % 12 !== 1) return peleCache
  const pontos = [lm[9], lm[151]]
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (const p of pontos) {
    actx.drawImage(fonte, p.x - 4, p.y - 4, 8, 8, 0, 0, 8, 8)
    const d = actx.getImageData(0, 0, 8, 8).data
    for (let i = 0; i < d.length; i += 4) {
      r += d[i]
      g += d[i + 1]
      b += d[i + 2]
      n++
    }
  }
  const nova = [r / n, g / n, b / n]
  const atual = peleCache.match(/\d+/g)?.map(Number)
  const mix = atual && atual.length === 3 ? nova.map((v, i) => atual[i] * 0.6 + v * 0.4) : nova
  peleCache = `rgb(${mix.map(Math.round).join(',')})`
  return peleCache
}

/**
 * Desenha o quadro (espelhado, como um espelho) com as simulações por cima.
 * `lm` está em pixels da imagem de origem.
 */
export function renderizar(
  ctx: CanvasRenderingContext2D,
  fonte: CanvasImageSource,
  largura: number,
  altura: number,
  lm: Ponto[] | null,
  estado: Estado,
) {
  ctx.save()
  ctx.clearRect(0, 0, largura, altura)
  ctx.translate(largura, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(fonte, 0, 0, largura, altura)

  if (lm) {
    const pele = corDaPele(fonte, lm)
    const sobr = ESTILOS_SOBRANCELHA.find((e) => e.id === estado.sobrancelhaId)
    if (sobr && estado.sobrancelhaId !== 'nenhuma') {
      desenharSobrancelhas(ctx, lm, sobr, estado.corSobrancelha, estado.espessura, estado.cobrirReal, pele)
    }
    const cil = ESTILOS_CILIOS.find((e) => e.id === estado.ciliosId)
    if (cil && estado.ciliosId !== 'nenhum') {
      desenharCilios(ctx, lm, cil, estado.corCilios, estado.comprimento)
    }
  }
  ctx.restore()
}
