import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Ban, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, ListChecks, Plus, RefreshCw, Settings2, ShoppingCart, Sparkles, Trash2, Wallet } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Bar, Button, Card, Input, Ring, SectionTitle, Segmented, Sheet, brl, cn, fmt } from '../components/ui'
import { FoodPicker, QuantidadeAlimento } from '../components/sheets'
import { db } from '../lib/db'
import { addDays, fmtLong, today } from '../lib/date'
import { CATEGORIAS_ALIMENTO, FOOD_MAP, macrosDe, somaMacros } from '../lib/data'
import { OPCOES_REFEICOES, RESTRICOES, gerarDieta, nomesDasRefeicoes, ordemRefeicao, refeicoesPadrao, type DietaGerada } from '../lib/dietGen'
import { useDietPlan, useMeals, useMetasDoDia } from '../lib/hooks'
import { LIMITES, dentro, erroFaixa, textoFaixa } from '../lib/limites'
import { itemDeCompra, textoGramas, textoQtd } from '../lib/porcoes'
import { planoDaData, progressoDoPlano } from '../lib/planoDia'
import { OBJETIVOS } from '../lib/science'
import type { MealItem, PrefsDieta, Profile, RestricaoDieta } from '../lib/types'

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
          {view === 'diario' ? <Diario profile={profile} onPlano={() => setView('auto')} /> : <Auto profile={profile} onDiario={() => setView('diario')} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/** Item em edição; `idx` é a posição na refeição gravada (sem idx: item do plano ainda não marcado) */
type Edicao = { nome: string; foodId: string; grams: number; plano: boolean; idx?: number }

function Diario({ profile, onPlano }: { profile: Profile; onPlano: () => void }) {
  const [date, setDate] = useState(today())
  const meals = useMeals(date)
  const metas = useMetasDoDia(date)
  const salvo = useDietPlan()
  const [picker, setPicker] = useState<string | null>(null)
  const [edit, setEdit] = useState<Edicao | null>(null)
  const total = useMemo(() => somaMacros(meals.flatMap((m) => m.items)), [meals])
  const plano = planoDaData(salvo, date)
  const prog = useMemo(() => progressoDoPlano(plano, meals), [plano, meals])
  const futuro = date > today()
  if (!metas) return null

  const padrao = nomesDasRefeicoes(profile.dieta?.refeicoes ?? refeicoesPadrao(profile.objetivo, metas.kcal))
  const nomes = [...new Set([...(plano ? plano.meals.map((m) => m.nome) : padrao), ...meals.map((m) => m.nome)])].sort((a, b) => ordemRefeicao(a) - ordemRefeicao(b))

  async function gravar(nome: string, items: MealItem[]) {
    const reg = meals.find((m) => m.nome === nome)
    if (reg) {
      if (items.length) await db.meals.update(reg.id!, { items })
      else await db.meals.delete(reg.id!)
    } else if (items.length) await db.meals.add({ date, nome, items })
  }
  const itensDe = (nome: string) => meals.find((m) => m.nome === nome)?.items ?? []
  const marcado = (nome: string, foodId: string) => itensDe(nome).findIndex((x) => x.plano && x.foodId === foodId)

  async function alternar(nome: string, it: MealItem) {
    const items = itensDe(nome)
    const i = marcado(nome, it.foodId)
    await gravar(nome, i >= 0 ? items.filter((_, j) => j !== i) : [...items, { foodId: it.foodId, grams: it.grams, plano: true }])
  }
  async function comerTudo(nome: string, doPlano: MealItem[]) {
    const items = [...itensDe(nome)]
    for (const it of doPlano) if (!items.some((x) => x.plano && x.foodId === it.foodId)) items.push({ foodId: it.foodId, grams: it.grams, plano: true })
    await gravar(nome, items)
  }
  async function salvarEdicao(e: Edicao) {
    const items = [...itensDe(e.nome)]
    const i = e.idx ?? items.findIndex((x) => x.plano && x.foodId === e.foodId)
    if (i >= 0 && items[i]) items[i] = { ...items[i], grams: e.grams }
    else items.push({ foodId: e.foodId, grams: e.grams, plano: true })
    await gravar(e.nome, items)
  }
  async function remover(nome: string, idx: number) {
    await gravar(nome, itensDe(nome).filter((_, j) => j !== idx))
  }

  const acima = total.kcal > metas.kcal * 1.05
  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card className="flex items-center justify-between p-3">
          <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/5" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft size={18} /></button>
          <button className="flex items-center gap-2 font-semibold" onClick={() => setDate(today())}><CalendarDays size={16} className="text-zinc-500" /> {fmtLong(date)}</button>
          <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/5 disabled:opacity-30" disabled={date >= addDays(today(), 6)} onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight size={18} /></button>
        </Card>
        <Card>
          <div className="flex items-center gap-5">
            <Ring value={total.kcal} max={metas.kcal} size={120} color={acima ? '#ff6b8b' : '#c8ff4d'}>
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
          {prog && prog.total > 0 && (
            <div className="mt-4 rounded-2xl bg-white/[0.04] px-4 py-3">
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-zinc-400"><ListChecks size={15} /> Plano do dia</span>
                <span className="font-semibold tabular">{prog.feitos} de {prog.total}</span>
              </div>
              <Bar value={prog.feitos} max={prog.total} color="bg-lime" />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3 text-sm">
            <span className="text-zinc-400">Custo do que comeu</span>
            <span className="font-semibold tabular">{brl(total.custo)}</span>
          </div>
        </Card>
        {!salvo ? (
          <Card className="p-4 text-sm">
            <p className="text-zinc-300">Sem plano salvo. Gere um no Plano automático e ele aparece aqui todo dia, para você só marcar o que comeu.</p>
            <Button size="sm" variant="secondary" className="mt-3" onClick={onPlano}><Sparkles size={15} /> Montar plano</Button>
          </Card>
        ) : !plano ? (
          <p className="px-1 text-xs text-zinc-500">Seu plano vale a partir de {fmtLong(salvo.criadoEm).toLowerCase()}. Neste dia aparece só o que você registrou.</p>
        ) : futuro ? (
          <p className="px-1 text-xs text-zinc-500">Dia futuro: dá para ver o plano, e marcar quando o dia chegar.</p>
        ) : null}
      </div>

      <div className="space-y-3">
        {nomes.map((nome) => {
          const doPlano = plano?.meals.find((m) => m.nome === nome)?.items ?? []
          const extras = itensDe(nome).map((x, idx) => ({ ...x, idx })).filter((x) => !(x.plano && doPlano.some((p) => p.foodId === x.foodId)))
          const comido = somaMacros(itensDe(nome))
          const planejado = doPlano.length ? somaMacros(doPlano) : undefined
          const faltam = doPlano.filter((it) => marcado(nome, it.foodId) < 0).length
          return (
            <Card key={nome} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{nome}</p>
                  <p className="text-xs text-zinc-500 tabular">
                    {comido.kcal > 0 ? `${fmt(comido.kcal)} kcal · P ${fmt(comido.p)} · C ${fmt(comido.c)} · G ${fmt(comido.g)}` : 'Nada marcado'}
                    {planejado && <span className="text-zinc-600"> · plano {fmt(planejado.kcal)} kcal</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {doPlano.length > 0 && faltam > 0 && !futuro && (
                    <Button size="sm" variant="secondary" onClick={() => comerTudo(nome, doPlano)} aria-label={`Comi tudo do ${nome}`}><Check size={15} /> <span className="min-[400px]:hidden">Tudo</span><span className="hidden min-[400px]:inline">Comi tudo</span></Button>
                  )}
                  {!futuro && <Button size="sm" variant="secondary" onClick={() => setPicker(nome)} aria-label={`Adicionar alimento em ${nome}`}><Plus size={15} /> <span className="hidden min-[400px]:inline">Alimento</span></Button>}
                </div>
              </div>
              {(doPlano.length > 0 || extras.length > 0) && (
                <ul className="mt-3 divide-y divide-white/[0.05]">
                  {doPlano.map((it) => {
                    const i = marcado(nome, it.foodId)
                    const reg = i >= 0 ? itensDe(nome)[i] : undefined
                    const g = reg?.grams ?? it.grams
                    const f = FOOD_MAP.get(it.foodId)
                    const m = macrosDe(it.foodId, g)
                    return (
                      <li key={`p-${it.foodId}`} className="flex items-center gap-3 py-2.5">
                        <button
                          role="checkbox" aria-checked={!!reg} disabled={futuro} onClick={() => alternar(nome, it)}
                          aria-label={`${reg ? 'Desmarcar' : 'Marcar'} ${f?.nome ?? it.foodId}`}
                          className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full border transition disabled:opacity-40', reg ? 'border-lime bg-lime text-zinc-950' : 'border-white/20 hover:border-lime/60')}
                        >
                          {reg && <Check size={15} strokeWidth={3} />}
                        </button>
                        <button className="min-w-0 flex-1 text-left disabled:cursor-default" disabled={futuro} onClick={() => setEdit({ nome, foodId: it.foodId, grams: g, plano: true, idx: i >= 0 ? i : undefined })}>
                          <span className={cn('flex items-center gap-2', !reg && 'text-zinc-300')}><span className="truncate">{f?.nome ?? it.foodId}</span>{f?.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}</span>
                          <span className="text-xs text-zinc-500 tabular">{textoQtd(it.foodId, g)}{reg && reg.grams !== it.grams ? ' (ajustado)' : ''} · {fmt(m.kcal)} kcal · {fmt(m.p)}g prot</span>
                        </button>
                      </li>
                    )
                  })}
                  {extras.map((it) => {
                    const f = FOOD_MAP.get(it.foodId)
                    const m = macrosDe(it.foodId, it.grams)
                    return (
                      <li key={`e-${it.idx}`} className="flex items-center gap-3 py-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime/15 text-lime" title="Comido fora do plano"><Plus size={14} /></span>
                        <button className="min-w-0 flex-1 text-left" onClick={() => setEdit({ nome, foodId: it.foodId, grams: it.grams, plano: !!it.plano, idx: it.idx })}>
                          <span className="flex items-center gap-2"><span className="truncate">{f?.nome ?? it.foodId}</span>{f?.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}</span>
                          <span className="text-xs text-zinc-500 tabular">{textoQtd(it.foodId, it.grams)} · {fmt(m.kcal)} kcal · {fmt(m.p)}g prot</span>
                        </button>
                        <button className="grid h-8 w-8 place-items-center text-zinc-600 hover:text-rose" onClick={() => remover(nome, it.idx)} aria-label={`Remover ${f?.nome ?? it.foodId}`}><Trash2 size={15} /></button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )
        })}
      </div>
      <FoodPicker open={!!picker} onClose={() => setPicker(null)} title={picker ?? ''} onPick={(foodId, grams) => {
        if (!picker) return
        const items = itensDe(picker)
        const i = items.findIndex((x) => x.foodId === foodId && !x.plano)
        gravar(picker, i >= 0 ? items.map((x, j) => (j === i ? { ...x, grams: x.grams + grams } : x)) : [...items, { foodId, grams }])
      }} />
      <QuantidadeSheet edit={edit} onClose={() => setEdit(null)} onSave={salvarEdicao} />
    </div>
  )
}

function QuantidadeSheet({ edit, onClose, onSave }: { edit: Edicao | null; onClose: () => void; onSave: (e: Edicao) => Promise<void> }) {
  const [g, setG] = useState(100)
  useEffect(() => { if (edit) setG(edit.grams) }, [edit])
  const f = edit ? FOOD_MAP.get(edit.foodId) : undefined
  const m = f ? macrosDe(f.id, g) : undefined
  return (
    <Sheet open={!!edit} onClose={onClose} title={f?.nome}>
      {edit && (
        <div className="space-y-5">
          <QuantidadeAlimento foodId={edit.foodId} grams={g} onChange={setG} />
          <p className="text-center text-sm text-zinc-400 tabular">{m && `${fmt(m.kcal)} kcal · ${fmt(m.p)}g proteína`}</p>
          {edit.plano && <p className="text-center text-xs text-zinc-500">Salvar marca este item como comido, com essa quantidade.</p>}
          <Button className="w-full" disabled={!dentro(g, LIMITES.porcaoG)} onClick={async () => { await onSave({ ...edit, grams: g }); onClose() }}>Salvar</Button>
        </div>
      )}
    </Sheet>
  )
}

function Line({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  const passou = max > 0 && v > max * 1.1
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs"><span className="text-zinc-400">{label}</span><span className={cn('tabular', passou ? 'text-rose' : 'text-zinc-300')}>{fmt(v)}/{fmt(max)}g</span></div>
      <Bar value={v} max={max} color={passou ? 'bg-rose' : color} />
    </div>
  )
}

// ---------------------------------------------------------------------------------------
// Plano automático
// ---------------------------------------------------------------------------------------

function Auto({ profile, onDiario }: { profile: Profile; onDiario: () => void }) {
  const metas = useMetasDoDia()
  const saved = useDietPlan()
  const prefs: PrefsDieta = profile.dieta ?? {}
  const [orc, setOrc] = useState(profile.orcamentoMensal)
  const [seed, setSeed] = useState(saved?.seed ?? 1)
  const [plano, setPlano] = useState<DietaGerada>()
  const [compras, setCompras] = useState(false)
  const [loading, setLoading] = useState(false)
  const [salvou, setSalvou] = useState(false)
  const orcOk = dentro(orc, LIMITES.orcamentoMensal)
  const excluir = prefs.excluir ?? []
  const nRef = prefs.refeicoes ?? (metas ? refeicoesPadrao(profile.objetivo, metas.kcal - metas.extraCardio) : 4)

  const gerar = (s = seed, p: PrefsDieta = prefs) => {
    if (!metas || !orcOk) return
    setLoading(true)
    setSalvou(false)
    requestAnimationFrame(() => {
      setPlano(gerarDieta({ kcal: metas.kcal - metas.extraCardio, proteina: metas.proteina, gordura: metas.gordura, carbo: metas.carbo }, profile.objetivo, orc / 30, s, p))
      setLoading(false)
    })
  }
  async function mudarPrefs(x: Partial<PrefsDieta>) {
    const p = { ...prefs, ...x }
    await db.profile.update('me', { dieta: p })
    if (plano || saved) gerar(seed, p)
  }
  async function salvarOrcamento() {
    if (orcOk && orc !== profile.orcamentoMensal) await db.profile.update('me', { orcamentoMensal: orc })
  }

  // Mostra o plano salvo, se existir, até o usuário gerar outro
  const mostrado: DietaGerada | undefined = plano ?? (saved ? { meals: saved.meals, total: somaMacros(saved.meals.flatMap((m) => m.items)), custoDia: saved.custoDia, dentroOrcamento: true, pctSujo: 0 } : undefined)
  if (!metas) return null

  async function salvar() {
    if (!plano) return
    await db.dietPlans.put({ id: 'atual', criadoEm: today(), objetivo: profile.objetivo, kcal: plano.total.kcal, meals: plano.meals, custoDia: plano.custoDia, seed })
    await salvarOrcamento()
    setPlano(undefined)
    setSalvou(true)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
      <div className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card className="space-y-4">
          <SectionTitle><span className="flex items-center gap-2"><Wallet size={15} /> Orçamento</span></SectionTitle>
          <Input
            type="number" inputMode="numeric" label="Quanto pode gastar por mês" suffix="R$" min={LIMITES.orcamentoMensal.min} max={LIMITES.orcamentoMensal.max}
            value={orc || ''} onChange={(e) => setOrc(Math.round(+e.target.value))} onBlur={salvarOrcamento}
            erro={erroFaixa(orc, LIMITES.orcamentoMensal)} dica={textoFaixa(LIMITES.orcamentoMensal)}
          />
          {orcOk && <p className="text-sm text-zinc-400">≈ <span className="font-semibold text-zinc-200 tabular">{brl(orc / 30)}</span> por dia</p>}
          <div className="rounded-2xl bg-white/[0.04] p-3 text-sm">
            <p className="text-zinc-400">Metas usadas</p>
            <p className="mt-1 font-semibold tabular">{fmt(metas.kcal - metas.extraCardio)} kcal · P {fmt(metas.proteina)} · C {fmt(metas.carbo)} · G {fmt(metas.gordura)}</p>
          </div>
          {profile.objetivo === 'bulking_sujo' && <p className="text-xs text-amber">Bulking agressivo: ~25% das calorias vêm de alimentos "sujos" (doces, fast food, refrigerante).</p>}
          <Button className="w-full" onClick={() => { const s = plano ? seed + 1 : seed; setSeed(s); gerar(s) }} disabled={loading || !orcOk}>
            <RefreshCw size={16} className={cn(loading && 'animate-spin')} /> {plano || saved ? 'Gerar outra opção' : 'Gerar plano'}
          </Button>
        </Card>

        <Card className="space-y-4">
          <SectionTitle><span className="flex items-center gap-2"><Settings2 size={15} /> Preferências</span></SectionTitle>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">Refeições por dia</span>
            <Segmented<number> value={nRef} onChange={(v) => mudarPrefs({ refeicoes: v })} options={OPCOES_REFEICOES.map((n) => ({ value: n, label: `${n}` }))} />
            <p className="mt-1.5 text-xs text-zinc-500">{nomesDasRefeicoes(nRef).join(', ')}.</p>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">Tipo de alimentação</span>
            <Segmented<RestricaoDieta> size="sm" value={prefs.restricao ?? 'nenhuma'} onChange={(v) => mudarPrefs({ restricao: v })} options={(Object.keys(RESTRICOES) as RestricaoDieta[]).map((r) => ({ value: r, label: RESTRICOES[r] }))} />
          </div>
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm"><span className="block font-medium">Usar suplementos</span><span className="text-xs text-zinc-500">Whey, albumina e hipercalórico</span></span>
            <input type="checkbox" className="h-5 w-5 accent-lime" checked={prefs.suplementos !== false} onChange={(e) => mudarPrefs({ suplementos: e.target.checked })} />
          </label>
          {excluir.length > 0 && (
            <div>
              <p className="mb-2 text-xs text-zinc-500">Fora do plano ({excluir.length}). Toque para voltar.</p>
              <div className="flex flex-wrap gap-1.5">
                {excluir.map((id) => (
                  <button key={id} onClick={() => mudarPrefs({ excluir: excluir.filter((x) => x !== id) })} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/10">
                    {FOOD_MAP.get(id)?.nome} ✕
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>
        <p className="px-1 text-xs text-zinc-500">Preços médios de varejo (Procon-SP/DIEESE e estimativas, 2026). Macros da TACO para alimentos crus, salvo indicação. Pesos por unidade das tabelas de medidas caseiras.</p>
      </div>

      <div className="space-y-3">
        {!mostrado ? (
          <Card className="grid place-items-center py-16 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-lime/15 text-lime"><Sparkles /></div>
            <p className="mt-4 text-lg font-semibold">Monte sua dieta em 1 toque</p>
            <p className="mt-1 max-w-sm text-sm text-zinc-400">O app escolhe alimentos do dia a dia brasileiro, ajusta as quantidades às suas metas e mantém o custo dentro do orçamento.</p>
            <Button className="mt-5" disabled={!orcOk} onClick={() => gerar()}><Sparkles size={16} /> Gerar plano</Button>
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
              {plano && <p className="mt-3 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-300">Este plano ainda não foi salvo. Salve para ele aparecer no Diário todos os dias.</p>}
              {salvou && <p className="mt-3 rounded-2xl bg-lime/10 px-4 py-3 text-sm text-lime">Plano salvo. Ele aparece no Diário todos os dias a partir de hoje: é só marcar o que comeu.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {plano && <Button size="sm" onClick={salvar}><Check size={15} /> Salvar como meu plano</Button>}
                {!plano && saved && <Button size="sm" variant="secondary" onClick={onDiario}><CalendarCheck size={15} /> Marcar no diário</Button>}
                <Button size="sm" variant="secondary" onClick={() => setCompras(true)}><ShoppingCart size={15} /> Lista de compras</Button>
              </div>
              {!plano && saved && !salvou && <p className="mt-3 text-xs text-zinc-500">Plano salvo em {fmtLong(saved.criadoEm).toLowerCase()}. Vale para todos os dias desde então.</p>}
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
                      const gramas = textoGramas(it.foodId, it.grams)
                      return (
                        <li key={it.foodId} className="group flex items-center gap-3 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2"><span className="truncate">{f.nome}</span>{f.qualidade === 'sujo' && <Badge tone="rose">sujo</Badge>}</p>
                            <p className="text-xs text-zinc-500">{gramas ? `${gramas} · ` : ''}{f.macros_por_100g.estado}</p>
                          </div>
                          <span className="shrink-0 text-right text-sm tabular"><span className="font-semibold">{textoQtd(it.foodId, it.grams)}</span><span className="block text-xs text-zinc-500">{fmt(mm.kcal)} kcal</span></span>
                          <button title="Não gosto / trocar" onClick={() => mudarPrefs({ excluir: [...excluir, it.foodId] })} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-600 transition hover:bg-white/5 hover:text-rose" aria-label={`Tirar ${f.nome} do plano`}>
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
  const grupos = useMemo(() => {
    const m = new Map<string, number>()
    for (const meal of plano?.meals ?? []) for (const it of meal.items) m.set(it.foodId, (m.get(it.foodId) ?? 0) + it.grams)
    const itens = [...m.entries()].map(([id, g]) => itemDeCompra(id, g * dias)).filter((x) => !!x)
    const porCat = new Map<string, typeof itens>()
    for (const it of itens) {
      const cat = FOOD_MAP.get(it.foodId)!.categoria
      porCat.set(cat, [...(porCat.get(cat) ?? []), it])
    }
    return [...porCat.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [plano, dias])
  const total = grupos.flatMap(([, l]) => l).reduce((s, i) => s + i.custo, 0)
  return (
    <Sheet open={open} onClose={onClose} title="Lista de compras">
      <Segmented value={dias} onChange={setDias} options={[{ value: 7, label: '1 semana' }, { value: 15, label: '15 dias' }, { value: 30, label: '1 mês' }]} />
      <div className="mt-4 space-y-4">
        {grupos.map(([cat, itens]) => (
          <div key={cat}>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{CATEGORIAS_ALIMENTO[cat] ?? cat}</p>
            <ul className="divide-y divide-white/[0.05]">
              {itens.map((it) => (
                <li key={it.foodId} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate">{FOOD_MAP.get(it.foodId)!.nome}</span>
                    <span className="text-sm font-semibold text-zinc-200 tabular">{it.texto}</span>
                    {it.detalhe && <span className="text-xs text-zinc-500"> · {it.detalhe}</span>}
                  </span>
                  <span className="shrink-0 text-sm text-zinc-400 tabular">{brl(it.custo)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-lime/10 px-4 py-3">
        <span className="text-sm text-zinc-300">Total estimado</span>
        <span className="text-lg font-semibold text-lime tabular">{brl(total)}</span>
      </div>
      <p className="mt-2 text-xs text-zinc-500">Embalados contam o pacote inteiro. Carnes, frutas e verduras são por peso, já com casca, osso e talo.</p>
    </Sheet>
  )
}
