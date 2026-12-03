import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Check, Clock, Copy, LogIn, Share2, Trash2, UserPlus, Users, X } from 'lucide-react'
import type { Tab } from '../App'
import { Badge, Button, Card, Empty, SectionTitle, Sheet, cn, fmt } from '../components/ui'
import { Figura2D } from '../components/Figura2D'
import { personagemDe } from '../components/Corpo'
import { CadastroSheet } from '../components/Conta'
import { db } from '../lib/db'
import { useAmigos, useConquistas, useConta, useMetasDoDia, useNuvem, useWorkouts } from '../lib/hooks'
import { atualizarAmizades, desfazer, nuvemConfigurada, pedirAmizadePor, responder } from '../lib/nuvem'
import type { ModoConta } from '../components/Conta'
import { codificar, decodificar, montarCartao } from '../lib/amigos'
import { ESTADOS, bfEstimado, estadoCorporal, type EstadoId } from '../lib/corpo'
import { CONQUISTAS } from '../lib/conquistas'
import { ITEM_MAP, RARIDADES, type Visual } from '../lib/itens'
import { fmtShort } from '../lib/date'
import type { Amigo, Profile } from '../lib/types'

export default function Amigos({ profile }: { profile: Profile; goTo: (t: Tab) => void }) {
  const conta = useConta()
  const amigos = useAmigos()
  const workouts = useWorkouts()
  const conq = useConquistas()
  const metas = useMetasDoDia()
  const [cadastro, setCadastro] = useState<ModoConta | null>(null)
  const nuvem = useNuvem()
  const naNuvem = conta?.modo === 'nuvem' && !!nuvem.uid
  const [arroba, setArroba] = useState('')
  const [pedindo, setPedindo] = useState(false)
  const [verCodigo, setVerCodigo] = useState(false)
  const [respondendo, setRespondendo] = useState<string | null>(null)
  useEffect(() => { if (naNuvem) void atualizarAmizades() }, [naNuvem])
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [comparar, setComparar] = useState<Amigo | null>(null)
  const [remover, setRemover] = useState<string | null>(null)

  const peso = metas?.peso ?? profile.pesoInicial
  // Meu cartão: o código que eu mando e a minha coluna no comparador
  const { codigo, eu } = useMemo(() => {
    if (!conta || !conq) return { codigo: '', eu: null }
    const par = personagemDe(profile, peso)
    const bf = bfEstimado(profile, peso)
    const codigo = codificar(montarCartao({ conta, profile, workouts, estados: conq.estados, gordura: par.gordura, musculo: par.musculo, estado: estadoCorporal(profile, peso), pesoKg: peso, bf, visual: conq.visual }))
    const r = decodificar(codigo)
    return { codigo, eu: r.ok ? { ...r.amigo, pesoKg: peso, bf } : null }
  }, [conta, conq, profile, peso, workouts])

  if (conta === null) return null
  const semCartao = naNuvem ? nuvem.amizades.amigos.filter((p) => !amigos.some((a) => a.nuvemId === p.id)) : []
  const share = profile.compartilhar ?? { peso: false, gordura: false }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 1800)
    } catch {
      setMsg({ ok: false, t: 'Não deu para copiar aqui. Selecione o código e copie.' })
    }
  }
  async function compartilhar() {
    try {
      await navigator.share({ title: 'Meu Habitus', text: `Me adiciona no Habitus: ${codigo}` })
    } catch { /* cancelado ou indisponível */ }
  }
  async function pedir() {
    setPedindo(true)
    const erro = await pedirAmizadePor(arroba, conta?.usuario)
    setPedindo(false)
    if (erro) return setMsg({ ok: false, t: erro })
    setMsg({ ok: true, t: `Pedido enviado para @${arroba.trim().replace(/^@/, '').toLowerCase()}.` })
    setArroba('')
  }
  async function responderPedido(id: string, aceitar: boolean) {
    setRespondendo(id)
    try { await responder(id, aceitar) } catch { setMsg({ ok: false, t: 'Não deu para responder agora. Tente de novo.' }) }
    setRespondendo(null)
  }
  async function compartilharArroba() {
    try { await navigator.share({ title: 'Meu Habitus', text: `Me adiciona no Habitus: @${conta?.usuario}` }) } catch { /* cancelado */ }
  }
  async function adicionar() {
    const r = decodificar(texto)
    if (!r.ok) return setMsg({ ok: false, t: r.erro })
    if (conta && r.amigo.usuario === conta.usuario) return setMsg({ ok: false, t: 'Esse é o seu próprio código.' })
    const ja = await db.amigos.get(r.amigo.usuario)
    await db.amigos.put(ja ? { ...r.amigo, adicionadoEm: ja.adicionadoEm } : r.amigo)
    setTexto('')
    setMsg({ ok: true, t: ja ? `${r.amigo.nome} atualizado.` : `${r.amigo.nome} adicionado.` })
  }

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6">
        <p className="text-sm text-zinc-400">{amigos.length ? `${amigos.length} ${amigos.length === 1 ? 'amigo' : 'amigos'}` : 'Treine junto, mesmo de longe'}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Amigos</h1>
      </header>

      {!conta ? (
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-violet/10 blur-3xl" />
          <div className="relative max-w-lg">
            <p className="text-lg font-semibold">Crie sua conta para adicionar amigos</p>
            <p className="mt-1 text-sm text-zinc-400">{nuvemConfigurada ? 'Com a conta você ganha um @usuário. Peça amizade pelo @ do seu amigo e comparem os avatares, os recordes e os itens lendários.' : 'Com a conta você ganha um @usuário e um código. Mande o código para um amigo, cole o dele aqui e comparem os avatares, os recordes e os itens lendários.'}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => setCadastro('criar')}><UserPlus size={17} /> Criar conta</Button>
              {nuvemConfigurada && <Button variant="secondary" onClick={() => setCadastro('entrar')}><LogIn size={17} /> Já tenho conta</Button>}
            </div>
          </div>
        </Card>
      ) : (
        <>
        {naNuvem && nuvem.amizades.recebidos.length > 0 && (
          <Card className="mb-4 border-lime/20">
            <SectionTitle>Pedidos de amizade</SectionTitle>
            <div className="divide-y divide-white/[0.05]">
              {nuvem.amizades.recebidos.map((p) => (
                <div key={p.amizadeId} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-lg font-semibold text-zinc-300">{p.nome[0]?.toUpperCase()}</span>
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.nome}</p><p className="truncate text-sm text-zinc-500">@{p.usuario}</p></div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" disabled={respondendo === p.amizadeId} onClick={() => responderPedido(p.amizadeId, false)}>Recusar</Button>
                    <Button size="sm" disabled={respondendo === p.amizadeId} onClick={() => responderPedido(p.amizadeId, true)}><Check size={15} /> Aceitar</Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <SectionTitle>Seu cartão</SectionTitle>
            <p className="text-lg font-semibold">{conta.nome}</p>
            <p className="text-sm text-zinc-400">@{conta.usuario}</p>
            {naNuvem ? (
              <>
                <p className="mt-3 text-sm text-zinc-400">Seus amigos te acham pelo @{conta.usuario}. Seu avatar, itens e recordes atualizam sozinhos para eles.</p>
                {'share' in navigator && <Button size="sm" variant="secondary" className="mt-3" onClick={compartilharArroba}><Share2 size={15} /> Mandar meu @</Button>}
              </>
            ) : (
              <>
                <div className="mt-3 rounded-2xl bg-black/30 p-3 font-mono text-[11px] leading-relaxed text-zinc-400 [overflow-wrap:anywhere]" aria-label="Seu código">
                  {codigo.slice(0, 64)}…
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={copiar}>{copiado ? <><Check size={15} /> Copiado</> : <><Copy size={15} /> Copiar código</>}</Button>
                  {'share' in navigator && <Button size="sm" variant="secondary" onClick={compartilhar}><Share2 size={15} /> Compartilhar</Button>}
                </div>
              </>
            )}
            <div className="mt-4 space-y-2 text-sm">
              <p className="text-[13px] text-zinc-500">O cartão sempre mostra avatar, itens, recordes e conquistas. Escolha o resto:</p>
              <Alternar ligado={share.peso} onChange={(v) => db.profile.update('me', { compartilhar: { ...share, peso: v } })}>Mostrar meu peso</Alternar>
              <Alternar ligado={share.gordura} onChange={(v) => db.profile.update('me', { compartilhar: { ...share, gordura: v } })}>Mostrar meu % de gordura</Alternar>
            </div>
          </Card>

          <Card>
            <SectionTitle>Adicionar amigo</SectionTitle>
            {naNuvem ? (
              <>
                <form onSubmit={(e) => { e.preventDefault(); void pedir() }} className="flex gap-2">
                  <input
                    value={arroba}
                    onChange={(e) => { setArroba(e.target.value); setMsg(null) }}
                    placeholder="@usuario do amigo"
                    autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="@usuário do amigo"
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-[15px] text-white outline-none transition placeholder:text-zinc-500 focus:border-lime/60 focus:ring-4 focus:ring-lime/10"
                  />
                  <Button type="submit" disabled={!arroba.trim() || pedindo}><UserPlus size={17} /> Pedir</Button>
                </form>
                {msg && <p className={cn('mt-2 text-sm', msg.ok ? 'text-lime' : 'text-rose')}>{msg.t}</p>}
                {nuvem.amizades.enviados.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <p className="text-[13px] text-zinc-500">Esperando resposta</p>
                    {nuvem.amizades.enviados.map((p) => (
                      <div key={p.amizadeId} className="flex items-center gap-2 rounded-2xl bg-white/[0.04] px-3 py-2 text-sm">
                        <Clock size={15} className="shrink-0 text-zinc-500" />
                        <span className="min-w-0 flex-1 truncate">{p.nome} <span className="text-zinc-500">@{p.usuario}</span></span>
                        <button onClick={() => void desfazer(p.amizadeId)} className="grid h-7 w-7 place-items-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-rose" aria-label={`Cancelar pedido para ${p.nome}`}><X size={15} /></button>
                      </div>
                    ))}
                  </div>
                )}
                <button onClick={() => setVerCodigo(!verCodigo)} className="mt-4 block text-left text-[13px] text-zinc-500 underline-offset-4 hover:text-zinc-300 hover:underline">{verCodigo ? 'Esconder' : 'Seu amigo ainda não tem conta? Cole o código dele'}</button>
                {verCodigo && (
                  <div className="mt-3">
                    <label className="block text-[13px] font-medium text-zinc-400" htmlFor="codigo-amigo">Cole o código que seu amigo mandou</label>
            <textarea
              id="codigo-amigo"
              value={texto}
              onChange={(e) => { setTexto(e.target.value); setMsg(null) }}
              rows={4}
              placeholder="HABITUS1.…"
              className="mt-1.5 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-[13px] text-white outline-none transition placeholder:text-zinc-600 focus:border-lime/60 focus:ring-4 focus:ring-lime/10"
            />
                        <Button className="mt-3 w-full" disabled={!texto.trim()} onClick={adicionar}><UserPlus size={17} /> Adicionar</Button>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">Para atualizar os números de um amigo, cole o código novo dele. Quando a nuvem for ligada, a amizade vai ser pelo @usuário e tudo atualiza sozinho.</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <label className="block text-[13px] font-medium text-zinc-400" htmlFor="codigo-amigo">Cole o código que seu amigo mandou</label>
            <textarea
              id="codigo-amigo"
              value={texto}
              onChange={(e) => { setTexto(e.target.value); setMsg(null) }}
              rows={4}
              placeholder="HABITUS1.…"
              className="mt-1.5 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-[13px] text-white outline-none transition placeholder:text-zinc-600 focus:border-lime/60 focus:ring-4 focus:ring-lime/10"
            />
            {msg && <p className={cn('mt-2 text-sm', msg.ok ? 'text-lime' : 'text-rose')}>{msg.t}</p>}
            <Button className="mt-3 w-full" disabled={!texto.trim()} onClick={adicionar}><UserPlus size={17} /> Adicionar</Button>
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">Para atualizar os números de um amigo, cole o código novo dele. Quando a nuvem for ligada, a amizade vai ser pelo @usuário e tudo atualiza sozinho.</p>
              </>
            )}
          </Card>
        </div>
        </>
      )}

      {conta && (
        <Card className="mt-4">
          <SectionTitle>Seus amigos</SectionTitle>
          {amigos.length === 0 && semCartao.length === 0 ? (
            <Empty icon={<Users size={22} />} title="Nenhum amigo ainda">{naNuvem ? 'Peça amizade pelo @ de um amigo para comparar os avatares.' : 'Mande seu código e cole o de um amigo para comparar os avatares.'}</Empty>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {amigos.map((a) => {
                const lend = Object.values(a.visual ?? {}).some((id) => ITEM_MAP.get(id!)?.raridade === 'lendario')
                return (
                  <div key={a.usuario} className="flex flex-wrap items-center gap-3 py-3">
                    <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-semibold', lend ? 'bg-amber/15 text-amber ring-2 ring-amber/40' : 'bg-white/[0.06] text-zinc-300')}>{a.nome[0]?.toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{a.nome} <span className="text-sm font-normal text-zinc-500">@{a.usuario}</span></p>
                      <p className="text-[13px] text-zinc-400 tabular">{ESTADOS[a.estado as EstadoId]?.nome} · supino {num(a.recordes.supino)} · agachamento {num(a.recordes.agachamento)} · terra {num(a.recordes.terra)} kg</p>
                    </div>
                    {remover === a.usuario ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setRemover(null)}>Cancelar</Button>
                        <Button size="sm" variant="danger" onClick={() => { if (a.amizadeId) void desfazer(a.amizadeId); else void db.amigos.delete(a.usuario); setRemover(null) }}>Remover</Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setComparar(a)}><ArrowLeftRight size={15} /> Comparar</Button>
                        <button onClick={() => setRemover(a.usuario)} className="grid h-9 w-9 place-items-center rounded-xl text-zinc-500 transition hover:bg-white/[0.06] hover:text-rose" aria-label={`Remover ${a.nome}`}><Trash2 size={16} /></button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
          {semCartao.map((p) => (
            <div key={p.amizadeId} className="flex items-center gap-3 border-t border-white/[0.05] py-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-lg font-semibold text-zinc-500">{p.nome[0]?.toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.nome} <span className="text-sm font-normal text-zinc-500">@{p.usuario}</span></p>
                <p className="text-[13px] text-zinc-500">Ainda não abriu o Habitus com a conta. O avatar aparece quando abrir.</p>
              </div>
            </div>
          ))}

        </Card>
      )}

      <CadastroSheet key={cadastro ?? 'fechado'} open={!!cadastro} modo={cadastro ?? undefined} onClose={() => setCadastro(null)} conta={conta} nomeSugerido={profile.nome} />
      {eu && comparar && <Comparador eu={eu} amigo={comparar} onClose={() => setComparar(null)} />}
    </div>
  )
}

function Alternar({ ligado, onChange, children }: { ligado: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => onChange(!ligado)} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5 text-left">
      <span>{children}</span>
      <span className={cn('relative h-6 w-10 shrink-0 rounded-full transition', ligado ? 'bg-lime' : 'bg-white/15')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', ligado ? 'left-[18px]' : 'left-0.5')} />
      </span>
    </button>
  )
}

/** Inteiro sem casas; 102,5 kg continua 102,5 */
const num = (n: number, dec?: number) => fmt(n, dec ?? (Number.isInteger(n) ? 0 : 1))

/** Os dois avatares lado a lado, girando juntos, e os números em barras */
function Comparador({ eu, amigo, onClose }: { eu: Amigo; amigo: Amigo; onClose: () => void }) {
  const linhas: { nome: string; a: number | undefined; b: number | undefined; un: string; dec?: number }[] = [
    { nome: 'Supino', a: eu.recordes.supino, b: amigo.recordes.supino, un: 'kg' },
    { nome: 'Agachamento', a: eu.recordes.agachamento, b: amigo.recordes.agachamento, un: 'kg' },
    { nome: 'Terra', a: eu.recordes.terra, b: amigo.recordes.terra, un: 'kg' },
    { nome: 'Total', a: eu.recordes.supino + eu.recordes.agachamento + eu.recordes.terra, b: amigo.recordes.supino + amigo.recordes.agachamento + amigo.recordes.terra, un: 'kg' },
    { nome: 'Treinos', a: eu.treinos, b: amigo.treinos, un: '' },
    { nome: 'Conquistas', a: eu.conquistas.length, b: amigo.conquistas.length, un: `de ${CONQUISTAS.length}` },
  ]
  if (amigo.pesoKg !== undefined) linhas.push({ nome: 'Peso', a: eu.pesoKg, b: amigo.pesoKg, un: 'kg', dec: 1 })
  if (amigo.bf !== undefined) linhas.push({ nome: '% de gordura', a: eu.bf, b: amigo.bf, un: '%' })

  return (
    <Sheet open onClose={onClose} wide title={<>Você <span className="text-zinc-500">x</span> {amigo.nome}</>}>
      <div className="grid grid-cols-2 gap-2">
        <Lado p={eu} tom="lime" rotulo="Seu avatar" />
        <Lado p={amigo} tom="cyan" rotulo={`Avatar de ${amigo.nome}`} />
      </div>
      <div className="mt-4 space-y-3">
        {linhas.map((l) => {
          const max = Math.max(l.a ?? 0, l.b ?? 0, 1)
          const melhorA = (l.a ?? 0) > (l.b ?? 0)
          const melhorB = (l.b ?? 0) > (l.a ?? 0)
          const inverte = l.nome === '% de gordura' || l.nome === 'Peso'
          return (
            <div key={l.nome}>
              <p className="mb-1 text-center text-xs font-medium text-zinc-500">{l.nome}</p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm tabular">
                <div className="flex items-center gap-2">
                  <span className={cn('w-16 shrink-0 text-right font-semibold', !inverte && melhorA && 'text-lime')}>{l.a === undefined ? '—' : num(l.a, l.dec)}</span>
                  <div className="flex h-2 flex-1 justify-end overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-lime" style={{ width: `${((l.a ?? 0) / max) * 100}%` }} /></div>
                </div>
                <span className="w-14 text-center text-[11px] text-zinc-500">{l.un}</span>
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-cyan" style={{ width: `${((l.b ?? 0) / max) * 100}%` }} /></div>
                  <span className={cn('w-16 shrink-0 font-semibold', !inverte && melhorB && 'text-cyan')}>{l.b === undefined ? '—' : num(l.b, l.dec)}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-center text-xs text-zinc-500">Dados de {amigo.nome} de {fmtShort(amigo.geradoEm)}. Peso e gordura aparecem só se a pessoa escolheu mostrar.</p>
    </Sheet>
  )
}

function Lado({ p, tom, rotulo }: { p: Amigo; tom: 'lime' | 'cyan'; rotulo: string }) {
  const itens = Object.values(p.visual ?? {}).map((id) => ITEM_MAP.get(id!)).filter((x) => !!x)
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <Figura2D sexo={p.sexo} gordura={p.gordura} musculo={p.musculo} alturaCm={p.alturaCm} tom={tom} visual={p.visual as Visual} rotulo={rotulo} className="h-64 w-full sm:h-80" />
      <p className="mt-1 truncate font-semibold">{p.nome}</p>
      <p className={cn('text-sm', tom === 'lime' ? 'text-lime' : 'text-cyan')}>{ESTADOS[p.estado as EstadoId]?.nome}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5">
        {itens.length === 0 ? <Badge>sem itens</Badge> : itens.map((it) => (
          <span key={it.id} className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] py-0.5 pl-0.5 pr-2.5 text-xs" style={{ color: RARIDADES[it.raridade].cor }}>
            <span className="h-4 w-4 rounded-full" style={{ background: `linear-gradient(135deg, ${it.cor} 0 55%, ${it.cor2} 55% 100%)` }} />
            {it.nome}
          </span>
        ))}
      </div>
    </div>
  )
}
