import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'

export const cn = (...c: ClassValue[]) => twMerge(clsx(c))

export const fmt = (n: number, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })
export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-white/[0.07] bg-white/[0.035] p-5 shadow-[0_1px_0_0_rgb(255_255_255/0.04)_inset] backdrop-blur-xl',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-3', className)}>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-zinc-400">{children}</h2>
      {action}
    </div>
  )
}

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export function Button({
  variant = 'primary', size = 'md', className, children, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'h-9 px-3.5 text-sm',
        size === 'md' && 'h-11 px-5 text-[15px]',
        size === 'lg' && 'h-14 px-6 text-base',
        variant === 'primary' && 'bg-lime text-zinc-950 shadow-[0_8px_30px_-8px_rgb(200_255_77/0.55)] hover:brightness-105',
        variant === 'secondary' && 'border border-white/10 bg-white/[0.06] text-zinc-100 hover:bg-white/[0.1]',
        variant === 'ghost' && 'text-zinc-300 hover:bg-white/[0.06] hover:text-white',
        variant === 'danger' && 'border border-rose/30 bg-rose/10 text-rose hover:bg-rose/20',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Input({ className, label, suffix, erro, dica, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label?: string; suffix?: string; erro?: string; dica?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{label}</span>}
      <span className="relative block">
        <input
          aria-invalid={!!erro || undefined}
          className={cn(
            'h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-[15px] text-white outline-none transition placeholder:text-zinc-500 focus:border-lime/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-lime/10 tabular',
            suffix && 'pr-14',
            erro && 'border-rose/60 focus:border-rose/70 focus:ring-rose/10',
            className,
          )}
          {...rest}
        />
        {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-zinc-500">{suffix}</span>}
      </span>
      {erro ? <span role="alert" className="mt-1.5 block text-xs text-rose">{erro}</span> : dica ? <span className="mt-1.5 block text-xs text-zinc-500">{dica}</span> : null}
    </label>
  )
}

export function Segmented<T extends string | number>({
  options, value, onChange, className, size = 'md',
}: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('relative flex rounded-2xl border border-white/[0.07] bg-white/[0.03] p-1', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'relative z-10 flex-1 rounded-xl font-medium transition-colors',
              size === 'md' ? 'h-10 px-3 text-sm' : 'h-8 px-2.5 text-[13px]',
              active ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            {active && (
              <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 -z-10 rounded-xl bg-lime" transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} />
            )}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Chip({ active, children, onClick, className }: { active?: boolean; children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition',
        active ? 'border-lime/50 bg-lime/15 text-lime' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Badge({ tone = 'zinc', children, className }: { tone?: 'lime' | 'cyan' | 'amber' | 'rose' | 'violet' | 'zinc'; children: ReactNode; className?: string }) {
  const tones = {
    lime: 'bg-lime/15 text-lime', cyan: 'bg-cyan/15 text-cyan', amber: 'bg-amber/15 text-amber',
    rose: 'bg-rose/15 text-rose', violet: 'bg-violet/15 text-violet', zinc: 'bg-white/[0.07] text-zinc-300',
  }
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold', tones[tone], className)}>{children}</span>
}

export function Ring({ value, max, size = 120, stroke = 10, color = '#c8ff4d', children, track = 'rgb(255 255 255 / 0.07)' }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode; track?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

export function Bar({ value, max, color = 'bg-lime', className }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className={cn('h-2 overflow-hidden rounded-full bg-white/[0.07]', className)}>
      <motion.div className={cn('h-full rounded-full', color)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  )
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            className={cn(
              'relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#121219]/95 shadow-2xl backdrop-blur-2xl sm:rounded-[28px]',
              wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
            )}
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', bounce: 0.12, duration: 0.45 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />
            <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-3 sm:pt-5">
              <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-zinc-400 transition hover:bg-white/10 hover:text-white" aria-label="Fechar">
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-6 pt-2 pb-safe">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

/** Campo numérico com − e +. Respeita min e max: ao digitar fora da faixa, o valor volta para o limite ao sair do campo. */
export function Stepper({ value, onChange, step = 1, min = 0, max = Infinity, suffix, className, label }: {
  value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; suffix?: string; className?: string; label?: string
}) {
  const [txt, setTxt] = useState<string | null>(null)
  const limitar = (v: number) => Math.min(max, Math.max(min, v))
  const mostrar = (v: number) => (Number.isFinite(v) ? String(v).replace('.', ',') : '')
  const ler = (t: string) => parseFloat(t.replace(',', '.'))
  return (
    <div className={cn('flex h-11 items-center rounded-xl border border-white/10 bg-white/[0.04]', className)}>
      <button type="button" aria-label="Diminuir" disabled={value <= min} className="h-full w-7 shrink-0 text-lg text-zinc-400 hover:text-white disabled:opacity-30 sm:w-9" onClick={() => onChange(limitar(+(value - step).toFixed(2)))}>−</button>
      <input
        inputMode="decimal"
        aria-label={label}
        className="w-full min-w-0 bg-transparent text-center text-[15px] font-semibold outline-none tabular"
        value={txt ?? mostrar(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setTxt(e.target.value)
          const v = ler(e.target.value)
          if (Number.isFinite(v) && v >= min && v <= max) onChange(v)
        }}
        onBlur={() => {
          if (txt === null) return
          const v = ler(txt)
          onChange(limitar(Number.isFinite(v) ? v : value))
          setTxt(null)
        }}
      />
      {suffix && <span className="hidden pr-1 text-xs text-zinc-500 min-[400px]:inline">{suffix}</span>}
      <button type="button" aria-label="Aumentar" disabled={value >= max} className="h-full w-7 shrink-0 text-lg text-zinc-400 hover:text-white disabled:opacity-30 sm:w-9" onClick={() => onChange(limitar(+(value + step).toFixed(2)))}>+</button>
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-white/10 px-6 py-10 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.05] text-zinc-400">{icon}</div>
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-zinc-400">{children}</div>}
    </div>
  )
}

export const pageAnim = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const },
}

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }}>
      {children}
    </motion.div>
  )
}
export function Item({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } } }}>
      {children}
    </motion.div>
  )
}
