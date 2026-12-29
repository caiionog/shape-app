import type { Table, Transaction } from 'dexie'
import { db } from './db'
import { toISO } from './date'
import { avaliar } from './conquistas'
import { bfEstimado, estadoCorporal, personagemDe } from './corpo'
import { pesoAtual } from './science'
import type { CardioEntry, CheckIn, DietPlan, Meal, Profile, WeightEntry, Workout } from './types'

/**
 * Sincronização entre o aparelho (IndexedDB) e a nuvem (Supabase).
 *
 * - O app continua gravando só no IndexedDB. Ganchos do Dexie anotam o que mudou ("sujos")
 *   e o que foi apagado, e dão a cada treino, refeição e cardio um id fixo (uuid) já na criação.
 * - Sincronizar = enviar o que mudou, apagar na nuvem o que foi apagado aqui e depois baixar
 *   o resto. O que está sujo aqui não é sobrescrito pela nuvem.
 * - Primeira vez de uma conta neste aparelho: se a nuvem está vazia, envia tudo; se não,
 *   junta os dois (a nuvem vence no perfil e no plano de dieta).
 *
 * Não depende do supabase-js: fala com a nuvem por `Api`, que tem uma versão para o Supabase
 * (nuvem.ts) e outra para os testes (Postgres em memória com as mesmas migrações e RLS).
 */

export interface Api {
  /** Linhas que o usuário pode ver (a RLS filtra), opcionalmente com coluna = um dos valores */
  select<T>(tabela: string, filtro?: { coluna: string; valores: string[] }): Promise<T[]>
  upsert(tabela: string, linhas: object[], conflito: string): Promise<void>
  apagar(tabela: string, coluna: string, valores: string[]): Promise<void>
  atualizar(tabela: string, valores: object, filtro: Record<string, string>): Promise<void>
  rpc<T>(nome: string, args?: Record<string, unknown>): Promise<T>
}

export type Tabela = 'treinos' | 'refeicoes' | 'cardios' | 'pesagens' | 'checkins' | 'perfil' | 'plano'
const TABELAS: Tabela[] = ['treinos', 'refeicoes', 'cardios', 'pesagens', 'checkins', 'perfil', 'plano']

// ---------------------------------------------------------------------------------------
// Estado guardado no aparelho
// ---------------------------------------------------------------------------------------
interface EstadoSync {
  /** Conta da nuvem que este aparelho já sincronizou */
  uid?: string
  sujos: Partial<Record<Tabela, string[]>>
  apagados: Partial<Record<Tabela, string[]>>
  ultima?: number
}
const CHAVE = 'habitus:sync'
let estado: EstadoSync | null = null

function carregar(): EstadoSync {
  if (estado) return estado
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? 'null')
    estado = s && typeof s === 'object' ? { sujos: {}, apagados: {}, ...s } : { sujos: {}, apagados: {} }
  } catch {
    estado = { sujos: {}, apagados: {} }
  }
  return estado!
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(carregar())) } catch { /* sem espaço ou modo privado */ }
}
/** Para os testes e para o "Resetar tudo": esquece o que estava em memória */
export function esquecerEstado() { estado = null }

const conjunto = (l?: string[]) => new Set(l ?? [])
export function sujos(t: Tabela) { return conjunto(carregar().sujos[t]) }
export function apagados(t: Tabela) { return conjunto(carregar().apagados[t]) }
export function ultimaSync() { return carregar().ultima }
export function contaSincronizada() { return carregar().uid }
export function pendentes() {
  const e = carregar()
  return TABELAS.reduce((n, t) => n + (e.sujos[t]?.length ?? 0) + (e.apagados[t]?.length ?? 0), 0)
}

let aoMudar: (() => void) | null = null
/** Avisa a nuvem (para agendar uma sincronização) quando algo muda aqui */
export function quandoMudar(f: (() => void) | null) { aoMudar = f }

