// Gerador de dieta automática: escolhe alimentos dentro do orçamento e ajusta as porções às metas de macros.
import { FOOD_MAP, macrosDe, somaMacros } from './data'
import type { MealItem, Objetivo } from './types'

type Role = 'P' | 'C' | 'F' | 'fixo'
interface Slot { meal: number; role: Role; pool: string[]; opcional?: boolean }
interface Item { meal: number; foodId: string; grams: number; role: Role; min: number; max: number }

export const NOMES_REFEICOES = ['Café da manhã', 'Almoço', 'Lanche da tarde', 'Jantar', 'Ceia']

const POOLS = {
  cafeCarb: ['pao_frances', 'pao_forma_integral', 'aveia_flocos', 'cuscuz_milho', 'polvilho_tapioca', 'granola'],
  cafeProt: ['ovo_galinha', 'iogurte_natural', 'leite_integral', 'leite_desnatado', 'clara_liquida', 'iogurte_proteico', 'cottage'],
  queijo: ['mucarela', 'minas_frescal'],
  fruta: ['banana_prata', 'banana_nanica', 'maca', 'laranja_pera', 'mamao_formosa', 'melancia', 'morango', 'uva', 'manga', 'abacaxi'],
  baseCarb: ['arroz_branco', 'arroz_branco', 'arroz_integral', 'macarrao', 'macarrao_integral', 'batata_inglesa', 'batata_doce', 'mandioca'],
  leguminosa: ['feijao_carioca', 'feijao_carioca', 'feijao_preto', 'lentilha', 'grao_de_bico'],
  protMain: ['peito_frango_file', 'sobrecoxa_frango', 'frango_inteiro', 'patinho', 'acem', 'musculo', 'alcatra', 'contrafile', 'figado_bovino', 'lombo_suino', 'tilapia_file', 'sardinha_inteira', 'atum_lata_agua', 'salmao_file', 'pts', 'tofu'],
  protSujo: ['salsicha', 'linguica_fresca', 'hamburguer_congelado', 'nuggets', 'bacon'],
  vegetal: ['brocolis', 'tomate', 'cenoura', 'abobrinha', 'abobora_cabotia', 'pepino', 'alface', 'couve', 'espinafre', 'legumes_congelados'],
  oleo: ['azeite_ev', 'oleo_soja', 'azeite_ev'],
  lancheProt: ['whey_concentrado', 'iogurte_natural', 'iogurte_proteico', 'leite_integral', 'ovo_galinha', 'albumina', 'cottage'],
  lancheCarb: ['banana_prata', 'banana_nanica', 'aveia_flocos', 'pao_frances', 'polvilho_tapioca', 'pao_forma_integral', 'cuscuz_milho', 'granola'],
  lancheGord: ['pasta_amendoim', 'amendoim', 'castanha_para', 'castanha_caju', 'abacate', 'chia', 'linhaca'],
  ceia: ['iogurte_natural', 'leite_integral', 'cottage', 'ovo_galinha', 'iogurte_proteico'],
  sujoDoce: ['chocolate_leite', 'biscoito_recheado', 'sorvete_massa', 'leite_condensado', 'doce_de_leite', 'acai_tigela', 'cereal_acucarado', 'pao_de_queijo', 'bisnaguinha'],
  sujoSalgado: ['pizza_delivery', 'sanduiche_fast_food', 'coxinha', 'pastel_frito', 'pizza_congelada', 'lasanha_congelada', 'macarrao_instantaneo', 'batata_chips', 'salgadinho_milho', 'batata_frita_fast_food'],
  sujoBebida: ['refrigerante_cola', 'suco_nectar'],
  hiper: ['hipercalorico', 'maltodextrina', 'leite_po_integral'],
}

// Porções fixas típicas (g ou ml)
const PORCAO: Record<string, number> = {
  ovo_galinha: 100, leite_integral: 250, leite_desnatado: 250, iogurte_natural: 170, iogurte_proteico: 250, clara_liquida: 150, cottage: 100,
  mucarela: 30, minas_frescal: 40, whey_concentrado: 30, albumina: 30, pasta_amendoim: 20, amendoim: 25, castanha_para: 15, castanha_caju: 25,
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
  aveia_flocos: [20, 120], polvilho_tapioca: [30, 120], granola: [30, 100], banana_prata: [100, 300], banana_nanica: [100, 300],
}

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

