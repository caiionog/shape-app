/**
 * Catálogo de itens do avatar. Cada item vem de uma conquista (ver conquistas.ts) e aparece
 * no corpo 3D: regatas, shorts, cinturão, munhequeiras, faixa de cabeça e tênis.
 * As cores são sRGB em hex; o motor converte para linear.
 */

export type Raridade = 'comum' | 'raro' | 'epico' | 'lendario'
export type Slot = 'top' | 'short' | 'cintura' | 'punhos' | 'cabeca' | 'pes'

/** Padrão de estampa: 0 liso, 1 faixas laterais, 2 degradê, 3 emblema no peito */
export type Padrao = 0 | 1 | 2 | 3

export interface Item {
  id: string
  nome: string
  descricao: string
  slot: Slot
  raridade: Raridade
  cor: string
  cor2: string
  padrao: Padrao
  /** Brilho metálico (0 a 1): fios dourados, couro envernizado */
  brilho: number
}

export const RARIDADES: Record<Raridade, { nome: string; cor: string; tom: 'zinc' | 'cyan' | 'violet' | 'amber' }> = {
  comum: { nome: 'Comum', cor: '#a1a1aa', tom: 'zinc' },
  raro: { nome: 'Raro', cor: '#5ee7ff', tom: 'cyan' },
  epico: { nome: 'Épico', cor: '#a78bfa', tom: 'violet' },
  lendario: { nome: 'Lendário', cor: '#ffc857', tom: 'amber' },
}

export const SLOTS: Record<Slot, string> = {
  top: 'Regata',
  short: 'Shorts',
  cintura: 'Cinturão',
  punhos: 'Munhequeiras',
  cabeca: 'Faixa de cabeça',
  pes: 'Tênis',
}

export const ITENS: Item[] = [
  { id: 'regata_basica', nome: 'Regata básica', descricao: 'A primeira de muitas.', slot: 'top', raridade: 'comum', cor: '#3b404c', cor2: '#6b7280', padrao: 0, brilho: 0 },
  { id: 'regata_disciplina', nome: 'Regata Disciplina', descricao: 'Para quem anota o que come.', slot: 'top', raridade: 'raro', cor: '#173a2a', cor2: '#c8ff4d', padrao: 1, brilho: 0 },
  { id: 'regata_constancia', nome: 'Regata Constância', descricao: '25 treinos registrados.', slot: 'top', raridade: 'raro', cor: '#123845', cor2: '#5ee7ff', padrao: 1, brilho: 0 },
  { id: 'regata_veterano', nome: 'Regata Veterano', descricao: '100 treinos registrados.', slot: 'top', raridade: 'epico', cor: '#241a45', cor2: '#a78bfa', padrao: 2, brilho: 0.2 },
  { id: 'regata_centuriao', nome: 'Regata do Centurião', descricao: 'Preta com emblema e acabamento dourado.', slot: 'top', raridade: 'lendario', cor: '#121116', cor2: '#ffc857', padrao: 3, brilho: 1 },
  { id: 'regata_olimpo', nome: 'Regata do Olimpo', descricao: 'Dourada, só para o clube dos 1000 lb.', slot: 'top', raridade: 'lendario', cor: '#8a6414', cor2: '#f0c75e', padrao: 2, brilho: 1 },
  { id: 'short_meta', nome: 'Shorts da Meta', descricao: 'Peso da meta alcançado.', slot: 'short', raridade: 'epico', cor: '#0f2f3d', cor2: '#5ee7ff', padrao: 1, brilho: 0 },
  { id: 'short_tita', nome: 'Shorts do Titã', descricao: 'Vinho com faixa dourada.', slot: 'short', raridade: 'lendario', cor: '#4a0d1a', cor2: '#ffc857', padrao: 1, brilho: 0.8 },
  { id: 'cinturao_ferro', nome: 'Cinturão de Ferro', descricao: 'Couro escuro e fivela dourada.', slot: 'cintura', raridade: 'lendario', cor: '#3d2414', cor2: '#ffc857', padrao: 0, brilho: 0.7 },
  { id: 'munhequeiras', nome: 'Munhequeiras', descricao: 'Supino com o próprio peso.', slot: 'punhos', raridade: 'raro', cor: '#c8ff4d', cor2: '#c8ff4d', padrao: 0, brilho: 0 },
  { id: 'faixa_foco', nome: 'Faixa do Foco', descricao: 'Quatro semanas sem falhar.', slot: 'cabeca', raridade: 'epico', cor: '#ff6b8b', cor2: '#ff6b8b', padrao: 0, brilho: 0 },
  { id: 'tenis_corrida', nome: 'Tênis de corrida', descricao: 'Dez sessões de cardio.', slot: 'pes', raridade: 'raro', cor: '#2f97b8', cor2: '#f4f4f5', padrao: 0, brilho: 0.2 },
]