function marcar(t: Tabela, chave: string) {
  const e = carregar()
  const s = conjunto(e.sujos[t]); s.add(chave); e.sujos[t] = [...s]
  const a = conjunto(e.apagados[t]); if (a.delete(chave)) e.apagados[t] = [...a]
  salvar()
  aoMudar?.()
}
function marcarApagado(t: Tabela, chave: string) {
  const e = carregar()
  const s = conjunto(e.sujos[t]); s.delete(chave); e.sujos[t] = [...s]
  const a = conjunto(e.apagados[t]); a.add(chave); e.apagados[t] = [...a]
  salvar()
  aoMudar?.()
}
function limpar(tipo: 'sujos' | 'apagados', t: Tabela, chaves: Iterable<string>) {
  const e = carregar()
  const s = conjunto(e[tipo][t])
  for (const c of chaves) s.delete(c)
  e[tipo][t] = [...s]
  salvar()
}

// ---------------------------------------------------------------------------------------
// Ganchos do Dexie
// ---------------------------------------------------------------------------------------
/** Transações abertas pela sincronização levam esta marca: o que elas gravam não volta como "sujo" */
const MARCA = '__habitusNuvem'
const daNuvem = (tx?: Transaction) => !!(tx as unknown as Record<string, unknown> | undefined)?.[MARCA]

export function novoId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

function rastrearComId<T extends { nuvemId?: string }>(tabela: Table<T, number>, t: Tabela) {
  tabela.hook('creating', function (_pk, obj, tx) {
    if (!obj.nuvemId) obj.nuvemId = novoId()
    if (!daNuvem(tx)) marcar(t, obj.nuvemId)
  })
  tabela.hook('updating', function (mods, _pk, obj, tx) {
    if (daNuvem(tx)) return
    const id = (mods as Partial<T>).nuvemId ?? obj.nuvemId
    if (id) { marcar(t, id); return }
    const novo = novoId()
    marcar(t, novo)
    return { nuvemId: novo }
  })
  tabela.hook('deleting', function (_pk, obj, tx) {
    if (!daNuvem(tx) && obj?.nuvemId) marcarApagado(t, obj.nuvemId)
  })
}

function rastrearPorChave<T>(tabela: Table<T, number>, t: Tabela, chave: (o: T) => string) {
  tabela.hook('creating', function (_pk, obj, tx) { if (!daNuvem(tx)) marcar(t, chave(obj)) })
  tabela.hook('updating', function (mods, _pk, obj, tx) { if (!daNuvem(tx)) marcar(t, chave({ ...obj, ...(mods as Partial<T>) })) })
  tabela.hook('deleting', function (_pk, obj, tx) { if (!daNuvem(tx) && obj) marcarApagado(t, chave(obj)) })
}

/** As tabelas do db.ts com tipos mais simples (os tipos de inserção do Dexie atrapalham os ganchos) */
const tab = <T>(t: unknown) => t as Table<T, number>

let rastreando = false
/** Liga os ganchos uma vez. Precisa rodar antes de qualquer gravação. */
export function rastrear() {
  if (rastreando) return
  rastreando = true
  rastrearComId(tab<Workout>(db.workouts), 'treinos')
  rastrearComId(tab<Meal>(db.meals), 'refeicoes')
  rastrearComId(tab<CardioEntry>(db.cardio), 'cardios')
  rastrearPorChave(tab<WeightEntry>(db.weights), 'pesagens', (w) => w.date)
  rastrearPorChave(tab<CheckIn>(db.checkins), 'checkins', (c) => c.date)
  rastrearPorChave(tab<Profile>(db.profile), 'perfil', () => 'me')
  rastrearPorChave(tab<DietPlan>(db.dietPlans), 'plano', () => 'atual')
}
rastrear()

const TABELAS_LOCAIS = () => [db.profile, db.weights, db.workouts, db.meals, db.cardio, db.checkins, db.dietPlans]
/** Grava sem marcar nada como sujo */
async function gravarDaNuvem(f: () => Promise<void>) {
  await db.transaction('rw', TABELAS_LOCAIS(), async (tx) => {
    ;(tx as unknown as Record<string, unknown>)[MARCA] = true
    await f()
  })
}

// ---------------------------------------------------------------------------------------
// Conversões app ↔ nuvem
// ---------------------------------------------------------------------------------------
const entre = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))
const r1 = (x: number) => Math.round(x * 10) / 10

