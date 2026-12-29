import { createClient, type AuthError, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { db } from './db'
import { toISO, today } from './date'
import { normalizarUsuario, type Cadastro } from './conta'
import { pendentes, quandoMudar, sincronizar, ultimaSync, type Api } from './sincronizar'
import { SEM_AMIZADES, atualizarCartoes, carregarAmizades, desfazerAmizade, pedirAmizade, responderPedido, type Amizades } from './amigosNuvem'

/**
 * Nuvem (Supabase): login, sessão, quando sincronizar e o estado que as telas mostram.
 * A lógica de sincronizar fica em sincronizar.ts; os amigos, em amigosNuvem.ts.
 * URL e chave publishable vêm do .env (valores públicos, protegidos pela RLS do banco).
 */

const URL_NUVEM = import.meta.env.VITE_SUPABASE_URL as string | undefined
const CHAVE_NUVEM = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const nuvemConfigurada = !!(URL_NUVEM && CHAVE_NUVEM)

export interface EntradaRankingForca {
  usuario: string
  nome: string
  supino: number
  agachamento: number
  terra: number
  total: number
}

let cliente: SupabaseClient | null = null
function sb() {
  if (!cliente) cliente = createClient(URL_NUVEM!, CHAVE_NUVEM!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  return cliente
}

export class ErroNuvem extends Error {
  readonly codigo?: string
  constructor(mensagem: string, codigo?: string) {
    super(mensagem)
    this.codigo = codigo
  }
}

/** Api da sincronização falando com o Supabase */
export function apiSupabase(s: SupabaseClient): Api {
  const checar = <T>(r: { data: T; error: { message: string; code?: string } | null }) => {
    if (r.error) throw new ErroNuvem(r.error.message, r.error.code)
    return r.data
  }
  const PAGINA = 1000
  return {
    async select<T>(tabela: string, filtro?: { coluna: string; valores: string[] }) {
      const todas: T[] = []
      for (let de = 0; ; de += PAGINA) {
        let q = s.from(tabela).select('*')
        if (filtro) q = q.in(filtro.coluna, filtro.valores)
        const linhas = (checar(await q.range(de, de + PAGINA - 1)) ?? []) as T[]
        todas.push(...linhas)
        if (linhas.length < PAGINA) return todas
      }
    },
    async upsert(tabela, linhas, conflito) {
      if (linhas.length) checar(await s.from(tabela).upsert(linhas, { onConflict: conflito }))
    },
    async apagar(tabela, coluna, valores) {
      if (valores.length) checar(await s.from(tabela).delete().in(coluna, valores))
    },
    async atualizar(tabela, valores, filtro) {
      let q = s.from(tabela).update(valores)
      for (const [k, v] of Object.entries(filtro)) q = q.eq(k, v)
      checar(await q)
    },
    async rpc<T>(nome: string, args?: Record<string, unknown>) {
      return checar(await s.rpc(nome, args)) as T
    },
  }
}

/** Ranking global só retorna perfis que optaram por compartilhar os três recordes. */
export async function carregarRankingForca(): Promise<EntradaRankingForca[]> {
  if (!nuvemConfigurada || !est.uid || !navigator.onLine) return []
  return apiSupabase(sb()).rpc<EntradaRankingForca[]>('ranking_forca')
}

// ---------------------------------------------------------------------------------------
// Estado que as telas leem (useNuvem em hooks.ts)
// ---------------------------------------------------------------------------------------
export type Fase = 'desligada' | 'fora' | 'pronta' | 'sincronizando' | 'erro' | 'offline'
export interface EstadoNuvem {
  fase: Fase
  uid?: string
  email?: string
  ultima?: number
  erro?: string
  pendentes: number
  amizades: Amizades
}
let est: EstadoNuvem = { fase: nuvemConfigurada ? 'fora' : 'desligada', pendentes: 0, amizades: SEM_AMIZADES, ultima: ultimaSync() }
const ouvintes = new Set<() => void>()
function mudar(p: Partial<EstadoNuvem>) {
  est = { ...est, ...p }
  ouvintes.forEach((f) => f())
}
export function assinarNuvem(f: () => void) {
  ouvintes.add(f)
  return () => { ouvintes.delete(f) }
}
export const estadoNuvem = () => est

// ---------------------------------------------------------------------------------------
// Quando sincronizar
// ---------------------------------------------------------------------------------------
let timer: ReturnType<typeof setTimeout> | undefined
let rodando = false
let deNovo = false

export function agendarSync(ms = 2500) {
  if (!est.uid) return
  clearTimeout(timer)
  timer = setTimeout(() => void sincronizarAgora(), ms)
}

export async function sincronizarAgora() {
  const uid = est.uid
  if (!uid) return
  if (rodando) { deNovo = true; return }
  if (!navigator.onLine) { mudar({ fase: 'offline', pendentes: pendentes() }); return }
  rodando = true
  mudar({ fase: 'sincronizando' })
  try {
    const api = apiSupabase(sb())
    const r = await sincronizar(api, uid)
    // O aparelho estava com outra conta: os amigos dela saem também
    if (r.trocouDeConta) await db.amigos.clear()
    const amizades = await carregarAmizades(api, uid)
    await atualizarCartoes(api, amizades.amigos)
    mudar({ fase: 'pronta', ultima: Date.now(), erro: undefined, amizades, pendentes: pendentes() })
  } catch (e) {
    console.warn('Sincronização falhou', e)
    mudar({ fase: navigator.onLine ? 'erro' : 'offline', erro: mensagemDeErro(e), pendentes: pendentes() })
  } finally {
    rodando = false
    if (deNovo) { deNovo = false; agendarSync(500) }
  }
}

/** Só a lista de amigos e pedidos (ao abrir a tela de Amigos) */
export async function atualizarAmizades() {
  if (!est.uid || !navigator.onLine) return
  try {
    const api = apiSupabase(sb())
    const amizades = await carregarAmizades(api, est.uid)
    mudar({ amizades })
    await atualizarCartoes(api, amizades.amigos)
  } catch (e) {
    console.warn('Amigos não carregaram', e)
  }
}

// ---------------------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------------------
let iniciada = false
export async function iniciarNuvem() {
  if (!nuvemConfigurada || iniciada) return
  iniciada = true
  quandoMudar(() => {
    mudar({ pendentes: pendentes() })
    agendarSync()
  })
  const s = sb()
  s.auth.onAuthStateChange((_evento, sessao) => {
    // O Supabase pede para não chamar o próprio cliente dentro deste aviso: adia
    setTimeout(() => void aoTrocarSessao(sessao), 0)
  })
  window.addEventListener('online', () => agendarSync(0))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - (est.ultima ?? 0) > 60_000) agendarSync(0)
  })
  const { data } = await s.auth.getSession()
  await aoTrocarSessao(data.session)
}

