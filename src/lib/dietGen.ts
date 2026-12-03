// Gerador de dieta automática: escolhe alimentos dentro do orçamento e ajusta as porções às metas de macros.
import { FOOD_MAP, macrosDe, somaMacros } from './data'
import { arredondarPorcao } from './porcoes'
import type { MealItem, Objetivo, PrefsDieta, RestricaoDieta } from './types'

type Role = 'P' | 'C' | 'F' | 'fixo'
type TipoRefeicao = 'cafe' | 'lancheManha' | 'almoco' | 'lancheTarde' | 'jantar' | 'ceia'
interface Slot { tipo: TipoRefeicao; role: Role; pool: string[]; opcional?: boolean }
interface Item { meal: number; foodId: string; grams: number; role: Role; min: number; max: number }

/** Refeições na ordem do dia */
export const REFEICOES: { tipo: TipoRefeicao; nome: string }[] = [
  { tipo: 'cafe', nome: 'Café da manhã' },
  { tipo: 'lancheManha', nome: 'Lanche da manhã' },
  { tipo: 'almoco', nome: 'Almoço' },
  { tipo: 'lancheTarde', nome: 'Lanche da tarde' },
  { tipo: 'jantar', nome: 'Jantar' },
  { tipo: 'ceia', nome: 'Ceia' },
]
export const NOMES_REFEICOES = REFEICOES.map((r) => r.nome)

const POR_QUANTIDADE: Record<number, TipoRefeicao[]> = {
  3: ['cafe', 'almoco', 'jantar'],
  4: ['cafe', 'almoco', 'lancheTarde', 'jantar'],
  5: ['cafe', 'almoco', 'lancheTarde', 'jantar', 'ceia'],
  6: ['cafe', 'lancheManha', 'almoco', 'lancheTarde', 'jantar', 'ceia'],
}
export const OPCOES_REFEICOES = [3, 4, 5, 6] as const

/** Sem escolha da pessoa: 4 refeições, ou 5 (com ceia) no bulking e acima de 2.800 kcal */
export function refeicoesPadrao(objetivo: Objetivo, kcal: number) {
  return objetivo === 'bulking_limpo' || objetivo === 'bulking_sujo' || kcal > 2800 ? 5 : 4
}

export function nomesDasRefeicoes(n: number) {
  const tipos = POR_QUANTIDADE[n] ?? POR_QUANTIDADE[4]
  return REFEICOES.filter((r) => tipos.includes(r.tipo)).map((r) => r.nome)
}

/** Ordena nomes de refeição na ordem do dia (nomes desconhecidos vão para o fim) */
export function ordemRefeicao(nome: string) {
  const i = NOMES_REFEICOES.indexOf(nome)
  return i < 0 ? 99 : i
}

export const RESTRICOES: Record<RestricaoDieta, string> = {
  nenhuma: 'De tudo',
  vegetariana: 'Vegetariana',
  sem_lactose: 'Sem lactose',
}

// Pratos e embutidos com carne fora da categoria "proteína animal"
const COM_CARNE = ['salsicha', 'linguica_fresca', 'hamburguer_congelado', 'nuggets', 'bacon', 'mortadela', 'presunto', 'coxinha', 'pastel_frito', 'sanduiche_fast_food', 'lasanha_congelada']
// Com leite ou derivados fora da categoria "laticínios" (whey isolado tem lactose quase zero e fica)
const COM_LACTOSE = ['whey_concentrado', 'hipercalorico', 'chocolate_leite', 'sorvete_massa', 'leite_condensado', 'doce_de_leite', 'pao_de_queijo', 'pizza_delivery', 'pizza_congelada', 'lasanha_congelada', 'manteiga']

/** O alimento combina com a restrição e com a escolha de suplementos? */
export function permitidoPelasPrefs(id: string, prefs: PrefsDieta = {}) {
  const f = FOOD_MAP.get(id)
  if (!f) return false
  if (prefs.excluir?.includes(id)) return false
  if (prefs.suplementos === false && f.categoria === 'suplemento') return false
  if (prefs.restricao === 'vegetariana' && ((f.categoria === 'proteina_animal' && f.subcategoria !== 'ovos') || COM_CARNE.includes(id))) return false
  if (prefs.restricao === 'sem_lactose' && (f.categoria === 'laticinios' || COM_LACTOSE.includes(id))) return false
  return true
}

