import { motion } from 'motion/react'
import { useId } from 'react'
import type { Sexo } from '../lib/types'

/**
 * Personagem paramétrico: a silhueta muda com gordura (0–1), músculo (0–1), sexo e altura.
 * Desenhado em SVG: cada parte é uma linha grossa ou um caminho, com contorno em duas camadas.
 */
export function Personagem({ sexo, gordura, musculo, alturaCm = 175, tom = 'lime', className }: {
  sexo: Sexo; gordura: number; musculo: number; alturaCm?: number; tom?: 'lime' | 'cyan'; className?: string
}) {
  const id = useId().replace(/:/g, '')
  const g = clamp01(gordura)
  const m = clamp01(musculo)
  const f = sexo === 'F'
  const cx = 100
  const SH = 40 + 18 * m + 6 * g - (f ? 7 : 0) // ombros
  const CH = 34 + 13 * m + 13 * g - (f ? 4 : 0) // peito
  const WH = 25 + 3 * m + 30 * g - (f ? 3 : 0) // cintura
  const HH = 31 + 3 * m + 20 * g + (f ? 9 : 0) // quadril
  const AT = 11 + 9 * m + 8 * g - (f ? 2 : 0) // braço
  const LT = 18 + 8 * m + 13 * g + (f ? 2 : 0) // perna
  const NK = 13 + 9 * m + 6 * g - (f ? 3 : 0)
  const abs = clamp01(1 - g * 2.6) * (0.25 + 0.75 * m)
  const peitoral = m * clamp01(1 - g * 1.5)
  const barriga = clamp01((g - 0.35) / 0.65)
  const esc = Math.min(1.08, Math.max(0.92, alturaCm / 175))
  const cor = tom === 'lime' ? '#c8ff4d' : '#5ee7ff'

  const torso = `M ${cx - NK / 2} 72
    Q ${cx - SH + 4} 74 ${cx - SH} 92
    L ${cx - CH} 126
    Q ${cx - WH - 4} 150 ${cx - WH} 178
    Q ${cx - HH} 196 ${cx - HH} 214
    L ${cx + HH} 214
    Q ${cx + HH} 196 ${cx + WH} 178
    Q ${cx + WH + 4} 150 ${cx + CH} 126
    L ${cx + SH} 92
    Q ${cx + SH - 4} 74 ${cx + NK / 2} 72 Z`

  const ax = SH - AT / 2 + 2
  const braco = (s: 1 | -1) => `M ${cx + s * ax} 96 L ${cx + s * (ax + 5 + 10 * g)} 150 L ${cx + s * (ax + 7 + 14 * g)} 198`
  const lx = LT / 2 + 3 + 6 * g
  const perna = (s: 1 | -1) => `M ${cx + s * lx} 208 L ${cx + s * (lx - 1)} 276 L ${cx + s * (lx - 3 - 2 * g)} 338`

  const partes = (extra: number, stroke: string) => (
    <g stroke={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={braco(-1)} strokeWidth={AT + extra} />
      <path d={braco(1)} strokeWidth={AT + extra} />
      <path d={perna(-1)} strokeWidth={LT + extra} />
      <path d={perna(1)} strokeWidth={LT + extra} />
      <path d={`M ${cx} 60 L ${cx} 78`} strokeWidth={NK + extra} />
    </g>
  )

  return (
    <motion.svg viewBox="0 0 200 360" className={className} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
      <defs>
        <linearGradient id={`b${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="360">
          <stop offset="0" stopColor="#2b2f26" />
          <stop offset="1" stopColor="#1a1c1f" />
        </linearGradient>
        <radialGradient id={`l${id}`} cx="0.5" cy="0.35" r="0.6">
          <stop offset="0" stopColor={cor} stopOpacity="0.18" />
          <stop offset="1" stopColor={cor} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={170} rx={95} ry={170} fill={`url(#l${id})`} />
      <ellipse cx={cx} cy={346} rx={52 + 14 * g} ry={6} fill="#000" opacity={0.45} />
      <g transform={`translate(${cx} 340) scale(1 ${esc}) translate(${-cx} -340)`}>
        {/* contorno */}
        <g opacity={0.9}>
          {partes(3.5, cor)}
          <path d={torso} stroke={cor} strokeWidth={3.5} fill={cor} strokeLinejoin="round" />
          {barriga > 0 && <ellipse cx={cx} cy={182} rx={WH + 2 + 6 * barriga} ry={14 + 20 * barriga} fill={cor} stroke={cor} strokeWidth={3.5} />}
          <ellipse cx={cx} cy={38} rx={21 + 3 * g} ry={25 + 2 * g} fill={cor} stroke={cor} strokeWidth={3.5} />
        </g>
        {/* corpo */}
        {partes(0, `url(#b${id})`)}
        <path d={torso} fill={`url(#b${id})`} />
        {barriga > 0 && <ellipse cx={cx} cy={182} rx={WH + 2 + 6 * barriga} ry={14 + 20 * barriga} fill={`url(#b${id})`} />}
        <ellipse cx={cx} cy={38} rx={21 + 3 * g} ry={25 + 2 * g} fill={`url(#b${id})`} />
        {f && <path d={`M ${cx - 24} 40 Q ${cx - 26} 8 ${cx} 10 Q ${cx + 26} 8 ${cx + 24} 40 Q ${cx + 27} 62 ${cx + 20} 70 L ${cx + 17} 46 Q ${cx} 22 ${cx - 17} 46 L ${cx - 20} 70 Q ${cx - 27} 62 ${cx - 24} 40 Z`} fill={cor} opacity={0.35} />}
        {/* short */}
        <path d={`M ${cx - HH - 1} 200 L ${cx + HH + 1} 200 L ${cx + HH + 3} 246 L ${cx + 4} 246 L ${cx} 226 L ${cx - 4} 246 L ${cx - HH - 3} 246 Z`} fill={cor} opacity={0.16} />
        {/* detalhes musculares */}
        <g stroke={cor} strokeLinecap="round" fill="none">
          <path d={`M ${cx - CH + 6} 124 Q ${cx - CH / 2} 134 ${cx - 3} 124`} strokeWidth={1.6} opacity={peitoral * 0.8} />
          <path d={`M ${cx + CH - 6} 124 Q ${cx + CH / 2} 134 ${cx + 3} 124`} strokeWidth={1.6} opacity={peitoral * 0.8} />
          <path d={`M ${cx - SH + 3} 96 Q ${cx - SH + 10} 108 ${cx - SH + 6} 116`} strokeWidth={1.4} opacity={m * 0.7} />
          <path d={`M ${cx + SH - 3} 96 Q ${cx + SH - 10} 108 ${cx + SH - 6} 116`} strokeWidth={1.4} opacity={m * 0.7} />
          <g opacity={abs}>
            <path d={`M ${cx} 136 L ${cx} 196`} strokeWidth={1.4} />
            {[146, 160, 174].map((y) => <path key={y} d={`M ${cx - 11} ${y} Q ${cx - 5} ${y + 2} ${cx} ${y} Q ${cx + 5} ${y + 2} ${cx + 11} ${y}`} strokeWidth={1.3} />)}
          </g>
          {barriga > 0.2 && <path d={`M ${cx - 6} ${186 + 8 * barriga} Q ${cx} ${190 + 8 * barriga} ${cx + 6} ${186 + 8 * barriga}`} strokeWidth={1.4} opacity={0.6} />}
        </g>
      </g>
    </motion.svg>
  )
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
