-- Ranking voluntário e limites de plausibilidade de carga por exercício.
-- Limites são barreiras anti-abuso, não recordes mundiais nem padrões de força.

create table public.limites_exercicio (
  exercicio_id text primary key,
  max_kg numeric(7, 1) not null check (max_kg between 1 and 2000)
);
alter table public.limites_exercicio enable row level security;
revoke all on public.limites_exercicio from public, anon, authenticated;

-- A lista de exercícios e seus limites fica versionada no catálogo do app.
-- O insert completo de limites é gerado a partir de src/data/exercicios.json.

insert into public.limites_exercicio (exercicio_id, max_kg) values
  ('supino_reto_barra', 450),
  ('supino_reto_halteres', 200),
  ('supino_inclinado_barra', 450),
  ('supino_inclinado_halteres', 200),
  ('supino_declinado_barra', 450),
  ('supino_maquina', 500),
  ('supino_inclinado_maquina', 500),
  ('supino_smith', 450),
  ('supino_inclinado_smith', 450),
  ('flexao_bracos', 350),
  ('paralelas_peito', 350),
  ('crucifixo_halteres', 200),
  ('crucifixo_inclinado_halteres', 200),
  ('crucifixo_maquina', 500),
  ('crossover_polia_alta', 250),
  ('crossover_polia_baixa', 250),
  ('pullover_halter', 200),
  ('barra_fixa_pronada', 350),
  ('barra_fixa_supinada', 350),
  ('barra_fixa_graviton', 500),
  ('puxada_frente_aberta', 350),
  ('puxada_frente_triangulo', 350),
  ('puxada_supinada', 350),
  ('remada_curvada_barra', 450),
  ('remada_curvada_supinada', 450),
  ('remada_unilateral_halter', 200),
  ('remada_baixa_triangulo', 350),
  ('remada_maquina', 500),
  ('remada_cavalinho', 450),
  ('remada_pendlay', 450),
  ('remada_seal', 450),
  ('pulldown_braco_reto', 250),
  ('levantamento_terra', 750),
  ('levantamento_terra_sumo', 750),
  ('rack_pull', 450),
  ('hiperextensao_lombar', 350),
  ('good_morning', 750),
  ('desenvolvimento_barra', 450),
  ('desenvolvimento_halteres', 200),
  ('desenvolvimento_maquina', 500),
  ('desenvolvimento_smith', 450),
  ('desenvolvimento_arnold', 200),
  ('elevacao_lateral_halteres', 200),
  ('elevacao_lateral_cabo', 250),
  ('elevacao_lateral_maquina', 500),
  ('elevacao_frontal', 200),
  ('crucifixo_invertido_halteres', 200),
  ('crucifixo_invertido_maquina', 500),
  ('face_pull', 250),
  ('remada_alta', 450),
  ('encolhimento_barra', 300),
  ('encolhimento_halteres', 200),
  ('encolhimento_maquina', 500),
  ('farmer_walk', 200),
  ('rosca_direta_barra', 300),
  ('rosca_direta_w', 300),
  ('rosca_alternada_halteres', 200),
  ('rosca_martelo', 200),
  ('rosca_scott', 300),
  ('rosca_scott_maquina', 500),
  ('rosca_concentrada', 200),
  ('rosca_inclinada_halteres', 200),
  ('rosca_polia', 250),
  ('rosca_bayesian', 250),
  ('triceps_pulley_barra', 250),
  ('triceps_corda', 250),
  ('triceps_testa', 300),
  ('triceps_frances', 200),
  ('triceps_overhead_cabo', 250),
  ('triceps_coice', 200),
  ('supino_fechado', 450),
  ('paralelas_triceps', 350),
  ('mergulho_banco', 350),
  ('triceps_maquina', 500),
  ('rosca_punho', 300),
  ('rosca_punho_inversa', 300),
  ('rosca_inversa', 300),
  ('agachamento_livre', 750),
  ('agachamento_frontal', 750),
  ('agachamento_smith', 750),
  ('agachamento_hack', 750),
  ('agachamento_goblet', 200),
  ('agachamento_bulgaro', 200),
  ('agachamento_sumo', 200),
  ('pendulo', 750),
  ('leg_press_45', 1500),
  ('leg_press_horizontal', 1500),
  ('afundo', 200),
  ('passada_andando', 200),
  ('subida_banco', 200),
  ('cadeira_extensora', 750),
  ('sissy_squat', 350),
  ('agachamento_peso_corporal', 350),
  ('stiff_barra', 750),
  ('terra_romeno_halteres', 200),
  ('mesa_flexora', 750),
  ('cadeira_flexora', 750),
  ('flexora_em_pe', 750),
  ('nordic_curl', 350),
  ('elevacao_pelvica_barra', 750),
  ('elevacao_pelvica_maquina', 750),
  ('ponte_gluteo', 350),
  ('cadeira_abdutora', 750),
  ('cadeira_adutora', 750),
  ('coice_gluteo_cabo', 250),
  ('gluteo_maquina', 750),
  ('abducao_quadril_cabo', 250),
  ('panturrilha_em_pe', 750),
  ('panturrilha_sentado', 750),
  ('panturrilha_leg_press', 750),
  ('panturrilha_smith', 300),
  ('panturrilha_unilateral', 200),
  ('abdominal_crunch', 350),
  ('abdominal_infra', 350),
  ('elevacao_pernas_barra', 350),
  ('abdominal_polia', 250),
  ('abdominal_maquina', 500),
  ('prancha', 350),
  ('prancha_lateral', 350),
  ('roda_abdominal', 350),
  ('abdominal_obliquo', 350),
  ('pallof_press', 250),
  ('russian_twist', 350),
  ('kettlebell_swing', 250),
  ('burpee', 350),
  ('thruster', 750),
  ('power_clean', 750),
  ('muscle_up', 350),
  ('flexao_pike', 350),
  ('remada_invertida', 350)
