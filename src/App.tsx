import { useEffect, useMemo, useRef, useState } from 'react'
import { clienteAtual } from './clientes'
import { gerarFoto } from './lib/captura'
import { ESTILOS_CILIOS, CORES_CILIOS } from './lib/cilios'
import { renderizar } from './lib/desenho'
import { criarTracker, type Tracker } from './lib/faceTracker'
import { CORES_SOBRANCELHA, ESTILOS_SOBRANCELHA } from './lib/sobrancelhas'
import { ESTADO_INICIAL, type Aba, type Estado, type Ponto } from './lib/tipos'

type Status = 'intro' | 'carregando' | 'pronto' | 'erro'

const PARAMS = new URLSearchParams(window.location.search)
/** Modo de teste sem câmera: ?teste=1 usa /teste/rosto.jpg e /teste/marcos.json */
const MODO_TESTE = PARAMS.get('teste') === '1'

function mensagemDeErro(e: unknown): string {
  const nome = e instanceof DOMException ? e.name : ''
  if (nome === 'NotAllowedError' || nome === 'SecurityError')
    return 'Não conseguimos acessar a câmera. Permita o acesso nas configurações do navegador e tente de novo.'
  if (nome === 'NotFoundError') return 'Nenhuma câmera foi encontrada neste aparelho.'
  if (nome === 'NotReadableError') return 'A câmera está sendo usada por outro aplicativo. Feche-o e tente de novo.'
  return 'Não foi possível iniciar o provador. Verifique sua conexão e tente novamente.'
}

