/** Gera a foto final: imagem do canvas + faixa com o nome da clínica e o aviso de simulação. */
export async function gerarFoto(canvas: HTMLCanvasElement, nome: string, cor: string): Promise<Blob> {
  const w = canvas.width
  const h = canvas.height
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')!
  ctx.drawImage(canvas, 0, 0)

  const faixa = Math.round(h * 0.11)
  const grad = ctx.createLinearGradient(0, h - faixa * 1.6, 0, h)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, 'rgba(0,0,0,0.62)')
  ctx.fillStyle = grad
  ctx.fillRect(0, h - faixa * 1.6, w, faixa * 1.6)

  const tam = Math.max(16, Math.round(w * 0.045))
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.font = `600 ${tam}px Georgia, "Times New Roman", serif`
  ctx.fillText(nome, w * 0.05, h - faixa * 0.55)

  ctx.fillStyle = cor
  ctx.fillRect(w * 0.05, h - faixa * 0.42, w * 0.08, Math.max(2, tam * 0.08))

  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.font = `400 ${Math.round(tam * 0.55)}px system-ui, sans-serif`
  ctx.fillText('Simulação ilustrativa', w * 0.05, h - faixa * 0.16)

  return new Promise((res, rej) =>
    out.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar a imagem'))), 'image/jpeg', 0.92),
  )
}