on conflict (exercicio_id) do update set max_kg = excluded.max_kg;

-- Seed incremental para instalações que já aplicaram a migração inicial do catálogo.
insert into public.itens (id, nome, descricao, slot, raridade, cor, cor2, padrao, brilho) values
  ('regata_primeira_dezena', 'Regata de estreia', 'Dez treinos registrados.', 'top', 'raro', '#184b42', '#8ee3c1', 1, 0.1),
  ('regata_lenda', 'Regata Lenda', 'Duzentos e cinquenta treinos registrados.', 'top', 'lendario', '#29213d', '#d5b7ff', 3, 0.9),
  ('munhequeiras_mil', 'Munhequeiras de volume', 'Mil séries registradas.', 'punhos', 'epico', '#a78bfa', '#f0e8ff', 0, 0.4),
  ('short_pista', 'Shorts de pista', 'Vinte e cinco sessões de cardio.', 'short', 'raro', '#163b55', '#5ee7ff', 1, 0.1),
  ('tenis_maratonista', 'Tênis de maratonista', 'Cinquenta sessões de cardio.', 'pes', 'epico', '#ef6f91', '#ffe4ec', 0, 0.5),
  ('faixa_recordes', 'Faixa de progressão', 'Registre carga em dez exercícios diferentes.', 'cabeca', 'raro', '#e6a83d', '#fff0c2', 0, 0.3),
  ('regata_disciplina_30', 'Regata 30 dias', 'Registre refeições por trinta dias seguidos.', 'top', 'epico', '#275a33', '#c8ff4d', 2, 0.4)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, slot = excluded.slot,
  raridade = excluded.raridade, cor = excluded.cor, cor2 = excluded.cor2, padrao = excluded.padrao, brilho = excluded.brilho;

