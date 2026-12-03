import { useMemo, useState } from 'react'
import { Badge, Input, Segmented, cn, fmt } from './ui'
import { LIMITES, dentro, erroFaixa, faixaPesoMeta, limitar, textoFaixa } from '../lib/limites'
import { Figura2D } from './Figura2D'
import { ESTADOS, ESTADOS_META, PERGUNTAS, bfEstimado, bfMarinha, bfQuestionario, estadoCorporal, personagemDe, pesoParaEstado, type EstadoId } from '../lib/corpo'
import type { Profile, Sexo } from '../lib/types'

type Modo = 'quiz' | 'fita' | 'manual'

/** Estima o % de gordura por questionário visual, fita métrica (Marinha dos EUA) ou valor conhecido */
/** `onValido(false)` avisa quando o valor digitado (fita ou % manual) está fora da faixa */
export function EstimativaGordura({ p, onChange, onValido }: { p: Profile; onChange: (bf: number | undefined, fonte: Profile['gorduraFonte']) => void; onValido?: (ok: boolean) => void }) {
  const [modo, setModo] = useState<Modo>(p.gorduraFonte === 'marinha' ? 'fita' : p.gorduraFonte === 'manual' ? 'manual' : 'quiz')
  const [resp, setResp] = useState<Record<string, number>>({})
  const [fita, setFita] = useState({ cintura: 0, pescoco: 0, quadril: 0 })
  const [manual, setManual] = useState<number | undefined>(p.gorduraFonte === 'manual' ? p.gorduraPct : undefined)

  // `man` vem num objeto para que "campo vazio" (undefined) não caia no valor antigo
  const atualizar = (m: Modo, r = resp, f = fita, manObj?: { v: number | undefined }) => {
    const man = manObj ? manObj.v : manual
    const vazio = (v?: number) => !v
    const okFita = (['cintura', 'pescoco', 'quadril'] as const).every((k) => vazio(f[k]) || dentro(f[k], LIMITES[k]))
    onValido?.(m === 'quiz' || (m === 'fita' ? okFita : vazio(man) || dentro(man, LIMITES.gorduraPct)))
    if (m === 'quiz') onChange(round1(bfQuestionario(p.sexo, r)), 'questionario')
    else if (m === 'fita') {
      const okFita = dentro(f.cintura, LIMITES.cintura) && dentro(f.pescoco, LIMITES.pescoco) && (p.sexo === 'M' || dentro(f.quadril, LIMITES.quadril))
      const bf = okFita ? round1(bfMarinha(p.sexo, p.alturaCm, f.cintura, f.pescoco, f.quadril || undefined)) : undefined
      onChange(bf !== undefined && dentro(bf, LIMITES.gorduraPct) ? bf : undefined, 'marinha')
    } else onChange(dentro(man, LIMITES.gorduraPct) ? man : undefined, 'manual')
  }

  return (
    <div className="space-y-4">
      <Segmented<Modo> value={modo} onChange={(m) => { setModo(m); atualizar(m) }} options={[{ value: 'quiz', label: 'Pelo espelho' }, { value: 'fita', label: 'Fita métrica' }, { value: 'manual', label: 'Sei meu %' }]} />
      {modo === 'quiz' && (
        <div className="space-y-5">
          {PERGUNTAS.map((q) => (
            <div key={q.id}>
              <p className="mb-2 text-[15px] font-medium">{q.texto}</p>
              <div className="flex flex-wrap gap-2">
                {q.opcoes.map((o, i) => (
                  <button key={o.label} type="button" onClick={() => { const r = { ...resp, [q.id]: i }; setResp(r); atualizar('quiz', r) }}
                    className={cn('rounded-2xl border px-3.5 py-2 text-left text-sm transition', resp[q.id] === i ? 'border-lime/60 bg-lime/15 text-lime' : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.06]')}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="text-xs text-zinc-500">Estimativa aproximada (±4 pontos). Para mais precisão, use a fita métrica ou uma bioimpedância.</p>
        </div>
      )}
      {modo === 'fita' && (
        <div className="space-y-3">
          <div className={cn('grid gap-3', p.sexo === 'F' ? 'grid-cols-3' : 'grid-cols-2')}>
            <Input label="Cintura (no umbigo)" type="number" inputMode="decimal" suffix="cm" erro={erroFaixa(fita.cintura, LIMITES.cintura, false)} value={fita.cintura || ''} onChange={(e) => { const f = { ...fita, cintura: +e.target.value }; setFita(f); atualizar('fita', resp, f) }} />
            <Input label="Pescoço" type="number" inputMode="decimal" suffix="cm" erro={erroFaixa(fita.pescoco, LIMITES.pescoco, false)} value={fita.pescoco || ''} onChange={(e) => { const f = { ...fita, pescoco: +e.target.value }; setFita(f); atualizar('fita', resp, f) }} />
            {p.sexo === 'F' && <Input label="Quadril" type="number" inputMode="decimal" suffix="cm" erro={erroFaixa(fita.quadril, LIMITES.quadril, false)} value={fita.quadril || ''} onChange={(e) => { const f = { ...fita, quadril: +e.target.value }; setFita(f); atualizar('fita', resp, f) }} />}
          </div>
          <p className="text-xs text-zinc-500">Fórmula da Marinha dos EUA (Hodgdon e Beckett, 1984). Meça relaxado, pela manhã, com a fita reta.</p>
        </div>
      )}
      {modo === 'manual' && (
        <Input label="Seu % de gordura" type="number" inputMode="decimal" suffix="%" placeholder="De bioimpedância, DEXA ou dobras" erro={erroFaixa(manual, LIMITES.gorduraPct, false)} dica={textoFaixa(LIMITES.gorduraPct)} value={manual ?? ''} onChange={(e) => { const v = e.target.value ? +e.target.value : undefined; setManual(v); atualizar('manual', resp, fita, { v }) }} />
      )}
    </div>
  )
}

export { personagemDe }

export function personagemMeta(sexo: Sexo, estado: EstadoId) {
  const e = ESTADOS[estado]
  const off = sexo === 'M' ? 0 : 8
  return { gordura: Math.min(1, Math.max(0, (e.bf[sexo] - off - 6) / 28)), musculo: e.musc }
}

/** Personagem atual com o estado e o % estimado */
export function CorpoAtual({ p, peso, className }: { p: Profile; peso: number; className?: string }) {
  const par = personagemDe(p, peso)
  const est = estadoCorporal(p, peso)
  const bf = bfEstimado(p, peso)
  return (
    <div className={cn('flex flex-col items-center', className)}>
      <Figura2D sexo={p.sexo} gordura={par.gordura} musculo={par.musculo} alturaCm={p.alturaCm} rotulo="Seu corpo" className="h-60 w-full max-w-[240px] sm:h-72" />
      <Badge tone="lime" className="mt-2">{ESTADOS[est].nome}</Badge>
      <p className="mt-1 text-xs text-zinc-500 tabular">~{fmt(bf)}% de gordura{p.gorduraPct ? '' : ' (estimado pelo IMC)'}</p>
    </div>
  )
}

/** Escolha de estado-meta e peso-meta */
export function EscolhaMeta({ p, peso, onChange }: { p: Profile; peso: number; onChange: (meta: { pesoKg: number; estado: string }) => void }) {
  const atual = estadoCorporal(p, peso)
  const meta = p.meta ?? { estado: atual === 'gordo' || atual === 'acima' ? 'normal' : 'atletico', pesoKg: 0 }
  const faixa = faixaPesoMeta(p.alturaCm)
  const sugeridos = useMemo(() => Object.fromEntries(ESTADOS_META.map((e) => [e, limitar(Math.round(pesoParaEstado(p, peso, e) * 2) / 2, faixaPesoMeta(p.alturaCm))])), [p, peso])
  const [txt, setTxt] = useState<string>()
  const pesoMeta = meta.pesoKg || sugeridos[meta.estado as EstadoId]
  const par = personagemDe(p, peso)
  const parMeta = personagemMeta(p.sexo, meta.estado as EstadoId)
  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-white/[0.07] bg-white/[0.03] p-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="text-center">
          <Figura2D sexo={p.sexo} gordura={par.gordura} musculo={par.musculo} alturaCm={p.alturaCm} rotulo="Seu corpo agora" className="mx-auto h-64 w-full" />
          <p className="mt-1 text-xs text-zinc-500">Agora</p>
          <p className="font-semibold">{ESTADOS[atual].nome} · {fmt(peso, 1)} kg</p>
        </div>
        <div className="text-center">
          <Figura2D sexo={p.sexo} gordura={parMeta.gordura} musculo={parMeta.musculo} alturaCm={p.alturaCm} tom="cyan" rotulo="Seu corpo na meta" className="mx-auto h-64 w-full" />
          <p className="mt-1 text-xs text-zinc-500">Meta</p>
          <p className="font-semibold text-cyan">{ESTADOS[meta.estado as EstadoId].nome} · {fmt(pesoMeta, 1)} kg</p>
        </div>
      </div>
      </div>
      <div className="space-y-2">
        {ESTADOS_META.map((e) => (
          <button key={e} type="button" onClick={() => { setTxt(undefined); onChange({ estado: e, pesoKg: sugeridos[e] }) }}
            className={cn('flex w-full items-center justify-between gap-4 rounded-2xl border p-3.5 text-left transition', meta.estado === e ? 'border-cyan/50 bg-cyan/[0.08]' : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]')}>
            <span><span className="block font-semibold">{ESTADOS[e].nome}</span><span className="text-sm text-zinc-400">{ESTADOS[e].desc}</span></span>
            <span className="shrink-0 text-right text-sm tabular text-zinc-300">~{fmt(sugeridos[e], 1)} kg<span className="block text-xs text-zinc-500">{ESTADOS[e].bf[p.sexo]}% gordura</span></span>
          </button>
        ))}
      </div>
      <Input
        label="Peso-meta (ajuste se quiser)" type="number" inputMode="decimal" step="0.5" min={faixa.min} max={faixa.max} suffix="kg"
        value={txt ?? (pesoMeta || '')}
        onChange={(e) => { setTxt(e.target.value); onChange({ estado: meta.estado, pesoKg: +e.target.value || 0.001 }) }}
        onBlur={() => { if (txt === '') onChange({ estado: meta.estado, pesoKg: sugeridos[meta.estado as EstadoId] }); setTxt(undefined) }}
        erro={txt !== undefined && !txt ? 'Preencha o peso-meta.' : erroFaixa(pesoMeta, faixa, false)}
        dica={`Para a sua altura: entre ${fmt(faixa.min, 1)} e ${fmt(faixa.max, 1)} kg (IMC de 18,5 a 35).`}
      />
      <p className="text-xs text-zinc-500">O peso sugerido mantém sua massa magra atual{meta.estado === 'forte' || meta.estado === 'atletico' ? ' e soma um pouco de músculo' : ''}, mudando só a gordura.</p>
    </div>
  )
}

const round1 = (v?: number) => (v === undefined || !Number.isFinite(v) ? undefined : Math.round(v * 10) / 10)
