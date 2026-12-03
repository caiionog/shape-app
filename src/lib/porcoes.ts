// Alimentos contados por unidade (ovo, pão, fruta, fatia, colher) e embalagens da lista de compras.
// Os registros continuam em gramas (parte comestível); a unidade só muda como a quantidade aparece e é escolhida.
import { FOOD_MAP } from './data'
import type { Food } from './types'

export interface Unidade {
  /** gramas da parte comestível em 1 unidade */
  g: number
  um: string
  varios: string
  /** aceita meia unidade (colheres, fatias grandes) */
  meio?: boolean
}

/**
 * Pesos por unidade. Fontes:
 * - UFG: "Medidas caseiras" (Faculdade de Nutrição da UFG, Silva MR), tabela usada em inquéritos alimentares.
 * - Emb.: peso informado na embalagem típica do próprio alimentos_precos_br.json (unidade_compra_tipica)
 *   ou no rótulo mais comum (dose de 30 g dos suplementos em pó).
 */
export const UNIDADES: Record<string, Unidade> = {
  ovo_galinha: { g: 50, um: 'ovo', varios: 'ovos' }, // UFG: ovo de galinha, unidade média
  pao_frances: { g: 50, um: 'pão francês', varios: 'pães franceses' }, // UFG
  pao_forma_integral: { g: 25, um: 'fatia', varios: 'fatias' }, // UFG: fatia média
  bisnaguinha: { g: 20, um: 'bisnaguinha', varios: 'bisnaguinhas' }, // Emb.: 300 g com 15 unidades
  pao_de_queijo: { g: 30, um: 'pão de queijo', varios: 'pães de queijo' }, // UFG
  banana_prata: { g: 75, um: 'banana', varios: 'bananas' }, // UFG: sem casca
  banana_nanica: { g: 100, um: 'banana', varios: 'bananas' }, // UFG: sem casca
  maca: { g: 130, um: 'maçã', varios: 'maçãs' }, // UFG: gala com casca
  laranja_pera: { g: 150, um: 'laranja', varios: 'laranjas' }, // UFG: sem casca
  morango: { g: 15, um: 'morango', varios: 'morangos' }, // UFG
  uva: { g: 12, um: 'uva', varios: 'uvas' }, // UFG: uva itália
  mamao_formosa: { g: 200, um: 'fatia', varios: 'fatias', meio: true }, // UFG: fatia média
  melancia: { g: 300, um: 'fatia', varios: 'fatias', meio: true }, // UFG: fatia média
  abacaxi: { g: 90, um: 'fatia', varios: 'fatias' }, // UFG: fatia média
  tomate: { g: 100, um: 'tomate', varios: 'tomates' }, // UFG
  mucarela: { g: 15, um: 'fatia', varios: 'fatias' }, // UFG: fatia fina
  minas_frescal: { g: 30, um: 'fatia', varios: 'fatias' }, // UFG: fatia média
  castanha_para: { g: 4, um: 'castanha', varios: 'castanhas' }, // UFG
  iogurte_natural: { g: 170, um: 'pote', varios: 'potes' }, // Emb.
  iogurte_proteico: { g: 250, um: 'pote', varios: 'potes' }, // Emb.
  leite_integral: { g: 240, um: 'copo', varios: 'copos' }, // UFG: copo duplo raso (240 ml)
  leite_desnatado: { g: 240, um: 'copo', varios: 'copos' }, // UFG
  azeite_ev: { g: 10, um: 'colher de sopa', varios: 'colheres de sopa', meio: true }, // UFG
  oleo_soja: { g: 8, um: 'colher de sopa', varios: 'colheres de sopa', meio: true }, // UFG: óleo vegetal
  linhaca: { g: 10, um: 'colher de sopa', varios: 'colheres de sopa', meio: true }, // UFG: cheia
  chia: { g: 10, um: 'colher de sopa', varios: 'colheres de sopa', meio: true }, // UFG (linhaça como referência)
  mel: { g: 15, um: 'colher de sopa', varios: 'colheres de sopa', meio: true }, // UFG: cheia
  whey_concentrado: { g: 30, um: 'dose', varios: 'doses', meio: true }, // Emb.: dose de 30 g
  whey_isolado: { g: 30, um: 'dose', varios: 'doses', meio: true },
  albumina: { g: 30, um: 'dose', varios: 'doses', meio: true },
  proteina_ervilha: { g: 30, um: 'dose', varios: 'doses', meio: true },
  salsicha: { g: 45, um: 'salsicha', varios: 'salsichas' }, // UFG: hot dog
  hamburguer_congelado: { g: 56, um: 'hambúrguer', varios: 'hambúrgueres' }, // Emb.: 672 g com 12
  coxinha: { g: 120, um: 'coxinha', varios: 'coxinhas' }, // Emb.
  pastel_frito: { g: 120, um: 'pastel', varios: 'pastéis' }, // Emb.
  sanduiche_fast_food: { g: 215, um: 'sanduíche', varios: 'sanduíches' }, // Emb.
  macarrao_instantaneo: { g: 85, um: 'pacote', varios: 'pacotes' }, // Emb.
  refrigerante_cola: { g: 350, um: 'lata', varios: 'latas' }, // Emb.: 350 ml
  cerveja: { g: 350, um: 'lata', varios: 'latas' },
}