interface LinhaTreino { id: string; usuario_id: string; data: string; nome: string; divisao_dia: string | null; duracao_min: number | null; exercicios: Workout['exercises'] }
interface LinhaRefeicao { id: string; usuario_id: string; data: string; nome: string; itens: Meal['items'] }
interface LinhaCardio { id: string; usuario_id: string; data: string; cardio_id: string; minutos: number; kcal: number }
interface LinhaPesagem { usuario_id: string; data: string; kg: number }
interface LinhaCheckin { usuario_id: string; data: string; fadiga: number; sono: number | null; dor: number | null }
interface LinhaPlano { usuario_id: string; plano: DietPlan }
interface LinhaPrivado {
  id: string; sexo: 'M' | 'F'; nascimento: string | null; altura_cm: number; peso_inicial: number; gordura_pct: number | null
  meta: Profile['meta'] | null; preferencias: Record<string, unknown>; compartilhar_peso: boolean; compartilhar_gordura: boolean
}

export const paraNuvem = {
  treino: (w: Workout, uid: string): LinhaTreino => ({
    id: w.nuvemId!, usuario_id: uid, data: w.date, nome: (w.nome || 'Treino').slice(0, 80), divisao_dia: w.splitDay ?? null,
    duracao_min: w.duracaoMin == null ? null : entre(Math.round(w.duracaoMin), 0, 600), exercicios: w.exercises ?? [],
  }),
  refeicao: (m: Meal, uid: string): LinhaRefeicao => ({ id: m.nuvemId!, usuario_id: uid, data: m.date, nome: (m.nome || 'Refeição').slice(0, 80), itens: m.items ?? [] }),
  cardio: (c: CardioEntry, uid: string): LinhaCardio => ({ id: c.nuvemId!, usuario_id: uid, data: c.date, cardio_id: c.cardioId, minutos: entre(r1(c.minutos), 0, 1440), kcal: Math.max(0, r1(c.kcal)) }),
  pesagem: (w: WeightEntry, uid: string): LinhaPesagem | null => (w.kg >= 25 && w.kg <= 400 ? { usuario_id: uid, data: w.date, kg: Math.round(w.kg * 100) / 100 } : null),
  checkin: (c: CheckIn, uid: string): LinhaCheckin => ({
    usuario_id: uid, data: c.date, fadiga: entre(Math.round(c.fadiga), 1, 10),
    sono: c.sono == null ? null : entre(r1(c.sono), 0, 24), dor: c.dor == null ? null : entre(Math.round(c.dor), 1, 5),
  }),
  plano: (p: DietPlan, uid: string): LinhaPlano => ({ usuario_id: uid, plano: p }),
  perfil: (p: Profile, uid: string): LinhaPrivado => {
    const { id: _id, sexo, nascimento, alturaCm, pesoInicial, gorduraPct, meta, compartilhar, ...resto } = p
    return {
      id: uid, sexo, nascimento: nascimento ?? null, altura_cm: entre(r1(alturaCm), 100, 250), peso_inicial: entre(r1(pesoInicial), 25, 400),
      gordura_pct: gorduraPct != null && gorduraPct >= 2 && gorduraPct <= 75 ? r1(gorduraPct) : null,
      meta: meta ?? null, preferencias: resto, compartilhar_peso: !!compartilhar?.peso, compartilhar_gordura: !!compartilhar?.gordura,
    }
  },
}

export const doApp = {
  treino: (r: LinhaTreino): Workout => ({
    nuvemId: r.id, date: r.data, nome: r.nome, exercises: r.exercicios ?? [],
    ...(r.divisao_dia ? { splitDay: r.divisao_dia } : {}), ...(r.duracao_min != null ? { duracaoMin: Number(r.duracao_min) } : {}),
  }),
  refeicao: (r: LinhaRefeicao): Meal => ({ nuvemId: r.id, date: r.data, nome: r.nome, items: r.itens ?? [] }),
  cardio: (r: LinhaCardio): CardioEntry => ({ nuvemId: r.id, date: r.data, cardioId: r.cardio_id, minutos: Number(r.minutos), kcal: Number(r.kcal) }),
  pesagem: (r: LinhaPesagem): WeightEntry => ({ date: r.data, kg: Number(r.kg) }),
  checkin: (r: LinhaCheckin): CheckIn => ({ date: r.data, fadiga: Number(r.fadiga), ...(r.sono != null ? { sono: Number(r.sono) } : {}), ...(r.dor != null ? { dor: Number(r.dor) } : {}) }),
  perfil: (r: LinhaPrivado): Profile => ({
    ...(r.preferencias as unknown as Profile),
    id: 'me', sexo: r.sexo, alturaCm: Number(r.altura_cm), pesoInicial: Number(r.peso_inicial),
    ...(r.nascimento ? { nascimento: r.nascimento } : {}),
    ...(r.gordura_pct != null ? { gorduraPct: Number(r.gordura_pct) } : {}),
    ...(r.meta ? { meta: r.meta } : {}),
    compartilhar: { peso: r.compartilhar_peso, gordura: r.compartilhar_gordura },
  }),
}