const POOLS = {
  cafeCarb: ['pao_frances', 'pao_forma_integral', 'aveia_flocos', 'cuscuz_milho', 'polvilho_tapioca', 'granola'],
  cafeProt: ['ovo_galinha', 'iogurte_natural', 'leite_integral', 'leite_desnatado', 'clara_liquida', 'iogurte_proteico', 'cottage'],
  queijo: ['mucarela', 'minas_frescal'],
  fruta: ['banana_prata', 'banana_nanica', 'maca', 'laranja_pera', 'mamao_formosa', 'melancia', 'morango', 'uva', 'manga', 'abacaxi'],
  baseCarb: ['arroz_branco', 'arroz_branco', 'arroz_integral', 'macarrao', 'macarrao_integral', 'batata_inglesa', 'batata_doce', 'mandioca'],
  leguminosa: ['feijao_carioca', 'feijao_carioca', 'feijao_preto', 'lentilha', 'grao_de_bico'],
  protMain: ['peito_frango_file', 'sobrecoxa_frango', 'frango_inteiro', 'patinho', 'acem', 'musculo', 'alcatra', 'contrafile', 'figado_bovino', 'lombo_suino', 'tilapia_file', 'sardinha_inteira', 'atum_lata_agua', 'salmao_file', 'pts', 'tofu'],
  protVeg: ['pts', 'tofu', 'ovo_galinha'],
  protSujo: ['salsicha', 'linguica_fresca', 'hamburguer_congelado', 'nuggets', 'bacon'],
  vegetal: ['brocolis', 'tomate', 'cenoura', 'abobrinha', 'abobora_cabotia', 'pepino', 'alface', 'couve', 'espinafre', 'legumes_congelados'],
  oleo: ['azeite_ev', 'oleo_soja', 'azeite_ev'],
  lancheProt: ['whey_concentrado', 'whey_isolado', 'iogurte_natural', 'iogurte_proteico', 'leite_integral', 'ovo_galinha', 'albumina', 'cottage'],
  lancheCarb: ['banana_prata', 'banana_nanica', 'aveia_flocos', 'pao_frances', 'polvilho_tapioca', 'pao_forma_integral', 'cuscuz_milho', 'granola'],
  lancheGord: ['pasta_amendoim', 'amendoim', 'castanha_para', 'castanha_caju', 'abacate', 'chia', 'linhaca'],
  ceia: ['iogurte_natural', 'leite_integral', 'cottage', 'ovo_galinha', 'iogurte_proteico'],
  sujoDoce: ['chocolate_leite', 'biscoito_recheado', 'sorvete_massa', 'leite_condensado', 'doce_de_leite', 'acai_tigela', 'cereal_acucarado', 'pao_de_queijo', 'bisnaguinha'],
  sujoSalgado: ['pizza_delivery', 'sanduiche_fast_food', 'coxinha', 'pastel_frito', 'pizza_congelada', 'lasanha_congelada', 'macarrao_instantaneo', 'batata_chips', 'salgadinho_milho', 'batata_frita_fast_food'],
  sujoBebida: ['refrigerante_cola', 'suco_nectar'],
  hiper: ['hipercalorico', 'maltodextrina', 'leite_po_integral'],
}