insert into public.conquistas (id, nome, categoria, item_id, unidade, alvo_m, alvo_f, descricao_m, descricao_f, ordem) values
  ('treinos_10', 'Ritmo criado', 'constancia', 'regata_primeira_dezena', 'treinos', 10, 10, 'Registre 10 treinos.', 'Registre 10 treinos.', 4),
  ('treinos_250', 'Lenda em construção', 'constancia', 'regata_lenda', 'treinos', 250, 250, 'Registre 250 treinos.', 'Registre 250 treinos.', 5),
  ('series_1000', 'Mil séries', 'constancia', 'munhequeiras_mil', 'séries', 1000, 1000, 'Complete mil séries com ao menos uma repetição registrada.', 'Complete mil séries com ao menos uma repetição registrada.', 6),
  ('cargas_10_exercicios', 'Progressão anotada', 'forca', 'faixa_recordes', 'exercícios', 10, 10, 'Registre uma série com carga em dez exercícios diferentes.', 'Registre uma série com carga em dez exercícios diferentes.', 12),
  ('dieta_30', 'Mês consistente', 'dieta', 'regata_disciplina_30', 'dias', 30, 30, 'Registre refeições por trinta dias seguidos.', 'Registre refeições por trinta dias seguidos.', 16),
  ('cardio_25', 'Passo firme', 'corpo', 'short_pista', 'sessões', 25, 25, 'Registre 25 sessões de cardio.', 'Registre 25 sessões de cardio.', 18),
  ('cardio_50', 'Fôlego de sobra', 'corpo', 'tenis_maratonista', 'sessões', 50, 50, 'Registre 50 sessões de cardio.', 'Registre 50 sessões de cardio.', 19)
on conflict (id) do update set nome = excluded.nome, categoria = excluded.categoria, item_id = excluded.item_id,
  unidade = excluded.unidade, alvo_m = excluded.alvo_m, alvo_f = excluded.alvo_f,
  descricao_m = excluded.descricao_m, descricao_f = excluded.descricao_f, ordem = excluded.ordem;

create function public.validar_cargas_treino() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ex jsonb;
  serie jsonb;
  id_ex text;
  maximo numeric;
  kg numeric;
  reps integer;
begin
  for ex in select value from jsonb_array_elements(new.exercicios) loop
    id_ex := ex ->> 'exerciseId';
    select max_kg into maximo from public.limites_exercicio where exercicio_id = id_ex;
    maximo := coalesce(maximo, 600);
    for serie in select value from jsonb_array_elements(coalesce(ex -> 'sets', '[]'::jsonb)) loop
      kg := coalesce((serie ->> 'kg')::numeric, 0);
      reps := coalesce((serie ->> 'reps')::integer, 0);
      if kg < 0 or kg > maximo then
        raise exception 'Carga acima do limite plausível para % (máximo % kg)', id_ex, maximo using errcode = '23514';
      end if;
      if reps < 0 or reps > 100 then
        raise exception 'Repetições fora do limite para %', id_ex using errcode = '23514';
      end if;
    end loop;
  end loop;
  return new;
end $$;

create trigger treinos_validar_cargas before insert or update of exercicios on public.treinos
  for each row execute function public.validar_cargas_treino();

