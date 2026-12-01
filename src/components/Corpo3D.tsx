import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Hand, Pause, RotateCw } from 'lucide-react'
import { anatomia } from '../lib/anatomia'
import { blocoRoupa, type Visual } from '../lib/itens'
import { Giro, VISTAS, corLinear, obterMotor, suporta3D, type Cena, type Visualizador } from '../lib/motor3d'
import type { Sexo } from '../lib/types'
import { definirEstiloCorpo } from '../lib/db'
import { useEstiloCorpo } from '../lib/hooks'
import { Figura2D } from './Figura2D'
import { cn } from './ui'

const ACENTO = { lime: '#c8ff4d', cyan: '#5ee7ff' } as const

/** Cria um estado de giro que vive enquanto o componente existir */
export function useGiro(auto = true) {
  const [giro] = useState(() => new Giro(auto))
  useEffect(() => () => giro.parar(), [giro])
  return giro
}

/**
 * Corpo 3D paramétrico. Gira arrastando (mouse ou dedo), com as setas do teclado,
 * pelos botões Frente/Lado/Costas ou sozinho. No estilo 2D (escolhido no perfil) ou sem WebGL2,
 * mostra o personagem 2D de frente e de lado.
 */
export function Corpo3D({ sexo, gordura, musculo, alturaCm = 175, tom = 'lime', giro, className, rotulo, estilo, visual }: {
  sexo: Sexo; gordura: number; musculo: number; alturaCm?: number; tom?: 'lime' | 'cyan'; giro: Giro; className?: string; rotulo?: string; estilo?: CSSProperties
  /** Itens equipados (regata, shorts, cinturão...) */
  visual?: Visual
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const tela = useRef<HTMLCanvasElement>(null)
  const [modo, setModo] = useState<'carregando' | '3d' | '2d'>(() => (suporta3D() ? 'carregando' : '2d'))
  const estiloCorpo = useEstiloCorpo()
  const anat = useMemo(() => anatomia(sexo, gordura, musculo), [sexo, gordura, musculo])
  const chaveVisual = JSON.stringify(visual ?? {})
  const roupa = useMemo(() => blocoRoupa(JSON.parse(chaveVisual) as Visual), [chaveVisual])
  const cena = useRef<Cena>({ anat, escala: 1, acento: corLinear(ACENTO[tom]), roupa })
  const vis = useRef<Visualizador | null>(null)
  const sem3d = modo === '2d' || estiloCorpo === '2d'

  cena.current = { anat, escala: Math.min(1.06, Math.max(0.94, alturaCm / 175)), acento: corLinear(ACENTO[tom]), roupa }

  useEffect(() => {
    if (vis.current) {
      vis.current.sujo = true
      giro.pedirQuadro()
    }
  }, [anat, alturaCm, tom, giro, roupa])

  useEffect(() => {
    if (sem3d) return
    const motor = obterMotor()
    const cv = tela.current
    const box = caixa.current
    if (!motor || !cv || !box) {
      setModo('2d')
      return
    }
    const ctx = cv.getContext('2d')
    if (!ctx) {
      setModo('2d')
      return
    }
    let vivo = true
    let cssW = box.clientWidth
    let cssH = box.clientHeight
    const v: Visualizador = {
      visivel: false,
      sujo: true,
      desenhar(yaw, q) {
        if (cssW < 4 || cssH < 4) return
        const dpr = Math.min(window.devicePixelRatio || 1, 1.6) * q
        const w = Math.max(2, Math.round(cssW * dpr))
        const h = Math.max(2, Math.round(cssH * dpr))
        if (!motor.desenhar(cena.current, yaw, w, h)) return
        if (cv.width !== w || cv.height !== h) {
          cv.width = w
          cv.height = h
        }
        ctx.clearRect(0, 0, w, h)
        ctx.drawImage(motor.canvas, 0, motor.canvas.height - h, w, h, 0, 0, w, h)
      },
    }
    vis.current = v
    let sair = () => {}
    const perda = motor.onPerda(() => vivo && setModo('2d'))
    const ro = new ResizeObserver(() => {
      cssW = box.clientWidth
      cssH = box.clientHeight
      v.sujo = true
      giro.pedirQuadro()
    })
    const io = new IntersectionObserver(([e]) => {
      v.visivel = e.isIntersecting
      if (v.visivel) {
        v.sujo = true
        giro.pedirQuadro()
      }
    })
    motor.pronta().then((ok) => {
      if (!vivo) return
      if (!ok) return setModo('2d')
      setModo('3d')
      sair = giro.registrar(v)
      ro.observe(box)
      io.observe(box)
    })
    return () => {
      vivo = false
      sair()
      perda()
      ro.disconnect()
      io.disconnect()
      vis.current = null
    }
  }, [giro, sem3d])

  if (sem3d) {
    return (
      <div className={cn('flex items-center justify-center', className)} style={estilo}>
        <Figura2D sexo={sexo} gordura={gordura} musculo={musculo} alturaCm={alturaCm} tom={tom} visual={visual} rotulo={`${rotulo ?? 'Personagem'} de frente e de lado`} className="h-full w-full animate-[aparecer_0.4s_ease-out]" />
      </div>
    )
  }

  return (
    <div
      ref={caixa}
      style={estilo}
      role="img"
      tabIndex={0}
      aria-label={`${rotulo ?? 'Personagem'} em 3D. Arraste ou use as setas para girar.`}
      className={cn('relative cursor-grab touch-pan-y select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-lime/50 rounded-3xl', className)}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        giro.agarrar(e.clientX)
      }}
      onPointerMove={(e) => giro.mover(e.clientX)}
      onPointerUp={() => giro.soltar()}
      onPointerCancel={() => giro.soltar()}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); giro.girar(-Math.PI / 8) }
        if (e.key === 'ArrowRight') { e.preventDefault(); giro.girar(Math.PI / 8) }
      }}
    >
      <canvas ref={tela} className={cn('absolute inset-0 h-full w-full transition-opacity duration-500', modo === '3d' ? 'opacity-100' : 'opacity-0')} />
      {modo === 'carregando' && <div className="absolute inset-x-[30%] inset-y-[8%] animate-pulse rounded-full bg-white/[0.04]" />}
    </div>
  )
}