async function aoTrocarSessao(sessao: Session | null) {
  const uid = sessao?.user.id
  if (uid === est.uid) return
  if (!uid) {
    mudar({ fase: 'fora', uid: undefined, email: undefined, amizades: SEM_AMIZADES })
    return
  }
  mudar({ uid, email: sessao!.user.email, fase: 'pronta', pendentes: pendentes() })
  await guardarConta(uid, sessao!.user.email)
  void sincronizarAgora()
}

/** A conta da nuvem vira a conta do aparelho (é ela que aparece no Perfil e nos Amigos) */
async function guardarConta(uid: string, email?: string) {
  try {
    const { data, error } = await sb().from('perfis').select('usuario, nome, criado_em').eq('id', uid).maybeSingle()
    if (error || !data) return
    const atual = await db.conta.get('me')
    await db.conta.put({
      id: 'me', usuario: data.usuario, nome: data.nome, email: email ?? atual?.email ?? '', modo: 'nuvem', nuvemId: uid,
      criadoEm: atual?.nuvemId === uid ? atual.criadoEm : data.criado_em ? toISO(new Date(data.criado_em)) : today(),
    })
  } catch (e) {
    console.warn('Conta não carregou', e)
  }
}

export interface NovaConta extends Cadastro { senha: string }
export type ResultadoConta = { ok: true; confirmarEmail?: boolean; usuarioTrocado?: string } | { ok: false; erro: string }