// Porções fixas típicas (g ou ml); alimentos contados por unidade são arredondados depois (lib/porcoes.ts)
const PORCAO: Record<string, number> = {
  ovo_galinha: 100, leite_integral: 250, leite_desnatado: 250, iogurte_natural: 170, iogurte_proteico: 250, clara_liquida: 150, cottage: 100,
  mucarela: 30, minas_frescal: 40, whey_concentrado: 30, whey_isolado: 30, albumina: 30, pasta_amendoim: 20, amendoim: 25, castanha_para: 15, castanha_caju: 25,
  abacate: 100, chia: 15, linhaca: 15, melancia: 250, morango: 150, uva: 120, mamao_formosa: 200, abacaxi: 150, manga: 150, laranja_pera: 150,
  banana_prata: 120, banana_nanica: 120, maca: 130, feijao_carioca: 60, feijao_preto: 60, lentilha: 60, grao_de_bico: 60,
  refrigerante_cola: 350, suco_nectar: 300, chocolate_leite: 40, biscoito_recheado: 60, sorvete_massa: 120, leite_condensado: 40, doce_de_leite: 40,
  acai_tigela: 300, cereal_acucarado: 50, pao_de_queijo: 100, bisnaguinha: 60, pizza_delivery: 250, sanduiche_fast_food: 220, coxinha: 120,
  pastel_frito: 120, pizza_congelada: 230, lasanha_congelada: 350, macarrao_instantaneo: 85, batata_chips: 50, salgadinho_milho: 50,
  batata_frita_fast_food: 120, hipercalorico: 100, maltodextrina: 50, leite_po_integral: 40, salsicha: 100, linguica_fresca: 100,
  hamburguer_congelado: 112, nuggets: 150, bacon: 30,
}

const FAIXA_C: Record<string, [number, number]> = {
  arroz_branco: [40, 260], arroz_integral: [40, 260], macarrao: [40, 260], macarrao_integral: [40, 260], cuscuz_milho: [40, 220],
  batata_inglesa: [150, 800], batata_doce: [120, 650], mandioca: [100, 500], pao_frances: [50, 200], pao_forma_integral: [50, 200],
  aveia_flocos: [20, 120], polvilho_tapioca: [30, 120], granola: [30, 100], banana_prata: [75, 300], banana_nanica: [100, 300],
}
// Teto das fontes de proteína escaladas (g): PTS seca rende ~3×; ovos até 4 unidades por refeição
const MAX_P: Record<string, number> = { pts: 120, ovo_galinha: 200 }

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function chaveObjetivo(o: Objetivo) {
  return o === 'recomp' ? 'cutting' : o
}

export interface MetaDieta { kcal: number; proteina: number; gordura: number; carbo: number }
export interface DietaGerada {
  meals: { nome: string; items: MealItem[] }[]
  total: ReturnType<typeof somaMacros>
  custoDia: number
  dentroOrcamento: boolean
  custoMinimo?: number
  pctSujo: number
}