export function gerarDieta(meta: MetaDieta, objetivo: Objetivo, orcamentoDia: number, seed: number, excluir: string[] = []): DietaGerada {
  const key = chaveObjetivo(objetivo)
  const ok = (id: string) => {
    const f = FOOD_MAP.get(id)
    return !!f && !excluir.includes(id) && (!f.permitido_em || f.permitido_em.includes(key))
  }
  const pool = (ids: string[]) => ids.filter(ok)
  const sujo = objetivo === 'bulking_sujo'
  const bulk = objetivo === 'bulking_limpo' || sujo
  const comCeia = bulk || meta.kcal > 2800

  const slots: Slot[] = [
    { meal: 0, role: 'C', pool: pool(POOLS.cafeCarb) },
    { meal: 0, role: 'fixo', pool: pool(POOLS.cafeProt) },
    { meal: 0, role: 'fixo', pool: pool(POOLS.queijo), opcional: true },
    { meal: 0, role: 'fixo', pool: pool(POOLS.fruta) },
    { meal: 1, role: 'C', pool: pool(POOLS.baseCarb) },
    { meal: 1, role: 'fixo', pool: pool(POOLS.leguminosa) },
    { meal: 1, role: 'P', pool: pool(sujo ? [...POOLS.protMain, ...POOLS.protSujo] : POOLS.protMain) },
    { meal: 1, role: 'fixo', pool: pool(POOLS.vegetal) },
    { meal: 1, role: 'F', pool: pool(POOLS.oleo) },
    { meal: 2, role: 'C', pool: pool(POOLS.lancheCarb) },
    { meal: 2, role: 'fixo', pool: pool(POOLS.lancheProt) },
    { meal: 2, role: 'fixo', pool: pool(POOLS.lancheGord), opcional: !bulk },
    { meal: 3, role: 'C', pool: pool(POOLS.baseCarb) },
    { meal: 3, role: 'P', pool: pool(POOLS.protMain) },
    { meal: 3, role: 'fixo', pool: pool(POOLS.vegetal) },
    { meal: 3, role: 'F', pool: pool(POOLS.oleo) },
  ]
  if (comCeia) slots.push({ meal: 4, role: 'fixo', pool: pool(POOLS.ceia) })
  if (bulk && meta.kcal > 3200) slots.push({ meal: 2, role: 'fixo', pool: pool(POOLS.hiper), opcional: true })
  if (sujo) {
    slots.push({ meal: 2, role: 'fixo', pool: pool(POOLS.sujoDoce) })
    slots.push({ meal: 4, role: 'fixo', pool: pool(POOLS.sujoDoce), opcional: true })
    slots.push({ meal: 3, role: 'fixo', pool: pool(POOLS.sujoSalgado), opcional: true })
    slots.push({ meal: 1, role: 'fixo', pool: pool(POOLS.sujoBebida) })
  }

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
        const idx = Math.floor(Math.pow(r(), vies + 1) * ord.length)
        cand = [ord[idx]]
      }
      let foodId = cand[Math.floor(r() * cand.length)]
      if (usados.has(foodId) && s.pool.length > 1) foodId = s.pool[Math.floor(r() * s.pool.length)]
      usados.add(foodId)
      if (s.role === 'P') items.push({ meal: s.meal, foodId, grams: 150, role: 'P', min: 80, max: foodId === 'pts' ? 120 : 350 })
      else if (s.role === 'C') {
        const [mn, mx] = FAIXA_C[foodId] ?? [30, 250]
        items.push({ meal: s.meal, foodId, grams: (mn + mx) / 3, role: 'C', min: mn, max: mx })
      } else if (s.role === 'F') items.push({ meal: s.meal, foodId, grams: 10, role: 'F', min: 0, max: 30 })
      else items.push({ meal: s.meal, foodId, grams: PORCAO[foodId] ?? 100, role: 'fixo', min: 0, max: 9999 })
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
  const meals = NOMES_REFEICOES.map((nome, idx) => ({
    nome,
    items: items.filter((x) => x.meal === idx && x.grams > 0).map((x) => ({ foodId: x.foodId, grams: x.grams })),
  })).filter((m) => m.items.length)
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
  const f = FOOD_MAP.get(id)!
  const m = macrosDe(id, PORCAO[id] ?? 100)
  return m.custo / Math.max(1, m.kcal / 100 + m.p / 5) + (f.qualidade === 'sujo' ? 0 : 0)
}

function ajustar(items: Item[], meta: MetaDieta) {
  const por = (role: Role) => items.filter((x) => x.role === role)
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
  for (const x of items) x.grams = x.role === 'fixo' ? x.grams : Math.round(x.grams / 5) * 5
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
