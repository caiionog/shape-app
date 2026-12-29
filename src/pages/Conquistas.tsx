import { Activity, ArrowLeft, Award, CalendarCheck, CalendarDays, ChartColumnIncreasing, Check, Dumbbell, Flag, Flame, Footprints, HeartPulse, Lock, Medal, Route, Salad, Sparkles, Target, Timer, TrendingUp, Trophy, Weight, type LucideIcon } from 'lucide-react'
import type { Tab } from '../App'
import { Bar, Button, Card, SectionTitle, cn, fmt } from '../components/ui'
import { Figura2D } from '../components/Figura2D'
import { personagemDe } from '../components/Corpo'
import { Amostra, BadgeRaridade, equipar } from '../components/Itens'
import { useConquistas, useMetasDoDia } from '../lib/hooks'
import { CATEGORIAS, type Categoria, type Estado } from '../lib/conquistas'
import { ITENS, RARIDADES, SLOTS, type Slot } from '../lib/itens'
import { fmtShort } from '../lib/date'
import type { Profile } from '../lib/types'

const ICONES: Record<string, LucideIcon> = {
  primeiro_treino: Flag, treinos_25: Flame, treinos_100: Medal, semanas_4: CalendarCheck,
  treinos_10: Activity, treinos_250: Trophy, series_1000: ChartColumnIncreasing,
  supino_100: Dumbbell, supino_peso: Weight, agachamento_140: Footprints, terra_180: TrendingUp,
  cargas_10_exercicios: Sparkles, clube_1000: Award, meta_peso: Target,
  dieta_14: Salad, dieta_30: CalendarDays, cardio_10: Timer, cardio_25: Route, cardio_50: HeartPulse,
}

export default function Conquistas({ profile, goTo }: { profile: Profile; goTo: (t: Tab) => void }) {
  const c = useConquistas()
  const metas = useMetasDoDia()
  if (!c) return null
  const par = personagemDe(profile, metas?.peso ?? profile.pesoInicial)
  const porItem = new Map(c.estados.map((e) => [e.conquista.item, e]))
  const obtidas = c.estados.filter((e) => e.obtida).length
  const lendarios = ITENS.filter((i) => i.raridade === 'lendario')
  const lendGanhos = lendarios.filter((i) => c.ganhos.has(i.id)).length

  return (
    <div className="mx-auto max-w-5xl">
      <button onClick={() => goTo('perfil')} className="mb-3 inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} /> Perfil</button>
      <header className="mb-6">
        <p className="text-sm text-zinc-400">{obtidas} de {c.estados.length} conquistas · {lendGanhos} de {lendarios.length} itens lendários</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Conquistas e itens</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber/10 blur-3xl" />
          <SectionTitle>Seu avatar</SectionTitle>
          <Figura2D sexo={profile.sexo} gordura={par.gordura} musculo={par.musculo} alturaCm={profile.alturaCm} visual={c.visual} rotulo="Seu avatar com os itens equipados" className="h-80 w-full sm:h-96" />
          <div className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {(Object.keys(SLOTS) as Slot[]).map((s) => {
              const it = ITENS.find((i) => i.id === c.visual[s])
              return (
                <div key={s} className="rounded-2xl bg-white/[0.04] px-3 py-2">
                  <p className="text-xs text-zinc-500">{SLOTS[s]}</p>
                  <p className={cn('truncate font-medium', !it && 'text-zinc-500')}>{it?.nome ?? 'Nenhum'}</p>
                </div>
              )
            })}
          </div>
        </Card>

        <Card>
          <SectionTitle>Itens</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {ITENS.map((it) => {
              const tem = c.ganhos.has(it.id)
              const usando = c.visual[it.slot] === it.id
              const est = porItem.get(it.id)
              return (
                <div key={it.id} className={cn('flex flex-col gap-2 rounded-2xl border p-3 transition', usando ? 'border-lime/40 bg-lime/[0.06]' : 'border-white/[0.06] bg-white/[0.02]', !tem && 'opacity-80')}>
                  <div className="flex items-center gap-3">
                    <Amostra item={it} className={cn(!tem && 'grayscale-[0.6]')} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-tight">{it.nome}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                        <BadgeRaridade r={it.raridade} />
                        {SLOTS[it.slot]}
                      </div>
                    </div>
                  </div>
                  {tem ? (
                    <Button size="sm" variant={usando ? 'secondary' : 'primary'} onClick={() => equipar(c.visual, it, !usando)}>
                      {usando ? <><Check size={15} /> Equipado</> : 'Equipar'}
                    </Button>
                  ) : est ? (
                    <div className="text-[13px] text-zinc-400">
                      <p className="flex items-center gap-1.5"><Lock size={13} /> {est.conquista.descricao(profile.sexo)}</p>
                      <Bar value={est.progresso} max={1} className="mt-1.5" color={it.raridade === 'lendario' ? 'bg-amber' : 'bg-lime'} />
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <SectionTitle>Conquistas</SectionTitle>
        <div className="grid gap-x-6 gap-y-1 md:grid-cols-2">
          {(Object.keys(CATEGORIAS) as Categoria[]).map((cat) => (
            <div key={cat} className="mb-3">
              <p className="mb-1 text-[13px] font-semibold text-zinc-500">{CATEGORIAS[cat]}</p>
              {c.estados.filter((e) => e.conquista.categoria === cat).map((e) => <LinhaConquista key={e.conquista.id} e={e} profile={profile} />)}
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">
          Recordes de força contam só a barra livre (supino reto com barra, agachamento livre e terra), com pelo menos uma repetição. As metas femininas ficam em cerca de 60–65% das masculinas.
        </p>
      </Card>
    </div>
  )
}

function LinhaConquista({ e, profile }: { e: Estado; profile: Profile }) {
  const it = ITENS.find((i) => i.id === e.conquista.item)!
  const u = e.conquista.unidade
  const val = e.conquista.id === 'meta_peso'
    ? `${fmt(e.atual, 1)} → ${fmt(e.alvo, 1)} kg`
    : `${fmt(Math.min(e.atual, e.alvo), u === 'kg' ? 1 : 0)} de ${fmt(e.alvo)} ${u}`
  const Icone = ICONES[e.conquista.id] ?? Award
  return (
    <div className="flex items-center gap-3 border-b border-white/[0.05] py-2.5 last:border-0">
      <span className={cn('relative grid h-9 w-9 shrink-0 place-items-center rounded-xl', e.obtida ? 'bg-lime/15 text-lime' : 'bg-white/[0.05] text-zinc-500')}>
        <Icone size={17} strokeWidth={1.8} />
        {e.obtida && <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-bg text-lime"><Check size={11} strokeWidth={3} /></span>}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{e.conquista.nome}</span>
          <span className="shrink-0 text-xs text-zinc-500 tabular">{e.obtida && e.data ? fmtShort(e.data) : val}</span>
        </p>
        <p className="truncate text-[13px] text-zinc-400">{e.conquista.descricao(profile.sexo)} <span style={{ color: RARIDADES[it.raridade].cor }}>{it.nome}</span></p>
        {!e.obtida && <Bar value={e.progresso} max={1} className="mt-1.5" color={it.raridade === 'lendario' ? 'bg-amber' : 'bg-lime'} />}
      </div>
    </div>
  )
}