export function gerarDieta(meta: MetaDieta, objetivo: Objetivo, orcamentoDia: number, seed: number, prefs: PrefsDieta = {}): DietaGerada {
  const key = chaveObjetivo(objetivo)
  const ok = (id: string) => {
    const f = FOOD_MAP.get(id)
    return !!f && permitidoPelasPrefs(id, prefs) && (!f.permitido_em || f.permitido_em.includes(key))
  }
  const pool = (ids: string[]) => ids.filter(ok)
  const sujo = objetivo === 'bulking_sujo'
  const bulk = objetivo === 'bulking_limpo' || sujo
  const n = prefs.refeicoes && POR_QUANTIDADE[prefs.refeicoes] ? prefs.refeicoes : refeicoesPadrao(objetivo, meta.kcal)
  const tipos = POR_QUANTIDADE[n]
  const nomes = nomesDasRefeicoes(n)
  const tem = (t: TipoRefeicao) => tipos.includes(t)
  const prot = prefs.restricao === 'vegetariana' ? POOLS.protVeg : POOLS.protMain

  const slots: Slot[] = [
    { tipo: 'cafe', role: 'C', pool: pool(POOLS.cafeCarb) },
    { tipo: 'cafe', role: 'fixo', pool: pool(POOLS.cafeProt) },
    { tipo: 'cafe', role: 'fixo', pool: pool(POOLS.queijo), opcional: true },
    { tipo: 'cafe', role: 'fixo', pool: pool(POOLS.fruta) },
    { tipo: 'almoco', role: 'C', pool: pool(POOLS.baseCarb) },
    { tipo: 'almoco', role: 'fixo', pool: pool(POOLS.leguminosa) },
    { tipo: 'almoco', role: 'P', pool: pool(sujo ? [...prot, ...POOLS.protSujo] : prot) },
    { tipo: 'almoco', role: 'fixo', pool: pool(POOLS.vegetal) },
    { tipo: 'almoco', role: 'F', pool: pool(POOLS.oleo) },
    { tipo: 'jantar', role: 'C', pool: pool(POOLS.baseCarb) },
    { tipo: 'jantar', role: 'P', pool: pool(prot) },
    { tipo: 'jantar', role: 'fixo', pool: pool(POOLS.vegetal) },
    { tipo: 'jantar', role: 'F', pool: pool(POOLS.oleo) },
  ]
  if (tem('lancheManha')) {
    slots.push({ tipo: 'lancheManha', role: 'fixo', pool: pool(POOLS.fruta) })
    slots.push({ tipo: 'lancheManha', role: 'fixo', pool: pool(POOLS.lancheProt) })
  }
  if (tem('lancheTarde')) {
    slots.push({ tipo: 'lancheTarde', role: 'C', pool: pool(POOLS.lancheCarb) })
    slots.push({ tipo: 'lancheTarde', role: 'fixo', pool: pool(POOLS.lancheProt) })
    slots.push({ tipo: 'lancheTarde', role: 'fixo', pool: pool(POOLS.lancheGord), opcional: !bulk })
  } else if (bulk) {
    // Sem lanche, a gordura boa vai para o café
    slots.push({ tipo: 'cafe', role: 'fixo', pool: pool(POOLS.lancheGord), opcional: true })
  }
  if (tem('ceia')) slots.push({ tipo: 'ceia', role: 'fixo', pool: pool(POOLS.ceia) })
  const lanche: TipoRefeicao = tem('lancheTarde') ? 'lancheTarde' : 'cafe'
  if (bulk && meta.kcal > 3200) slots.push({ tipo: lanche, role: 'fixo', pool: pool(POOLS.hiper), opcional: true })
  if (sujo) {
    slots.push({ tipo: lanche, role: 'fixo', pool: pool(POOLS.sujoDoce) })
    slots.push({ tipo: tem('ceia') ? 'ceia' : 'jantar', role: 'fixo', pool: pool(POOLS.sujoDoce), opcional: true })
    slots.push({ tipo: 'jantar', role: 'fixo', pool: pool(POOLS.sujoSalgado), opcional: true })
    slots.push({ tipo: 'almoco', role: 'fixo', pool: pool(POOLS.sujoBebida) })
  }
  const idx = (t: TipoRefeicao) => tipos.indexOf(t)

  const r = rng(seed)
  let melhor: { score: number; items: Item[]; custo: number } | undefined
  let maisBarato: { custo: number; items: Item[] } | undefined
  const N = 450

  for (let i = 0; i < N; i++) {
    const vies = i % 3 === 0 ? 2.2 : i % 3 === 1 ? 1 : 0 // viés para alimentos baratos
    const items: Item[] = []
    const usados = new Set<string>()
    for (const s of slots) {
      if (!s.pool.length) continue
      if (s.opcional && r() < 0.5) continue
      let cand = s.pool
      if (vies > 0) {
        const ord = [...cand].sort((a, b) => custoUtil(a) - custoUtil(b))
        const k = Math.floor(Math.pow(r(), vies + 1) * ord.length)
        cand = [ord[k]]
      }
      let foodId = cand[Math.floor(r() * cand.length)]
      if (usados.has(foodId) && s.pool.length > 1) foodId = s.pool[Math.floor(r() * s.pool.length)]
      usados.add(foodId)
      const meal = idx(s.tipo)
      if (s.role === 'P') items.push({ meal, foodId, grams: Math.min(150, MAX_P[foodId] ?? 150), role: 'P', min: foodId === 'ovo_galinha' ? 100 : 80, max: MAX_P[foodId] ?? 350 })
      else if (s.role === 'C') {
        const [mn, mx] = FAIXA_C[foodId] ?? [30, 250]
        items.push({ meal, foodId, grams: (mn + mx) / 3, role: 'C', min: mn, max: mx })
      } else if (s.role === 'F') items.push({ meal, foodId, grams: 10, role: 'F', min: 0, max: 30 })
      else items.push({ meal, foodId, grams: PORCAO[foodId] ?? 100, role: 'fixo', min: 0, max: 9999 })
    }
    ajustar(items, meta)
    const tot = somaMacros(items)
    const custo = tot.custo
    if (!maisBarato || custo < maisBarato.custo) maisBarato = { custo, items }
    const errK = Math.abs(tot.kcal - meta.kcal) / meta.kcal
    const errP = (tot.p - meta.proteina) / meta.proteina
    const errG = Math.abs(tot.g - meta.gordura) / meta.gordura
    const acima = Math.max(0, custo - orcamentoDia) / Math.max(orcamentoDia, 1)
    const protDiff = items.filter((x) => x.role === 'P').map((x) => x.foodId)
    const variedade = new Set(protDiff).size === protDiff.length ? 0 : 0.05
    const sobra = orcamentoDia > 0 ? Math.max(0, orcamentoDia - custo) / orcamentoDia : 0
    let score = errK * 4 + Math.max(0, -errP) * 3 + Math.max(0, errP - 0.2) + errG * 0.8 + acima * 8 + variedade + r() * 0.04
    // com orçamento sobrando, prefere variedade (alimentos mais "nobres") levemente
    score += sobra * 0.05
    if (sujo) {
      const kSujo = items.filter((x) => FOOD_MAP.get(x.foodId)?.qualidade === 'sujo').reduce((s, x) => s + macrosDe(x.foodId, x.grams).kcal, 0)
      const pct = kSujo / tot.kcal
      score += Math.abs(pct - 0.25) * 0.8
    }
    if (!melhor || score < melhor.score) melhor = { score, items: items.map((x) => ({ ...x })), custo }
  }

  const items = melhor!.items
  const meals = nomes.map((nome, k) => {
    // Junta o mesmo alimento repetido na refeição
    const porId = new Map<string, number>()
    for (const x of items) if (x.meal === k && x.grams > 0) porId.set(x.foodId, (porId.get(x.foodId) ?? 0) + x.grams)
    return { nome, items: [...porId.entries()].map(([foodId, grams]) => ({ foodId, grams })) }
  }).filter((m) => m.items.length)
  const total = somaMacros(items)
  const kSujo = items.filter((x) => FOOD_MAP.get(x.foodId)?.qualidade === 'sujo').reduce((s, x) => s + macrosDe(x.foodId, x.grams).kcal, 0)
  return {
    meals,
    total,
    custoDia: total.custo,
    dentroOrcamento: total.custo <= orcamentoDia * 1.02,
    custoMinimo: maisBarato?.custo,
    pctSujo: total.kcal ? kSujo / total.kcal : 0,
  }
}

