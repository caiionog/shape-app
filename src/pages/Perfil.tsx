import { useRef, useState } from 'react'
import { ChevronRight, Cloud, CloudOff, Download, LogIn, LogOut, Pencil, RefreshCw, RotateCcw, Smartphone, Sparkles, Trophy, Upload, UserPlus } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Bar, Button, Card, SectionTitle, Sheet, brl, cn, fmt } from '../components/ui'
import { LIMITES, dentro, faixaPesoMeta } from '../lib/limites'
import { db, exportAll, importAll, resetAll } from '../lib/db'
import { abrirInstalacao, dentroDeIframe, jaInstalado, plataforma } from '../lib/instalar'
import { useConquistas, useConta, useMetasDoDia, useNuvem } from '../lib/hooks'
import { CadastroSheet, type ModoConta } from '../components/Conta'
import { nuvemConfigurada, sair, sincronizarAgora, type EstadoNuvem } from '../lib/nuvem'
import { Amostra } from '../components/Itens'
import { ITEM_MAP, RARIDADES } from '../lib/itens'
import { servidorLocal } from '../lib/conta'
import { NIVEL_ATIVIDADE, OBJETIVOS, ffmi, imc } from '../lib/science'
import { SPLIT_MAP } from '../lib/splits'
import type { Objetivo, Profile } from '../lib/types'
import Onboarding from './Onboarding'
import { Figura2D } from '../components/Figura2D'
import { ApoiarHabitus } from '../components/Monetizacao'
import { EscolhaMeta, EstimativaGordura, personagemDe, personagemMeta } from '../components/Corpo'
import { ESTADOS, bfEstimado, estadoCorporal, metaPadrao, previsaoMeta, recomendarObjetivo, type EstadoId } from '../lib/corpo'

