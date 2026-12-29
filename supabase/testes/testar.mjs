import { PGlite } from '@electric-sql/pglite'
// Testa as migrações do Supabase num Postgres em memória (PGlite), sem conta nem Docker.
// Uso: npm run test:sql
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const dirMig = process.argv[2] ?? fileURLToPath(new URL('../migrations', import.meta.url))
const db = new PGlite()
let falhas = 0
const ok = (cond, msg) => { console.log((cond ? 'ok   ' : 'FALHA') + ' ' + msg); if (!cond) falhas++ }
async function espera_erro(sql, msg, params = []) {
  try { await db.query(sql, params); ok(false, msg + ' (não deu erro)') } catch (e) { ok(true, msg + ' → ' + e.message.split('\n')[0]) }
}
// Ambiente parecido com o Supabase: schema auth, auth.uid() lendo o JWT, papéis e permissões padrão
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`)
for (const f of readdirSync(dirMig).filter((f) => f.endsWith('.sql')).sort()) {
  await db.exec(readFileSync(`${dirMig}/${f}`, 'utf8'))
  console.log('migração aplicada:', f)
}
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', C = '33333333-3333-3333-3333-333333333333'
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
  ($1, 'caio@ex.com', '{"usuario":"Caio.Forte","nome":"Caio"}'),
  ($2, 'ana@ex.com', '{"usuario":"ana.fit","nome":"Ana"}'),
  ($3, 'x@ex.com', '{"usuario":"ana.fit"}')`, [A, B, C])
const perfis = (await db.query('select id, usuario, nome from public.perfis order by usuario')).rows
console.log(perfis)
ok(perfis.find((p) => p.id === A)?.usuario === 'caio.forte', 'cadastro cria perfil com usuário em minúsculas')
ok(perfis.find((p) => p.id === C)?.usuario.startsWith('shape_'), 'usuário repetido recebe um usuário provisório')
ok(perfis.find((p) => p.id === C)?.nome === perfis.find((p) => p.id === C)?.usuario, 'sem nome válido, o nome vira o usuário')

const como = async (uid) => { await db.exec('reset role'); if (uid) { await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]); await db.exec('set role authenticated') } else { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); await db.exec('set role anon') } }

// Caio registra corpo, pesagem e treinos (supino 102,5, terra 185)
await como(A)
await db.query(`insert into public.perfis_privados (id, sexo, altura_cm, peso_inicial, meta, preferencias) values ($1, 'M', 178, 86, '{"pesoKg":84,"estado":"seco"}', '{"rankingPublico":true}')`, [A])
await db.query(`insert into public.pesagens (data, kg) values ('2026-11-01', 86), ('2026-11-28', 84.3)`)
for (let i = 0; i < 26; i++) {
  const d = new Date(Date.UTC(2026, 8, 1 + Math.floor(i * 7 / 3.2))).toISOString().slice(0, 10)
  const f = i / 25
  await db.query(`insert into public.treinos (data, nome, exercicios) values ($1, 'Treino', $2)`, [d, JSON.stringify([
    { exerciseId: 'supino_reto_barra', sets: [{ kg: Math.round((85 + 17.5 * f) * 2) / 2, reps: 3 }] },
    { exerciseId: 'levantamento_terra', sets: [{ kg: Math.round(160 + 25 * f), reps: 2 }, { kg: 200, reps: 0 }] },
  ])])
}
await espera_erro(`insert into public.treinos (data, nome, exercicios) values ('2026-12-01', 'Registro absurdo', '[{"exerciseId":"supino_reto_barra","sets":[{"kg":999,"reps":1}]}]')`, 'limite anti-abuso barra registros acima da faixa do exercício')
const novas = (await db.query('select * from public.verificar_conquistas() as id')).rows.map((r) => r.id).sort()
console.log('novas:', novas)
ok(JSON.stringify(novas) === JSON.stringify(['meta_peso', 'primeiro_treino', 'semanas_4', 'supino_100', 'supino_peso', 'terra_180', 'treinos_25'].sort()), 'verificar_conquistas concede as conquistas certas (série com 0 repetições não conta)')
ok((await db.query('select count(*)::int n from public.verificar_conquistas()')).rows[0].n === 0, 'rodar de novo não duplica')
const itens = (await db.query('select item_id, slot, equipado from public.itens_usuario order by item_id')).rows
ok(itens.length === 7 && itens.some((i) => i.item_id === 'regata_centuriao' && i.slot === 'top'), 'itens entram com o slot certo')
const expandidas = (await db.query('select * from public.verificar_conquistas_expandidas() as id')).rows.map((r) => r.id).sort()
ok(JSON.stringify(expandidas) === JSON.stringify(['treinos_10']), 'novas conquistas de treino são concedidas pelo servidor')
const rankingA = (await db.query('select usuario, total from public.ranking_forca()')).rows
ok(rankingA.length === 1 && rankingA[0].usuario === 'caio.forte' && Number(rankingA[0].total) === 287.5, 'ranking só lista participantes que optaram e soma recordes válidos')

