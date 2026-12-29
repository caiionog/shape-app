import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, LogIn, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, Input, Segmented, cn, fmt, brl } from '../components/ui'
import { db, upsertWeight } from '../lib/db'
import { today } from '../lib/date'
import { NIVEL_ATIVIDADE, OBJETIVOS, metas } from '../lib/science'
import { recomendarSplits } from '../lib/splits'
import { metaPadrao, recomendarObjetivo } from '../lib/corpo'
import { LIMITES, dentro, erroFaixa, faixaPesoMeta, textoFaixa } from '../lib/limites'
import { CorpoAtual, EscolhaMeta, EstimativaGordura } from '../components/Corpo'
import { CadastroSheet } from '../components/Conta'
import { nuvemConfigurada } from '../lib/nuvem'
import { useNuvem } from '../lib/hooks'
import type { Experiencia, Objetivo, Profile, Sexo } from '../lib/types'

const STEPS = ['Você', 'Corpo', 'Gordura', 'Rotina', 'Meta', 'Objetivo', 'Orçamento', 'Resumo'] as const

export default function Onboarding({ initial, onDone }: { initial?: Profile; onDone?: () => void }) {
  const [step, setStep] = useState(0)
  const [entrar, setEntrar] = useState(false)
  const nuvem = useNuvem()
  const [dir, setDir] = useState(1)
  const [p, setP] = useState<Profile>(
    initial ?? {
      id: 'me', nome: '', sexo: 'M', idade: 25, alturaCm: 175, pesoInicial: 75, nivelAtividade: 3,
      experiencia: 'iniciante', objetivo: 'bulking_limpo', diasTreino: 4, orcamentoMensal: 900, somarCardio: true,
      criadoEm: today(),
    },
  )
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }))
  const m = useMemo(() => metas(p, p.pesoInicial), [p])
  const rec = useMemo(() => recomendarObjetivo({ ...p, meta: p.meta ?? metaPadrao(p, p.pesoInicial) }, p.pesoInicial), [p])
  const recs = useMemo(() => recomendarSplits(p.diasTreino, p.experiencia, p.sexo), [p.diasTreino, p.experiencia, p.sexo])

  const metaAtual = p.meta ?? metaPadrao(p, p.pesoInicial)
  const [gorduraOk, setGorduraOk] = useState(true)
  const valid = [
    p.nome.trim().length > 0 && dentro(p.idade, LIMITES.idade),
    dentro(p.alturaCm, LIMITES.alturaCm) && dentro(p.pesoInicial, LIMITES.pesoKg),
    gorduraOk && (p.gorduraPct === undefined || dentro(p.gorduraPct, LIMITES.gorduraPct)),
    true,
    dentro(metaAtual.pesoKg, faixaPesoMeta(p.alturaCm)),
    true,
    dentro(p.orcamentoMensal, LIMITES.orcamentoMensal),
    true,
  ][step]

  const [objTocado, setObjTocado] = useState(!!initial)
  const go = (d: number) => {
    setDir(d)
    if (step + d === 5 && !objTocado) set('objetivo', rec.objetivo)
    setStep((s) => s + d)
  }

  async function finish() {
    const splitId = p.splitId ?? recs[0].split.id
    await db.profile.put({ ...p, splitId, meta: p.meta ?? metaPadrao(p, p.pesoInicial) })
    if (!initial) await upsertWeight(today(), p.pesoInicial)
    onDone?.()
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-8 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <div className="mb-8 flex items-center gap-3">
        {step > 0 ? (
          <button onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-zinc-300 hover:bg-white/10" aria-label="Voltar">
            <ArrowLeft size={18} />
          </button>
        ) : <div className="h-10 w-10" />}
        <div className="flex flex-1 gap-1.5">
          {STEPS.map((s, i) => (
            <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
              <motion.div className="h-full bg-lime" initial={false} animate={{ width: i <= step ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
            </div>
          ))}
        </div>
        <span className="w-10 text-right text-sm text-zinc-500 tabular">{step + 1}/{STEPS.length}</span>
      </div>

      <div className="relative flex-1">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -40 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {step === 0 && (
              <>
                <Header kicker={initial ? 'Editar perfil' : 'Bem-vindo ao Habitus'} title="Vamos montar seu plano" sub="Treino, dieta e evolução calculados com base em ciência. Tudo fica salvo no seu aparelho e, se quiser, na sua conta." />
                {!initial && nuvemConfigurada && (
                  nuvem.uid ? (
                    <p className="rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-400">{nuvem.fase === 'sincronizando' ? 'Buscando seus dados na nuvem…' : 'Você entrou, mas sua conta ainda não tem perfil. Preencha abaixo.'}</p>
                  ) : (
                    <button type="button" onClick={() => setEntrar(true)} className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left text-sm transition hover:bg-white/[0.07]">
                      <LogIn size={18} className="shrink-0 text-lime" />
                      <span><span className="block font-medium text-zinc-100">Já tenho conta</span><span className="text-zinc-400">Entre para trazer seus treinos e sua dieta.</span></span>
                    </button>
                  )
                )}
                <Input label="Como podemos te chamar?" placeholder="Seu nome" value={p.nome} onChange={(e) => set('nome', e.target.value)} autoFocus />
                <div>
                  <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">Sexo biológico (usado nas fórmulas)</span>
                  <Segmented<Sexo> value={p.sexo} onChange={(v) => set('sexo', v)} options={[{ value: 'M', label: 'Masculino' }, { value: 'F', label: 'Feminino' }]} />
                </div>
                <Input label="Idade" type="number" inputMode="numeric" min={LIMITES.idade.min} max={LIMITES.idade.max} suffix="anos" value={p.idade || ''} onChange={(e) => set('idade', Math.round(+e.target.value))} erro={erroFaixa(p.idade, LIMITES.idade, false)} />
                {dentro(p.idade, LIMITES.idade) && p.idade < 18 && <p className="text-sm text-amber">Menores de 18 anos: metas agressivas ficam desativadas. Procure um profissional.</p>}
              </>
            )}
            {step === 1 && (
              <>
                <Header kicker="Corpo" title="Suas medidas" sub="O peso será atualizado conforme você registrar a balança." />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Altura" type="number" inputMode="numeric" min={LIMITES.alturaCm.min} max={LIMITES.alturaCm.max} suffix="cm" value={p.alturaCm || ''} onChange={(e) => set('alturaCm', Math.round(+e.target.value))} erro={erroFaixa(p.alturaCm, LIMITES.alturaCm, false)} />
                  <Input label="Peso atual" type="number" inputMode="decimal" step="0.1" min={LIMITES.pesoKg.min} max={LIMITES.pesoKg.max} suffix="kg" value={p.pesoInicial || ''} onChange={(e) => set('pesoInicial', +e.target.value)} erro={erroFaixa(p.pesoInicial, LIMITES.pesoKg, false)} />
                </div>

                {valid && <Card className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-400">Taxa metabólica basal</p>
                    <p className="text-2xl font-semibold tabular">{fmt(m.tmb)} <span className="text-base text-zinc-500">kcal</span></p>
                  </div>
                  <Badge tone="cyan">{m.formulaTmb}</Badge>
                </Card>}
              </>
            )}
            {step === 2 && (
              <>
                <Header kicker="Gordura corporal" title="Como está seu corpo hoje?" sub="Não precisa ser exato. Isso define seu personagem, o seu estado e o objetivo que faz mais sentido." />
                <div className="grid items-start gap-5 sm:grid-cols-[1fr_240px]">
                  <EstimativaGordura p={p} onValido={setGorduraOk} onChange={(bf, fonte) => setP((x) => ({ ...x, gorduraPct: bf, gorduraFonte: bf === undefined ? undefined : fonte, meta: undefined }))} />
                  <CorpoAtual p={p} peso={p.pesoInicial} className="order-first sm:order-none" />
                </div>
              </>
            )}
            {step === 4 && (
              <>
                <Header kicker="Meta" title="Onde você quer chegar?" sub="Escolha o físico que você busca. O app calcula um peso-meta e o tempo estimado." />
                <EscolhaMeta p={{ ...p, meta: metaAtual }} peso={p.pesoInicial} onChange={(meta) => set('meta', meta)} />
              </>
            )}
            {step === 3 && (
              <>
                <Header kicker="Rotina" title="Quanto você se movimenta?" sub="Na dúvida, escolha um nível abaixo. O app corrige pelo seu peso real depois de 2 semanas." />
                <div className="space-y-2">
                  {NIVEL_ATIVIDADE.map((n) => (
                    <Option key={n.n} active={p.nivelAtividade === n.n} onClick={() => set('nivelAtividade', n.n as Profile['nivelAtividade'])} title={n.nome} desc={n.desc} />
                  ))}
                </div>
                <div>
                  <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">Tempo de treino</span>
                  <Segmented<Experiencia> value={p.experiencia} onChange={(v) => set('experiencia', v)} options={[
                    { value: 'iniciante', label: '< 1 ano' }, { value: 'intermediario', label: '1–3 anos' }, { value: 'avancado', label: '3+ anos' },
                  ]} />
                </div>
                <div>
                  <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">Dias de musculação por semana</span>
                  <Segmented<number> value={p.diasTreino} onChange={(v) => set('diasTreino', v)} options={[2, 3, 4, 5, 6].map((d) => ({ value: d, label: `${d}` }))} />
                </div>
              </>
            )}
            {step === 5 && (
              <>
                <Header kicker="Objetivo" title="Qual fase você quer agora?" sub="A escolha é sua. Abaixo está o que recomendamos para o seu corpo e a sua meta." />
                <div className="rounded-2xl border border-lime/30 bg-lime/[0.06] p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-lime"><Sparkles size={15} /> Recomendado: {OBJETIVOS[rec.objetivo].nome}</p>
                  <p className="mt-1 text-sm text-zinc-300">{rec.motivo}</p>
                </div>
                <div className="space-y-2">
                  {(Object.keys(OBJETIVOS) as Objetivo[]).map((o) => (
                    <Option key={o} active={p.objetivo === o} onClick={() => { setObjTocado(true); set('objetivo', o) }} title={<span className="flex items-center gap-2">{OBJETIVOS[o].nome}{o === rec.objetivo && <Badge tone="lime">Recomendado</Badge>}</span>} desc={OBJETIVOS[o].desc} />
                  ))}
                </div>
                {p.objetivo === 'bulking_sujo' && (
                  <p className="rounded-2xl bg-amber/10 p-4 text-sm text-amber">
                    Bulking agressivo ganha peso mais rápido, mas a ciência mostra que, em quem já treina, o excesso vira mais gordura que músculo. O app inclui ultraprocessados na dieta automática (~25% das calorias).
                  </p>
                )}
              </>
            )}
            {step === 6 && (
              <>
                <Header kicker="Orçamento" title="Quanto pode gastar com comida?" sub="A dieta automática escolhe os alimentos para caber nesse valor, com preços médios de 2026." />
                <Input label="Por mês" type="number" inputMode="numeric" min={LIMITES.orcamentoMensal.min} max={LIMITES.orcamentoMensal.max} suffix="R$" value={p.orcamentoMensal || ''} onChange={(e) => set('orcamentoMensal', Math.round(+e.target.value))} erro={erroFaixa(p.orcamentoMensal, LIMITES.orcamentoMensal, false)} dica={textoFaixa(LIMITES.orcamentoMensal)} />
                <div className="flex flex-wrap gap-2">
                  {[400, 600, 900, 1200, 1800].map((v) => (
                    <button key={v} onClick={() => set('orcamentoMensal', v)} className={cn('rounded-full border px-4 py-2 text-sm', p.orcamentoMensal === v ? 'border-lime/60 bg-lime/15 text-lime' : 'border-white/10 text-zinc-400')}>
                      {brl(v)}
                    </button>
                  ))}
                </div>
                <Card>
                  <p className="text-sm text-zinc-400">Isso dá por dia</p>
                  <p className="text-3xl font-semibold tabular">{brl(p.orcamentoMensal / 30)}</p>
                </Card>
              </>
            )}
            {step === 7 && (
              <>
                <Header kicker="Pronto" title={p.nome.trim() ? `${p.nome.split(' ')[0]}, seu plano inicial` : 'Seu plano inicial'} sub="Ponto de partida pelas fórmulas. Ele se ajusta conforme você registra peso e alimentação." />
                <Card className="space-y-4">
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-sm text-zinc-400">Meta diária</p>
                      <p className="text-4xl font-semibold tracking-tight tabular">{fmt(m.kcal)} <span className="text-lg text-zinc-500">kcal</span></p>
                    </div>
                    <Badge tone="lime">{OBJETIVOS[p.objetivo].nome}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Macro label="Proteína" v={m.proteina} color="text-cyan" />
                    <Macro label="Carboidrato" v={m.carbo} color="text-lime" />
                    <Macro label="Gordura" v={m.gordura} color="text-amber" />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="rounded-2xl bg-white/[0.04] p-3"><p className="text-zinc-400">Gasto diário (GET)</p><p className="font-semibold tabular">{fmt(m.get)} kcal</p></div>
                    <div className="rounded-2xl bg-white/[0.04] p-3"><p className="text-zinc-400">Ritmo-alvo</p><p className="font-semibold tabular">{m.ritmoKgSemana >= 0 ? '+' : ''}{fmt(m.ritmoKgSemana, 2)} kg/sem</p></div>
                  </div>
                  {m.alertas.map((a) => <p key={a} className="text-sm text-amber">{a}</p>)}
                </Card>
                <div>
                  <p className="mb-2 text-[13px] font-medium text-zinc-400">Divisão de treino sugerida para {p.diasTreino} dias</p>
                  <div className="space-y-2">
                    {recs.slice(0, 3).map(({ split }, i) => {
                      const active = (p.splitId ?? recs[0].split.id) === split.id
                      return (
                        <Option
                          key={split.id} active={active} onClick={() => set('splitId', split.id)}
                          title={<span className="flex items-center gap-2">{split.nome} {i === 0 && <Badge tone="lime"><Sparkles size={12} /> Melhor encaixe</Badge>}</span>}
                          desc={split.resumo}
                        />
                      )
                    })}
                  </div>
                </div>
                <p className="text-xs text-zinc-500">O app informa, não prescreve. Gestantes, menores de idade e pessoas com doenças crônicas devem ter acompanhamento de nutricionista e médico.</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="sticky bottom-0 mt-8 bg-gradient-to-t from-bg via-bg/90 to-transparent pt-4">
        {step < STEPS.length - 1 ? (
          <Button size="lg" className="w-full" disabled={!valid} onClick={() => go(1)}>
            Continuar <ArrowRight size={18} />
          </Button>
        ) : (
          <Button size="lg" className="w-full" onClick={finish}>
            <Check size={18} /> {initial ? 'Salvar alterações' : 'Começar'}
          </Button>
        )}
      </div>
      {entrar && <CadastroSheet open modo="entrar" onClose={() => setEntrar(false)} />}
    </div>
  )
}

function Header({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-lime">{kicker}</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {sub && <p className="mt-2 text-[15px] text-zinc-400">{sub}</p>}
    </div>
  )
}

function Option({ active, onClick, title, desc }: { active: boolean; onClick: () => void; title: React.ReactNode; desc: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition',
        active ? 'border-lime/50 bg-lime/[0.08]' : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]',
      )}
    >
      <div className="flex-1">
        <div className="font-semibold">{title}</div>
        <div className="mt-0.5 text-sm text-zinc-400">{desc}</div>
      </div>
      <div className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border transition', active ? 'border-lime bg-lime text-zinc-950' : 'border-white/20')}>
        {active && <Check size={14} strokeWidth={3} />}
      </div>
    </button>
  )
}

function Macro({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-3 text-center">
      <p className={cn('text-xl font-semibold tabular', color)}>{fmt(v)}g</p>
      <p className="text-xs text-zinc-400">{label}</p>
    </div>
  )
}
