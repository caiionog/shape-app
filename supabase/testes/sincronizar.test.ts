// Testa a sincronização do app (sincronizar.ts e amigosNuvem.ts) contra as migrações reais,
// num Postgres em memória (PGlite) com RLS, e um IndexedDB falso. Sem conta e sem rede.
// Uso: npm run test:sync
import 'fake-indexeddb/auto'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// localStorage de mentira (o app guarda o estado da sincronização nele)
const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, get length() { return mem.size },
}

const { db } = await import('../../src/lib/db')
const S = await import('../../src/lib/sincronizar')
const AM = await import('../../src/lib/amigosNuvem')
type Api = import('../../src/lib/sincronizar').Api

let falhas = 0
const ok = (cond: unknown, msg: string) => { console.log((cond ? 'ok   ' : 'FALHA') + ' ' + msg); if (!cond) falhas++ }

// ---- Postgres com as migrações
const pg = new PGlite()
await pg.exec(`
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
const dirMig = fileURLToPath(new URL('../migrations', import.meta.url))
for (const f of readdirSync(dirMig).filter((f) => f.endsWith('.sql')).sort()) await pg.exec(readFileSync(`${dirMig}/${f}`, 'utf8'))

const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', C = '33333333-3333-3333-3333-333333333333'
await pg.query(`insert into auth.users (id, email, raw_user_meta_data) values
  ($1, 'caio@ex.com', '{"usuario":"caio","nome":"Caio"}'), ($2, 'ana@ex.com', '{"usuario":"ana.fit","nome":"Ana"}'), ($3, 'c@ex.com', '{"usuario":"outro","nome":"Outro"}')`, [A, B, C])

/** A mesma Api do Supabase, mas em SQL, logado como `uid` (a RLS vale) */
function apiPg(uid: string): Api {
  const como = async () => {
    await pg.exec('reset role')
    await pg.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid])
    await pg.exec('set role authenticated')
  }
  const rodar = async <T>(sql: string, params: unknown[] = []) => {
    await como()
    try { return (await pg.query<{ j: T }>(sql, params)).rows[0]?.j as T } catch (e) {
      const err = e as { message: string; code?: string }
      throw Object.assign(new Error(err.message), { codigo: err.code })
    } finally { await pg.exec('reset role') }
  }
  return {
    async select<T>(t: string, f?: { coluna: string; valores: string[] }) {
      const onde = f ? `where ${f.coluna}::text = any($1::text[])` : ''
      return (await rodar<T[]>(`select coalesce(json_agg(x), '[]'::json) as j from (select * from public.${t} ${onde}) x`, f ? [f.valores] : [])) ?? []
    },
    async upsert(t, linhas, conflito) {
      if (!linhas.length) return
      const cols = Object.keys(linhas[0])
      const chave = conflito.split(',')
      const set = cols.filter((c) => !chave.includes(c)).map((c) => `${c} = excluded.${c}`).join(', ')
      await rodar(`insert into public.${t} (${cols.join(', ')}) select ${cols.join(', ')} from json_populate_recordset(null::public.${t}, $1::json)
        on conflict (${conflito}) do ${set ? 'update set ' + set : 'nothing'}`, [JSON.stringify(linhas)])
    },
    async apagar(t, c, v) { if (v.length) await rodar(`delete from public.${t} where ${c}::text = any($1::text[])`, [v]) },
    async atualizar(t, valores, filtro) {
      const set = Object.keys(valores).map((c) => `${c} = (json_populate_record(null::public.${t}, $1::json)).${c}`).join(', ')
      const onde = Object.keys(filtro).map((k, i) => `${k}::text = $${i + 2}`).join(' and ')
      await rodar(`update public.${t} set ${set} where ${onde}`, [JSON.stringify(valores), ...Object.values(filtro)])
    },
    async rpc<T>(nome: string, args: Record<string, unknown> = {}) {
      if (nome === 'verificar_conquistas') return rodar<T>(`select coalesce(json_agg(x), '[]'::json) as j from public.verificar_conquistas() x`)
      if (nome === 'cartao_amigo') return rodar<T>(`select public.cartao_amigo($1::uuid) as j`, [args.amigo])
      if (nome === 'pedir_amizade') return rodar<T>(`select public.pedir_amizade($1) as j`, [args.alvo])
      throw new Error('rpc desconhecida ' + nome)
    },
  }
}
const apiA = apiPg(A), apiB = apiPg(B), apiC = apiPg(C)
const conta = async (t: string, uid: string) => Number((await pg.query<{ n: number }>(`select count(*)::int as n from public.${t} where ${t === 'perfis_privados' || t === 'avatares' ? 'id' : 'usuario_id'} = $1`, [uid])).rows[0].n)

async function novoAparelho() {
  db.close()
  await db.delete()
  await db.open()
  mem.clear()
  S.esquecerEstado()
}

// ---- 1. Antes da conta: o app grava normalmente e os ganchos anotam
const perfil = { id: 'me' as const, nome: 'Caio', sexo: 'M' as const, idade: 30, alturaCm: 178, pesoInicial: 86, gorduraPct: 18, gorduraFonte: 'manual' as const, nivelAtividade: 3 as const, experiencia: 'intermediario' as const, objetivo: 'manutencao' as const, diasTreino: 4, orcamentoMensal: 900, somarCardio: true, criadoEm: '2026-09-01', meta: { pesoKg: 80, estado: 'atletico' }, visual: { top: 'regata_centuriao' }, dieta: { refeicoes: 6, restricao: 'vegetariana' as const, excluir: ['tofu'] } }
await db.profile.put(perfil)
await db.weights.bulkAdd([{ date: '2026-11-01', kg: 86 }, { date: '2026-11-15', kg: 85.4 }, { date: '2026-11-30', kg: 85 }])
await db.workouts.add({ date: '2026-11-20', nome: 'Peito', exercises: [{ exerciseId: 'supino_reto_barra', sets: [{ kg: 100, reps: 1, rir: 0 }, { kg: 80, reps: 8 }] }] })
await db.workouts.add({ date: '2026-11-22', nome: 'Pernas', duracaoMin: 70, splitDay: 'B', exercises: [{ exerciseId: 'agachamento_livre', sets: [{ kg: 120, reps: 5 }] }] })
await db.meals.add({ date: '2026-11-20', nome: 'Almoço', items: [{ foodId: 'arroz_branco', grams: 150 }, { foodId: 'ovo_galinha', grams: 100, plano: true }] })
await db.cardio.add({ date: '2026-11-21', cardioId: 'corrida', minutos: 30, kcal: 280 })
await db.checkins.put({ date: '2026-11-20', fadiga: 4, sono: 7.5, dor: 2 })
await db.dietPlans.put({ id: 'atual', criadoEm: '2026-11-01', objetivo: 'manutencao', kcal: 2600, meals: [{ nome: 'Café', items: [{ foodId: 'ovo', grams: 100 }] }], custoDia: 18, seed: 7 })
ok((await db.workouts.toArray()).every((w) => /^[0-9a-f-]{36}$/.test(w.nuvemId ?? '')), 'treino ganha id da nuvem ao ser criado')
ok(S.sujos('treinos').size === 2 && S.sujos('pesagens').size === 3 && S.sujos('perfil').has('me'), 'ganchos anotam o que mudou')

// ---- 2. Primeira sincronização com a nuvem vazia: envia tudo
const r1 = await S.sincronizar(apiA, A)
ok(r1.primeiraVez && !r1.trocouDeConta, 'primeira vez desta conta neste aparelho')
ok(await conta('treinos', A) === 2 && await conta('pesagens', A) === 3 && await conta('refeicoes', A) === 1 && await conta('cardios', A) === 1 && await conta('checkins', A) === 1, 'treinos, pesagens, refeições, cardio e check-in na nuvem')
ok(await conta('perfis_privados', A) === 1 && await conta('planos_dieta', A) === 1 && await conta('avatares', A) === 1, 'perfil, plano de dieta e avatar na nuvem')
ok(['primeiro_treino', 'supino_100', 'supino_peso'].every((c) => r1.novasConquistas.includes(c)), 'servidor confere os treinos e dá as conquistas: ' + r1.novasConquistas.join(', '))
const vestido = (await pg.query<{ equipado: boolean }>(`select equipado from public.itens_usuario where usuario_id = $1 and item_id = 'regata_centuriao'`, [A])).rows[0]
ok(vestido?.equipado === true, 'item vestido no app fica vestido na nuvem')
ok(S.pendentes() === 0, 'nada pendente depois de sincronizar')
const priv = (await pg.query<{ preferencias: Record<string, unknown>; meta: unknown }>(`select preferencias, meta from public.perfis_privados where id = $1`, [A])).rows[0]
ok(priv.preferencias.objetivo === 'manutencao' && (priv.meta as { pesoKg: number }).pesoKg === 80, 'preferências e meta do perfil vão junto')

// ---- 3. Mudanças no aparelho
const peito = (await db.workouts.where('date').equals('2026-11-20').first())!
await db.workouts.update(peito.id!, { nome: 'Peito e tríceps' })
const pesoApagado = (await db.weights.where('date').equals('2026-11-15').first())!
await db.weights.delete(pesoApagado.id!)
await db.cardio.add({ date: '2026-11-28', cardioId: 'bike', minutos: 45, kcal: 350 })
await db.checkins.put({ date: '2026-11-20', fadiga: 6 })
ok(S.pendentes() === 4, 'quatro mudanças pendentes')
await S.sincronizar(apiA, A)
ok((await apiA.select<{ nome: string }>('treinos', { coluna: 'id', valores: [peito.nuvemId!] }))[0]?.nome === 'Peito e tríceps', 'treino editado no aparelho muda na nuvem')
ok(await conta('pesagens', A) === 2 && await conta('cardios', A) === 2, 'pesagem apagada some da nuvem; cardio novo chega')
const ck = (await apiA.select<{ fadiga: number; sono: number | null }>('checkins'))[0]
ok(ck.fadiga === 6 && ck.sono === null, 'check-in substituído na nuvem')
ok(S.pendentes() === 0, 'nada pendente de novo')

// ---- 4. Mudanças feitas em outro aparelho
await apiA.apagar('treinos', 'id', [peito.nuvemId!])
await apiA.upsert('pesagens', [{ usuario_id: A, data: '2026-11-30', kg: 84.2 }], 'usuario_id,data')
await S.sincronizar(apiA, A)
ok(!(await db.workouts.toArray()).some((w) => w.nuvemId === peito.nuvemId), 'treino apagado em outro aparelho some daqui')
ok((await db.weights.where('date').equals('2026-11-30').first())?.kg === 84.2, 'pesagem mudada em outro aparelho chega aqui')
ok(S.pendentes() === 0, 'baixar da nuvem não marca nada como pendente')
const conquistasAntes = (await db.profile.get('me'))?.conquistas

// ---- 5. Aparelho novo, com um cadastro feito antes de entrar: junta os dois
await novoAparelho()
await db.profile.put({ ...perfil, nome: 'Caio celular', alturaCm: 170, visual: {} })
await db.weights.add({ date: '2026-12-02', kg: 84 })
const r2 = await S.sincronizar(apiA, A)
const p2 = await db.profile.get('me')
ok(r2.primeiraVez && p2?.alturaCm === 178 && p2?.nome === 'Caio', 'no aparelho novo, o perfil da nuvem vence')
ok((await db.workouts.count()) === 1 && (await db.cardio.count()) === 2 && (await db.meals.count()) === 1, 'treinos, refeições e cardios descem para o aparelho novo')
ok((await db.weights.count()) === 3 && await conta('pesagens', A) === 3, 'pesagem feita só no aparelho novo sobe para a nuvem')
ok((await db.dietPlans.get('atual'))?.kcal === 2600, 'plano de dieta desce')
ok(p2?.dieta?.refeicoes === 6 && p2.dieta.restricao === 'vegetariana' && p2.dieta.excluir?.[0] === 'tofu', 'preferências da dieta automática descem com o perfil')
ok((await db.meals.toArray())[0]?.items.some((i) => i.foodId === 'ovo_galinha' && i.plano === true), 'item do plano marcado como comido desce com a marca')
ok(JSON.stringify(p2?.conquistas ?? {}) === JSON.stringify(conquistasAntes ?? {}) || Object.keys(p2?.conquistas ?? {}).length >= Object.keys(conquistasAntes ?? {}).length, 'conquistas guardadas continuam')
ok(S.pendentes() === 0, 'aparelho novo sem pendências')

// ---- 6. Amigos pelo @usuário
await apiB.upsert('perfis_privados', [{ id: B, sexo: 'F', altura_cm: 165, peso_inicial: 60, compartilhar_peso: true, compartilhar_gordura: false, preferencias: {} }], 'id')
await apiB.upsert('avatares', [{ id: B, sexo: 'F', altura_cm: 165, gordura: 0.3, musculo: 0.5, estado: 'atletico', peso_kg: 60, gordura_pct: 22 }], 'id')
ok(await AM.pedirAmizade(apiA, '@Ana.Fit', 'caio') === null, 'pedido de amizade pelo @usuário')
ok((await AM.pedirAmizade(apiA, 'ana.fit', 'caio'))?.includes('já têm'), 'pedido repetido avisa')
ok((await AM.pedirAmizade(apiA, 'ninguem', 'caio'))?.startsWith('Não achei'), 'usuário que não existe avisa')
ok((await AM.pedirAmizade(apiA, 'caio', 'caio')) === 'Esse é você.', 'não dá para pedir a si mesmo')
const daAna = await AM.carregarAmizades(apiB, B)
ok(daAna.recebidos.length === 1 && daAna.recebidos[0].usuario === 'caio', 'Ana vê o pedido do Caio')
const doCaio0 = await AM.carregarAmizades(apiA, A)
ok(doCaio0.enviados.length === 1 && doCaio0.amigos.length === 0, 'Caio vê o pedido enviado')
await AM.responderPedido(apiB, daAna.recebidos[0].amizadeId, true)
const doCaio = await AM.carregarAmizades(apiA, A)
ok(doCaio.amigos.length === 1 && doCaio.amigos[0].nome === 'Ana', 'amizade aceita')
await AM.atualizarCartoes(apiA, doCaio.amigos)
const ana = await db.amigos.get('ana.fit')
ok(ana?.nuvemId === B && ana.sexo === 'F' && ana.pesoKg === 60 && ana.bf === undefined, 'cartão da Ana chega com peso (ela mostra) e sem gordura (ela esconde)')
const daAnaCartao = await apiB.rpc<{ recordes: { supino: number } }>('cartao_amigo', { amigo: A })
ok(Number(daAnaCartao.recordes.supino) === 0, 'Ana vê os recordes do Caio vindos do servidor (o supino de 100 kg foi apagado em outro aparelho)')
await AM.desfazerAmizade(apiA, doCaio.amigos[0].amizadeId)
await AM.atualizarCartoes(apiA, (await AM.carregarAmizades(apiA, A)).amigos)
ok(!(await db.amigos.get('ana.fit')), 'desfazer a amizade tira o cartão')
let negado = false
try { await apiA.rpc('cartao_amigo', { amigo: B }) } catch { negado = true }
ok(negado, 'sem amizade, o servidor não entrega o cartão')

// ---- 7. Outra conta entra neste aparelho: fica com os dados dela
await apiC.upsert('perfis_privados', [{ id: C, sexo: 'M', altura_cm: 190, peso_inicial: 95, compartilhar_peso: false, compartilhar_gordura: false, preferencias: { nome: 'Outro', idade: 40, objetivo: 'cutting' } }], 'id')
await apiC.upsert('pesagens', [{ usuario_id: C, data: '2026-12-01', kg: 95 }], 'usuario_id,data')
const r3 = await S.sincronizar(apiC, C)
ok(r3.trocouDeConta && (await db.profile.get('me'))?.alturaCm === 190 && (await db.workouts.count()) === 0 && (await db.weights.count()) === 1, 'aparelho troca para os dados da outra conta')
ok(await conta('treinos', A) === 1 && await conta('pesagens', A) === 3, 'os dados do Caio continuam na conta dele')

// ---- 8. A RLS segura: um não lê nem apaga o do outro
ok((await apiC.select('treinos')).length === 0, 'outra conta não lê os treinos do Caio')
await apiC.apagar('pesagens', 'data', ['2026-11-01', '2026-11-30', '2026-12-02'])
ok(await conta('pesagens', A) === 3, 'outra conta não apaga as pesagens do Caio')

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo')
process.exit(falhas ? 1 : 0)