create function public.ranking_forca()
returns table (usuario text, nome text, supino numeric, agachamento numeric, terra numeric, total numeric)
language sql stable security definer set search_path = '' as $$
  with elegiveis as (
    select p.id, p.usuario, p.nome
    from public.perfis p
    join public.perfis_privados pp on pp.id = p.id
    where coalesce(pp.preferencias ->> 'rankingPublico', 'false') = 'true'
  ), marcas as (
    select e.id, e.usuario, e.nome,
      coalesce(max((s ->> 'kg')::numeric) filter (where x ->> 'exerciseId' = 'supino_reto_barra'), 0) as supino,
      coalesce(max((s ->> 'kg')::numeric) filter (where x ->> 'exerciseId' = 'agachamento_livre'), 0) as agachamento,
      coalesce(max((s ->> 'kg')::numeric) filter (where x ->> 'exerciseId' in ('levantamento_terra', 'levantamento_terra_sumo')), 0) as terra
    from elegiveis e
    join public.treinos t on t.usuario_id = e.id
    cross join lateral jsonb_array_elements(t.exercicios) x
    cross join lateral jsonb_array_elements(coalesce(x -> 'sets', '[]'::jsonb)) s
    where coalesce((s ->> 'reps')::integer, 0) >= 1
      and coalesce((s ->> 'kg')::numeric, 0) <= coalesce((
        select l.max_kg from public.limites_exercicio l where l.exercicio_id = x ->> 'exerciseId'
      ), 600)
    group by e.id, e.usuario, e.nome
  )
  select m.usuario, m.nome, m.supino, m.agachamento, m.terra,
    round(m.supino + m.agachamento + m.terra, 1) as total
  from marcas m
  where m.supino + m.agachamento + m.terra > 0
  order by total desc, m.usuario
  limit 100;
$$;
revoke execute on function public.ranking_forca() from public, anon;
grant execute on function public.ranking_forca() to authenticated;

-- Conquistas adicionadas após o catálogo inicial. Os itens só são concedidos no servidor.
create function public.verificar_conquistas_expandidas() returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'É preciso estar logado' using errcode = '42501'; end if;
  return query
  with n as (select count(*)::numeric as treinos from public.treinos where usuario_id = uid),
  c as (select count(*)::numeric as cardios from public.cardios where usuario_id = uid),
  series as (
    select count(*)::numeric as total from public.treinos t
    cross join lateral jsonb_array_elements(t.exercicios) x
    cross join lateral jsonb_array_elements(coalesce(x -> 'sets', '[]'::jsonb)) s
    where t.usuario_id = uid and coalesce((s ->> 'reps')::integer, 0) >= 1
  ),
  cargas as (
    select count(distinct x ->> 'exerciseId')::numeric as total from public.treinos t
    cross join lateral jsonb_array_elements(t.exercicios) x
    cross join lateral jsonb_array_elements(coalesce(x -> 'sets', '[]'::jsonb)) s
    where t.usuario_id = uid and coalesce((s ->> 'reps')::integer, 0) >= 1 and coalesce((s ->> 'kg')::numeric, 0) > 0
  ),
  dias as (
    select coalesce(max(len), 0)::numeric as melhor from (
      select count(*) as len from (
        select d, d - (row_number() over (order by d))::integer as grp
        from (select distinct data as d from public.refeicoes where usuario_id = uid and jsonb_array_length(itens) > 0) x
      ) y group by grp
    ) z
  ),
  medidas(id, atual, alvo) as (
    values
      ('treinos_10', (select treinos from n), 10::numeric),
      ('treinos_250', (select treinos from n), 250::numeric),
      ('series_1000', (select total from series), 1000::numeric),
      ('cargas_10_exercicios', (select total from cargas), 10::numeric),
      ('dieta_30', (select melhor from dias), 30::numeric),
      ('cardio_25', (select cardios from c), 25::numeric),
      ('cardio_50', (select cardios from c), 50::numeric)
  ),
  novas as (
    insert into public.conquistas_usuario(usuario_id, conquista_id)
    select uid, m.id from medidas m join public.conquistas k on k.id = m.id where m.atual >= m.alvo
    on conflict do nothing returning conquista_id
  ),
  itens as (
    insert into public.itens_usuario(usuario_id, item_id, slot)
    select uid, k.item_id, i.slot from novas n join public.conquistas k on k.id = n.conquista_id
    join public.itens i on i.id = k.item_id on conflict do nothing returning item_id
  )
  select n.conquista_id from novas n;
end $$;
revoke execute on function public.verificar_conquistas_expandidas() from public, anon;
grant execute on function public.verificar_conquistas_expandidas() to authenticated;
