import { useId, useMemo } from 'react'
import { frente, lado, type Desenho, type Linha } from '../lib/figura2d'
import { ITEM_MAP, type Item, type Visual } from '../lib/itens'
import type { Sexo } from '../lib/types'

/** Paleta do personagem 2D */
const PELE = '#dba27d'
const PELE_LINHA = '#82543d'
const PELE_ORELHA = '#c88763'
const SOMBRA = '#46281e'
const LUZ = '#fff3e8'
const CABELO = '#242126'
const OLHO = '#211b1b'
const LABIO = '#a95c5c'
const TECIDO = '#191d25'
const TECIDO_COS = '#282d36'
const TENIS = '#252d38'
const ACENTO = { lime: '#c8ff4d', cyan: '#5ee7ff' } as const
const OURO = '#ffc857'

type Vista = 'frente' | 'lado'

/**
 * Personagem 2D em vetor, de frente e de lado, que muda com gordura, músculo, sexo e altura
 * e veste os itens das conquistas. Formas em `lib/figura2d.ts`.
 */
export function Figura2D({ sexo, gordura, musculo, alturaCm = 175, tom = 'lime', visual, vistas = ['frente', 'lado'], className, rotulo }: {
  sexo: Sexo; gordura: number; musculo: number; alturaCm?: number; tom?: 'lime' | 'cyan'; visual?: Visual
  vistas?: Vista[]; className?: string; rotulo?: string
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const chaveVistas = vistas.join(',')
  const desenhos = useMemo(() => (chaveVistas.split(',') as Vista[]).map((v) => ({ v, d: v === 'frente' ? frente(sexo, gordura, musculo) : lado(sexo, gordura, musculo) })), [chaveVistas, sexo, gordura, musculo])
  const esc = Math.min(1.06, Math.max(0.94, alturaCm / 175))
  const itens = useMemo(() => {
    const out: Partial<Record<keyof Visual, Item>> = {}
    for (const [slot, idItem] of Object.entries(visual ?? {})) {
      const it = idItem ? ITEM_MAP.get(idItem) : undefined
      if (it) out[slot as keyof Visual] = it
    }
    return out
  }, [visual])
  const lendario = [itens.top, itens.short, itens.cintura].some((i) => i?.raridade === 'lendario')
  const acento = ACENTO[tom]

  const gap = 6
  let x = 0
  const posicoes = desenhos.map(({ d }) => {
    const ox = x - d.caixa.x
    x += d.caixa.w + gap
    return ox
  })
  const largura = x - gap

  return (
    <svg viewBox={`0 -4 ${largura} 188`} className={className} role="img" aria-label={rotulo ?? 'Personagem 2D de frente e de lado'}>
      {desenhos.map(({ v, d }, i) => (
        <g key={v} transform={`translate(${posicoes[i]} 0) translate(0 180) scale(${esc}) translate(0 -180)`}>
          <VistaFigura d={d} id={`${id}${v}`} sexo={sexo} itens={itens} acento={acento} lendario={lendario} />
        </g>
      ))}
    </svg>
  )
}

function Linhas({ linhas, cor = PELE_LINHA, w = 0.5 }: { linhas: Linha[]; cor?: string; w?: number }) {
  return (
    <g fill="none" stroke={cor} strokeLinecap="round" strokeLinejoin="round">
      {linhas.map((l, i) => l.a > 0.01 && <path key={i} d={l.d} strokeWidth={l.w ?? w} opacity={Math.min(1, l.a)} />)}
    </g>
  )
}

/** Meia-lua de sombra do lado direito e de luz do lado esquerdo de uma forma */
function Volume({ d, id, sombra = 1.5, luz = 1.0, forca = 1 }: { d: string; id: string; sombra?: number; luz?: number; forca?: number }) {
  return (
    <g>
      <mask id={`s${id}`} maskUnits="userSpaceOnUse" x="-60" y="-10" width="120" height="200">
        <path d={d} fill="#fff" />
        <path d={d} fill="#000" transform={`translate(${-sombra} 0.3)`} />
      </mask>
      <mask id={`l${id}`} maskUnits="userSpaceOnUse" x="-60" y="-10" width="120" height="200">
        <path d={d} fill="#fff" />
        <path d={d} fill="#000" transform={`translate(${luz} 0.4)`} />
      </mask>
      <rect x="-60" y="-10" width="120" height="200" fill={SOMBRA} opacity={0.24 * forca} mask={`url(#s${id})`} />
      <rect x="-60" y="-10" width="120" height="200" fill={LUZ} opacity={0.13 * forca} mask={`url(#l${id})`} />
    </g>
  )
}

function VistaFigura({ d, id, sexo, itens, acento, lendario }: {
  d: Desenho; id: string; sexo: Sexo; itens: Partial<Record<keyof Visual, Item>>; acento: string; lendario: boolean
}) {
  const r = d.roupa
  const top = itens.top
  const sh = itens.short
  const corShort = sh?.cor ?? TECIDO
  const corCos = sh ? sh.cor2 : TECIDO_COS
  const corBarra = sh ? sh.cor2 : acento
  const recorte = `url(#c${id})`
  return (
    <>
      <defs>
        <clipPath id={`c${id}`}><path d={d.corpo} /></clipPath>
        <clipPath id={`h${id}`}><path d={d.cabeca} /><path d={d.cabelo} /></clipPath>
        <clipPath id={`t${id}`}><path d={r.tenis} /></clipPath>
        {d.bracos.map((b, i) => <clipPath key={i} id={`b${id}${i}`}><path d={b} /></clipPath>)}
        {top?.padrao === 2 && (
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top.cor2} />
            <stop offset="1" stopColor={top.cor} />
          </linearGradient>
        )}
        {!top && sexo === 'M' && (
          <linearGradient id={`base${id}`} x1="0" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#33404d" />
            <stop offset="1" stopColor="#151a22" />
          </linearGradient>
        )}
      </defs>

      {/* Chão leve, sem halo atrás da silhueta. */}
      <ellipse cx={d.caixa.x + d.caixa.w / 2} cy={180} rx={d.caixa.w * 0.36} ry={2.4} fill="#000" opacity={0.25} />
      <ellipse cx={d.caixa.x + d.caixa.w / 2} cy={180} rx={d.caixa.w * 0.36} ry={2.4} fill="none" stroke={acento} strokeWidth={0.25} opacity={0.25} />

      {d.cabeloAtras && <path d={d.cabeloAtras} fill={CABELO} />}

      {/* Um halo discreto destaca raridades lendárias sem desenhar contorno neon no corpo. */}
      {lendario && (
        <g fill="none" stroke={OURO} strokeWidth={1.4} strokeLinejoin="round" opacity={0.15}>
          <path d={d.corpo} />
          {d.bracos.map((b, i) => <path key={i} d={b} />)}
          <path d={d.cabeca} />
          <path d={d.cabelo} />
        </g>
      )}
      <g fill="none" stroke="#37251f" strokeWidth={0.45} strokeLinejoin="round" opacity={0.68}>
        <path d={d.corpo} />
        {d.bracos.map((b, i) => <path key={i} d={b} />)}
        <path d={d.cabeca} />
        <path d={d.cabelo} />
      </g>

      {/* Corpo */}
      <path d={d.corpo} fill={PELE} />
      <g clipPath={recorte}>
        <path d={d.sombraQueixo} fill={SOMBRA} opacity={0.22} />
        {d.sombras.map((s, i) => <path key={i} d={s.d} fill={PELE_LINHA} opacity={Math.min(0.9, s.a)} />)}
        <Linhas linhas={d.linhas} />
        {d.umbigo && <ellipse cx={d.umbigo.x} cy={d.umbigo.y} rx={d.umbigo.rx} ry={d.umbigo.ry} fill={PELE_LINHA} opacity={0.75} />}

        {/* Shorts */}
        <path d={r.shorts} fill={corShort} />
        <path d={r.cos} fill={corCos} />
        <Linhas linhas={r.barra} cor={corBarra} />

        {/* Top esportivo (mulher, sem regata) */}
        {sexo === 'F' && !top && r.top && (
          <>
            <path d={r.top} fill="#292431" />
            <path d={r.top} fill="none" stroke={acento} strokeWidth={0.8} opacity={0.9} />
            {r.alcas && <Linhas linhas={r.alcas} cor={TECIDO} />}
            {r.topLinhas && <Linhas linhas={r.topLinhas} cor="#0e1014" />}
            <path d={`M ${r.emblema.x} ${r.emblema.y - 1.35} l 1.1 1.35 -1.1 1.35 -1.1 -1.35 Z`} fill={acento} opacity={0.9} />
          </>
        )}

        {/* Regata esportiva padrão */}
        {!top && sexo === 'M' && (
          <>
            <path d={r.regata} fill={`url(#base${id})`} />
            <Linhas linhas={r.regataBorda} cor="#6a7888" />
            <Emblema {...r.emblema} cor={acento} />
          </>
        )}

        {/* Regata das conquistas */}
        {top && (
          <>
            <path d={r.regata} fill={top.padrao === 2 ? `url(#g${id})` : top.cor} />
            {top.padrao === 1 && <path d={r.faixasLaterais} fill={top.cor2} />}
            {top.padrao === 3 && <Emblema {...r.emblema} cor={top.cor2} />}
            {r.topLinhas && <g opacity={0.35}><Linhas linhas={r.topLinhas} cor="#000" /></g>}
            <Linhas linhas={r.regataBorda} cor={top.cor2} />
          </>
        )}

        {/* Cinturão */}
        {itens.cintura && (
          <>
            <path d={r.cinto} fill={itens.cintura.cor} />
            <rect x={r.fivela.x - r.fivela.w / 2} y={r.fivela.y - r.fivela.h / 2} width={r.fivela.w} height={r.fivela.h} rx={0.6} fill={itens.cintura.cor2} />
          </>
        )}
      </g>
      <Volume d={d.corpo} id={`v${id}`} />

      {/* Tênis */}
      {(
        <>
          <path d={r.tenis} fill={itens.pes?.cor ?? TENIS} />
          <g clipPath={`url(#t${id})`}>
            <path d={r.sola} fill="#d9e1e7" />
            <path d={r.tenis} fill="none" stroke={itens.pes?.cor2 ?? acento} strokeWidth={0.65} opacity={0.85} />
          </g>
          <Volume d={r.tenis} id={`p${id}`} sombra={0.8} luz={0.6} />
        </>
      )}

      {/* Cabeça */}
      {d.orelhas.map((o, i) => <path key={i} d={o} fill={PELE_ORELHA} />)}
      <path d={d.cabeca} fill={PELE} />
      <Volume d={d.cabeca} id={`k${id}`} sombra={1.1} luz={0.8} />
      <path d={d.cabelo} fill={CABELO} />
      {itens.cabeca && <g clipPath={`url(#h${id})`}><path d={r.faixa} fill={itens.cabeca.cor} /></g>}
      {d.olhos.map((o, i) => <circle key={i} cx={o.x} cy={o.y} r={o.r} fill={OLHO} />)}
      <Linhas linhas={d.rosto} cor={PELE_LINHA} />
      {d.boca && <path d={d.boca} fill={LABIO} />}

      {/* Braços */}
      {d.bracos.map((b, i) => (
        <g key={i}>
          <path d={b} fill={PELE} />
          <g clipPath={`url(#b${id}${i})`}>
            <Linhas linhas={d.linhasBraco[i] ?? []} />
            {itens.punhos && r.munhequeiras[i] && <path d={r.munhequeiras[i]} fill={itens.punhos.cor} />}
          </g>
          <Volume d={b} id={`a${id}${i}`} />
        </g>
      ))}
    </>
  )
}

function Emblema({ x, y, s, cor }: { x: number; y: number; s: number; cor: string }) {
  return <path d={`M ${x} ${y - s} L ${x + s * 0.8} ${y} L ${x} ${y + s} L ${x - s * 0.8} ${y} Z`} fill={cor} />
}