/** Igualdade de conteúdo (ignora o id local) */
function igual(a: object, b: object) {
  const limpa = (o: unknown) => JSON.stringify(o, (k, v) => (k === 'id' ? undefined : v))
  return limpa(ordenar(a)) === limpa(ordenar(b))
}
function ordenar(o: unknown): unknown {
  if (Array.isArray(o)) return o.map(ordenar)
  if (o && typeof o === 'object') return Object.fromEntries(Object.keys(o).sort().map((k) => [k, ordenar((o as Record<string, unknown>)[k])]))
  return o
}

// ---------------------------------------------------------------------------------------
// Enviar
// ---------------------------------------------------------------------------------------
const LOTE = 400
async function upsertEmLotes(api: Api, tabela: string, linhas: object[], conflito: string) {
  for (let i = 0; i < linhas.length; i += LOTE) await api.upsert(tabela, linhas.slice(i, i + LOTE), conflito)
}

async function enviarComId<T extends { nuvemId?: string }>(api: Api, uid: string, t: Tabela, nuvem: string, tabela: Table<T, number>, conv: (x: T, uid: string) => object) {
  const ids = [...sujos(t)]
  if (ids.length) {
    const quero = new Set(ids)
    const linhas = (await tabela.toArray()).filter((x) => x.nuvemId && quero.has(x.nuvemId)).map((x) => conv(x, uid))
    await upsertEmLotes(api, nuvem, linhas, 'id')
    limpar('sujos', t, ids)
  }
  const fora = [...apagados(t)]
  if (fora.length) {
    for (let i = 0; i < fora.length; i += LOTE) await api.apagar(nuvem, 'id', fora.slice(i, i + LOTE))
    limpar('apagados', t, fora)
  }
}

async function enviarPorData<T extends { date: string }>(api: Api, uid: string, t: Tabela, nuvem: string, tabela: Table<T, number>, conv: (x: T, uid: string) => object | null) {
  const datas = [...sujos(t)]
  if (datas.length) {
    const quero = new Set(datas)
    const linhas = (await tabela.toArray()).filter((x) => quero.has(x.date)).map((x) => conv(x, uid)).filter((x): x is object => !!x)
    await upsertEmLotes(api, nuvem, linhas, 'usuario_id,data')
    limpar('sujos', t, datas)
  }
  const fora = [...apagados(t)]
  if (fora.length) {
    await api.apagar(nuvem, 'data', fora)
    limpar('apagados', t, fora)
  }
}

export async function enviar(api: Api, uid: string) {
  // O perfil vai primeiro: as conquistas do servidor dependem dele
  if (sujos('perfil').size) {
    const p = await db.profile.get('me')
    if (p) await api.upsert('perfis_privados', [paraNuvem.perfil(p, uid)], 'id')
    limpar('sujos', 'perfil', ['me'])
  }
  limpar('apagados', 'perfil', ['me'])
  await enviarComId(api, uid, 'treinos', 'treinos', tab<Workout>(db.workouts), paraNuvem.treino)
  await enviarComId(api, uid, 'refeicoes', 'refeicoes', tab<Meal>(db.meals), paraNuvem.refeicao)
  await enviarComId(api, uid, 'cardios', 'cardios', tab<CardioEntry>(db.cardio), paraNuvem.cardio)
  await enviarPorData(api, uid, 'pesagens', 'pesagens', tab<WeightEntry>(db.weights), paraNuvem.pesagem)
  await enviarPorData(api, uid, 'checkins', 'checkins', tab<CheckIn>(db.checkins), paraNuvem.checkin)
  if (sujos('plano').size) {
    const p = await db.dietPlans.get('atual')
    if (p) await api.upsert('planos_dieta', [paraNuvem.plano(p, uid)], 'usuario_id')
    limpar('sujos', 'plano', ['atual'])
  }
  if (apagados('plano').size) {
    await api.apagar('planos_dieta', 'usuario_id', [uid])
    limpar('apagados', 'plano', ['atual'])
  }
}

