// Gera supabase/migrations/20261201000100_catalogo.sql a partir de src/lib/itens.ts e
// src/lib/conquistas.ts, para o catálogo da nuvem ser sempre igual ao do app.
// Uso: npm run sql:catalogo
import { build } from 'esbuild'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync(join(tmpdir(), 'catalogo-'))
const saida = join(dir, 'catalogo.mjs')
await build({
  stdin: { contents: "export { ITENS } from './src/lib/itens.ts'; export { CONQUISTAS } from './src/lib/conquistas.ts'", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: saida, logLevel: 'error',
})
const { ITENS, CONQUISTAS } = await import(pathToFileURL(saida).href)
rmSync(dir, { recursive: true })

const q = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`)
const n = (x) => (x === null || x === undefined || Number.isNaN(x) ? 'null' : String(x))

// Alvos fixos por sexo; nulo quando depende do usuário (peso corporal, meta)
const DINAMICAS = new Set(['supino_peso', 'meta_peso'])
const perfil = (sexo) => ({ profile: { sexo, pesoInicial: 80, alturaCm: 175 }, workouts: [], weights: [], meals: [], cardio: [] })

let sql = `-- Catálogo de itens e conquistas. GERADO por scripts/catalogo-sql.mjs: não edite à mão.
-- Rode de novo (npm run sql:catalogo) quando mudar src/lib/itens.ts ou src/lib/conquistas.ts.

insert into public.itens (id, nome, descricao, slot, raridade, cor, cor2, padrao, brilho) values
`
sql += ITENS.map((i) => `  (${q(i.id)}, ${q(i.nome)}, ${q(i.descricao)}, ${q(i.slot)}, ${q(i.raridade)}, ${q(i.cor.toLowerCase())}, ${q(i.cor2.toLowerCase())}, ${i.padrao}, ${i.brilho})`).join(',\n')
sql += `
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, slot = excluded.slot,
  raridade = excluded.raridade, cor = excluded.cor, cor2 = excluded.cor2, padrao = excluded.padrao, brilho = excluded.brilho;

insert into public.conquistas (id, nome, categoria, item_id, unidade, alvo_m, alvo_f, descricao_m, descricao_f, ordem) values
`
sql += CONQUISTAS.map((c, i) => {
  const din = DINAMICAS.has(c.id)
  return `  (${q(c.id)}, ${q(c.nome)}, ${q(c.categoria)}, ${q(c.item)}, ${q(c.unidade)}, ${din ? 'null' : n(c.alvo(perfil('M')))}, ${din ? 'null' : n(c.alvo(perfil('F')))}, ${q(c.descricao('M'))}, ${q(c.descricao('F'))}, ${i + 1})`
}).join(',\n')
sql += `
on conflict (id) do update set nome = excluded.nome, categoria = excluded.categoria, item_id = excluded.item_id,
  unidade = excluded.unidade, alvo_m = excluded.alvo_m, alvo_f = excluded.alvo_f,
  descricao_m = excluded.descricao_m, descricao_f = excluded.descricao_f, ordem = excluded.ordem;
`
writeFileSync('supabase/migrations/20261201000100_catalogo.sql', sql)
console.log(`catálogo: ${ITENS.length} itens, ${CONQUISTAS.length} conquistas`)
