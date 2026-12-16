// Copia os arquivos WASM do MediaPipe para public/wasm (o app não depende de CDN em produção).
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const origem = join(raiz, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const destino = join(raiz, 'public', 'wasm')

if (!existsSync(origem)) {
  console.warn('[copiar-wasm] pasta wasm não encontrada, pulando.')
  process.exit(0)
}
mkdirSync(destino, { recursive: true })
cpSync(origem, destino, { recursive: true })
console.log('[copiar-wasm] WASM copiado para public/wasm')