// ---------------------------------------------------------------------------------------
// Receber
// ---------------------------------------------------------------------------------------
interface Nuvem {
  treinos: LinhaTreino[]; refeicoes: LinhaRefeicao[]; cardios: LinhaCardio[]; pesagens: LinhaPesagem[]
  checkins: LinhaCheckin[]; privados: LinhaPrivado[]; planos: LinhaPlano[]
}
async function baixar(api: Api, uid: string): Promise<Nuvem> {
  const meu = { coluna: 'usuario_id', valores: [uid] }
  const [treinos, refeicoes, cardios, pesagens, checkins, privados, planos] = await Promise.all([
    api.select<LinhaTreino>('treinos', meu), api.select<LinhaRefeicao>('refeicoes', meu), api.select<LinhaCardio>('cardios', meu),
    api.select<LinhaPesagem>('pesagens', meu), api.select<LinhaCheckin>('checkins', meu),
    api.select<LinhaPrivado>('perfis_privados', { coluna: 'id', valores: [uid] }), api.select<LinhaPlano>('planos_dieta', meu),
  ])
  return { treinos, refeicoes, cardios, pesagens, checkins, privados, planos }
}

/**
 * Traz a nuvem para o aparelho. `juntar`: primeira vez desta conta aqui, então o que só existe
 * no aparelho fica (e depois é enviado); fora isso, o que sumiu da nuvem some daqui também.
 */
async function aplicar(n: Nuvem, juntar: boolean) {
  await gravarDaNuvem(async () => {
    await aplicarComId(tab<Workout>(db.workouts), 'treinos', n.treinos, doApp.treino, juntar)
    await aplicarComId(tab<Meal>(db.meals), 'refeicoes', n.refeicoes, doApp.refeicao, juntar)
    await aplicarComId(tab<CardioEntry>(db.cardio), 'cardios', n.cardios, doApp.cardio, juntar)

    // Pesagens: uma por data
    const sujP = sujos('pesagens'), apP = apagados('pesagens')
    const pesos = new Map((await db.weights.toArray()).map((w) => [w.date, w]))
    for (const r of n.pesagens) {
      if (sujP.has(r.data) || apP.has(r.data)) continue
      const novo = doApp.pesagem(r)
      const atual = pesos.get(r.data)
      if (!atual) await db.weights.add(novo)
      else if (atual.kg !== novo.kg) await db.weights.update(atual.id!, { kg: novo.kg })
    }
    if (!juntar) {
      const naNuvem = new Set(n.pesagens.map((r) => r.data))
      for (const w of pesos.values()) if (!naNuvem.has(w.date) && !sujP.has(w.date)) await db.weights.delete(w.id!)
    }

    // Check-ins: chave é a data
    const sujC = sujos('checkins'), apC = apagados('checkins')
    const checks = new Map((await db.checkins.toArray()).map((c) => [c.date, c]))
    for (const r of n.checkins) {
      if (sujC.has(r.data) || apC.has(r.data)) continue
      const novo = doApp.checkin(r)
      const atual = checks.get(r.data)
      if (!atual || !igual(atual, novo)) await db.checkins.put(novo)
    }
    if (!juntar) {
      const naNuvem = new Set(n.checkins.map((r) => r.data))
      for (const c of checks.values()) if (!naNuvem.has(c.date) && !sujC.has(c.date)) await db.checkins.delete(c.date)
    }

    // Perfil e plano: a nuvem vence, a não ser que tenham mudado aqui depois da última sincronização
    const priv = n.privados[0]
    if (priv && (juntar || !sujos('perfil').size)) {
      const local = await db.profile.get('me')
      const novo = doApp.perfil(priv)
      // Conquistas guardadas: une as daqui com as da nuvem
      const conquistas = { ...(local?.conquistas ?? {}), ...(novo.conquistas ?? {}) }
      const final = Object.keys(conquistas).length ? { ...novo, conquistas } : novo
      if (!local || !igual(local, final)) await db.profile.put(final)
      if (juntar) limpar('sujos', 'perfil', ['me'])
    }
    const plano = n.planos[0]
    if (plano && (juntar || !sujos('plano').size)) {
      const local = await db.dietPlans.get('atual')
      if (!local || !igual(local, plano.plano)) await db.dietPlans.put({ ...plano.plano, id: 'atual' })
      if (juntar) limpar('sujos', 'plano', ['atual'])
    }
  })
}