export default function Perfil({ profile, goTo }: { profile: Profile; goTo: (t: Tab) => void }) {
  const metas = useMetasDoDia()
  const conq = useConquistas()
  const conta = useConta()
  const [cadastro, setCadastro] = useState<ModoConta | null>(null)
  const nuvem = useNuvem()
  const [editing, setEditing] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [sheet, setSheet] = useState<'gordura' | 'meta' | null>(null)
  const [gorduraOk, setGorduraOk] = useState(true)
  const [draft, setDraft] = useState<Profile>(profile)
  const fileRef = useRef<HTMLInputElement>(null)
  if (editing) return <div className="-mx-4 sm:-mx-6"><Onboarding initial={profile} onDone={() => setEditing(false)} /></div>
  const peso = metas?.peso ?? profile.pesoInicial
  const f = ffmi(peso, profile.alturaCm, profile.gorduraPct)
  const par = personagemDe(profile, peso)
  const meta = profile.meta ?? metaPadrao(profile, peso)
  const parMeta = personagemMeta(profile.sexo, meta.estado as EstadoId)
  const estado = estadoCorporal(profile, peso)
  const bf = bfEstimado(profile, peso)
  const rec = recomendarObjetivo(profile, peso)
  const prev = previsaoMeta({ ...profile, meta }, peso)
  // Progresso do peso inicial até a meta (0 a 1); some se o peso foi para o lado oposto desde o início
  const caminho = Math.abs(profile.pesoInicial - meta.pesoKg) >= 0.3 ? Math.min(1, Math.max(0, (profile.pesoInicial - peso) / (profile.pesoInicial - meta.pesoKg))) : undefined
  const dataPrev = prev?.semanas ? new Date(Date.now() + prev.semanas * 7 * 864e5).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : ''

  async function exportar() {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `habitus-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-400">{profile.idade} anos · {profile.alturaCm} cm · {fmt(peso, 1)} kg</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{profile.nome}</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}><Pencil size={15} /> Editar</Button>
      </header>

      <Card className="relative mb-4 overflow-hidden">
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-lime/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-cyan/10 blur-3xl" />
        <SectionTitle action={<div className="flex gap-2"><Button size="sm" variant="secondary" className="whitespace-nowrap" onClick={() => { setDraft(profile); setSheet('gordura') }}><span className="sm:hidden">Gordura</span><span className="hidden sm:inline">% de gordura</span></Button><Button size="sm" variant="secondary" className="whitespace-nowrap" onClick={() => { setDraft(profile); setSheet('meta') }}><span className="sm:hidden">Meta</span><span className="hidden sm:inline">Mudar meta</span></Button></div>}>
          Seu corpo
        </SectionTitle>
        <div className="relative grid items-center gap-6 md:grid-cols-[1.6fr_1fr]">
          <div>
            <div className="grid grid-cols-2 gap-2 sm:gap-4">
              <div className="flex flex-col items-center text-center">
                <Figura2D sexo={profile.sexo} gordura={par.gordura} musculo={par.musculo} alturaCm={profile.alturaCm} rotulo="Seu corpo agora" visual={conq?.visual} className="h-72 w-full sm:h-80" />
                <p className="mt-1 text-xs text-zinc-500">Agora</p>
                <p className="text-base font-semibold sm:text-lg">{ESTADOS[estado].nome}</p>
                <p className="text-xs text-zinc-400 tabular sm:text-sm">{fmt(peso, 1)} kg · ~{fmt(bf)}% gordura</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <Figura2D sexo={profile.sexo} gordura={parMeta.gordura} musculo={parMeta.musculo} alturaCm={profile.alturaCm} tom="cyan" rotulo="Seu corpo na meta" visual={conq?.visual} className="h-72 w-full sm:h-80" />
                <p className="mt-1 text-xs text-zinc-500">Meta</p>
                <p className="text-base font-semibold text-cyan sm:text-lg">{ESTADOS[meta.estado as EstadoId].nome}</p>
                <p className="text-xs text-zinc-400 tabular sm:text-sm">{fmt(meta.pesoKg, 1)} kg · ~{ESTADOS[meta.estado as EstadoId].bf[profile.sexo]}% gordura</p>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="rounded-2xl bg-white/[0.04] p-4">
              <p className="text-sm text-zinc-400">Faltam</p>
              <p className="text-3xl font-semibold tracking-tight tabular">{prev && Math.abs(prev.diff) >= 0.3 ? `${prev.diff > 0 ? '+' : '−'}${fmt(Math.abs(prev.diff), 1)} kg` : 'Meta atingida'}</p>
              <p className="mt-1 text-sm text-zinc-400">
                {prev?.semanas === undefined
                  ? 'Seu objetivo atual não leva o peso na direção da meta.'
                  : prev.semanas === 0 ? 'Agora é manter e lapidar.' : `~${fmt(prev.semanas)} semanas no ritmo de ${OBJETIVOS[profile.objetivo].nome.toLowerCase()} (${dataPrev})`}
              </p>
              {caminho !== undefined && (
                <div className="mt-3">
                  <Bar value={caminho} max={1} color="bg-cyan" />
                  <p className="mt-1.5 text-xs text-zinc-500 tabular">{fmt(caminho * 100)}% do caminho desde {fmt(profile.pesoInicial, 1)} kg</p>
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-lime/25 bg-lime/[0.05] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-lime"><Sparkles size={14} /> Recomendamos: {OBJETIVOS[rec.objetivo].nome}</p>
              <p className="mt-1 text-sm text-zinc-300">{rec.motivo}</p>
              {rec.objetivo !== profile.objetivo && <Button size="sm" className="mt-3" onClick={() => db.profile.update('me', { objetivo: rec.objetivo })}>Usar recomendação</Button>}
            </div>
          </div>
        </div>
      </Card>

      {conq && <ResumoConquistas conq={conq} sexo={profile.sexo} onAbrir={() => goTo('conquistas')} />}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <SectionTitle>Objetivo (sua escolha)</SectionTitle>
          <div className="grid grid-cols-1 gap-2">
            {(Object.keys(OBJETIVOS) as Objetivo[]).map((o) => (
              <button key={o} onClick={() => db.profile.update('me', { objetivo: o })} className={cn('flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition', profile.objetivo === o ? 'border-lime/50 bg-lime/[0.08]' : 'border-white/[0.06] hover:bg-white/[0.04]')}>
                <span className="font-medium">{OBJETIVOS[o].nome}</span>
                <span className="flex gap-1.5">{o === rec.objetivo && <Badge tone="zinc">recomendado</Badge>}{profile.objetivo === o && <Badge tone="lime">ativo</Badge>}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle>Seus números</SectionTitle>
          {metas && (
            <div className="grid grid-cols-2 gap-2 text-sm">
              <Stat k="TMB" v={`${fmt(metas.tmb)} kcal`} sub={metas.formulaTmb} />
              <Stat k="GET" v={`${fmt(metas.get)} kcal`} sub={metas.getFonte} />
              <Stat k="Meta diária" v={`${fmt(metas.kcal)} kcal`} />
              <Stat k="Proteína" v={`${fmt(metas.proteina)} g`} sub={`${fmt(metas.proteina / peso, 1)} g/kg`} />
              <Stat k="IMC" v={fmt(imc(peso, profile.alturaCm), 1)} />
              <Stat k="FFMI" v={f ? fmt(f, 1) : '—'} sub={f ? (f > 24 ? 'perto do limite natural (~25)' : 'massa magra/altura²') : 'informe % de gordura'} />
            </div>
          )}
          <div className="mt-4 space-y-2 text-sm">
            <p className="flex justify-between"><span className="text-zinc-400">Atividade</span><span>{NIVEL_ATIVIDADE[profile.nivelAtividade - 1].nome}</span></p>
            <p className="flex justify-between"><span className="text-zinc-400">Divisão</span><span>{profile.splitId ? SPLIT_MAP.get(profile.splitId)?.nome : '—'}</span></p>
            <p className="flex justify-between"><span className="text-zinc-400">Orçamento</span><span className="tabular">{brl(profile.orcamentoMensal)}/mês</span></p>
          </div>
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white/[0.04] px-4 py-3">
            <span className="text-sm"><span className="block font-medium">Somar cardio à meta</span><span className="text-xs text-zinc-500">Calorias do cardio aumentam a meta do dia</span></span>
            <input type="checkbox" className="h-5 w-5 accent-lime" checked={profile.somarCardio} onChange={(e) => db.profile.update('me', { somarCardio: e.target.checked })} />
          </label>
        </Card>

        <Card>
          <SectionTitle>Conta</SectionTitle>
          {conta ? (
            <>
              <p className="font-semibold">{conta.nome} <span className="font-normal text-zinc-400">@{conta.usuario}</span></p>
              <p className="text-sm text-zinc-400">{conta.email}</p>
              {conta.modo === 'nuvem' ? (
                <StatusNuvem n={nuvem} />
              ) : (
                <p className="mt-2 text-xs text-zinc-500">Conta salva só neste aparelho desde {conta.criadoEm.split('-').reverse().join('/')}.{nuvemConfigurada && ' Ative na nuvem para guardar seus dados e usar em outro aparelho.'}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {conta.modo === 'local' && nuvemConfigurada && <Button size="sm" onClick={() => setCadastro('criar')}><Cloud size={15} /> Ativar na nuvem</Button>}
                {conta.modo === 'nuvem' && nuvem.uid && <Button variant="secondary" size="sm" disabled={nuvem.fase === 'sincronizando'} onClick={() => void sincronizarAgora()}><RefreshCw size={15} className={cn(nuvem.fase === 'sincronizando' && 'animate-spin')} /> Sincronizar</Button>}
                {conta.modo === 'nuvem' && !nuvem.uid && <Button size="sm" onClick={() => setCadastro('entrar')}><LogIn size={15} /> Entrar de novo</Button>}
                <Button variant="secondary" size="sm" onClick={() => setCadastro(conta.modo === 'nuvem' ? 'editar' : 'criar')}><Pencil size={15} /> Editar</Button>
                <Button variant="ghost" size="sm" onClick={() => (conta.modo === 'nuvem' ? void sair() : void servidorLocal.sair())}><LogOut size={15} /> Sair da conta</Button>
              </div>
              {conta.modo === 'nuvem' && <p className="mt-3 text-xs text-zinc-500">Ao sair, seus dados continuam neste aparelho.</p>}
            </>
          ) : (
            <>
              <p className="text-sm text-zinc-400">{nuvemConfigurada ? 'Crie uma conta para guardar seus dados na nuvem, usar o Habitus em outro aparelho e adicionar amigos pelo @usuário.' : 'Crie uma conta para ter um @usuário, adicionar amigos e comparar avatares.'}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setCadastro('criar')}><UserPlus size={15} /> Criar conta</Button>
                {nuvemConfigurada && <Button variant="secondary" size="sm" onClick={() => setCadastro('entrar')}><LogIn size={15} /> Já tenho conta</Button>}
              </div>
            </>
          )}
        </Card>

        <Card>
          <SectionTitle>Seus dados</SectionTitle>
          <p className="text-sm text-zinc-400">{conta?.modo === 'nuvem' ? 'Tudo fica salvo neste aparelho, funciona sem internet e vai para a nuvem quando há conexão.' : 'Tudo fica salvo neste aparelho e funciona sem internet. Faça backup de vez em quando.'}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={exportar}><Download size={15} /> Exportar backup</Button>
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}><Upload size={15} /> Importar</Button>
            {plataforma() !== 'desktop' && !jaInstalado() && !dentroDeIframe() && (
              <Button variant="secondary" size="sm" onClick={abrirInstalacao}><Smartphone size={15} /> Instalar o app</Button>
            )}
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try { await importAll(JSON.parse(await file.text())); location.reload() } catch { alert('Arquivo inválido') }
            }} />
          </div>
        </Card>

        <Card className="border-rose/20">
          <SectionTitle>Resetar tudo</SectionTitle>
          <p className="text-sm text-zinc-400">Apaga todos os seus dados deste aparelho e o app volta para o cadastro inicial, como se fosse a primeira vez.</p>
          <Button variant="danger" size="sm" className="mt-4" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Resetar tudo</Button>
        </Card>

        <Card>
          <SectionTitle>Sobre</SectionTitle>
          <p className="text-sm leading-relaxed text-zinc-400">
            Cálculos baseados em Mifflin-St Jeor / Cunningham (TMB), Morton et al. 2018 (proteína), Schoenfeld 2017 e Pelland 2024 (volume), Helms 2014 e Iraki 2019 (bulking/cutting) e Compendium of Physical Activities (cardio). O app informa, não prescreve: para gestantes, menores de idade, doenças renais, diabetes ou histórico de transtorno alimentar, procure nutricionista e médico.
          </p>
          <ApoiarHabitus />
        </Card>
      </div>

      <Sheet open={sheet === 'gordura'} onClose={() => setSheet(null)} title="Estimar % de gordura">
        <EstimativaGordura p={profile} onValido={setGorduraOk} onChange={(bf, fonte) => setDraft({ ...profile, gorduraPct: bf, gorduraFonte: fonte })} />
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.04] px-4 py-3">
          <span className="text-sm text-zinc-400">Resultado</span>
          <span className="font-semibold tabular">{draft.gorduraPct !== undefined ? `${fmt(draft.gorduraPct, 1)}% · ${ESTADOS[estadoCorporal(draft, peso)].nome}` : '—'}</span>
        </div>
        <Button className="mt-4 w-full" disabled={!gorduraOk || !dentro(draft.gorduraPct, LIMITES.gorduraPct)} onClick={async () => { await db.profile.update('me', { gorduraPct: draft.gorduraPct, gorduraFonte: draft.gorduraFonte }); setSheet(null) }}>Salvar</Button>
      </Sheet>
      <Sheet open={sheet === 'meta'} onClose={() => setSheet(null)} title="Sua meta" wide>
        <EscolhaMeta p={{ ...profile, meta: draft.meta ?? meta }} peso={peso} onChange={(m) => setDraft({ ...draft, meta: m })} />
        <Button className="mt-4 w-full" disabled={!dentro((draft.meta ?? meta).pesoKg, faixaPesoMeta(profile.alturaCm))} onClick={async () => { await db.profile.update('me', { meta: draft.meta ?? meta }); setSheet(null) }}>Salvar meta</Button>
      </Sheet>

      {conta !== null && <CadastroSheet key={cadastro ?? 'fechado'} open={!!cadastro} modo={cadastro ?? undefined} onClose={() => setCadastro(null)} conta={conta} nomeSugerido={profile.nome} />}

      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Resetar tudo?">
        <p className="text-sm text-zinc-400">Isso apaga deste aparelho:</p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-300">perfil e meta, treinos, refeições e plano de dieta, pesagens, cardio, check-ins, conquistas e itens, conta e amigos.</p>
        <p className="mt-3 text-sm text-zinc-400">Não dá para desfazer. Se quiser guardar, exporte um backup antes.{conta?.modo === 'nuvem' && ' O que já está na nuvem continua na sua conta: é só entrar de novo.'}</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={exportar}><Download size={15} /> Exportar backup</Button>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmReset(false)}>Cancelar</Button>
          <Button variant="danger" className="flex-1" onClick={resetAll}>Resetar tudo</Button>
        </div>
      </Sheet>
    </div>
  )
}

function ResumoConquistas({ conq, sexo, onAbrir }: { conq: NonNullable<ReturnType<typeof useConquistas>>; sexo: Profile['sexo']; onAbrir: () => void }) {
  const obtidas = conq.estados.filter((e) => e.obtida).length
  const proxima = conq.estados.filter((e) => !e.obtida).sort((a, b) => b.progresso - a.progresso)[0]
  const itemProx = proxima ? ITEM_MAP.get(proxima.conquista.item) : undefined
  const equipados = Object.values(conq.visual).map((id) => ITEM_MAP.get(id!)).filter((x) => !!x)
  return (
    <button onClick={onAbrir} className="group mb-4 block w-full text-left">
      <Card className="relative overflow-hidden transition group-hover:border-white/15">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-amber/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber/15 text-amber"><Trophy size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Conquistas e itens</p>
            <p className="font-semibold">{obtidas} de {conq.estados.length} conquistas{equipados.length ? ` · vestindo ${equipados.map((i) => i.nome).join(', ')}` : ''}</p>
            {proxima && itemProx && (
              <p className="mt-0.5 text-sm text-zinc-400">
                Próxima: {proxima.conquista.descricao(sexo)} <span style={{ color: RARIDADES[itemProx.raridade].cor }}>{itemProx.nome}</span>
              </p>
            )}
          </div>
          {itemProx && <Amostra item={itemProx} className="hidden sm:grid" />}
          <ChevronRight size={20} className="text-zinc-500 transition group-hover:translate-x-0.5 group-hover:text-zinc-300" />
        </div>
      </Card>
    </button>
  )
}

function Stat({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-3">
      <p className="text-xs text-zinc-500">{k}</p>
      <p className="font-semibold tabular">{v}</p>
      {sub && <p className="text-[11px] text-zinc-500">{sub}</p>}
    </div>
  )
}

/** Linha de status da sincronização no cartão da conta */
function StatusNuvem({ n }: { n: EstadoNuvem }) {
  const hora = (t: number) => {
    const d = new Date(t)
    const hoje = new Date().toDateString() === d.toDateString()
    return hoje ? `às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : `em ${d.toLocaleDateString('pt-BR')}`
  }
  const pend = n.pendentes ? ` ${n.pendentes} ${n.pendentes === 1 ? 'mudança espera' : 'mudanças esperam'} para subir.` : ''
  const [icone, texto, cor] =
    !n.uid ? [CloudOff, 'Sessão encerrada neste aparelho. Entre de novo para sincronizar.', 'text-amber']
      : n.fase === 'sincronizando' ? [RefreshCw, 'Sincronizando…', 'text-zinc-400']
        : n.fase === 'offline' ? [CloudOff, `Sem internet. Sincroniza quando a conexão voltar.${pend}`, 'text-amber']
          : n.fase === 'erro' ? [CloudOff, `Não deu para sincronizar: ${n.erro ?? 'erro desconhecido'}.${pend}`, 'text-rose']
            : n.ultima ? [Cloud, `Sincronizado ${hora(n.ultima)}.${pend}`, 'text-lime']
              : [Cloud, 'Conectado à nuvem.', 'text-lime']
  const Icone = icone
  return <p className={cn('mt-2 flex items-start gap-1.5 text-xs', cor)}><Icone size={14} className="mt-px shrink-0" /> {texto}</p>
}