export default function App() {
  const cliente = useMemo(clienteAtual, [])
  const [status, setStatus] = useState<Status>('intro')
  const [erro, setErro] = useState('')
  const [estado, setEstado] = useState<Estado>(ESTADO_INICIAL)
  const [semRosto, setSemRosto] = useState(false)
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const trackerRef = useRef<Tracker | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const imagemTesteRef = useRef<{ img: HTMLImageElement; lm: Ponto[] } | null>(null)
  const estadoRef = useRef(estado)
  estadoRef.current = estado

  const set = (parcial: Partial<Estado>) => setEstado((s) => ({ ...s, ...parcial }))

  const iniciar = async () => {
    setStatus('carregando')
    try {
      if (MODO_TESTE) {
        const img = new Image()
        img.src = '/teste/rosto.jpg'
        await img.decode()
        const lm = (await (await fetch('/teste/marcos.json')).json()) as Ponto[]
        imagemTesteRef.current = { img, lm }
      } else {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sem-camera')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1280 } },
          audio: false,
        })
        streamRef.current = stream
        const video = videoRef.current!
        video.srcObject = stream
        await video.play()
        trackerRef.current = await criarTracker()
      }
      setStatus('pronto')
    } catch (e) {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      setErro(mensagemDeErro(e))
      setStatus('erro')
    }
  }

  // laço de desenho
  useEffect(() => {
    if (status !== 'pronto') return
    let ativo = true
    let raf = 0
    let ultimoSemRosto = false

    const quadro = (agora: number) => {
      if (!ativo) return
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')!
        const teste = imagemTesteRef.current
        const video = videoRef.current
        if (teste) {
          const { img, lm } = teste
          if (canvas.width !== img.naturalWidth) {
            canvas.width = img.naturalWidth
            canvas.height = img.naturalHeight
          }
          renderizar(ctx, img, canvas.width, canvas.height, lm, estadoRef.current)
        } else if (video && trackerRef.current && video.readyState >= 2 && video.videoWidth > 0) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
          }
          const lm = trackerRef.current.detectar(video, agora)
          renderizar(ctx, video, canvas.width, canvas.height, lm, estadoRef.current)
          const sem = lm === null
          if (sem !== ultimoSemRosto) {
            ultimoSemRosto = sem
            setSemRosto(sem)
          }
        }
      }
      raf = requestAnimationFrame(quadro)
    }
    raf = requestAnimationFrame(quadro)
    return () => {
      ativo = false
      cancelAnimationFrame(raf)
    }
  }, [status])

  // limpeza ao sair
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      trackerRef.current?.fechar()
    },
    [],
  )

  const salvar = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const blob = await gerarFoto(canvas, cliente.nome, cliente.cor)
    setFoto({ blob, url: URL.createObjectURL(blob) })
  }

  const fecharFoto = () => {
    if (foto) URL.revokeObjectURL(foto.url)
    setFoto(null)
  }

  const nomeArquivo = `meu-look-${cliente.slug}.jpg`

  const compartilhar = async () => {
    if (!foto) return
    const arquivo = new File([foto.blob], nomeArquivo, { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo], title: cliente.nome })
        return
      } catch {
        /* cancelado */
      }
    }
    baixar()
  }

  const baixar = () => {
    if (!foto) return
    const a = document.createElement('a')
    a.href = foto.url
    a.download = nomeArquivo
    a.click()
  }

  const linkWhatsApp = useMemo(() => {
    const sobr = ESTILOS_SOBRANCELHA.find((e) => e.id === estado.sobrancelhaId)
    const cil = ESTILOS_CILIOS.find((e) => e.id === estado.ciliosId)
    const partes = [
      sobr ? `sobrancelha ${sobr.nome.toLowerCase()}` : '',
      cil ? `cílios ${cil.nome.toLowerCase()}` : '',
    ].filter(Boolean)
    const texto = `Oi! Testei o provador virtual${partes.length ? ` (${partes.join(' e ')})` : ''} e quero agendar um horário.`
    return `https://wa.me/${cliente.whatsapp}?text=${encodeURIComponent(texto)}`
  }, [estado.sobrancelhaId, estado.ciliosId, cliente.whatsapp])

  const estiloCss = { ['--accent' as string]: cliente.cor } as React.CSSProperties

  return (
    <div className="app" style={estiloCss}>
      <video ref={videoRef} className="video-fonte" playsInline muted />

      <header className="topo">
        <span className="marca">{cliente.nome}</span>
        <span className="sub">Provador virtual{cliente.cidade ? ` · ${cliente.cidade}` : ''}</span>
        <a className="topo-btn" href={linkWhatsApp} target="_blank" rel="noreferrer">
          Agendar ↗
        </a>
      </header>

      {status !== 'pronto' && (
        <main className="intro">
          <div className="intro-card">
            <span className="eyebrow">Provador virtual</span>
            <p className="lead">
              <strong>seu olhar, antes de agendar.</strong>
              Teste sobrancelhas e cílios no seu rosto, ao vivo, pela câmera do celular.
            </p>
            {status === 'erro' && <p className="erro">{erro}</p>}
            <button className="btn principal" onClick={iniciar} disabled={status === 'carregando'}>
              {status === 'carregando' ? 'Preparando…' : status === 'erro' ? 'Tentar novamente' : 'Começar'}
            </button>
            <ul className="trust">
              <li>Sem cadastro</li>
              <li>Imagem fica no seu celular</li>
            </ul>
          </div>
          <div className="wordmark" aria-hidden="true">{cliente.nome}</div>
        </main>
      )}

      {status === 'pronto' && (
        <main className="provador">
          <div className="palco">
            <canvas ref={canvasRef} className="tela" />
            {semRosto && <div className="aviso-rosto">Centralize seu rosto na tela, com boa iluminação</div>}
          </div>

          <section className="painel">
            <div className="abas" role="tablist">
              {(['sobrancelha', 'cilios'] as Aba[]).map((a) => (
                <button
                  key={a}
                  role="tab"
                  aria-selected={estado.aba === a}
                  className={estado.aba === a ? 'aba ativa' : 'aba'}
                  onClick={() => set({ aba: a })}
                >
                  {a === 'sobrancelha' ? 'Sobrancelha' : 'Cílios'}
                </button>
              ))}
            </div>

            {estado.aba === 'sobrancelha' ? (
              <>
                <div className="chips">
                  <Chip ativo={estado.sobrancelhaId === 'nenhuma'} onClick={() => set({ sobrancelhaId: 'nenhuma' })}>
                    Sem
                  </Chip>
                  {ESTILOS_SOBRANCELHA.map((e) => (
                    <Chip key={e.id} ativo={estado.sobrancelhaId === e.id} onClick={() => set({ sobrancelhaId: e.id })}>
                      {e.nome}
                    </Chip>
                  ))}
                </div>
                <div className="cores">
                  {CORES_SOBRANCELHA.map((c) => (
                    <button
                      key={c.valor}
                      title={c.nome}
                      aria-label={c.nome}
                      className={estado.corSobrancelha === c.valor ? 'cor ativa' : 'cor'}
                      style={{ background: c.valor }}
                      onClick={() => set({ corSobrancelha: c.valor })}
                    />
                  ))}
                </div>
                <label className="controle">
                  <span>Espessura</span>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.05}
                    value={estado.espessura}
                    onChange={(e) => set({ espessura: Number(e.target.value) })}
                  />
                </label>
                <label className="interruptor">
                  <input
                    type="checkbox"
                    checked={estado.cobrirReal}
                    onChange={(e) => set({ cobrirReal: e.target.checked })}
                  />
                  <span>Esconder minha sobrancelha atual</span>
                </label>
              </>
            ) : (
              <>
                <div className="chips">
                  <Chip ativo={estado.ciliosId === 'nenhum'} onClick={() => set({ ciliosId: 'nenhum' })}>
                    Sem
                  </Chip>
                  {ESTILOS_CILIOS.map((e) => (
                    <Chip key={e.id} ativo={estado.ciliosId === e.id} onClick={() => set({ ciliosId: e.id })}>
                      {e.nome}
                    </Chip>
                  ))}
                </div>
                <div className="cores">
                  {CORES_CILIOS.map((c) => (
                    <button
                      key={c.valor}
                      title={c.nome}
                      aria-label={c.nome}
                      className={estado.corCilios === c.valor ? 'cor ativa' : 'cor'}
                      style={{ background: c.valor }}
                      onClick={() => set({ corCilios: c.valor })}
                    />
                  ))}
                </div>
                <label className="controle">
                  <span>Comprimento</span>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    value={estado.comprimento}
                    onChange={(e) => set({ comprimento: Number(e.target.value) })}
                  />
                </label>
              </>
            )}

            <div className="acoes">
              <button className="btn secundario" onClick={salvar}>
                Salvar meu look
              </button>
              <a className="btn principal" href={linkWhatsApp} target="_blank" rel="noreferrer">
                Quero agendar
              </a>
            </div>
            <p className="nota">
              Simulação ilustrativa. O resultado final depende da avaliação da profissional.
            </p>
          </section>
        </main>
      )}

      {foto && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-card">
            <img src={foto.url} alt="Seu look" />
            <div className="modal-acoes">
              <button className="btn principal" onClick={compartilhar}>
                Compartilhar
              </button>
              <button className="btn secundario" onClick={baixar}>
                Baixar
              </button>
              <button className="btn texto" onClick={fecharFoto}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button className={ativo ? 'chip ativo' : 'chip'} onClick={onClick}>
      {children}
    </button>
  )
}