export const unidadeDe = (foodId: string): Unidade | undefined => UNIDADES[foodId]

const virgula = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** Arredonda gramas para unidades inteiras (ou meias), com pelo menos uma */
export function arredondarPorcao(foodId: string, gramas: number) {
  const u = UNIDADES[foodId]
  if (!u) return Math.max(5, Math.round(gramas / 5) * 5)
  const passo = u.meio ? 0.5 : 1
  const n = Math.max(passo, Math.round(gramas / u.g / passo) * passo)
  return Math.round(n * u.g * 10) / 10
}

/** Número de unidades se a quantidade fechar em inteiro ou meio; senão, undefined */
export function emUnidades(foodId: string, gramas: number) {
  const u = UNIDADES[foodId]
  if (!u || gramas <= 0) return undefined
  const n = gramas / u.g
  const meio = Math.round(n * 2) / 2
  return Math.abs(n - meio) < 0.06 && meio > 0 ? meio : undefined
}

export function nomeUnidades(u: Unidade, n: number) {
  return `${virgula(n)} ${n >= 2 ? u.varios : u.um}`
}

/** "2 ovos", "1,5 colher de sopa" ou "120 g" */
export function textoQtd(foodId: string, gramas: number) {
  const u = UNIDADES[foodId]
  const n = emUnidades(foodId, gramas)
  if (u && n !== undefined) return nomeUnidades(u, n)
  return `${virgula(Math.round(gramas))} g`
}

/** Linha secundária: gramas quando a principal está em unidades */
export function textoGramas(foodId: string, gramas: number) {
  return emUnidades(foodId, gramas) !== undefined ? `${virgula(Math.round(gramas))} g` : undefined
}

// ---------------------------------------------------------------------------------------
// Lista de compras por embalagem
// ---------------------------------------------------------------------------------------

export interface Embalagem {
  /** peso de compra (com casca, osso etc.) de 1 embalagem, em gramas; 0 = vendido a granel */
  g: number
  um: string
  varios: string
  /** texto do tamanho, como "500 g" ou "1 L" */
  tamanho?: string
  /** quantas unidades vêm (ovos na dúzia) */
  conta?: number
}

const GRANEL_CATS = new Set(['proteina_animal', 'fruta', 'vegetal', 'tuberculos'])
const GRANEL_IDS = new Set(['pao_frances', 'mucarela', 'salsicha', 'linguica_fresca', 'mortadela', 'presunto', 'bacon'])
/** Densidade para converter mL em g (óleos ~0,92 g/mL; TACO, óleos vegetais). Outros líquidos ≈ 1. */
const DENSIDADE: Record<string, number> = { azeite_ev: 0.92, oleo_soja: 0.92 }

const ESPECIAIS: Record<string, Embalagem> = {
  ovo_galinha: { g: 700, um: 'dúzia', varios: 'dúzias', conta: 12 },
  clara_liquida: { g: 1000, um: 'embalagem', varios: 'embalagens', tamanho: '1 kg' },
  abacaxi: { g: 1500, um: 'abacaxi', varios: 'abacaxis', tamanho: '~1,5 kg' },
  brocolis: { g: 400, um: 'maço', varios: 'maços', tamanho: '~400 g' },
  alface: { g: 250, um: 'pé', varios: 'pés', tamanho: '~250 g' },
  couve: { g: 250, um: 'maço', varios: 'maços', tamanho: '~250 g' },
  espinafre: { g: 300, um: 'maço', varios: 'maços', tamanho: '~300 g' },
  sorvete_massa: { g: 750, um: 'pote', varios: 'potes', tamanho: '1,5 L' },
  hamburguer_congelado: { g: 672, um: 'caixa', varios: 'caixas', tamanho: '12 unidades' },
  pizza_delivery: { g: 1100, um: 'pizza grande', varios: 'pizzas grandes' },
  sanduiche_fast_food: { g: 215, um: 'sanduíche', varios: 'sanduíches' },
  coxinha: { g: 120, um: 'coxinha', varios: 'coxinhas' },
  pastel_frito: { g: 120, um: 'pastel', varios: 'pastéis' },
  batata_frita_fast_food: { g: 110, um: 'porção média', varios: 'porções médias' },
}

