import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import type { Ponto } from './tipos'

const MODELO_LOCAL = '/models/face_landmarker.task'
const MODELO_REMOTO =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

/** Em `npm run dev`, rotas inexistentes devolvem o index.html com status 200, então conferimos o tipo. */
async function modeloLocalExiste(): Promise<boolean> {
  try {
    const r = await fetch(MODELO_LOCAL, { method: 'HEAD' })
    const tipo = r.headers.get('content-type') ?? ''
    return r.ok && !tipo.includes('text/html')
  } catch {
    return false
  }
}

export type Tracker = {
  detectar: (video: HTMLVideoElement, agoraMs: number) => Ponto[] | null
  fechar: () => void
}

export async function criarTracker(): Promise<Tracker> {
  const fileset = await FilesetResolver.forVisionTasks('/wasm')
  const modelo = (await modeloLocalExiste()) ? MODELO_LOCAL : MODELO_REMOTO

  const opcoes = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: modelo, delegate },
    runningMode: 'VIDEO' as const,
    numFaces: 1,
    minFaceDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: false,
  })

  let landmarker: FaceLandmarker
  try {
    landmarker = await FaceLandmarker.createFromOptions(fileset, opcoes('GPU'))
  } catch {
    landmarker = await FaceLandmarker.createFromOptions(fileset, opcoes('CPU'))
  }

  let anterior: Ponto[] | null = null
  let ultimoTempo = -1
  let ultimoVideoTime = -1

  return {
    detectar(video, agoraMs) {
      // só processa quando o vídeo trouxe um quadro novo
      if (video.currentTime === ultimoVideoTime) return anterior
      ultimoVideoTime = video.currentTime
      const t = Math.max(agoraMs, ultimoTempo + 1)
      ultimoTempo = t

      const r = landmarker.detectForVideo(video, t)
      const pts = r.faceLandmarks?.[0]
      if (!pts) {
        anterior = null
        return null
      }
      const w = video.videoWidth
      const h = video.videoHeight
      const atual = pts.map((p) => ({ x: p.x * w, y: p.y * h }))
      // suavização para reduzir o tremor
      if (anterior && anterior.length === atual.length) {
        const a = 0.6
        for (let i = 0; i < atual.length; i++) {
          atual[i] = {
            x: anterior[i].x + (atual[i].x - anterior[i].x) * a,
            y: anterior[i].y + (atual[i].y - anterior[i].y) * a,
          }
        }
      }
      anterior = atual
      return atual
    },
    fechar() {
      landmarker.close()
    },
  }
}
