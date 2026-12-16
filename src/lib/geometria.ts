import type { Ponto } from './tipos'

export const dist = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)
export const media = (...p: Ponto[]): Ponto => ({
  x: p.reduce((s, q) => s + q.x, 0) / p.length,
  y: p.reduce((s, q) => s + q.y, 0) / p.length,
})
export const sub = (a: Ponto, b: Ponto): Ponto => ({ x: a.x - b.x, y: a.y - b.y })
export const soma = (a: Ponto, b: Ponto): Ponto => ({ x: a.x + b.x, y: a.y + b.y })
export const mult = (a: Ponto, k: number): Ponto => ({ x: a.x * k, y: a.y * k })
export const norm = (a: Ponto): Ponto => {
  const n = Math.hypot(a.x, a.y) || 1
  return { x: a.x / n, y: a.y / n }
}
export const dot = (a: Ponto, b: Ponto) => a.x * b.x + a.y * b.y
export const perp = (a: Ponto): Ponto => ({ x: a.y, y: -a.x })

/** Gerador pseudoaleatório determinístico (os fios não "tremem" entre quadros). */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Catmull-Rom uniforme: reamostra uma polilinha em n+1 pontos suaves. */
export function interpolar(pts: Ponto[], n: number): Ponto[] {
  const out: Ponto[] = []
  const seg = pts.length - 1
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * seg
    const k = Math.min(Math.floor(f), seg - 1)
    const t = f - k
    const p0 = pts[Math.max(k - 1, 0)]
    const p1 = pts[k]
    const p2 = pts[k + 1]
    const p3 = pts[Math.min(k + 2, pts.length - 1)]
    const t2 = t * t
    const t3 = t2 * t
    const c = (a: number, b: number, cc: number, d: number) =>
      0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3)
    out.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) })
  }
  return out
}

/** Interpola linearmente uma lista de valores (ex.: espessuras) em n+1 amostras. */
export function interpolarValores(v: number[], n: number): number[] {
  const out: number[] = []
  const seg = v.length - 1
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * seg
    const k = Math.min(Math.floor(f), seg - 1)
    const t = f - k
    out.push(v[k] * (1 - t) + v[k + 1] * t)
  }
  return out
}

/** Pontos igualmente espaçados ao longo de uma polilinha (por comprimento de arco). */
export function amostrarPorArco(pts: Ponto[], n: number): { p: Ponto; tang: Ponto }[] {
  const acum = [0]
  for (let i = 1; i < pts.length; i++) acum.push(acum[i - 1] + dist(pts[i], pts[i - 1]))
  const total = acum[acum.length - 1] || 1
  const out: { p: Ponto; tang: Ponto }[] = []
  let j = 0
  for (let i = 0; i < n; i++) {
    const alvo = ((i + 0.5) / n) * total
    while (j < acum.length - 2 && acum[j + 1] < alvo) j++
    const span = acum[j + 1] - acum[j] || 1
    const t = (alvo - acum[j]) / span
    const a = pts[j]
    const b = pts[j + 1]
    out.push({
      p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      tang: norm(sub(b, a)),
    })
  }
  return out
}