async function aplicarComId<T extends { id?: number; nuvemId?: string }, L extends { id: string }>(
  tabela: Table<T, number>, t: Tabela, linhas: L[], conv: (l: L) => T, juntar: boolean,
) {
  const suj = sujos(t), ap = apagados(t)
  const locais = await tabela.toArray()
  const porId = new Map(locais.filter((l) => l.nuvemId).map((l) => [l.nuvemId!, l]))
  for (const r of linhas) {
    if (suj.has(r.id) || ap.has(r.id)) continue
    const novo = conv(r)
    const atual = porId.get(r.id)
    if (!atual) await tabela.add(novo)
    else if (!igual(atual, novo)) await tabela.put({ ...novo, id: atual.id })
  }
  if (!juntar) {
    const naNuvem = new Set(linhas.map((r) => r.id))
    const sumiram = locais.filter((l) => l.nuvemId && !naNuvem.has(l.nuvemId) && !suj.has(l.nuvemId)).map((l) => l.id!)
    if (sumiram.length) await tabela.bulkDelete(sumiram)
  }
}

/** Marca como sujo tudo o que existe no aparelho e ainda não está na nuvem */
async function marcarOQueFalta(n: Nuvem | null) {
  const naNuvem = (l?: { id: string }[]) => new Set((l ?? []).map((r) => r.id))
  const t = naNuvem(n?.treinos), m = naNuvem(n?.refeicoes), c = naNuvem(n?.cardios)
  const p = new Set((n?.pesagens ?? []).map((r) => r.data)), k = new Set((n?.checkins ?? []).map((r) => r.data))
  const e = carregar()
  const add = (tab: Tabela, chaves: string[]) => { e.sujos[tab] = [...new Set([...(e.sujos[tab] ?? []), ...chaves])] }
  add('treinos', (await db.workouts.toArray()).map((x) => x.nuvemId!).filter((id) => id && !t.has(id)))
  add('refeicoes', (await db.meals.toArray()).map((x) => x.nuvemId!).filter((id) => id && !m.has(id)))
  add('cardios', (await db.cardio.toArray()).map((x) => x.nuvemId!).filter((id) => id && !c.has(id)))
  add('pesagens', (await db.weights.toArray()).map((x) => x.date).filter((d) => !p.has(d)))
  add('checkins', (await db.checkins.toArray()).map((x) => x.date).filter((d) => !k.has(d)))
  if (!n?.privados.length && (await db.profile.get('me'))) add('perfil', ['me'])
  if (!n?.planos.length && (await db.dietPlans.get('atual'))) add('plano', ['atual'])
  salvar()
}

/** Registros de antes da v0.9 não têm id da nuvem: ganham um agora */
async function darIds() {
  await db.transaction('rw', [db.workouts, db.meals, db.cardio], async () => {
    for (const tabela of [db.workouts, db.meals, db.cardio].map((t) => tab<{ id?: number; nuvemId?: string }>(t))) {
      const sem = (await tabela.toArray()).filter((x) => !x.nuvemId)
      for (const x of sem) await tabela.update(x.id!, { nuvemId: novoId() })
    }
  })
}

// ---------------------------------------------------------------------------------------
// Conquistas, itens e avatar
// ---------------------------------------------------------------------------------------
interface LinhaConquista { usuario_id: string; conquista_id: string; obtida_em: string }
interface LinhaItem { usuario_id: string; item_id: string; slot: string; equipado: boolean }