const PALAVRAS: Record<string, [string, string]> = {
  lata: ['lata', 'latas'], pote: ['pote', 'potes'], garrafa: ['garrafa', 'garrafas'], barra: ['barra', 'barras'],
  pacote: ['pacote', 'pacotes'], bandeja: ['bandeja', 'bandejas'], unidade: ['unidade', 'unidades'],
}

/** Lê o tamanho de "lata 170 g", "5 kg", "900 mL", "garrafa 2 L" */
function lerTamanho(txt: string) {
  const m = txt.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml)\b/i)
  if (!m) return undefined
  const v = parseFloat(m[1].replace(',', '.'))
  const un = m[2].toLowerCase()
  const g = un === 'kg' || un === 'l' ? v * 1000 : v
  const liquido = un === 'l' || un === 'ml'
  const tamanho = `${virgula(v)} ${un === 'l' ? 'L' : un === 'ml' ? 'mL' : un}`
  return { g, liquido, tamanho }
}

export function embalagemDe(f: Food): Embalagem {
  if (ESPECIAIS[f.id]) return ESPECIAIS[f.id]
  const txt = ((f.preco as { unidade_compra_tipica?: string }).unidade_compra_tipica ?? '').trim()
  const t = lerTamanho(txt)
  const kgSolto = !t || (t.g === 1000 && !t.liquido && /^(1 kg|bandeja\/pacote 1 kg)$/i.test(txt))
  if (kgSolto && (GRANEL_CATS.has(f.categoria) || GRANEL_CATS.has(f.subcategoria ?? '') || GRANEL_IDS.has(f.id) || !t)) return { g: 0, um: 'kg', varios: 'kg' }
  const palavra = Object.keys(PALAVRAS).find((p) => txt.toLowerCase().startsWith(p))
  let [um, varios] = palavra ? PALAVRAS[palavra] : t!.liquido ? (f.categoria === 'gordura' ? ['garrafa', 'garrafas'] : ['caixa', 'caixas']) : ['pacote', 'pacotes']
  if (!palavra && f.categoria === 'laticinios' && !t!.liquido && t!.g <= 500) [um, varios] = ['pote', 'potes']
  if (f.id === 'pasta_amendoim' || (!palavra && f.categoria === 'suplemento')) [um, varios] = ['pote', 'potes']
  const g = t!.g * (t!.liquido ? DENSIDADE[f.id] ?? 1 : 1)
  return { g, um, varios, tamanho: t!.tamanho }
}

export interface ItemCompra {
  foodId: string
  /** texto principal, como "10 pacotes de 500 g" ou "1,4 kg" */
  texto: string
  /** detalhe, como "14 bananas" ou "sobra 120 g" */
  detalhe?: string
  /** gramas compradas (peso de compra) */
  compradoG: number
  custo: number
}

/**
 * Quanto comprar de um alimento para `comestivelG` gramas comestíveis no período.
 * Embalado: arredonda para cima em embalagens inteiras e cobra todas.
 * Granel: arredonda para cima em 100 g (ou 50 g abaixo de 1 kg).
 */
export function itemDeCompra(foodId: string, comestivelG: number): ItemCompra | undefined {
  const f = FOOD_MAP.get(foodId)
  if (!f || comestivelG <= 0) return undefined
  const brutoG = comestivelG / (f.fator_aproveitamento || 1)
  const precoG = f.preco.brl_por_kg / 1000
  const e = embalagemDe(f)
  const u = UNIDADES[foodId]
  if (e.g === 0) {
    const passo = brutoG < 1000 ? 50 : 100
    const g = Math.ceil(brutoG / passo) * passo
    const texto = g >= 1000 ? `${virgula(g / 1000)} kg` : `${virgula(g)} g`
    const n = u ? Math.ceil(comestivelG / u.g) : undefined
    return { foodId, texto, detalhe: u && n && n <= 60 ? `cerca de ${nomeUnidades(u, n)}` : undefined, compradoG: g, custo: g * precoG }
  }
  if (e.conta && u) {
    // Ovos: conta unidades e fecha em dúzias
    const unidades = Math.ceil(comestivelG / u.g)
    const n = Math.ceil(unidades / e.conta)
    return { foodId, texto: `${n} ${n === 1 ? e.um : e.varios}`, detalhe: `${unidades} ${unidades === 1 ? u.um : u.varios}`, compradoG: n * e.g, custo: n * e.g * precoG }
  }
  const n = Math.max(1, Math.ceil(brutoG / e.g - 0.02))
  const texto = `${n} ${n === 1 ? e.um : e.varios}${e.tamanho ? ` de ${e.tamanho}` : ''}`
  // Uma embalagem só, e usa menos da metade: avisa quanto vai usar
  const detalhe = n === 1 && brutoG < e.g * 0.5 ? `usa ${virgula(Math.round(brutoG))} g no período` : undefined
  return { foodId, texto, detalhe, compradoG: n * e.g, custo: n * e.g * precoG }
}