export const ITEM_MAP = new Map(ITENS.map((i) => [i.id, i]))

/** Itens equipados por slot (ids). Guardado no perfil como `visual`. */
export type Visual = Partial<Record<Slot, string>>

/** Mantém só itens que existem, que o usuário tem e no slot certo */
export function visualValido(v: Visual | undefined, ganhos: Set<string>): Visual {
  const out: Visual = {}
  for (const [slot, id] of Object.entries(v ?? {}) as [Slot, string][]) {
    const it = ITEM_MAP.get(id)
    if (it && it.slot === slot && ganhos.has(id)) out[slot] = id
  }
  return out
}

function linear(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.pow(((n >> v) & 255) / 255, 2.2)
  return [c(16), c(8), c(0)]
}

/** Quantidade de vec4 do bloco de roupas no shader */
export const N_ROUPA = 9

/**
 * Bloco de roupas para o shader (N_ROUPA vec4):
 * 0 top cor + estilo (0 padrão, 1 regata) · 1 top cor2 + padrão · 2 short cor + padrão ·
 * 3 short cor2 + brilho · 4 cinturão cor + ligado · 5 munhequeira cor + ligado ·
 * 6 faixa cor + ligado · 7 tênis cor + ligado · 8 brilho do top, aura lendária, brilho do cinturão, shorts de item
 */
export function blocoRoupa(v: Visual): Float32Array {
  const d = new Float32Array(N_ROUPA * 4)
  const put = (i: number, rgb: [number, number, number], w: number) => d.set([...rgb, w], i * 4)
  const top = v.top ? ITEM_MAP.get(v.top) : undefined
  const sh = v.short ? ITEM_MAP.get(v.short) : undefined
  const ci = v.cintura ? ITEM_MAP.get(v.cintura) : undefined
  const pu = v.punhos ? ITEM_MAP.get(v.punhos) : undefined
  const ca = v.cabeca ? ITEM_MAP.get(v.cabeca) : undefined
  const pe = v.pes ? ITEM_MAP.get(v.pes) : undefined
  if (top) {
    put(0, linear(top.cor), 1)
    put(1, linear(top.cor2), top.padrao)
  }
  // Shorts padrão: tecido escuro liso
  put(2, sh ? linear(sh.cor) : [0.028, 0.03, 0.037], sh ? sh.padrao : 0)
  put(3, sh ? linear(sh.cor2) : [0.028, 0.03, 0.037], sh ? sh.brilho : 0)
  if (ci) put(4, linear(ci.cor), 1)
  if (pu) put(5, linear(pu.cor), 1)
  if (ca) put(6, linear(ca.cor), 1)
  if (pe) put(7, linear(pe.cor), 1)
  const lendario = [top, sh, ci].some((i) => i?.raridade === 'lendario')
  put(8, [top?.brilho ?? 0, lendario ? 1 : 0, ci?.brilho ?? 0], sh ? 1 : 0)
  return d
}
