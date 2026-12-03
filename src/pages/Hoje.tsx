import { useMemo, useState } from 'react'
import { Activity, ArrowRight, BatteryCharging, Flame, Plus, Scale, Timer, Trash2 } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Bar, Button, Card, Item, Ring, SectionTitle, Stagger, cn, fmt } from '../components/ui'
import { CardioSheet, CheckInSheet, WeightSheet } from '../components/sheets'
import { db } from '../lib/db'
import { addDays, fmtLong, saudacao, today } from '../lib/date'
import { CARDIO_MAP, EX_MAP, GROUPS, faixaGrupo, somaMacros } from '../lib/data'
import { useCardio, useCheckins, useDietPlan, useMeals, useMetasDoDia, useWeights, useWorkouts } from '../lib/hooks'
import { planoDaData, progressoDoPlano } from '../lib/planoDia'
import { analiseFadiga, ritmoReal, seriesPorMusculo, statusVolume, OBJETIVOS } from '../lib/science'
import { SPLIT_MAP, proximoDia } from '../lib/splits'
import type { Profile } from '../lib/types'
import { setPendingSplitDay } from '../lib/nav'
import { semanaAtual } from '../lib/periodizacao'

export default function Hoje({ profile, goTo }: { profile: Profile; goTo: (t: Tab) => void }) {
  const metas = useMetasDoDia()
  const meals = useMeals(today())
  const weights = useWeights()
  const workouts = useWorkouts()
  const cardio = useCardio()
  const checkins = useCheckins()
  const planoSalvo = useDietPlan()
  const [sheet, setSheet] = useState<'checkin' | 'peso' | 'cardio' | null>(null)

  const consumido = useMemo(() => somaMacros(meals.flatMap((m) => m.items)), [meals])
  const plano = useMemo(() => progressoDoPlano(planoDaData(planoSalvo, today()), meals), [planoSalvo, meals])
  const fadiga = useMemo(() => analiseFadiga(checkins), [checkins])
  const split = profile.splitId ? SPLIT_MAP.get(profile.splitId) : undefined
  const treinouHoje = workouts.find((w) => w.date === today())
  const proxIdx = split ? proximoDia(split, workouts.filter((w) => w.splitDay).map((w) => w.splitDay!)) : 0
  const prox = split?.dias[proxIdx]
  const cardioHoje = cardio.filter((c) => c.date === today())
  const ritmo = ritmoReal(weights)
  const ultimoPeso = weights[weights.length - 1]
  const per = semanaAtual(profile)

  const volume = useMemo(() => {
    const { series } = seriesPorMusculo(workouts, EX_MAP, addDays(today(), -6))
    const abaixo = GROUPS.filter((g) => statusVolume(series.get(g.id) ?? 0, faixaGrupo(g.id, profile.experiencia)) === 'abaixo')
    return { abaixo, total: [...series.values()].reduce((a, b) => a + b, 0) }
  }, [workouts, profile.experiencia])

  if (!metas) return null
  const restante = metas.kcal - consumido.kcal
  const prontColor = fadiga.prontidao === undefined ? '#5ee7ff' : fadiga.prontidao >= 75 ? '#c8ff4d' : fadiga.prontidao >= 55 ? '#5ee7ff' : fadiga.prontidao >= 35 ? '#ffc857' : '#ff6b8b'

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">{fmtLong(today())} · {OBJETIVOS[profile.objetivo].nome}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{saudacao()}, {profile.nome.split(' ')[0]}</h1>
        </div>
      </header>

      <Stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Prontidão / fadiga */}
        <Item>
          <Card className="h-full">
            <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setSheet('checkin')}>{fadiga.hoje ? 'Editar' : 'Check-in'}</Button>}>
              <span className="flex items-center gap-2"><BatteryCharging size={15} /> Prontidão</span>
            </SectionTitle>
            <div className="flex items-center gap-5">
              <Ring value={fadiga.prontidao ?? 0} max={100} size={108} color={prontColor}>
                {fadiga.prontidao !== undefined ? (
                  <div><p className="text-3xl font-semibold tabular">{fadiga.prontidao}</p><p className="text-[11px] text-zinc-500">de 100</p></div>
                ) : <p className="px-3 text-xs text-zinc-500">sem check-in</p>}
              </Ring>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-snug text-zinc-200">{fadiga.recomendacaoHoje}</p>
                {fadiga.media !== undefined && (
                  <p className="mt-2 text-xs text-zinc-500">Fadiga média 7 dias: <span className="text-zinc-300 tabular">{fmt(fadiga.media, 1)}/10</span></p>
                )}
              </div>
            </div>
          </Card>
        </Item>

        {/* Calorias */}
        <Item>
          <Card className="h-full">
            <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => goTo('dieta')}>Registrar</Button>}>
              <span className="flex items-center gap-2"><Flame size={15} /> Alimentação</span>
            </SectionTitle>
            <div className="flex items-center gap-5">
              <Ring value={consumido.kcal} max={metas.kcal} size={108} color={restante < 0 ? '#ff6b8b' : '#c8ff4d'}>
                <div>
                  <p className="text-2xl font-semibold tabular">{fmt(Math.abs(restante))}</p>
                  <p className="text-[11px] text-zinc-500">{restante >= 0 ? 'kcal restantes' : 'kcal acima'}</p>
                </div>
              </Ring>
              <div className="flex-1 space-y-2.5">
                <MacroLine label="Proteína" v={consumido.p} max={metas.proteina} color="bg-cyan" />
                <MacroLine label="Carboidrato" v={consumido.c} max={metas.carbo} color="bg-lime" />
                <MacroLine label="Gordura" v={consumido.g} max={metas.gordura} color="bg-amber" />
              </div>
            </div>
            {plano && plano.total > 0 && (
              <button className="mt-4 block w-full rounded-2xl bg-white/[0.04] px-4 py-3 text-left transition hover:bg-white/[0.07]" onClick={() => goTo('dieta')}>
                <span className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-zinc-400">Plano de hoje</span>
                  <span className="font-semibold tabular">{plano.feitos} de {plano.total} itens</span>
                </span>
                <Bar value={plano.feitos} max={plano.total} color="bg-lime" />
              </button>
            )}
            {metas.extraCardio > 0 && <p className="mt-3 text-xs text-zinc-500">Inclui +{fmt(metas.extraCardio)} kcal do cardio de hoje.</p>}
          </Card>
        </Item>

        {/* Treino */}
        <Item className="md:col-span-2 xl:col-span-1">
          <Card className="relative h-full overflow-hidden">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-lime/10 blur-3xl" />
            <SectionTitle action={split && <Badge tone="lime">{split.sigla}</Badge>}>
              <span className="flex items-center gap-2"><Activity size={15} /> Treino de hoje</span>
            </SectionTitle>
            {treinouHoje ? (
              <div>
                <p className="flex items-center gap-2 text-xl font-semibold">{treinouHoje.nome} <Badge tone="lime">Concluído</Badge></p>
                <p className="mt-1 text-sm text-zinc-400">{treinouHoje.exercises.length} exercícios · {treinouHoje.exercises.reduce((s, e) => s + e.sets.length, 0)} séries registradas</p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => goTo('treino')}>Ver treino <ArrowRight size={15} /></Button>
              </div>
            ) : prox ? (
              <div>
                <p className="text-xl font-semibold">{prox.nome}</p>
                <p className="text-sm text-zinc-400">{prox.foco}</p>
                <p className="mt-1 text-xs text-zinc-500">Semana {per.numero} de {per.plano.length} · {per.semana.fase} · RIR {per.semana.rir}</p>
                <ul className="mt-3 space-y-1 text-sm text-zinc-300">
                  {prox.exercicios.slice(0, 4).map((e) => (
                    <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{EX_MAP.get(e.id)?.nome}</span><span className="shrink-0 text-zinc-500 tabular">{e.series}×{e.reps}</span></li>
                  ))}
                  {prox.exercicios.length > 4 && <li className="text-zinc-500">+{prox.exercicios.length - 4} exercícios</li>}
                </ul>
                <Button className="mt-4 w-full" onClick={() => { setPendingSplitDay(proxIdx); goTo('treino') }}>
                  Começar treino <ArrowRight size={17} />
                </Button>
              </div>
            ) : (
              <div>
                <p className="text-zinc-300">Escolha uma divisão de treino para receber o treino do dia.</p>
                <Button className="mt-4" onClick={() => goTo('treino')}>Ver divisões</Button>
              </div>
            )}
          </Card>
        </Item>

        {/* Peso */}
        <Item>
          <Card className="h-full">
            <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setSheet('peso')}><Plus size={15} /> Peso</Button>}>
              <span className="flex items-center gap-2"><Scale size={15} /> Peso</span>
            </SectionTitle>
            <p className="text-4xl font-semibold tracking-tight tabular">{fmt(metas.peso, 1)}<span className="ml-1 text-lg text-zinc-500">kg</span></p>
            <p className="mt-1 text-sm text-zinc-400">
              Tendência · última pesagem {ultimoPeso ? `${fmt(ultimoPeso.kg, 1)} kg (${fmtLong(ultimoPeso.date).toLowerCase()})` : '—'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone={ritmo === undefined ? 'zinc' : 'cyan'}>
                Ritmo: {ritmo === undefined ? 'precisa de mais pesagens' : `${ritmo >= 0 ? '+' : ''}${fmt(ritmo, 2)} kg/sem`}
              </Badge>
              <Badge tone="violet">Alvo: {metas.ritmoKgSemana >= 0 ? '+' : ''}{fmt(metas.ritmoKgSemana, 2)} kg/sem</Badge>
            </div>
          </Card>
        </Item>

        {/* Cardio */}
        <Item>
          <Card className="h-full">
            <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setSheet('cardio')}><Plus size={15} /> Cardio</Button>}>
              <span className="flex items-center gap-2"><Timer size={15} /> Cardio e esportes</span>
            </SectionTitle>
            {cardioHoje.length ? (
              <ul className="space-y-2">
                {cardioHoje.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5">
                    <span className="min-w-0"><span className="block truncate font-medium">{CARDIO_MAP.get(c.cardioId)?.nome}</span><span className="text-xs text-zinc-500">{c.minutos} min · +{fmt(c.kcal)} kcal</span></span>
                    <button className="text-zinc-500 hover:text-rose" onClick={() => db.cardio.delete(c.id!)} aria-label="Remover"><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-zinc-400">Nada hoje. Corrida, futebol, jiu-jitsu, bike: registre para somar à sua meta de calorias.</p>}
          </Card>
        </Item>

        {/* Semana */}
        <Item>
          <Card className="h-full cursor-pointer transition hover:bg-white/[0.05]" onClick={() => goTo('evolucao')}>
            <SectionTitle action={<ArrowRight size={16} className="text-zinc-500" />}>Últimos 7 dias</SectionTitle>
            <p className="text-4xl font-semibold tracking-tight tabular">{fmt(volume.total)}<span className="ml-1 text-lg text-zinc-500">séries</span></p>
            {volume.abaixo.length ? (
              <p className="mt-2 text-sm text-zinc-400">Abaixo do volume mínimo: <span className="text-amber">{volume.abaixo.slice(0, 5).map((g) => g.nome).join(', ')}{volume.abaixo.length > 5 ? '…' : ''}</span></p>
            ) : <p className="mt-2 text-sm text-lime">Todos os grupos acima do mínimo. Excelente!</p>}
          </Card>
        </Item>
      </Stagger>

      {metas.alertas.length > 0 && (
        <div className="mt-4 space-y-2">{metas.alertas.map((a) => <p key={a} className={cn('rounded-2xl bg-amber/10 px-4 py-3 text-sm text-amber')}>{a}</p>)}</div>
      )}

      <CheckInSheet open={sheet === 'checkin'} onClose={() => setSheet(null)} />
      <WeightSheet open={sheet === 'peso'} onClose={() => setSheet(null)} last={ultimoPeso?.kg ?? profile.pesoInicial} />
      <CardioSheet open={sheet === 'cardio'} onClose={() => setSheet(null)} peso={metas.peso} />
    </div>
  )
}

function MacroLine({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  const passou = max > 0 && v > max * 1.1
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-400">{label}</span><span className={cn('tabular', passou ? 'text-rose' : 'text-zinc-300')}>{fmt(v)}/{fmt(max)}g</span></div>
      <Bar value={v} max={max} color={passou ? 'bg-rose' : color} />
    </div>
  )
}
