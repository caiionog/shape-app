import { db } from './db'
import { toISO, today } from './date'
import { CONQUISTAS } from './conquistas'
import { ESTADOS } from './corpo'
import { ITEM_MAP, type Slot, type Visual } from './itens'
import { normalizarUsuario } from './conta'
import type { Api } from './sincronizar'
import type { Amigo } from './types'

/**
 * Amigos pela nuvem: pedido pelo @usuário, aceite e cartão vindo do servidor (cartao_amigo),
 * que só responde para amizades aceitas. Os cartões ficam na tabela local `amigos`, com
 * `nuvemId`, para o comparador funcionar igual aos amigos de código.
 */

interface LinhaAmizade { id: string; solicitante: string; destinatario: string; status: 'pendente' | 'aceita' | 'recusada' }
interface LinhaPerfil { id: string; usuario: string; nome: string }
export interface Pessoa { id: string; usuario: string; nome: string; amizadeId: string }
export interface Amizades { recebidos: Pessoa[]; enviados: Pessoa[]; amigos: Pessoa[] }
export const SEM_AMIZADES: Amizades = { recebidos: [], enviados: [], amigos: [] }

export async function carregarAmizades(api: Api, uid: string): Promise<Amizades> {
  const linhas = await api.select<LinhaAmizade>('amizades')
  const outro = (r: LinhaAmizade) => (r.solicitante === uid ? r.destinatario : r.solicitante)
  const ids = [...new Set(linhas.map(outro))]
  const perfis = ids.length ? await api.select<LinhaPerfil>('perfis', { coluna: 'id', valores: ids }) : []
  const porId = new Map(perfis.map((p) => [p.id, p]))
  const pessoa = (r: LinhaAmizade): Pessoa | null => {
    const p = porId.get(outro(r))
    return p ? { id: p.id, usuario: p.usuario, nome: p.nome, amizadeId: r.id } : null
  }
  const lista = (f: (r: LinhaAmizade) => boolean) => linhas.filter(f).map(pessoa).filter((p): p is Pessoa => !!p)
  return {
    recebidos: lista((r) => r.status === 'pendente' && r.destinatario === uid),
    enviados: lista((r) => r.status === 'pendente' && r.solicitante === uid),
    amigos: lista((r) => r.status === 'aceita'),
  }
}

/** Devolve a mensagem de erro, ou null quando o pedido foi feito */
export async function pedirAmizade(api: Api, usuario: string, meuUsuario?: string): Promise<string | null> {
  const u = normalizarUsuario(usuario)
  if (!u) return 'Digite o @usuário do seu amigo.'
  if (u === meuUsuario) return 'Esse é você.'
  try {
    await api.rpc('pedir_amizade', { alvo: u })
    return null
  } catch (e) {
    const codigo = (e as { codigo?: string }).codigo
    if (codigo === 'P0002') return `Não achei @${u}.`
    if (codigo === '23505') return `Você e @${u} já têm um pedido de amizade.`
    if (codigo === '23514') return 'Esse é você.'
    throw e
  }
}

export const responderPedido = (api: Api, amizadeId: string, aceitar: boolean) =>
  api.atualizar('amizades', { status: aceitar ? 'aceita' : 'recusada' }, { id: amizadeId })

export const desfazerAmizade = (api: Api, amizadeId: string) => api.apagar('amizades', 'id', [amizadeId])

interface CartaoNuvem {
  usuario: string
  nome: string
  avatar: { sexo: 'M' | 'F'; altura_cm: number; gordura: number; musculo: number; estado: string; peso_kg: number | null; gordura_pct: number | null; atualizado_em: string } | null
  itens: Record<string, string>
  conquistas: string[]
  treinos: number
  recordes: { supino: number; agachamento: number; terra: number } | null
}

const IDS_CONQUISTA = new Set(CONQUISTAS.map((c) => c.id))

/** Cartão do servidor no formato do comparador. Sem avatar (a pessoa nunca sincronizou), não dá para comparar. */
export function deCartao(c: CartaoNuvem | null, p: Pessoa): Amigo | null {
  if (!c?.avatar) return null
  const visual: Visual = {}
  for (const [slot, id] of Object.entries(c.itens ?? {})) {
    const it = ITEM_MAP.get(id)
    if (it && it.slot === slot) visual[slot as Slot] = it.id
  }
  const a = c.avatar
  return {
    usuario: c.usuario, nome: c.nome, sexo: a.sexo, alturaCm: Number(a.altura_cm),
    gordura: Number(a.gordura), musculo: Number(a.musculo), estado: a.estado in ESTADOS ? a.estado : 'normal',
    visual, treinos: Number(c.treinos ?? 0),
    recordes: { supino: Number(c.recordes?.supino ?? 0), agachamento: Number(c.recordes?.agachamento ?? 0), terra: Number(c.recordes?.terra ?? 0) },
    conquistas: (c.conquistas ?? []).filter((id) => IDS_CONQUISTA.has(id)),
    ...(a.peso_kg != null ? { pesoKg: Number(a.peso_kg) } : {}),
    ...(a.gordura_pct != null ? { bf: Number(a.gordura_pct) } : {}),
    geradoEm: toISO(new Date(a.atualizado_em)), adicionadoEm: today(), nuvemId: p.id, amizadeId: p.amizadeId,
  }
}

/** Baixa o cartão de cada amigo aceito e guarda no aparelho. Amigos de código não mudam. */
export async function atualizarCartoes(api: Api, amigos: Pessoa[]) {
  const cartoes: Amigo[] = []
  for (const p of amigos) {
    const a = deCartao(await api.rpc<CartaoNuvem | null>('cartao_amigo', { amigo: p.id }), p)
    if (a) cartoes.push(a)
  }
  const porNuvem = new Map(cartoes.map((c) => [c.nuvemId!, c]))
  await db.transaction('rw', db.amigos, async () => {
    const locais = await db.amigos.toArray()
    // Some quem deixou de ser amigo e quem trocou de @usuário (volta com o @ novo)
    for (const l of locais) {
      if (!l.nuvemId) continue
      const c = porNuvem.get(l.nuvemId)
      if (!c || c.usuario !== l.usuario) await db.amigos.delete(l.usuario)
    }
    for (const c of cartoes) {
      const ja = locais.find((l) => l.nuvemId === c.nuvemId)
      await db.amigos.put({ ...c, adicionadoEm: ja?.adicionadoEm ?? c.adicionadoEm })
    }
  })
  return cartoes
}