await espera_erro(`insert into public.conquistas_usuario (usuario_id, conquista_id) values ('${A}', 'clube_1000')`, 'não dá para se dar uma conquista direto')
await espera_erro(`insert into public.itens_usuario (usuario_id, item_id, slot) values ('${A}', 'regata_olimpo', 'top')`, 'não dá para se dar um item direto')
await espera_erro(`update public.itens_usuario set item_id = 'regata_olimpo' where item_id = 'regata_basica'`, 'não dá para trocar o item de uma linha')
await db.query(`update public.itens_usuario set equipado = true where item_id = 'regata_centuriao'`)
await db.query(`update public.itens_usuario set equipado = true where item_id = 'regata_basica'`)
let eq2
const eq = (await db.query(`select item_id from public.itens_usuario where equipado`)).rows.map((r) => r.item_id)
ok(eq.length === 1 && eq[0] === 'regata_basica', 'equipar uma regata tira a outra do mesmo slot')
await db.query(`update public.itens_usuario set equipado = true where item_id in ('regata_centuriao', 'cinturao_ferro')`)
eq2 = (await db.query(`select item_id from public.itens_usuario where equipado order by item_id`)).rows.map((r) => r.item_id)
ok(eq2.join() === 'cinturao_ferro,regata_centuriao', 'itens de slots diferentes ficam equipados juntos')

// Avatar com privacidade
await db.query(`insert into public.avatares (sexo, altura_cm, gordura, musculo, estado, peso_kg, gordura_pct) values ('M', 178, 0.2, 0.8, 'atletico', 84.3, 13)`)
let av = (await db.query('select peso_kg, gordura_pct from public.avatares')).rows[0]
ok(av.peso_kg === null && av.gordura_pct === null, 'peso e gordura não vão para o avatar sem permissão')
await db.query(`update public.perfis_privados set compartilhar_peso = true`)
await db.query(`update public.avatares set peso_kg = 84.3`)
av = (await db.query('select peso_kg, gordura_pct from public.avatares')).rows[0]
ok(Number(av.peso_kg) === 84.3 && av.gordura_pct === null, 'com permissão, só o peso aparece')

// Ana ainda não é amiga
await como(B)
ok((await db.query('select count(*)::int n from public.treinos')).rows[0].n === 0, 'Ana não vê treinos do Caio')
ok((await db.query('select count(*)::int n from public.avatares')).rows[0].n === 0, 'Ana não vê o avatar do Caio antes da amizade')
ok((await db.query('select count(*)::int n from public.perfis_privados')).rows[0].n === 0, 'Ana não vê dados privados')
ok((await db.query(`select count(*)::int n from public.perfis where usuario = 'caio.forte'`)).rows[0].n === 1, 'Ana encontra o @caio.forte')
await espera_erro(`select public.cartao_amigo('${A}')`, 'cartão do Caio fechado antes da amizade')
await espera_erro(`insert into public.treinos (usuario_id, data, nome, exercicios) values ('${A}', '2026-11-30', 'x', '[]')`, 'Ana não grava treino no nome do Caio')

// Caio pede, Ana aceita
await como(A)
const pedido = (await db.query(`select public.pedir_amizade('@ana.fit') as id`)).rows[0].id
ok(!!pedido, 'pedido de amizade pelo @usuário')
ok((await db.query(`update public.amizades set status = 'aceita' returning id`)).rows.length === 0, 'quem pediu não aceita o próprio pedido')
await como(B)
await espera_erro(`select public.pedir_amizade('caio.forte')`, 'pedido repetido na direção contrária é barrado')
ok((await db.query(`update public.amizades set status = 'aceita' returning respondido_em`)).rows[0]?.respondido_em != null, 'Ana aceita e a data da resposta é gravada')
ok((await db.query('select count(*)::int n from public.avatares')).rows[0].n === 1, 'agora Ana vê o avatar do Caio')
ok((await db.query('select count(*)::int n from public.treinos')).rows[0].n === 0, 'treinos continuam privados')
const cartao = (await db.query(`select public.cartao_amigo('${A}') as c`)).rows[0].c
console.log('cartão:', JSON.stringify(cartao))
ok(Number(cartao.recordes.supino) === 102.5 && Number(cartao.recordes.terra) === 185 && cartao.treinos === 26 && cartao.itens.top === 'regata_centuriao' && cartao.itens.cintura === 'cinturao_ferro' && cartao.avatar.gordura_pct === null, 'cartão do amigo traz recordes, treinos e itens equipados')
ok((await db.query(`update public.itens_usuario set equipado = false returning item_id`)).rows.length === 0, 'Ana não consegue desequipar itens do Caio')

// Visitante sem login
await como(null)
ok((await db.query('select count(*)::int n from public.itens')).rows[0].n === 19, 'catálogo atualizado de itens é público')
ok((await db.query('select count(*)::int n from public.perfis')).rows[0].n === 0, 'visitante não lista perfis')
await espera_erro('select * from public.verificar_conquistas()', 'visitante não chama verificar_conquistas')

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
