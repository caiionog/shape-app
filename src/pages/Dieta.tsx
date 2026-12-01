import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, CalendarDays, ChevronLeft, ChevronRight, ClipboardCopy, Plus, RefreshCw, ShoppingCart, Sparkles, Trash2, Wallet } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Bar, Button, Card, Input, Ring, SectionTitle, Segmented, Sheet, Stepper, brl, cn, fmt } from '../components/ui'
import { FoodPicker } from '../components/sheets'
import { db } from '../lib/db'
import { addDays, fmtLong, today } from '../lib/date'
import { FOOD_MAP, macrosDe, somaMacros } from '../lib/data'
import { NOMES_REFEICOES, gerarDieta, type DietaGerada } from '../lib/dietGen'
import { useDietPlan, useMeals, useMetasDoDia } from '../lib/hooks'
import { OBJETIVOS } from '../lib/science'
import type { Meal, MealItem, Profile } from '../lib/types'

export default function Dieta({ profile }: { profile: Profile; goTo: (t: Tab) => void }) {
  const [view, setView] = useState<'diario' | 'auto'>('diario')
  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">{OBJETIVOS[profile.objetivo].nome}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Dieta</h1>
        </div>
        <Segmented value={view} onChange={setView} className="w-full sm:w-96" options={[{ value: 'diario', label: 'Diário' }, { value: 'auto', label: <span className="flex items-center justify-center gap-1.5"><Sparkles size={14} /> Plano automático</span> }]} />
      </header>
      <AnimatePresence mode="wait">
        <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          {view === 'diario' ? <Diario /> : <Auto profile={profile} onCopied={() => setView('diario')} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Diario() {
  const [date, setDate] = useState(today())
  const meals = useMeals(date)
  const metas = useMetasDoDia(date)
  const [picker, setPicker] = useState<string | null>(null)
  const [edit, setEdit] = useState<{ meal: Meal; idx: number } | null>(null)
  const total = useMemo(() => somaMacros(meals.flatMap((m) => m.items)), [meals])
  if (!metas) return null

  async function addItem(nome: string, item: MealItem) {
    const ex = meals.find((m) => m.nome === nome)
    if (ex) await db.meals.update(ex.id!, { items: [...ex.items, item] })
    else await db.meals.add({ date, nome, items: [item] })
  }
  async function removeItem(meal: Meal, idx: number) {
    const items = meal.items.filter((_, i) => i !== idx)
    if (items.length) await db.meals.update(meal.id!, { items })
    else await db.meals.delete(meal.id!)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card className="flex items-center justify-between p-3">
          <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/5" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft size={18} /></button>
          <span className="flex items-center gap-2 font-semibold"><CalendarDays size={16} className="text-zinc-500" /> {fmtLong(date)}</span>
          <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/5 disabled:opacity-30" disabled={date >= today()} onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight size={18} /></button>
        </Card>
        <Card>
          <div className="flex items-center gap-5">
            <Ring value={total.kcal} max={metas.kcal} size={120} color={total.kcal > metas.kcal * 1.05 ? '#ff6b8b' : '#c8ff4d'}>
              <div>
                <p className="text-2xl font-semibold tabular">{fmt(total.kcal)}</p>
                <p className="text-[11px] text-zinc-500">de {fmt(metas.kcal)} kcal</p>
              </div>
            </Ring>
            <div className="flex-1 space-y-2.5">
              <Line label="Proteína" v={total.p} max={metas.proteina} color="bg-cyan" />
              <Line label="Carbo" v={total.c} max={metas.carbo} color="bg-lime" />
              <Line label="Gordura" v={total.g} max={metas.gordura} color="bg-amber" />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3 text-sm">
            <span className="text-zinc-400">Custo estimado do dia</span>
            <span className="font-semibold tabular">{brl(total.custo)}</span>
          </div>
        </Card>
      </div>

      <div className="space-y-3">
        {NOMES_REFEICOES.map((nome) => {
          const meal = meals.find((m) => m.nome === nome)
          const t = meal ? somaMacros(meal.items) : undefined
          return (
            <Card key={nome} className="p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{nome}</p>
                  <p className="text-xs text-zinc-500 tabular">{t ? `${fmt(t.kcal)} kcal · P ${fmt(t.p)} · C ${fmt(t.c)} · G ${fmt(t.g)}` : 'Vazio'}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setPicker(nome)}><Plus size={15} /> Alimento</Button>
              </div>
              {meal && (
                <ul className="mt-3 divide-y divide-white/[0.05]">
                  {meal.items.map((it, i) => {
                    const f = FOOD_MAP.get(it.foodId)
                    const m = macrosDe(it.foodId, it.grams)
                    return (
                      <li key={i} className="flex items-center gap-3 py-2.5">
                        <button className="min-w-0 flex-1 text-left" onClick={() => setEdit({ meal, idx: i })}>
                          <span className="flex items-center gap-2"><span className="truncate">{f?.nome ?? it.foodId}</span>{f?.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}</span>
                          <span className="text-xs text-zinc-500 tabular">{fmt(it.grams)} g · {fmt(m.kcal)} kcal · {fmt(m.p)}g prot</span>
                        </button>
                        <button className="text-zinc-600 hover:text-rose" onClick={() => removeItem(meal, i)} aria-label="Remover"><Trash2 size={15} /></button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
      <FoodPicker open={!!picker} onClose={() => setPicker(null)} title={picker ?? ''} onPick={(foodId, grams) => picker && addItem(picker, { foodId, grams })} />
      <GramsSheet edit={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function GramsSheet({ edit, onClose }: { edit: { meal: Meal; idx: number } | null; onClose: () => void }) {
  const [g, setG] = useState(100)
  useEffect(() => { if (edit) setG(edit.meal.items[edit.idx].grams) }, [edit])
  const f = edit ? FOOD_MAP.get(edit.meal.items[edit.idx].foodId) : undefined
  return (
    <Sheet open={!!edit} onClose={onClose} title={f?.nome}>
      <div className="space-y-5">
        <Stepper value={g} step={10} onChange={setG} suffix="g" />
        <p className="text-center text-sm text-zinc-400 tabular">{f && `${fmt(macrosDe(f.id, g).kcal)} kcal · ${fmt(macrosDe(f.id, g).p)}g proteína`}</p>
        <Button className="w-full" onClick={async () => {
          if (!edit) return
          const items = edit.meal.items.map((it, i) => (i === edit.idx ? { ...it, grams: g } : it))
          await db.meals.update(edit.meal.id!, { items })
          onClose()
        }}>Salvar</Button>
      </div>
    </Sheet>
  )
}

function Line({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-400">{label}</span><span className="tabular text-zinc-300">{fmt(v)}/{fmt(max)}g</span></div>
      <Bar value={v} max={max} color={color} />
    </div>
  )
}

function Auto({ profile, onCopied }: { profile: Profile; onCopied: () => void }) {
  const metas = useMetasDoDia()
  const saved = useDietPlan()
  const [orc, setOrc] = useState(profile.orcamentoMensal)
  const [seed, setSeed] = useState(saved?.seed ?? 1)
  const [excluir, setExcluir] = useState<string[]>([])
  const [plano, setPlano] = useState<DietaGerada>()
  const [compras, setCompras] = useState(false)
  const [loading, setLoading] = useState(false)

  const gerar = (s = seed, ex = excluir) => {
    if (!metas) return
    setLoading(true)
    requestAnimationFrame(() => {
      setPlano(gerarDieta({ kcal: metas.kcal - metas.extraCardio, proteina: metas.proteina, gordura: metas.gordura, carbo: metas.carbo }, profile.objetivo, orc / 30, s, ex))
      setLoading(false)
    })
  }

  // Mostra o plano salvo, se existir, até o usuário gerar outro
  const mostrado: DietaGerada | undefined = plano ?? (saved ? { meals: saved.meals, total: somaMacros(saved.meals.flatMap((m) => m.items)), custoDia: saved.custoDia, dentroOrcamento: true, pctSujo: 0 } : undefined)
  if (!metas) return null

  async function salvar() {
    if (!plano) return
    await db.dietPlans.put({ id: 'atual', criadoEm: today(), objetivo: profile.objetivo, kcal: plano.total.kcal, meals: plano.meals, custoDia: plano.custoDia, seed })
    if (orc !== profile.orcamentoMensal) await db.profile.update('me', { orcamentoMensal: orc })
  }
  async function copiarHoje() {
    if (!mostrado) return
    const d = today()
    const existentes = await db.meals.where('date').equals(d).toArray()
    await db.meals.bulkDelete(existentes.filter((m) => NOMES_REFEICOES.includes(m.nome)).map((m) => m.id!))
    await db.meals.bulkAdd(mostrado.meals.map((m) => ({ date: d, nome: m.nome, items: m.items })))
    onCopied()
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card className="space-y-4">
          <SectionTitle><span className="flex items-center gap-2"><Wallet size={15} /> Orçamento</span></SectionTitle>
          <Input type="number" inputMode="numeric" label="Quanto pode gastar por mês" suffix="R$" value={orc || ''} onChange={(e) => setOrc(+e.target.value)} />
          <p className="text-sm text-zinc-400">≈ <span className="font-semibold text-zinc-200 tabular">{brl(orc / 30)}</span> por dia</p>
          <div className="rounded-2xl bg-white/[0.04] p-3 text-sm">
            <p className="text-zinc-400">Metas usadas</p>
            <p className="mt-1 font-semibold tabular">{fmt(metas.kcal - metas.extraCardio)} kcal · P {fmt(metas.proteina)} · C {fmt(metas.carbo)} · G {fmt(metas.gordura)}</p>
          </div>
          {profile.objetivo === 'bulking_sujo' && <p className="text-xs text-amber">Bulking agressivo: ~25% das calorias vêm de alimentos "sujos" (doces, fast food, refrigerante).</p>}
          <Button className="w-full" onClick={() => { const s = plano ? seed + 1 : seed; setSeed(s); gerar(s) }} disabled={loading}>
            <RefreshCw size={16} className={cn(loading && 'animate-spin')} /> {plano ? 'Gerar outra opção' : 'Gerar plano'}
          </Button>
          {excluir.length > 0 && (
            <div>
              <p className="mb-2 text-xs text-zinc-500">Excluídos ({excluir.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {excluir.map((id) => (
                  <button key={id} onClick={() => { const ex = excluir.filter((x) => x !== id); setExcluir(ex); gerar(seed, ex) }} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/10">
                    {FOOD_MAP.get(id)?.nome} ✕
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
        <p className="px-1 text-xs text-zinc-500">Preços médios de varejo (Procon-SP/DIEESE e estimativas, 2026). Macros da TACO para alimentos crus, salvo indicação.</p>
      </div>

      <div className="space-y-3">
        {!mostrado ? (
          <Card className="grid place-items-center py-16 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-lime/15 text-lime"><Sparkles /></div>
            <p className="mt-4 text-lg font-semibold">Monte sua dieta em 1 toque</p>
            <p className="mt-1 max-w-sm text-sm text-zinc-400">O app escolhe alimentos do dia a dia brasileiro, ajusta as quantidades às suas metas e mantém o custo dentro do orçamento.</p>
            <Button className="mt-5" onClick={() => gerar()}><Sparkles size={16} /> Gerar plano</Button>
          </Card>
        ) : (
          <>
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="lime">{fmt(mostrado.total.kcal)} kcal</Badge>
                  <Badge tone="cyan">P {fmt(mostrado.total.p)}g</Badge>
                  <Badge tone="zinc">C {fmt(mostrado.total.c)}g</Badge>
                  <Badge tone="amber">G {fmt(mostrado.total.g)}g</Badge>
                  {mostrado.pctSujo > 0 && <Badge tone="rose">{fmt(mostrado.pctSujo * 100)}% sujo</Badge>}
                </div>
                <div className="text-right">
                  <p className="text-xl font-semibold tabular">{brl(mostrado.custoDia)}<span className="text-sm text-zinc-500">/dia</span></p>
                  <p className="text-xs text-zinc-500 tabular">{brl(mostrado.custoDia * 30)}/mês</p>
                </div>
              </div>
              {plano && !plano.dentroOrcamento && (
                <p className="mt-3 rounded-2xl bg-amber/10 px-4 py-3 text-sm text-amber">
                  Não coube no orçamento. A opção mais barata encontrada custa {brl(plano.custoMinimo ?? plano.custoDia)}/dia ({brl((plano.custoMinimo ?? plano.custoDia) * 30)}/mês).
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {plano && <Button size="sm" onClick={salvar}>Salvar como meu plano</Button>}
                <Button size="sm" variant="secondary" onClick={copiarHoje}><ClipboardCopy size={15} /> Usar no diário de hoje</Button>
                <Button size="sm" variant="secondary" onClick={() => setCompras(true)}><ShoppingCart size={15} /> Lista de compras</Button>
              </div>
              {!plano && saved && <p className="mt-3 text-xs text-zinc-500">Plano salvo em {fmtLong(saved.criadoEm).toLowerCase()}.</p>}
            </Card>
            {mostrado.meals.map((m) => {
              const t = somaMacros(m.items)
              return (
                <Card key={m.nome} className="p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold">{m.nome}</p>
                    <p className="text-xs text-zinc-500 tabular">{fmt(t.kcal)} kcal · P {fmt(t.p)}g · {brl(t.custo)}</p>
                  </div>
                  <ul className="mt-2 divide-y divide-white/[0.05]">
                    {m.items.map((it) => {
                      const f = FOOD_MAP.get(it.foodId)!
                      const mm = macrosDe(it.foodId, it.grams)
                      return (
                        <li key={it.foodId} className="group flex items-center gap-3 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2"><span className="truncate">{f.nome}</span>{f.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}</p>
                            <p className="text-xs text-zinc-500">{f.macros_por_100g.estado}</p>
                          </div>
                          <span className="shrink-0 text-right text-sm tabular"><span className="font-semibold">{fmt(it.grams)} g</span><span className="block text-xs text-zinc-500">{fmt(mm.kcal)} kcal</span></span>
                          <button title="Não gosto / trocar" onClick={() => { const ex = [...excluir, it.foodId]; setExcluir(ex); gerar(seed, ex) }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-600 transition hover:bg-white/5 hover:text-rose" aria-label="Excluir alimento">
                            <Ban size={15} />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </Card>
              )
            })}
          </>
        )}
      </div>
      <Compras open={compras} onClose={() => setCompras(false)} plano={mostrado} />
    </div>
  )
}

function Compras({ open, onClose, plano }: { open: boolean; onClose: () => void; plano?: DietaGerada }) {
  const [dias, setDias] = useState(7)
  const itens = useMemo(() => {
    const m = new Map<string, number>()
    for (const meal of plano?.meals ?? []) for (const it of meal.items) m.set(it.foodId, (m.get(it.foodId) ?? 0) + it.grams)
    return [...m.entries()].map(([id, g]) => {
      const f = FOOD_MAP.get(id)!
      const comprar = (g * dias) / (f.fator_aproveitamento || 1)
      return { f, comprar, custo: macrosDe(id, g * dias).custo }
    }).sort((a, b) => a.f.categoria.localeCompare(b.f.categoria))
  }, [plano, dias])
  const total = itens.reduce((s, i) => s + i.custo, 0)
  return (
    <Sheet open={open} onClose={onClose} title="Lista de compras">
      <Segmented value={dias} onChange={setDias} options={[{ value: 7, label: '1 semana' }, { value: 15, label: '15 dias' }, { value: 30, label: '1 mês' }]} />
      <ul className="mt-4 divide-y divide-white/[0.05]">
        {itens.map(({ f, comprar, custo }) => (
          <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0 truncate">{f.nome}</span>
            <span className="shrink-0 text-right text-sm tabular">
              <span className="font-semibold">{comprar >= 1000 ? `${fmt(comprar / 1000, 1)} kg` : `${fmt(comprar)} g`}</span>
              <span className="block text-xs text-zinc-500">{brl(custo)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-lime/10 px-4 py-3">
        <span className="text-sm text-zinc-300">Total estimado</span>
        <span className="text-lg font-semibold text-lime tabular">{brl(total)}</span>
      </div>
    </Sheet>
  )
}