async function conquistasEItens(api: Api, uid: string) {
  const antigas = (await api.rpc<(string | Record<string, string>)[] | null>('verificar_conquistas')) ?? []
  let expandidas: (string | Record<string, string>)[] = []
  try { expandidas = (await api.rpc<(string | Record<string, string>)[] | null>('verificar_conquistas_expandidas')) ?? [] }
  catch (e) {
    // Mantém a sincronização existente funcional enquanto uma instalação aplica a migração nova.
    if ((e as { codigo?: string }).codigo !== 'PGRST202') throw e
  }
  const resposta = [...antigas, ...expandidas]
  const novas = resposta.map((x) => (typeof x === 'string' ? x : Object.values(x)[0]))
  const meu = { coluna: 'usuario_id', valores: [uid] }
  const [conq, itens] = await Promise.all([api.select<LinhaConquista>('conquistas_usuario', meu), api.select<LinhaItem>('itens_usuario', meu)])
  const p = await db.profile.get('me')
  if (!p) return novas

  // Conquistas que o servidor deu e que as regras daqui ainda não mostram (vieram de outro aparelho)
  const [workouts, weights, meals, cardio] = await Promise.all([db.workouts.toArray(), db.weights.toArray(), db.meals.toArray(), db.cardio.toArray()])
  const obtidasAqui = new Set(avaliar({ profile: p, workouts, weights, meals, cardio }).filter((e) => e.obtida).map((e) => e.conquista.id))
  const salvas = { ...(p.conquistas ?? {}) }
  let mudou = false
  for (const c of conq) {
    if (!salvas[c.conquista_id] && !obtidasAqui.has(c.conquista_id)) { salvas[c.conquista_id] = toISO(new Date(c.obtida_em)); mudou = true }
  }
  if (mudou) await gravarDaNuvem(async () => { await db.profile.update('me', { conquistas: salvas }) })

  // Itens vestidos: o que está no avatar daqui vale (só itens que o servidor deu)
  const visual = (p.visual ?? {}) as Record<string, string | undefined>
  for (const it of itens) {
    const quer = visual[it.slot] === it.item_id
    if (it.equipado && !quer) await api.atualizar('itens_usuario', { equipado: false }, { usuario_id: uid, item_id: it.item_id })
  }
  for (const it of itens) {
    const quer = visual[it.slot] === it.item_id
    if (!it.equipado && quer) await api.atualizar('itens_usuario', { equipado: true }, { usuario_id: uid, item_id: it.item_id })
  }
  return novas
}

async function enviarAvatar(api: Api, uid: string) {
  const p = await db.profile.get('me')
  if (!p) return
  const peso = pesoAtual(await db.weights.orderBy('date').toArray(), p.pesoInicial)
  const par = personagemDe(p, peso)
  await api.upsert('avatares', [{
    id: uid, sexo: p.sexo, altura_cm: entre(r1(p.alturaCm), 100, 250),
    gordura: Math.round(entre(par.gordura, 0, 1) * 1000) / 1000, musculo: Math.round(entre(par.musculo, 0, 1) * 1000) / 1000,
    estado: estadoCorporal(p, peso), peso_kg: r1(peso), gordura_pct: r1(entre(bfEstimado(p, peso), 2, 75)),
  }], 'id')
}

// ---------------------------------------------------------------------------------------
// Sincronizar
// ---------------------------------------------------------------------------------------
export interface Resultado { novasConquistas: string[]; primeiraVez: boolean; trocouDeConta: boolean }

export async function sincronizar(api: Api, uid: string): Promise<Resultado> {
  await darIds()
  const e = carregar()
  const primeiraVez = e.uid !== uid
  const trocouDeConta = primeiraVez && !!e.uid
  if (primeiraVez) {
    const n = await baixar(api, uid)
    const nuvemVazia = !n.privados.length && !n.treinos.length && !n.pesagens.length && !n.refeicoes.length
    if (trocouDeConta && !nuvemVazia) {
      // O aparelho tinha os dados de outra conta: fica com os desta
      await gravarDaNuvem(async () => { await Promise.all(TABELAS_LOCAIS().map((t) => t.clear())) })
      estado = { sujos: {}, apagados: {}, uid }
      salvar()
      await aplicar(n, false)
    } else {
      estado = { sujos: {}, apagados: {}, uid }
      salvar()
      if (!nuvemVazia) await aplicar(n, true)
      await marcarOQueFalta(nuvemVazia ? null : n)
      await enviar(api, uid)
    }
  } else {
    await enviar(api, uid)
    await aplicar(await baixar(api, uid), false)
  }
  const novasConquistas = await conquistasEItens(api, uid)
  await enviarAvatar(api, uid)
  carregar().ultima = Date.now()
  salvar()
  return { novasConquistas, primeiraVez, trocouDeConta }
}