export async function criarConta(c: NovaConta): Promise<ResultadoConta> {
  const usuario = normalizarUsuario(c.usuario)
  try {
    const { data, error } = await sb().auth.signUp({
      email: c.email.trim().toLowerCase(), password: c.senha,
      options: { data: { usuario, nome: c.nome.trim() }, emailRedirectTo: location.origin + location.pathname },
    })
    if (error) return { ok: false, erro: traduzir(error) }
    // Com confirmação ligada, e-mail repetido volta sem identidades (para não revelar quem tem conta)
    if (data.user && data.user.identities?.length === 0) return { ok: false, erro: 'Esse e-mail já tem conta. Toque em Entrar.' }
    if (!data.session) return { ok: true, confirmarEmail: true }
    // Se o @ pedido já era de alguém, o banco dá um provisório
    const { data: p } = await sb().from('perfis').select('usuario').eq('id', data.user!.id).maybeSingle()
    await guardarConta(data.user!.id, data.user!.email)
    return p && p.usuario !== usuario ? { ok: true, usuarioTrocado: p.usuario } : { ok: true }
  } catch (e) {
    return { ok: false, erro: mensagemDeErro(e) }
  }
}

export async function entrar(email: string, senha: string): Promise<ResultadoConta> {
  try {
    const { error } = await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha })
    return error ? { ok: false, erro: traduzir(error) } : { ok: true }
  } catch (e) {
    return { ok: false, erro: mensagemDeErro(e) }
  }
}

/** Sai da conta. Os dados continuam neste aparelho; os amigos da nuvem saem da lista. */
export async function sair() {
  await sb().auth.signOut({ scope: 'local' })
  await db.conta.delete('me')
  const daNuvem = (await db.amigos.toArray()).filter((a) => a.nuvemId).map((a) => a.usuario)
  await db.amigos.bulkDelete(daNuvem)
  mudar({ fase: 'fora', uid: undefined, email: undefined, amizades: SEM_AMIZADES })
}

/** Muda nome e @usuário na nuvem */
export async function salvarPerfilPublico(c: Pick<Cadastro, 'nome' | 'usuario'>): Promise<ResultadoConta> {
  if (!est.uid) return { ok: false, erro: 'Entre na sua conta primeiro.' }
  try {
    const { error } = await sb().from('perfis').update({ nome: c.nome.trim(), usuario: normalizarUsuario(c.usuario) }).eq('id', est.uid)
    if (error) return { ok: false, erro: error.code === '23505' ? 'Esse @usuário já é de outra pessoa.' : mensagemDeErro(error) }
    await guardarConta(est.uid, est.email)
    return { ok: true }
  } catch (e) {
    return { ok: false, erro: mensagemDeErro(e) }
  }
}

// Amigos (telas chamam estes; a Api fica aqui dentro)
export async function pedirAmizadePor(usuario: string, meuUsuario?: string) {
  if (!est.uid) return 'Entre na sua conta primeiro.'
  try {
    const erro = await pedirAmizade(apiSupabase(sb()), usuario, meuUsuario)
    if (!erro) await atualizarAmizades()
    return erro
  } catch (e) {
    return mensagemDeErro(e)
  }
}
export async function responder(amizadeId: string, aceitar: boolean) {
  await responderPedido(apiSupabase(sb()), amizadeId, aceitar)
  await atualizarAmizades()
}
export async function desfazer(amizadeId: string) {
  await desfazerAmizade(apiSupabase(sb()), amizadeId)
  await atualizarAmizades()
}

// ---------------------------------------------------------------------------------------
// Mensagens
// ---------------------------------------------------------------------------------------
function traduzir(e: AuthError): string {
  const c = e.code ?? ''
  if (c === 'user_already_exists' || c === 'email_exists') return 'Esse e-mail já tem conta. Toque em Entrar.'
  if (c === 'invalid_credentials') return 'E-mail ou senha errados.'
  if (c === 'email_not_confirmed') return 'Confirme seu e-mail pelo link que mandamos antes de entrar.'
  if (c === 'weak_password') return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'
  if (c === 'email_address_invalid') return 'E-mail inválido.'
  if (c.includes('rate_limit')) return 'Muitas tentativas. Espere um pouco e tente de novo.'
  if (c === 'signup_disabled') return 'Cadastro desligado no servidor.'
  return mensagemDeErro(e)
}

export function mensagemDeErro(e: unknown): string {
  const m = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e)
  if (/fetch|network|Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com o servidor.'
  return m
}
