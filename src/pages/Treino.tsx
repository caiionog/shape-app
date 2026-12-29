import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Copy, Dumbbell, Plus, Sparkles, Timer, Trash2, Trophy } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Button, Card, Empty, Input, Item, SectionTitle, Segmented, Sheet, Stagger, Stepper, cn, fmt } from '../components/ui'
import { CardioSheet, ExercisePicker } from '../components/sheets'
import { db } from '../lib/db'
import { fmtLong, today } from '../lib/date'
import { CARDIO_MAP, EX_MAP } from '../lib/data'
import { useCardio, useCheckins, useMetasDoDia, useWorkouts } from '../lib/hooks'
import { takePendingSplitDay } from '../lib/nav'
import { inicioSemana, semanaAtual, sessaoDup, seriesAjustadas } from '../lib/periodizacao'
import { PeriodizacaoCard } from '../components/Periodizacao'
import { analiseFadiga, epley, nomeMusculo } from '../lib/science'
import { SPLITS, SPLIT_MAP, proximoDia, recomendarSplits, type Split } from '../lib/splits'
import type { CardioEntry, Profile, Workout } from '../lib/types'
import { cargaMaximaExercicio, LIMITES } from '../lib/limites'
import { apagarRascunho, lerRascunho, salvarRascunho } from '../lib/rascunho'

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export default function Treino({ profile }: { profile: Profile; goTo: (t: Tab) => void }) {
  const [view, setView] = useState<'historico' | 'divisoes'>('historico')
  const workouts = useWorkouts()
  const cardio = useCardio()
  const checkins = useCheckins()
  const metas = useMetasDoDia()
  const [editing, setEditing] = useState<Workout | null>(null)
  const [rascunho, setRascunho] = useState(lerRascunho)
  useEffect(() => { if (!editing) setRascunho(lerRascunho()) }, [editing])
  const [cardioOpen, setCardioOpen] = useState(false)
  const split = profile.splitId ? SPLIT_MAP.get(profile.splitId) : undefined
  const fadiga = useMemo(() => analiseFadiga(checkins), [checkins])
  const proxIdx = split ? proximoDia(split, workouts.filter((w) => w.splitDay).map((w) => w.splitDay!)) : 0

  function novoTreino(dayIdx?: number) {
    const day = split && dayIdx !== undefined ? split.dias[dayIdx] : undefined
    const per = semanaAtual(profile)
    const naSemana = workouts.filter((w) => w.date >= inicioSemana()).length
    const dup = per.modelo === 'ondulatoria' && !per.semana.deload ? sessaoDup(naSemana) : undefined
    const rir = per.semana.rir + (dup?.rirExtra ?? 0)
    const anterior = day ? workouts.find((w) => w.splitDay === day.nome) : undefined
    const exercicios = anterior?.exercises.length
      ? anterior.exercises.map((we) => ({
          ...structuredClone(we),
          sets: we.sets.map((s) => ({ ...s })),
        }))
      : day?.exercicios.map((e) => {
          const isolado = EX_MAP.get(e.id)?.tipo === 'isolado'
          // Reps: blocos e DUP mudam a faixa dos compostos; isoladores mantêm a da divisão
          const reps = !isolado && (per.semana.reps || dup?.reps) ? (per.semana.reps ?? dup!.reps) : e.reps
          const n = seriesAjustadas(e.series, per.semana.multSeries, fadiga.prontidao, per.modelo === 'autorregulada')
          const last = ultimaVez(workouts, e.id)
          const base = last?.sets[0] ?? { kg: 0, reps: parseInt(reps) || 10 }
          return { exerciseId: e.id, alvo: `${n}× ${reps} · RIR ${rir}`, sets: Array.from({ length: n }, () => ({ kg: base.kg, reps: parseInt(reps) || base.reps, rir: Math.min(3, rir) })) }
        }) ?? []
    setEditing({
      date: today(),
      nome: day ? (dup ? `${day.nome} · ${dup.nome}` : day.nome) : 'Treino livre',
      splitDay: day?.nome,
      exercises: exercicios,
    })
  }

  useEffect(() => {
    const p = takePendingSplitDay()
    if (p !== undefined) novoTreino(p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Agrupa histórico (treinos + cardio) por data
  const historico = useMemo(() => {
    const map = new Map<string, { workouts: Workout[]; cardio: CardioEntry[] }>()
    for (const w of workouts) { if (!map.has(w.date)) map.set(w.date, { workouts: [], cardio: [] }); map.get(w.date)!.workouts.push(w) }
    for (const c of cardio) { if (!map.has(c.date)) map.set(c.date, { workouts: [], cardio: [] }); map.get(c.date)!.cardio.push(c) }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [workouts, cardio])

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">{split ? `Divisão ativa: ${split.nome}` : 'Nenhuma divisão ativa'}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Treino</h1>
        </div>
        <Segmented value={view} onChange={setView} className="w-full sm:w-80" options={[{ value: 'historico', label: 'Registro' }, { value: 'divisoes', label: 'Divisões' }]} />
      </header>

      <AnimatePresence mode="wait">
        {view === 'historico' ? (
          <motion.div key="h" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
            {rascunho && (
              <Card className="flex flex-wrap items-center justify-between gap-3 border-amber/30 bg-amber/[0.06]">
                <div className="min-w-0">
                  <p className="font-semibold text-amber">Treino não salvo</p>
                  <p className="text-sm text-zinc-300">{rascunho.nome} · {fmtLong(rascunho.date).toLowerCase()} · {rascunho.exercises.reduce((n, e) => n + e.sets.length, 0)} séries</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => { apagarRascunho(); setRascunho(undefined) }}>Descartar</Button>
                  <Button size="sm" onClick={() => setEditing(rascunho)}>Continuar</Button>
                </div>
              </Card>
            )}
            <PeriodizacaoCard profile={profile} fadigaAlta={fadiga.estado === 'alta'} />
            {split && (
              <Card>
                <SectionTitle>Iniciar treino</SectionTitle>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {split.dias.map((d, i) => (
                    <button key={d.nome} onClick={() => novoTreino(i)} className={cn('group rounded-2xl border p-4 text-left transition', i === proxIdx ? 'border-lime/40 bg-lime/[0.07]' : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]')}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{d.nome}</span>
                        {i === proxIdx && <Badge tone="lime">Próximo</Badge>}
                      </div>
                      <p className="mt-0.5 text-sm text-zinc-400">{d.foco} · {d.exercicios.length} exercícios</p>
                      {workouts.find((w) => w.splitDay === d.nome) && <p className="mt-1 text-xs text-zinc-500">Último: {fmtLong(workouts.find((w) => w.splitDay === d.nome)!.date).toLowerCase()} · seus exercícios personalizados serão retomados</p>}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => novoTreino()}><Plus size={15} /> Treino livre</Button>
                  <Button variant="secondary" size="sm" onClick={() => setCardioOpen(true)}><Timer size={15} /> Cardio / esporte</Button>
                </div>
                {fadiga.prontidao !== undefined && fadiga.prontidao < 55 && (
                  <p className="mt-3 rounded-2xl bg-amber/10 px-4 py-3 text-sm text-amber">Sua prontidão hoje é {fadiga.prontidao}/100: o treino já vem com menos séries.</p>
                )}
              </Card>
            )}
            {!split && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setView('divisoes')}><Sparkles size={16} /> Escolher divisão</Button>
                <Button variant="secondary" onClick={() => novoTreino()}><Plus size={16} /> Treino livre</Button>
                <Button variant="secondary" onClick={() => setCardioOpen(true)}><Timer size={16} /> Cardio</Button>
              </div>
            )}

            <div>
              <SectionTitle>Histórico</SectionTitle>
              {historico.length === 0 ? (
                <Empty icon={<Dumbbell size={22} />} title="Nenhum treino ainda">Registre seu primeiro treino para acompanhar volume, frequência e cargas.</Empty>
              ) : (
                <Stagger className="space-y-3">
                  {historico.slice(0, 40).map(([date, d]) => (
                    <Item key={date}>
                      <p className="mb-2 px-1 text-sm font-medium text-zinc-400">{fmtLong(date)}</p>
                      <div className="space-y-2">
                        {d.workouts.map((w) => <WorkoutCard key={w.id} w={w} onClick={() => setEditing(w)} />)}
                        {d.cardio.map((c) => (
                          <Card key={`c${c.id}`} className="flex items-center justify-between gap-3 p-4">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-cyan/15 text-cyan"><Timer size={18} /></div>
                              <div className="min-w-0"><p className="truncate font-semibold">{CARDIO_MAP.get(c.cardioId)?.nome}</p><p className="text-sm text-zinc-400">{c.minutos} min · +{fmt(c.kcal)} kcal</p></div>
                            </div>
                            <button className="text-zinc-500 hover:text-rose" onClick={() => db.cardio.delete(c.id!)} aria-label="Remover"><Trash2 size={16} /></button>
                          </Card>
                        ))}
                      </div>
                    </Item>
                  ))}
                </Stagger>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div key="d" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Divisoes profile={profile} />
          </motion.div>
        )}
      </AnimatePresence>

      <WorkoutEditor w={editing} onClose={() => setEditing(null)} workouts={workouts} />
      <CardioSheet open={cardioOpen} onClose={() => setCardioOpen(false)} peso={metas?.peso ?? profile.pesoInicial} />
    </div>
  )
}

function ultimaVez(workouts: Workout[], exId: string, antesDe?: string) {
  for (const w of workouts) {
    if (antesDe && w.date >= antesDe) continue
    const e = w.exercises.find((x) => x.exerciseId === exId)
    if (e && e.sets.length) return { date: w.date, sets: e.sets }
  }
  return undefined
}

function WorkoutCard({ w, onClick }: { w: Workout; onClick: () => void }) {
  const series = w.exercises.reduce((s, e) => s + e.sets.length, 0)
  const tonelagem = w.exercises.reduce((s, e) => s + e.sets.reduce((a, x) => a + x.kg * x.reps, 0), 0)
  const grupos = [...new Set(w.exercises.flatMap((e) => EX_MAP.get(e.exerciseId)?.primarios ?? []))]
  return (
    <Card className="cursor-pointer p-4 transition hover:bg-white/[0.06]" onClick={onClick}>
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-lime/15 text-lime"><Dumbbell size={18} /></div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{w.nome}</p>
          <p className="text-sm text-zinc-400">{w.exercises.length} exercícios · {series} séries · {fmt(tonelagem / 1000, 1)} t</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">{grupos.map((g) => <Badge key={g}>{nomeMusculo(g)}</Badge>)}</div>
    </Card>
  )
}

function WorkoutEditor({ w, onClose, workouts }: { w: Workout | null; onClose: () => void; workouts: Workout[] }) {
  const [draft, setDraft] = useState<Workout | null>(w)
  const [picker, setPicker] = useState(false)
  useEffect(() => setDraft(w ? structuredClone(w) : null), [w])
  // Guarda o que mudou como rascunho, para não perder se o app fechar antes de salvar
  useEffect(() => {
    if (draft && w && JSON.stringify(draft) !== JSON.stringify(w)) salvarRascunho(draft)
  }, [draft, w])
  if (!draft) return <Sheet open={false} onClose={onClose}>{null}</Sheet>
  const split = (i: number, fn: (e: Workout['exercises'][number]) => void) => {
    const d = structuredClone(draft); fn(d.exercises[i]); setDraft(d)
  }
  const save = async () => {
    const clean = { ...draft, exercises: draft.exercises.filter((e) => e.sets.length) }
    if (clean.id) await db.workouts.put(clean)
    else await db.workouts.add(clean)
    apagarRascunho()
    onClose()
  }
  return (
    <Sheet open={!!w} onClose={onClose} wide title={draft.id ? 'Editar treino' : 'Registrar treino'}>
      <div className="space-y-4">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Input value={draft.nome} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} placeholder="Nome do treino" />
          <Input type="date" value={draft.date} max={today()} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="w-40" />
        </div>
        {draft.exercises.length === 0 && <Empty icon={<Dumbbell size={20} />} title="Adicione exercícios">Busque por nome ou grupo muscular.</Empty>}
        {draft.exercises.map((we, i) => {
          const ex = EX_MAP.get(we.exerciseId)
          const last = ultimaVez(workouts, we.exerciseId, draft.date)
          const best = Math.max(0, ...we.sets.map((s) => epley(s.kg, s.reps)))
          return (
            <div key={i} className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{ex?.nome ?? we.exerciseId}</p>
                  <p className="text-xs text-zinc-500">
                    {ex?.primarios.map(nomeMusculo).join(', ')}
                    {last && <> · Última vez: {last.sets.length}× {fmt(last.sets[0].kg, 1)}kg × {last.sets[0].reps}</>}
                  </p>
                  {we.alvo && <p className="mt-1 text-xs font-medium text-lime">Alvo: {we.alvo}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {best > 0 && <Badge tone="violet"><Trophy size={11} /> 1RM≈{fmt(best)}kg</Badge>}
                  <button className="grid h-8 w-8 place-items-center rounded-full text-zinc-500 hover:bg-white/5 hover:text-rose" onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter((_, j) => j !== i) })} aria-label="Remover exercício"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="grid grid-cols-[16px_minmax(0,1fr)_minmax(0,1fr)_auto_18px] items-center gap-1.5 px-1 sm:grid-cols-[24px_1fr_1fr_auto_28px] sm:gap-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  <span>#</span><span>Carga</span><span>Reps</span><span className="w-[96px] text-center sm:w-[124px]">RIR</span><span />
                </div>
                {we.sets.map((s, j) => (
                  <motion.div key={j} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-[16px_minmax(0,1fr)_minmax(0,1fr)_auto_18px] items-center gap-1.5 sm:grid-cols-[24px_1fr_1fr_auto_28px] sm:gap-2">
                    <span className="text-center text-xs font-semibold text-zinc-500 sm:text-sm">{j + 1}</span>
                    <Stepper value={s.kg} step={2.5} min={LIMITES.cargaKg.min} max={cargaMaximaExercicio(we.exerciseId)} onChange={(v) => split(i, (e) => { e.sets[j].kg = v })} suffix="kg" label={`Carga da série ${j + 1}`} />
                    <Stepper value={s.reps} step={1} min={LIMITES.reps.min} max={LIMITES.reps.max} onChange={(v) => split(i, (e) => { e.sets[j].reps = Math.round(v) })} label={`Repetições da série ${j + 1}`} />
                    <div className="flex w-[96px] gap-0.5 sm:w-[124px] sm:gap-1">
                      {[0, 1, 2, 3].map((r) => (
                        <button key={r} onClick={() => split(i, (e) => { e.sets[j].rir = r })} className={cn('h-11 flex-1 rounded-lg text-[13px] font-semibold transition sm:rounded-xl sm:text-sm', s.rir === r ? 'bg-lime text-zinc-950' : 'bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08]')}>
                          {r === 3 ? '3+' : r}
                        </button>
                      ))}
                    </div>
                    <button className="text-zinc-600 hover:text-rose" onClick={() => split(i, (e) => { e.sets.splice(j, 1) })} aria-label="Remover série"><Trash2 size={14} /></button>
                  </motion.div>
                ))}
              </div>
              <button className="mt-3 flex items-center gap-1.5 text-sm font-medium text-lime" onClick={() => split(i, (e) => { const l = e.sets[e.sets.length - 1]; e.sets.push(l ? { ...l } : { kg: 0, reps: 10, rir: 2 }) })}>
                <Copy size={14} /> Adicionar série
              </button>
            </div>
          )
        })}
        <p className="text-xs text-zinc-500">RIR = repetições que ainda sobravam no tanque. Para hipertrofia, mire 0–3 (Robinson et al., 2024).</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setPicker(true)}><Plus size={16} /> Exercício</Button>
          <Button variant="secondary" onClick={() => { salvarRascunho(draft); onClose() }}><Copy size={16} /> Salvar rascunho</Button>
          <Button className="col-span-2" onClick={save} disabled={!draft.exercises.length}><Check size={16} /> Finalizar treino</Button>
        </div>
        {draft.id && (
          <Button variant="danger" size="sm" className="w-full" onClick={async () => { await db.workouts.delete(draft.id!); apagarRascunho(); onClose() }}><Trash2 size={14} /> Excluir treino</Button>
        )}
      </div>
      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={(id) => {
        const last = ultimaVez(workouts, id)
        const base = last?.sets[0] ?? { kg: 0, reps: 10 }
        setDraft({ ...draft, exercises: [...draft.exercises, { exerciseId: id, sets: [0, 1, 2].map(() => ({ kg: base.kg, reps: base.reps, rir: 2 })) }] })
      }} />
    </Sheet>
  )
}

function Divisoes({ profile }: { profile: Profile }) {
  const [dias, setDias] = useState(profile.diasTreino)
  const recs = useMemo(() => recomendarSplits(dias, profile.experiencia, profile.sexo), [dias, profile.experiencia, profile.sexo])
  const [open, setOpen] = useState<string | undefined>(profile.splitId)
  const ativar = (s: Split) => db.profile.update('me', { splitId: s.id, diasTreino: dias })
  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm text-zinc-400">Quantos dias você consegue treinar?</p>
        <Segmented className="mt-3" value={dias} onChange={setDias} options={[2, 3, 4, 5, 6].map((d) => ({ value: d, label: `${d} dias` }))} />
        <p className="mt-3 text-xs text-zinc-500">
          Ordenado por encaixe com seus dias, seu nível e a força da evidência. Regra de ouro: 10–20 séries por músculo por semana, cada músculo 2× na semana, séries a 0–3 repetições da falha.
        </p>
      </Card>
      <div className="space-y-3">
        {recs.map(({ split: s }, i) => {
          const isOpen = open === s.id
          const ativo = profile.splitId === s.id
          const cabe = dias >= s.diasMin && dias <= s.diasMax
          return (
            <Card key={s.id} className={cn('p-0 transition', ativo && 'ring-1 ring-lime/40')}>
              <button className="flex w-full items-center gap-4 p-5 text-left" onClick={() => setOpen(isOpen ? undefined : s.id)}>
                <div className={cn('grid h-12 min-w-12 place-items-center rounded-2xl px-2 text-sm font-bold', ativo ? 'bg-lime text-zinc-950' : 'bg-white/[0.06] text-zinc-200')}>{s.sigla}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{s.nome}</span>
                    {i === 0 && <Badge tone="lime"><Sparkles size={11} /> Recomendado</Badge>}
                    {ativo && <Badge tone="cyan">Ativa</Badge>}
                    {!cabe && <Badge>{s.diasMin === s.diasMax ? `${s.diasMin} dias` : `${s.diasMin}–${s.diasMax} dias`}</Badge>}
                  </div>
                  <p className="mt-0.5 text-sm text-zinc-400">{s.resumo}</p>
                </div>
                <ChevronDown size={18} className={cn('shrink-0 text-zinc-500 transition', isOpen && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
                    <div className="space-y-4 border-t border-white/[0.06] px-5 pb-5 pt-4">
                      <div className="grid gap-2 text-sm sm:grid-cols-3">
                        <Info k="Frequência" v={s.frequencia} />
                        <Info k="Inspiração" v={s.inspiracao} />
                        <Info k="Evidência" v={<Badge tone={s.evidencia === 'alta' ? 'lime' : s.evidencia === 'moderada' ? 'amber' : 'rose'}>{s.evidencia}</Badge>} />
                      </div>
                      <p className="text-sm text-zinc-300">{s.porque}</p>
                      <div className="flex gap-1.5">
                        {s.semana.map((d, j) => (
                          <div key={j} className={cn('flex-1 rounded-xl py-2 text-center text-xs', d >= 0 ? 'bg-lime/10 text-lime' : 'bg-white/[0.03] text-zinc-600')}>
                            <p className="font-medium">{SEMANA[j]}</p>
                            <p className="mt-0.5 font-semibold">{d >= 0 ? String.fromCharCode(65 + d) : '–'}</p>
                          </div>
                        ))}
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        {s.dias.map((d, j) => (
                          <div key={d.nome} className="rounded-2xl bg-white/[0.03] p-4">
                            <p className="font-semibold"><span className="text-lime">{String.fromCharCode(65 + j)}</span> · {d.nome}</p>
                            <ul className="mt-2 space-y-1 text-sm">
                              {d.exercicios.map((e) => (
                                <li key={e.id} className="flex justify-between gap-3 text-zinc-300">
                                  <span className="truncate">{EX_MAP.get(e.id)?.nome}</span>
                                  <span className="shrink-0 text-zinc-500 tabular">{e.series}×{e.reps}{e.obs ? '*' : ''}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                      <Button className="w-full sm:w-auto" disabled={ativo} onClick={() => ativar(s)}>
                        {ativo ? <><Check size={16} /> Divisão ativa</> : 'Usar esta divisão'}
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          )
        })}
      </div>
      <p className="text-center text-xs text-zinc-500">{SPLITS.length} divisões. Relatos de atletas que usaram esteroides servem de inspiração, não de referência de volume.</p>
    </div>
  )
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/[0.03] p-3">
      <p className="text-xs text-zinc-500">{k}</p>
      <div className="mt-0.5 font-medium text-zinc-200">{v}</div>
    </div>
  )
}
