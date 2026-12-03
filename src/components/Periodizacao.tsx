import { useState } from 'react'
import { Check, Layers, RotateCcw } from 'lucide-react'
import { Badge, Button, Card, SectionTitle, Sheet, Stepper, cn } from './ui'
import { db } from '../lib/db'
import { MODELOS, deloadAgora, inicioSemana, modeloPadrao, semanaAtual } from '../lib/periodizacao'
import type { ModeloPeriodizacao, Profile } from '../lib/types'

export function PeriodizacaoCard({ profile, fadigaAlta }: { profile: Profile; fadigaAlta?: boolean }) {
  const s = semanaAtual(profile)
  const [open, setOpen] = useState(false)
  return (
    <Card>
      <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Ajustar</Button>}>
        <span className="flex items-center gap-2"><Layers size={15} /> Periodização</span>
      </SectionTitle>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-xl font-semibold">Semana {s.numero} de {s.plano.length} · {s.semana.fase}</p>
        <p className="text-sm text-zinc-400">{MODELOS[s.modelo].nome}{s.ciclo > 1 ? ` · ciclo ${s.ciclo}` : ''}</p>
      </div>
      <div className="mt-4 flex gap-1.5">
        {s.plano.map((w, i) => (
          <div key={i} className="min-w-0 flex-1">
            <div className={cn('h-2 rounded-full', i < s.idx ? 'bg-lime/40' : i === s.idx ? 'bg-lime' : w.deload ? 'bg-cyan/25' : 'bg-white/[0.08]')} />
            <p className={cn('mt-1.5 truncate text-center text-[11px]', i === s.idx ? 'font-semibold text-zinc-200' : 'text-zinc-500')}>{w.deload ? 'Deload' : `S${i + 1}`}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white/[0.04] p-3"><p className="text-lg font-semibold tabular">{s.semana.rir}</p><p className="text-xs text-zinc-500">RIR alvo</p></div>
        <div className="rounded-2xl bg-white/[0.04] p-3"><p className="text-lg font-semibold tabular">{Math.round(s.semana.multSeries * 100)}%</p><p className="text-xs text-zinc-500">do volume</p></div>
        <div className="rounded-2xl bg-white/[0.04] p-3"><p className="text-lg font-semibold tabular">{s.semana.reps ?? (s.modelo === 'ondulatoria' ? 'varia' : 'da divisão')}</p><p className="text-xs text-zinc-500">repetições</p></div>
      </div>
      <p className="mt-3 text-sm text-zinc-400">{s.semana.nota}</p>
      {fadigaAlta && !s.semana.deload && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber/10 px-4 py-3">
          <p className="text-sm text-amber">Sua fadiga média está alta. Antecipar o deload ajuda a recuperar.</p>
          <Button size="sm" variant="secondary" onClick={() => db.profile.update('me', { periodizacao: deloadAgora(profile) })}>Fazer deload agora</Button>
        </div>
      )}
      <PeriodizacaoSheet open={open} onClose={() => setOpen(false)} profile={profile} />
    </Card>
  )
}

function PeriodizacaoSheet({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: Profile }) {
  const atual = semanaAtual(profile)
  const [modelo, setModelo] = useState<ModeloPeriodizacao>(atual.modelo)
  const [semanas, setSemanas] = useState(atual.semanas)
  const recomendado = modeloPadrao(profile.experiencia)
  return (
    <Sheet open={open} onClose={onClose} title="Periodização">
      <div className="space-y-3">
        {(Object.keys(MODELOS) as ModeloPeriodizacao[]).map((m) => (
          <button key={m} onClick={() => { setModelo(m); setSemanas(MODELOS[m].semanasPadrao) }} className={cn('w-full rounded-2xl border p-4 text-left transition', modelo === m ? 'border-lime/50 bg-lime/[0.08]' : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]')}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{MODELOS[m].nome}</span>
              <Badge>{MODELOS[m].para}</Badge>
              {m === recomendado && <Badge tone="lime">Recomendado</Badge>}
            </div>
            <p className="mt-1 text-sm text-zinc-400">{MODELOS[m].desc}</p>
            <p className="mt-1 text-xs text-zinc-500">{MODELOS[m].evidencia}</p>
          </button>
        ))}
        <div className="flex items-center justify-between gap-4 pt-2">
          <span className="text-sm text-zinc-400">Duração do ciclo (com 1 semana de deload)</span>
          <Stepper value={semanas} min={3} max={10} step={1} onChange={(v) => setSemanas(Math.min(10, Math.max(3, Math.round(v))))} suffix="sem" className="w-36" />
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="secondary" className="flex-1" onClick={async () => { await db.profile.update('me', { periodizacao: { modelo, semanas, inicio: inicioSemana() } }); onClose() }}>
            <RotateCcw size={15} /> Recomeçar ciclo
          </Button>
          <Button className="flex-1" onClick={async () => { await db.profile.update('me', { periodizacao: { modelo, semanas, inicio: atual.inicio } }); onClose() }}>
            <Check size={16} /> Salvar
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
