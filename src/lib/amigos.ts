import { CONQUISTAS, recordes, type Estado } from './conquistas'
import { ESTADOS } from './corpo'
import { REGEX_USUARIO } from './conta'
import { ITEM_MAP, type Slot, type Visual } from './itens'
import { today } from './date'
import type { Amigo, Conta, Profile, Workout } from './types'

/**
 * Cartão de amigo: um código de texto com o avatar e os números que a pessoa escolheu mostrar.
 * Funciona sem servidor: um manda o código, o outro cola. Quando o Supabase estiver ligado,
 * a amizade passa a ser pedida pelo @usuário e os dados vêm direto da nuvem.
 *
 * O código não é assinado: quem quiser pode editar os números. Na nuvem, as conquistas são
 * conferidas no servidor (função verificar_conquistas na migração SQL).
 */

export const PREFIXO = 'HABITUS1.'

export interface Cartao {
  v: 1
  u: string
  n: string
  s: 'M' | 'F'
  h: number
  g: number
  m: number
  e: string
  i: Visual
  r: [number, number, number]
  t: number
  c: string[]
  p?: number
  b?: number
  d: string
}

export function montarCartao(o: {
  conta: Conta; profile: Profile; workouts: Workout[]; estados: Estado[]; gordura: number; musculo: number; estado: string; pesoKg: number; bf: number; visual: Visual
}): Cartao {
  const r = recordes(o.workouts)
  const share = o.profile.compartilhar ?? { peso: false, gordura: false }
  return {
    v: 1, u: o.conta.usuario, n: o.conta.nome, s: o.profile.sexo, h: o.profile.alturaCm,
    g: arred(o.gordura, 3), m: arred(o.musculo, 3), e: o.estado, i: o.visual,
    r: [r.supino, r.agachamento, r.terra], t: o.workouts.length,
    c: o.estados.filter((e) => e.obtida).map((e) => e.conquista.id),
    p: share.peso ? arred(o.pesoKg, 1) : undefined,
    b: share.gordura ? Math.round(o.bf) : undefined,
    d: today(),
  }
}

const arred = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d

function paraBase64Url(s: string) {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function deBase64Url(s: string) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(b64)
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

export function codificar(c: Cartao) {
  return PREFIXO + paraBase64Url(JSON.stringify(c))
}

const num = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const IDS_CONQUISTA = new Set(CONQUISTAS.map((c) => c.id))

/**
 * Lê um código colado (ou um texto que contenha o código). O conteúdo vem de outra pessoa,
 * então tudo é conferido: tipos, faixas, itens e conquistas que existem.
 */
export function decodificar(texto: string): { ok: true; amigo: Amigo } | { ok: false; erro: string } {
  // SHAPE1 é o prefixo de antes do nome Habitus: códigos antigos continuam valendo
  const m = texto.match(/(?:HABITUS1|SHAPE1)\.([A-Za-z0-9_-]{10,6000})/)
  if (!m) return { ok: false, erro: 'Não encontrei um código do Habitus nesse texto.' }
  let c: Partial<Cartao>
  try {
    c = JSON.parse(deBase64Url(m[1]))
  } catch {
    return { ok: false, erro: 'O código está incompleto. Peça para copiar de novo.' }
  }
  if (!c || typeof c !== 'object' || c.v !== 1) return { ok: false, erro: 'Código de uma versão que este app não lê.' }
  if (typeof c.u !== 'string' || !REGEX_USUARIO.test(c.u)) return { ok: false, erro: 'Usuário inválido no código.' }
  if (typeof c.n !== 'string' || !c.n.trim() || c.n.length > 40) return { ok: false, erro: 'Nome inválido no código.' }
  if (c.s !== 'M' && c.s !== 'F') return { ok: false, erro: 'Código inválido.' }
  if (!num(c.h, 120, 230) || !num(c.g, 0, 1) || !num(c.m, 0, 1)) return { ok: false, erro: 'Medidas inválidas no código.' }
  if (typeof c.e !== 'string' || !(c.e in ESTADOS)) return { ok: false, erro: 'Código inválido.' }
  if (!Array.isArray(c.r) || c.r.length !== 3 || !c.r.every((x) => num(x, 0, 600))) return { ok: false, erro: 'Recordes inválidos no código.' }
  if (!num(c.t, 0, 100000) || !Array.isArray(c.c)) return { ok: false, erro: 'Código inválido.' }
  if (c.p !== undefined && !num(c.p, 30, 350)) return { ok: false, erro: 'Peso inválido no código.' }
  if (c.b !== undefined && !num(c.b, 2, 75)) return { ok: false, erro: 'Gordura inválida no código.' }
  const visual: Visual = {}
  for (const [slot, id] of Object.entries(c.i ?? {})) {
    const it = typeof id === 'string' ? ITEM_MAP.get(id) : undefined
    if (it && it.slot === slot) visual[slot as Slot] = it.id
  }
  const conquistas = c.c.filter((x): x is string => typeof x === 'string' && IDS_CONQUISTA.has(x))
  const data = typeof c.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.d) ? c.d : today()
  return {
    ok: true,
    amigo: {
      usuario: c.u, nome: c.n.trim(), sexo: c.s, alturaCm: c.h!, gordura: c.g!, musculo: c.m!, estado: c.e, visual,
      recordes: { supino: c.r[0], agachamento: c.r[1], terra: c.r[2] }, treinos: Math.round(c.t!), conquistas,
      pesoKg: c.p, bf: c.b, geradoEm: data, adicionadoEm: today(),
    },
  }
}
