import { useEffect, useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { Badge, Button, Chip, Input, Segmented, Sheet, Stepper, brl, cn, fmt } from './ui'
import { db, upsertWeight } from '../lib/db'
import { today } from '../lib/date'
import { CARDIOS, CATEGORIAS_ALIMENTO, CATEGORIAS_CARDIO, EQUIPAMENTOS, EXERCISES, FOODS, GROUPS, macrosDe, normalizar } from '../lib/data'
import { kcalCardio, nomeMusculo } from '../lib/science'
import { LIMITES, dentro, limitar, textoFaixa } from '../lib/limites'
import { UNIDADES, emUnidades, nomeUnidades, textoQtd } from '../lib/porcoes'
import type { CheckIn, MuscleId } from '../lib/types'

const FADIGA_LABEL = ['', 'Zerado', 'Muito descansado', 'Descansado', 'Bem', 'Normal', 'Um pouco cansado', 'Cansado', 'Muito cansado', 'Exausto', 'Destruído']

export function CheckInSheet({ open, onClose, date = today() }: { open: boolean; onClose: () => void; date?: string }) {
  const [c, setC] = useState<CheckIn>({ date, fadiga: 5, sono: 7, dor: 2 })
  useEffect(() => {
    if (open) db.checkins.get(date).then((x) => setC(x ?? { date, fadiga: 5, sono: 7, dor: 2 }))
  }, [open, date])
  return (
    <Sheet open={open} onClose={onClose} title="Como você está hoje?">
      <div className="space-y-7">
        <div>
          <div className="mb-4 flex items-end justify-between">
            <span className="text-sm text-zinc-400">Fadiga geral</span>
            <span className="text-right">
              <span className="text-2xl font-semibold tabular">{c.fadiga}</span>
              <span className="text-zinc-500">/10</span>
            </span>
          </div>
          <input type="range" className="range" min={1} max={10} value={c.fadiga} onChange={(e) => setC({ ...c, fadiga: +e.target.value })} />
          <p className="mt-2 text-center text-sm font-medium text-zinc-300">{FADIGA_LABEL[c.fadiga]}</p>
        </div>
        <div>
          <p className="mb-2 text-sm text-zinc-400">Dor muscular</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((d) => (
              <Chip key={d} active={c.dor === d} onClick={() => setC({ ...c, dor: d })} className="flex-1 py-2">
                {['Nenhuma', 'Leve', 'Média', 'Forte', 'Muita'][d - 1]}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm text-zinc-400">Horas de sono</span>
          <Stepper value={c.sono ?? 7} step={0.5} min={LIMITES.sonoH.min} max={LIMITES.sonoH.max} onChange={(v) => setC({ ...c, sono: v })} suffix="h" className="w-40" label="Horas de sono" />
        </div>
        <Button className="w-full" size="lg" onClick={async () => { await db.checkins.put(c); onClose() }}>
          <Check size={18} /> Salvar check-in
        </Button>
      </div>
    </Sheet>
  )
}

export function WeightSheet({ open, onClose, last }: { open: boolean; onClose: () => void; last: number }) {
  const [kg, setKg] = useState(last)
  const [txt, setTxt] = useState<string | null>(null)
  const [date, setDate] = useState(today())
  useEffect(() => { if (open) { setKg(last); setTxt(null); setDate(today()) } }, [open, last])
  const ok = dentro(kg, LIMITES.pesoKg)
  return (
    <Sheet open={open} onClose={onClose} title="Registrar peso">
      <div className="space-y-5">
        <div className="flex items-center justify-center gap-3 py-4">
          <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.06] text-2xl" aria-label="Diminuir" onClick={() => { setTxt(null); setKg(limitar(+(kg - 0.1).toFixed(1), LIMITES.pesoKg)) }}>−</button>
          <input
            inputMode="decimal"
            aria-label="Peso em kg"
            className={cn('w-44 bg-transparent text-center text-6xl font-semibold tracking-tight outline-none tabular', !ok && 'text-rose')}
            value={txt ?? String(kg).replace('.', ',')}
            onFocus={(e) => e.target.select()}
            onChange={(e) => { setTxt(e.target.value); const v = parseFloat(e.target.value.replace(',', '.')); setKg(Number.isFinite(v) ? Math.round(v * 10) / 10 : 0) }}
            onBlur={() => setTxt(null)}
          />
          <button className="grid h-12 w-12 place-items-center rounded-full bg-white/[0.06] text-2xl" aria-label="Aumentar" onClick={() => { setTxt(null); setKg(limitar(+(kg + 0.1).toFixed(1), LIMITES.pesoKg)) }}>+</button>
        </div>
        <p className="-mt-3 text-center text-zinc-500">kg</p>
        {!ok && <p role="alert" className="-mt-2 text-center text-sm text-rose">{textoFaixa(LIMITES.pesoKg)}</p>}
        {ok && last > 0 && Math.abs(kg - last) > 5 && <p className="-mt-2 text-center text-sm text-amber">{fmt(Math.abs(kg - last), 1)} kg de diferença da última pesagem. Confira o valor.</p>}
        <Input label="Data" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        <p className="text-xs text-zinc-500">Dica: pese-se em jejum, depois do banheiro, pelo menos 4× por semana. O app usa uma média móvel para filtrar a variação de água.</p>
        <Button className="w-full" size="lg" disabled={!ok || !date || date > today()} onClick={async () => { await upsertWeight(date, kg); onClose() }}>
          <Check size={18} /> Salvar
        </Button>
      </div>
    </Sheet>
  )
}

export function CardioSheet({ open, onClose, peso }: { open: boolean; onClose: () => void; peso: number }) {
  const [cat, setCat] = useState<string>('todos')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string>()
  const [min, setMin] = useState(30)
  const [date, setDate] = useState(today())
  useEffect(() => { if (open) { setSel(undefined); setQ(''); setMin(30); setDate(today()) } }, [open])
  const list = CARDIOS.filter((c) => (cat === 'todos' || c.categoria === cat) && normalizar(c.nome).includes(normalizar(q)))
  const c = CARDIOS.find((x) => x.id === sel)
  return (
    <Sheet open={open} onClose={onClose} title="Registrar cardio ou esporte">
      {!c ? (
        <div className="space-y-4">
          <SearchBox value={q} onChange={setQ} placeholder="Corrida, futebol, jiu-jitsu..." />
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none">
            <Chip active={cat === 'todos'} onClick={() => setCat('todos')}>Todos</Chip>
            {Object.entries(CATEGORIAS_CARDIO).map(([k, v]) => <Chip key={k} active={cat === k} onClick={() => setCat(k)}>{v}</Chip>)}
          </div>
          <div className="space-y-1.5">
            {list.map((x) => (
              <button key={x.id} onClick={() => setSel(x.id)} className="flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left transition hover:bg-white/[0.05]">
                <span className="font-medium">{x.nome}</span>
                <span className="shrink-0 text-sm text-zinc-500 tabular">~{fmt(kcalCardio(x.met, peso, 60))} kcal/h</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <button className="text-sm text-lime" onClick={() => setSel(undefined)}>← Trocar atividade</button>
          <div>
            <p className="text-xl font-semibold">{c.nome}</p>
            <p className="text-sm text-zinc-400">MET {fmt(c.met, 1)} · {CATEGORIAS_CARDIO[c.categoria ?? ''] ?? c.categoria}</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-zinc-400">Duração</span>
            <Stepper value={min} step={5} min={LIMITES.cardioMin.min} max={LIMITES.cardioMin.max} onChange={(v) => setMin(Math.round(v))} suffix="min" className="w-44" label="Duração em minutos" />
          </div>
          <div className="flex gap-2">{[20, 30, 45, 60, 90].map((m) => <Chip key={m} active={min === m} onClick={() => setMin(m)}>{m} min</Chip>)}</div>
          <Input label="Data" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          <div className="rounded-2xl bg-white/[0.04] p-4">
            <p className="text-sm text-zinc-400">Gasto estimado</p>
            <p className="text-3xl font-semibold tabular">{fmt(kcalCardio(c.met, peso, min))} <span className="text-base text-zinc-500">kcal</span></p>
            <p className="mt-1 text-xs text-zinc-500">{fmt(kcalCardio(c.met, peso, min, true))} kcal acima do repouso são somadas à meta do dia (MET × peso × horas, Compendium 2011).</p>
          </div>
          <Button className="w-full" size="lg" disabled={!date || date > today()} onClick={async () => {
            await db.cardio.add({ date, cardioId: c.id, minutos: min, kcal: kcalCardio(c.met, peso, min, true) })
            onClose()
          }}>
            <Check size={18} /> Salvar
          </Button>
        </div>
      )}
    </Sheet>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" />
      <input
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="h-12 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-11 pr-4 text-[15px] outline-none placeholder:text-zinc-500 focus:border-lime/50 focus:ring-4 focus:ring-lime/10"
      />
    </div>
  )
}

export function FoodPicker({ open, onClose, onPick, title = 'Adicionar alimento' }: { open: boolean; onClose: () => void; onPick: (foodId: string, grams: number) => void; title?: string }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('todos')
  const [sel, setSel] = useState<string>()
  const [g, setG] = useState(100)
  useEffect(() => { if (open) { setSel(undefined); setQ('') } }, [open])
  const list = useMemo(() => FOODS.filter((f) => f.id !== 'creatina' && (cat === 'todos' || f.categoria === cat) && normalizar(f.nome).includes(normalizar(q))), [q, cat])
  const f = FOODS.find((x) => x.id === sel)
  const m = f ? macrosDe(f.id, g) : undefined
  const escolher = (id: string) => { setSel(id); setG(UNIDADES[id] ? UNIDADES[id].g : 100) }
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {!f ? (
        <div className="space-y-4">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar alimento" />
          <div className="-mx-5 flex gap-2 overflow-x-auto px-5 scrollbar-none">
            <Chip active={cat === 'todos'} onClick={() => setCat('todos')}>Todos</Chip>
            {Object.entries(CATEGORIAS_ALIMENTO).map(([k, v]) => <Chip key={k} active={cat === k} onClick={() => setCat(k)}>{v}</Chip>)}
          </div>
          <div className="space-y-1">
            {list.map((x) => (
              <button key={x.id} onClick={() => escolher(x.id)} className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/[0.05]">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{x.nome}</span>
                  <span className="text-xs text-zinc-500">
                    {UNIDADES[x.id]
                      ? `${fmt(macrosDe(x.id, UNIDADES[x.id].g).kcal)} kcal · ${fmt(macrosDe(x.id, UNIDADES[x.id].g).p, 1)}g prot / ${UNIDADES[x.id].um}`
                      : `${x.macros_por_100g.kcal} kcal · ${fmt(x.macros_por_100g.proteina_g, 1)}g prot / 100g ${x.macros_por_100g.estado ? `(${x.macros_por_100g.estado})` : ''}`}
                  </span>
                </span>
                {x.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <button className="text-sm text-lime" onClick={() => setSel(undefined)}>← Voltar à busca</button>
          <div>
            <p className="text-xl font-semibold">{f.nome}</p>
            <p className="text-sm text-zinc-400">Valores para o alimento {f.macros_por_100g.estado ?? ''}</p>
          </div>
          <QuantidadeAlimento foodId={f.id} grams={g} onChange={setG} />
          {m && (
            <div className="grid grid-cols-4 gap-2 text-center">
              <MiniStat label="kcal" v={fmt(m.kcal)} />
              <MiniStat label="prot" v={`${fmt(m.p)}g`} c="text-cyan" />
              <MiniStat label="carb" v={`${fmt(m.c)}g`} c="text-lime" />
              <MiniStat label="gord" v={`${fmt(m.g)}g`} c="text-amber" />
            </div>
          )}
          {m && <p className="text-center text-sm text-zinc-500">Custo estimado {brl(m.custo)}</p>}
          <Button className="w-full" size="lg" disabled={!dentro(g, LIMITES.porcaoG)} onClick={() => { onPick(f.id, g); onClose() }}><Check size={18} /> Adicionar</Button>
        </div>
      )}
    </Sheet>
  )
}

/**
 * Escolha da quantidade de um alimento. Ovos, pães, frutas, fatias e colheres podem ser
 * escolhidos por unidade; o valor salvo é sempre em gramas.
 */
export function QuantidadeAlimento({ foodId, grams, onChange }: { foodId: string; grams: number; onChange: (g: number) => void }) {
  const u = UNIDADES[foodId]
  const [modo, setModo] = useState<'un' | 'g'>(() => (u && emUnidades(foodId, grams) !== undefined ? 'un' : 'g'))
  useEffect(() => { setModo(u && emUnidades(foodId, grams) !== undefined ? 'un' : 'g') }, [foodId]) // eslint-disable-line react-hooks/exhaustive-deps
  const passo = u?.meio ? 0.5 : 1
  const n = u ? Math.round((grams / u.g) / passo) * passo : 0
  return (
    <div className="space-y-3">
      {u && (
        <Segmented size="sm" value={modo} onChange={(m) => { setModo(m); if (m === 'un') onChange(Math.max(passo, n) * u.g) }} options={[{ value: 'un', label: `Em ${u.varios}` }, { value: 'g', label: 'Em gramas' }]} />
      )}
      {u && modo === 'un' ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-zinc-400">Quantidade</span>
            <Stepper value={n} step={passo} min={passo} max={LIMITES.porcaoUn.max} onChange={(v) => onChange(Math.round(v / passo) * passo * u.g)} className="w-44" label={`Quantidade em ${u.varios}`} />
          </div>
          <div className="flex flex-wrap gap-2">
            {(u.meio ? [0.5, 1, 1.5, 2, 3] : [1, 2, 3, 4, 6]).map((v) => <Chip key={v} active={n === v} onClick={() => onChange(v * u.g)}>{nomeUnidades(u, v)}</Chip>)}
          </div>
          <p className="text-xs text-zinc-500">{nomeUnidades(u, 1)} ≈ {fmt(u.g)} g. Total: {fmt(grams)} g.</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-zinc-400">Quantidade</span>
            <Stepper value={grams} step={10} min={LIMITES.porcaoG.min} max={LIMITES.porcaoG.max} onChange={onChange} suffix="g" className="w-44" label="Quantidade em gramas" />
          </div>
          <div className="flex flex-wrap gap-2">{[30, 50, 100, 150, 200, 300].map((v) => <Chip key={v} active={grams === v} onClick={() => onChange(v)}>{v} g</Chip>)}</div>
          {u && <p className="text-xs text-zinc-500">{fmt(grams)} g ≈ {textoQtd(foodId, Math.round(grams / u.g / passo) * passo * u.g)}.</p>}
        </>
      )}
    </div>
  )
}

function MiniStat({ label, v, c }: { label: string; v: string; c?: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] px-2 py-3">
      <p className={cn('font-semibold tabular', c)}>{v}</p>
      <p className="text-xs text-zinc-500">{label}</p>
    </div>
  )
}

export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const [grupo, setGrupo] = useState<MuscleId | 'todos'>('todos')
  useEffect(() => { if (open) setQ('') }, [open])
  const list = EXERCISES.filter((e) => (grupo === 'todos' || e.primarios.includes(grupo)) && normalizar(e.nome).includes(normalizar(q)))
  return (
    <Sheet open={open} onClose={onClose} title="Adicionar exercício">
      <div className="-mx-5 sticky top-0 z-20 -mt-2 space-y-3 border-b border-white/[0.07] bg-[#121219] px-5 pb-3 pt-2">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar exercício" />
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 scrollbar-none">
          <Chip active={grupo === 'todos'} onClick={() => setGrupo('todos')}>Todos</Chip>
          {GROUPS.map((g) => <Chip key={g.id} active={grupo === g.id} onClick={() => setGrupo(g.id)}>{g.nome}</Chip>)}
        </div>
      </div>
      <div className="space-y-1 pt-2">
          {list.map((e) => (
            <button key={e.id} onClick={() => { onPick(e.id); onClose() }} className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-white/[0.05]">
              <span className="min-w-0">
                <span className="block font-medium">{e.nome}</span>
                <span className="text-xs text-zinc-500">
                  {e.primarios.map(nomeMusculo).join(', ')}
                  {e.secundarios.length > 0 && <span className="text-zinc-600"> · {e.secundarios.map(nomeMusculo).join(', ')}</span>}
                </span>
              </span>
              <span className="shrink-0 text-xs text-zinc-500">{EQUIPAMENTOS[e.equipamento ?? ''] ?? ''}</span>
            </button>
          ))}
      </div>
    </Sheet>
  )
}
