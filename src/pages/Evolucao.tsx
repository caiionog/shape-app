import { useMemo, useState } from 'react'
import { Area, Bar as RBar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Cpu, Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Button, Card, Item, SectionTitle, Segmented, Stagger, cn, fmt } from '../components/ui'
import { WeightSheet } from '../components/sheets'
import { db } from '../lib/db'
import { addDays, fmtShort, today } from '../lib/date'
import { EX_MAP, FOOD_MAP, GROUPS, faixaGrupo } from '../lib/data'
import { useCheckins, useMeals, useMetasDoDia, useWeights, useWorkouts } from '../lib/hooks'
import { analiseFadiga, epley, getFormula, getObservado, kcalDoDia, ritmoReal, seriesPorMusculo, statusVolume, tendencia } from '../lib/science'
import type { Profile } from '../lib/types'

// Paleta de gráficos validada para o fundo escuro (validate_palette.js: PASS)
const C = { lime: '#7fae25', blue: '#2f97b8', amber: '#c98a2a', violet: '#8a6ae0', grid: 'rgba(255,255,255,0.06)', axis: '#71717a' }

const tooltipStyle = {
  contentStyle: { background: 'rgba(20,20,28,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, fontSize: 13, boxShadow: '0 10px 30px rgba(0,0,0,.5)' },
  labelStyle: { color: '#a1a1aa', marginBottom: 4 },
  itemStyle: { color: '#f4f4f5', padding: 0 },
  cursor: { stroke: 'rgba(255,255,255,0.2)', strokeWidth: 1 },
}

export default function Evolucao({ profile }: { profile: Profile; goTo: (t: Tab) => void }) {
  const [dias, setDias] = useState(30)
  const weights = useWeights()
  const workouts = useWorkouts()
  const checkins = useCheckins()
  const meals = useMeals()
  const metas = useMetasDoDia()
  const [pesoOpen, setPesoOpen] = useState(false)
  const inicio = addDays(today(), -dias + 1)

  const serie = useMemo(() => tendencia(weights).filter((w) => w.date >= inicio).map((w) => ({ ...w, label: fmtShort(w.date) })), [weights, inicio])
  const ritmo = ritmoReal(weights)
  const fadiga = useMemo(() => analiseFadiga(checkins), [checkins])
  const kcalMap = useMemo(() => kcalDoDia(meals, FOOD_MAP), [meals])
  const getObs = useMemo(() => getObservado(weights, kcalMap), [weights, kcalMap])

  const volume = useMemo(() => {
    const { series, dias: freq } = seriesPorMusculo(workouts, EX_MAP, addDays(today(), -6))
    return GROUPS.map((g) => {
      const [a, b] = faixaGrupo(g.id, profile.experiencia)
      const faixa: [number, number] = [Math.round(a * fadiga.multVolume), Math.round(b * fadiga.multVolume)]
      const s = series.get(g.id) ?? 0
      return { g, s, faixa, status: statusVolume(s, faixa), freq: freq.get(g.id) ?? 0, max: g.series_semanais.maximo_recuperavel }
    })
  }, [workouts, profile.experiencia, fadiga.multVolume])

  const kcalSerie = useMemo(() => {
    const out = []
    for (let i = Math.min(dias, 30) - 1; i >= 0; i--) {
      const d = addDays(today(), -i)
      out.push({ date: d, label: fmtShort(d), kcal: Math.round(kcalMap.get(d) ?? 0) })
    }
    return out
  }, [kcalMap, dias])

  const fadigaSerie = checkins.filter((c) => c.date >= inicio).map((c) => ({ label: fmtShort(c.date), fadiga: c.fadiga }))
  const treinosPeriodo = workouts.filter((w) => w.date >= inicio).length

  const forca = useMemo(() => {
    const m = new Map<string, { first: number; last: number; firstDate: string }>()
    const ordered = [...workouts].filter((w) => w.date >= inicio).sort((a, b) => a.date.localeCompare(b.date))
    for (const w of ordered) for (const e of w.exercises) {
      const best = Math.max(0, ...e.sets.map((s) => epley(s.kg, s.reps)))
      if (!best) continue
      const cur = m.get(e.exerciseId)
      if (!cur) m.set(e.exerciseId, { first: best, last: best, firstDate: w.date })
      else cur.last = best
    }
    return [...m.entries()].filter(([id]) => EX_MAP.get(id)?.tipo === 'composto').sort((a, b) => b[1].last - a[1].last).slice(0, 6)
  }, [workouts, inicio])

  const pesoIni = serie[0]?.tendencia
  const pesoFim = serie[serie.length - 1]?.tendencia
  const delta = pesoIni !== undefined && pesoFim !== undefined ? pesoFim - pesoIni : undefined
  const getForm = metas ? getFormula(profile, metas.peso) : 0

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">{treinosPeriodo} treinos nos últimos {dias} dias</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Evolução</h1>
        </div>
        <Segmented value={dias} onChange={setDias} className="w-full sm:w-80" options={[{ value: 30, label: '30 dias' }, { value: 90, label: '90 dias' }, { value: 365, label: '1 ano' }]} />
      </header>

      <Stagger className="grid gap-4 lg:grid-cols-3">
        {/* Peso */}
        <Item className="lg:col-span-2">
          <Card>
            <SectionTitle action={<Button size="sm" variant="secondary" onClick={() => setPesoOpen(true)}><Plus size={15} /> Peso</Button>}>
              <span className="flex items-center gap-2"><Scale size={15} /> Peso corporal</span>
            </SectionTitle>
            <div className="mb-4 flex flex-wrap items-end gap-x-8 gap-y-3">
              <div>
                <p className="text-4xl font-semibold tracking-tight tabular">{pesoFim !== undefined ? fmt(pesoFim, 1) : '—'}<span className="ml-1 text-lg text-zinc-500">kg</span></p>
                <p className="text-xs text-zinc-500">tendência atual</p>
              </div>
              {delta !== undefined && (
                <div>
                  <p className="flex items-center gap-1 text-xl font-semibold tabular">{delta >= 0 ? <TrendingUp size={18} /> : <TrendingDown size={18} />}{delta >= 0 ? '+' : ''}{fmt(delta, 1)} kg</p>
                  <p className="text-xs text-zinc-500">no período</p>
                </div>
              )}
              <div>
                <p className="text-xl font-semibold tabular">{ritmo === undefined ? '—' : `${ritmo >= 0 ? '+' : ''}${fmt(ritmo, 2)}`}<span className="text-sm text-zinc-500"> kg/sem</span></p>
                <p className="text-xs text-zinc-500">ritmo real (alvo {metas && `${metas.ritmoKgSemana >= 0 ? '+' : ''}${fmt(metas.ritmoKgSemana, 2)}`})</p>
              </div>
            </div>
            {serie.length < 2 ? (
              <p className="rounded-2xl bg-white/[0.03] px-4 py-10 text-center text-sm text-zinc-400">Registre o peso por alguns dias para ver o gráfico.</p>
            ) : (
              <>
                <div className="mb-2 flex gap-4 text-xs text-zinc-400">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: C.blue }} /> Pesagem</span>
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: C.lime }} /> Tendência (média móvel)</span>
                </div>
                <div className="h-64">
                  <ResponsiveContainer>
                    <ComposedChart data={serie} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.lime} stopOpacity={0.25} /><stop offset="1" stopColor={C.lime} stopOpacity={0} /></linearGradient>
                      </defs>
                      <CartesianGrid stroke={C.grid} vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: C.axis, fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={24} />
                      <YAxis domain={['dataMin - 0.5', 'dataMax + 0.5']} tick={{ fill: C.axis, fontSize: 12 }} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => fmt(v, 1)} />
                      <Tooltip {...tooltipStyle} formatter={(v, n) => [`${fmt(Number(v), 1)} kg`, n === 'kg' ? 'Pesagem' : 'Tendência']} />
                      <Area type="monotone" dataKey="tendencia" stroke={C.lime} strokeWidth={2} fill="url(#gw)" dot={false} activeDot={{ r: 5, stroke: '#14141c', strokeWidth: 2 }} />
                      <Line dataKey="kg" stroke="none" isAnimationActive={false} dot={{ r: 4, fill: C.blue, stroke: '#14141c', strokeWidth: 2 }} activeDot={{ r: 6, fill: C.blue, stroke: '#14141c', strokeWidth: 2 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </Card>
        </Item>

        {/* GET adaptativo */}
        <Item>
          <Card className="h-full">
            <SectionTitle><span className="flex items-center gap-2"><Cpu size={15} /> Gasto real (GET adaptativo)</span></SectionTitle>
            <div className="space-y-3 text-sm">
              <Row k="Pela fórmula" v={`${fmt(getForm)} kcal`} />
              <Row k="Observado (peso + diário)" v={getObs ? `${fmt(getObs)} kcal` : 'precisa de dados'} />
              <Row k="Em uso agora" v={metas ? `${fmt(metas.get)} kcal` : '—'} strong />
            </div>
            {getObs ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-zinc-500">Combina 70% do valor atual com 30% do observado, para suavizar erros de registro.</p>
                <Button size="sm" className="w-full" onClick={() => db.profile.update('me', { getAdaptativo: Math.round(0.7 * (metas?.get ?? getForm) + 0.3 * getObs) })}>Ajustar meu GET</Button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-zinc-500">Com 14+ dias de pesagens e 10+ dias de alimentação registrada, o app calcula quanto você realmente gasta e corrige as metas.</p>
            )}
            {profile.getAdaptativo && (
              <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => db.profile.update('me', { getAdaptativo: undefined })}>Voltar a usar a fórmula</Button>
            )}
          </Card>
        </Item>

        {/* Volume por grupo */}
        <Item className="lg:col-span-2">
          <Card>
            <SectionTitle action={<Badge tone={fadiga.estado === 'alta' ? 'rose' : fadiga.estado === 'moderada' ? 'amber' : 'zinc'}>Fadiga {fadiga.estado}</Badge>}>
              Volume semanal por grupo
            </SectionTitle>
            <p className="-mt-1 mb-4 text-xs text-zinc-500">
              Séries dos últimos 7 dias (exercício direto = 1, indireto = 0,5). A faixa clara é o alvo para seu nível{fadiga.multVolume < 1 ? `, reduzida em ${fmt((1 - fadiga.multVolume) * 100)}% pela sua fadiga` : ''}. Frequência ideal: 2× por semana.
            </p>
            <div className="space-y-3">
              {volume.map(({ g, s, faixa, status, freq, max }) => {
                const escala = Math.max(max, s) * 1.05
                return (
                  <div key={g.id} className="grid grid-cols-[92px_1fr_auto] items-center gap-3 sm:grid-cols-[110px_1fr_190px]">
                    <span className="truncate text-sm text-zinc-300">{g.nome}</span>
                    <div className="relative h-3 rounded-full bg-white/[0.05]" title={`${fmt(s, 1)} séries · alvo ${faixa[0]}–${faixa[1]}`}>
                      <div className="absolute inset-y-0 rounded-full bg-white/[0.09]" style={{ left: `${(faixa[0] / escala) * 100}%`, width: `${((faixa[1] - faixa[0]) / escala) * 100}%` }} />
                      <div className="absolute inset-y-0.5 left-0.5 rounded-full transition-all duration-700" style={{ width: `calc(${Math.min(100, (s / escala) * 100)}% - 4px)`, background: status === 'ideal' ? C.lime : status === 'abaixo' ? C.amber : C.violet, minWidth: s > 0 ? 6 : 0 }} />
                    </div>
                    <div className="flex items-center justify-end gap-2 text-xs">
                      <span className="tabular text-zinc-300">{fmt(s, 1)}<span className="text-zinc-500">/{faixa[0]}–{faixa[1]}</span></span>
                      <StatusTag status={status} />
                      <span className={cn('hidden w-8 text-right tabular sm:inline', freq >= 2 ? 'text-zinc-300' : 'text-zinc-500')} title="Frequência na semana">{freq}×</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </Item>

        {/* Fadiga */}
        <Item>
          <Card className="h-full">
            <SectionTitle>Fadiga diária</SectionTitle>
            {fadigaSerie.length < 2 ? (
              <p className="py-8 text-center text-sm text-zinc-400">Faça o check-in diário na aba Hoje para acompanhar sua recuperação.</p>
            ) : (
              <div className="h-48">
                <ResponsiveContainer>
                  <ComposedChart data={fadigaSerie} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
                    <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <ReferenceLine y={7} stroke={C.amber} strokeDasharray="4 4" label={{ value: 'alta', fill: '#a1a1aa', fontSize: 11, position: 'insideTopRight' }} />
                    <Tooltip {...tooltipStyle} formatter={(v) => [`${v}/10`, 'Fadiga']} />
                    <Line type="monotone" dataKey="fadiga" stroke={C.violet} strokeWidth={2} dot={{ r: 4, fill: C.violet, stroke: '#14141c', strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
            {fadiga.sonoMedio !== undefined && <p className="mt-2 text-xs text-zinc-500">Sono médio da semana: <span className="text-zinc-300 tabular">{fmt(fadiga.sonoMedio, 1)} h</span></p>}
          </Card>
        </Item>

        {/* Calorias */}
        <Item className="lg:col-span-2">
          <Card>
            <SectionTitle>Calorias consumidas</SectionTitle>
            {kcalSerie.every((d) => d.kcal === 0) ? (
              <p className="py-8 text-center text-sm text-zinc-400">Registre sua alimentação na aba Dieta para ver a aderência à meta.</p>
            ) : (
              <>
                <div className="mb-2 flex gap-4 text-xs text-zinc-400">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C.blue }} /> Consumido</span>
                  <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: C.lime }} /> Meta ({metas && fmt(metas.kcal)} kcal)</span>
                </div>
                <div className="h-56">
                  <ResponsiveContainer>
                    <ComposedChart data={kcalSerie} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                      <CartesianGrid stroke={C.grid} vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={20} />
                      <YAxis tick={{ fill: C.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                      <Tooltip {...tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} formatter={(v) => [`${fmt(Number(v))} kcal`, 'Consumido']} />
                      {metas && <ReferenceLine y={metas.kcal} stroke={C.lime} strokeDasharray="5 5" strokeWidth={2} />}
                      <RBar dataKey="kcal" fill={C.blue} radius={[4, 4, 0, 0]} maxBarSize={22} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </Card>
        </Item>

        {/* Força */}
        <Item>
          <Card className="h-full">
            <SectionTitle>Força estimada (1RM)</SectionTitle>
            {forca.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">Registre exercícios compostos para acompanhar a força.</p>
            ) : (
              <ul className="space-y-2.5">
                {forca.map(([id, f]) => {
                  const d = f.last - f.first
                  return (
                    <li key={id} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 truncate text-sm text-zinc-300">{EX_MAP.get(id)?.nome}</span>
                      <span className="flex shrink-0 items-center gap-2 text-sm tabular">
                        <span className="font-semibold">{fmt(f.last)} kg</span>
                        {d !== 0 && <span className={cn('flex items-center text-xs', d > 0 ? 'text-lime' : 'text-rose')}>{d > 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />}{fmt(Math.abs(d))}</span>}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="mt-3 text-xs text-zinc-500">Fórmula de Epley a partir da melhor série.</p>
          </Card>
        </Item>
      </Stagger>
      <WeightSheet open={pesoOpen} onClose={() => setPesoOpen(false)} last={weights[weights.length - 1]?.kg ?? profile.pesoInicial} />
    </div>
  )
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-zinc-400">{k}</span>
      <span className={cn('tabular', strong ? 'font-semibold text-lime' : 'text-zinc-200')}>{v}</span>
    </div>
  )
}

function StatusTag({ status }: { status: 'abaixo' | 'ideal' | 'acima' }) {
  if (status === 'ideal') return <span className="flex w-[62px] items-center gap-1 text-lime"><CheckCircle2 size={13} /> ideal</span>
  if (status === 'abaixo') return <span className="flex w-[62px] items-center gap-1 text-amber"><ArrowDown size={13} /> abaixo</span>
  return <span className="flex w-[62px] items-center gap-1 text-violet"><AlertTriangle size={13} /> acima</span>
}