/** Botões de vista e de giro automático, compartilhados por todos os corpos do mesmo giro */
export function ControlesGiro({ giro, className }: { giro: Giro; className?: string }) {
  useSyncExternalStore(giro.inscrever, giro.instantaneo)
  const estiloCorpo = useEstiloCorpo()
  const tem3d = suporta3D()
  const em2d = estiloCorpo === '2d' || !tem3d
  const seletor = tem3d && (
    <div className="inline-flex rounded-full bg-white/[0.05] p-1 ring-1 ring-white/[0.07]" role="group" aria-label="Estilo do corpo">
      {(['3d', '2d'] as const).map((e) => (
        <button key={e} type="button" onClick={() => definirEstiloCorpo(e)} aria-pressed={estiloCorpo === e}
          className={cn('rounded-full px-2.5 py-1.5 text-xs font-semibold transition', estiloCorpo === e ? 'bg-lime/15 text-lime' : 'text-zinc-400 hover:text-zinc-200')}>
          {e.toUpperCase()}
        </button>
      ))}
    </div>
  )
  if (em2d) {
    return (
      <div className={cn('flex flex-col items-center gap-2', className)}>
        {seletor}
        <p className="text-xs text-zinc-500">Frente e lado</p>
      </div>
    )
  }
  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {seletor}
        <div className="inline-flex rounded-full bg-white/[0.05] p-1 ring-1 ring-white/[0.07]" role="group" aria-label="Vista do corpo">
          {VISTAS.map((v) => (
            <button key={v.id} type="button" onClick={() => giro.irPara(v.ang, v.id)} aria-pressed={giro.vista === v.id}
              className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition', giro.vista === v.id ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:text-zinc-200')}>
              {v.nome}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => giro.alternarAuto()} aria-label={giro.auto ? 'Pausar giro automático' : 'Girar automaticamente'} aria-pressed={giro.auto}
          className={cn('grid h-9 w-9 place-items-center rounded-full ring-1 transition', giro.auto ? 'bg-lime/15 text-lime ring-lime/30' : 'bg-white/[0.05] text-zinc-400 ring-white/[0.07] hover:text-zinc-200')}>
          {giro.auto ? <Pause size={14} /> : <RotateCw size={14} />}
        </button>
      </div>
      {!giro.tocado && <p className="flex items-center gap-1.5 text-xs text-zinc-500"><Hand size={12} /> Arraste o corpo para girar</p>}
    </div>
  )
}