function custoUtil(id: string) {
  const m = macrosDe(id, PORCAO[id] ?? 100)
  return m.custo / Math.max(1, m.kcal / 100 + m.p / 5)
}

function ajustar(items: Item[], meta: MetaDieta) {
  const por = (role: Role) => items.filter((x) => x.role === role)
  for (const x of items) if (x.role === 'fixo') x.grams = arredondarPorcao(x.foodId, x.grams)
  for (let it = 0; it < 6; it++) {
    // Proteína: escala as fontes principais
    const P = por('P')
    const tot = somaMacros(items)
    const pP = somaMacros(P).p
    if (pP > 0) {
      const need = meta.proteina - (tot.p - pP)
      const f = Math.max(0.2, need / pP)
      for (const x of P) x.grams = clamp(x.grams * f, x.min, x.max)
    }
    // Gordura: óleo
    const F = por('F')
    const t2 = somaMacros(items)
    const gF = somaMacros(F).g
    const needG = meta.gordura - (t2.g - gF)
    if (F.length) for (const x of F) x.grams = clamp(Math.max(0, needG) / F.length, x.min, x.max)
    // Carboidrato: fecha as calorias
    const C = por('C')
    const t3 = somaMacros(items)
    const kC = somaMacros(C).kcal
    if (kC > 0) {
      const needK = meta.kcal - (t3.kcal - kC)
      const f = Math.max(0.1, needK / kC)
      for (const x of C) x.grams = clamp(x.grams * f, x.min, x.max)
    }
  }
  // Ovos, pães e frutas em unidades inteiras; colheres em meias; o resto de 5 em 5 g
  for (const x of items) {
    if (x.role === 'fixo') continue
    x.grams = x.role === 'F' && x.grams < 2.5 ? 0 : arredondarPorcao(x.foodId, x.grams)
  }
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
