-- Shape: banco inicial para o Supabase (Postgres 15 ou mais novo).
--
-- O app hoje guarda tudo no aparelho (IndexedDB). Esta migração cria o mesmo modelo na
-- nuvem: cadastro (perfis), dados de treino e dieta, avatar, amizades, conquistas e itens.
-- Segurança por linha (RLS) em todas as tabelas: cada pessoa só vê e muda o que é seu;
-- amigos (amizade aceita) veem o avatar, os itens, as conquistas e os recordes.
-- Conquistas e itens só entram pela função verificar_conquistas(), que confere os treinos
-- no servidor. Assim ninguém ganha um item lendário editando o próprio cartão.
--
-- O catálogo de itens e conquistas está na migração seguinte, gerada a partir do código
-- (npm run sql:catalogo).

-- ---------------------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------------------
create type public.sexo as enum ('M', 'F');
create type public.raridade as enum ('comum', 'raro', 'epico', 'lendario');
create type public.slot_item as enum ('top', 'short', 'cintura', 'punhos', 'cabeca', 'pes');
create type public.status_amizade as enum ('pendente', 'aceita', 'recusada');

-- Atualiza a coluna atualizado_em
create function public.tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------------------
-- Cadastro
-- ---------------------------------------------------------------------------------------
-- Perfil público: o que qualquer pessoa logada vê ao procurar um @usuário
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  usuario text not null unique
    check (usuario ~ '^[a-z0-9_.]{3,20}$' and usuario !~ '^\.|\.$|\.\.'),
  nome text not null check (char_length(btrim(nome)) between 2 and 40),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create trigger perfis_atualizado before update on public.perfis
  for each row execute function public.tocar_atualizado_em();

-- Dados do corpo e preferências: só o dono
create table public.perfis_privados (
  id uuid primary key references public.perfis (id) on delete cascade,
  sexo public.sexo not null,
  nascimento date,
  altura_cm numeric(5, 1) not null check (altura_cm between 100 and 250),
  peso_inicial numeric(5, 1) not null check (peso_inicial between 25 and 400),
  gordura_pct numeric(4, 1) check (gordura_pct between 2 and 75),
  -- { "pesoKg": 84, "estado": "seco" }
  meta jsonb check (meta is null or jsonb_typeof(meta) = 'object'),
  -- objetivo, nível de atividade, experiência, divisão, orçamento, periodização...
  preferencias jsonb not null default '{}'::jsonb check (jsonb_typeof(preferencias) = 'object'),
  compartilhar_peso boolean not null default false,
  compartilhar_gordura boolean not null default false,
  atualizado_em timestamptz not null default now()
);
create trigger perfis_privados_atualizado before update on public.perfis_privados
  for each row execute function public.tocar_atualizado_em();

-- Cria o perfil quando a pessoa se cadastra (Supabase Auth). O app manda
-- { usuario, nome } em options.data no signUp.
create function public.criar_perfil_do_cadastro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  u text := lower(coalesce(new.raw_user_meta_data ->> 'usuario', ''));
  n text := left(btrim(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nome'), ''), split_part(coalesce(new.email, ''), '@', 1))), 40);
begin
  if u !~ '^[a-z0-9_.]{3,20}$' or u ~ '^\.|\.$|\.\.' or exists (select 1 from public.perfis p where p.usuario = u) then
    u := 'shape_' || substr(replace(new.id::text, '-', ''), 1, 10);
  end if;
  -- Nome precisa ter de 2 a 40 caracteres; sem nome bom, usa o usuário.
  if char_length(n) < 2 then
    n := u;
  end if;
  insert into public.perfis (id, usuario, nome)
  values (new.id, u, n);
  return new;
end $$;
create trigger ao_cadastrar after insert on auth.users
  for each row execute function public.criar_perfil_do_cadastro();

-- ---------------------------------------------------------------------------------------
-- Registros (só o dono)
-- ---------------------------------------------------------------------------------------
create table public.pesagens (
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  data date not null,
  kg numeric(5, 2) not null check (kg between 25 and 400),
  primary key (usuario_id, data)
);

-- Treino com os exercícios em JSON, igual ao app:
-- [{ "exerciseId": "supino_reto_barra", "sets": [{ "kg": 100, "reps": 3, "rir": 1 }] }]
create table public.treinos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  data date not null,
  nome text not null check (char_length(nome) <= 80),
  divisao_dia text,
  duracao_min integer check (duracao_min between 0 and 600),
  exercicios jsonb not null check (jsonb_typeof(exercicios) = 'array'),
  criado_em timestamptz not null default now()
);
create index treinos_usuario_data on public.treinos (usuario_id, data);

create table public.refeicoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  data date not null,
  nome text not null check (char_length(nome) <= 80),
  -- [{ "foodId": "arroz_branco", "grams": 150 }]
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array')
);
create index refeicoes_usuario_data on public.refeicoes (usuario_id, data);

create table public.cardios (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  data date not null,
  cardio_id text not null,
  minutos numeric(5, 1) not null check (minutos between 0 and 1440),
  kcal numeric(6, 1) not null check (kcal >= 0)
);
create index cardios_usuario_data on public.cardios (usuario_id, data);

create table public.checkins (
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  data date not null,
  fadiga smallint not null check (fadiga between 1 and 10),
  sono numeric(3, 1) check (sono between 0 and 24),
  dor smallint check (dor between 1 and 5),
  primary key (usuario_id, data)
);

create table public.planos_dieta (
  usuario_id uuid primary key default auth.uid() references public.perfis (id) on delete cascade,
  plano jsonb not null check (jsonb_typeof(plano) = 'object'),
  atualizado_em timestamptz not null default now()
);
create trigger planos_dieta_atualizado before update on public.planos_dieta
  for each row execute function public.tocar_atualizado_em();

-- Cada série numa linha (para recordes e gráficos)
create view public.series with (security_invoker = true) as
select t.usuario_id, t.id as treino_id, t.data,
       e ->> 'exerciseId' as exercicio_id,
       (s ->> 'kg')::numeric as kg,
       (s ->> 'reps')::integer as reps
from public.treinos t
cross join lateral jsonb_array_elements(t.exercicios) e
cross join lateral jsonb_array_elements(e -> 'sets') s;

-- ---------------------------------------------------------------------------------------
-- Avatar (visível para amigos)
-- ---------------------------------------------------------------------------------------
create table public.avatares (
  id uuid primary key default auth.uid() references public.perfis (id) on delete cascade,
  sexo public.sexo not null,
  altura_cm numeric(5, 1) not null check (altura_cm between 100 and 250),
  gordura numeric(4, 3) not null check (gordura between 0 and 1),
  musculo numeric(4, 3) not null check (musculo between 0 and 1),
  estado text not null check (estado in ('magro', 'seco', 'definido', 'atletico', 'forte', 'normal', 'acima', 'gordo')),
  peso_kg numeric(5, 1),
  gordura_pct numeric(4, 1),
  atualizado_em timestamptz not null default now()
);

-- Peso e % de gordura só ficam no avatar se o dono escolheu mostrar
create function public.avatar_privacidade() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p record;
begin
  select compartilhar_peso, compartilhar_gordura into p from public.perfis_privados where id = new.id;
  if not coalesce(p.compartilhar_peso, false) then new.peso_kg := null; end if;
  if not coalesce(p.compartilhar_gordura, false) then new.gordura_pct := null; end if;
  new.atualizado_em := now();
  return new;
end $$;
create trigger avatares_privacidade before insert or update on public.avatares
  for each row execute function public.avatar_privacidade();

-- ---------------------------------------------------------------------------------------
-- Amizades
-- ---------------------------------------------------------------------------------------
create table public.amizades (
  id uuid primary key default gen_random_uuid(),
  solicitante uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  destinatario uuid not null references public.perfis (id) on delete cascade,
  status public.status_amizade not null default 'pendente',
  criado_em timestamptz not null default now(),
  respondido_em timestamptz,
  check (solicitante <> destinatario)
);
-- Um pedido por par, em qualquer direção
create unique index amizades_par on public.amizades (least(solicitante, destinatario), greatest(solicitante, destinatario));
create index amizades_destinatario on public.amizades (destinatario, status);

create function public.amizade_respondida() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then new.respondido_em := now(); end if;
  return new;
end $$;
create trigger amizades_resposta before update on public.amizades
  for each row execute function public.amizade_respondida();

create function public.sao_amigos(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.amizades
    where status = 'aceita'
      and ((solicitante = a and destinatario = b) or (solicitante = b and destinatario = a))
  );
$$;

-- Pede amizade pelo @usuário
create function public.pedir_amizade(alvo text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  dest uuid;
  novo uuid;
begin
  select id into dest from public.perfis where usuario = lower(ltrim(alvo, '@'));
  if dest is null then raise exception 'Usuário não encontrado' using errcode = 'P0002'; end if;
  insert into public.amizades (solicitante, destinatario) values (auth.uid(), dest) returning id into novo;
  return novo;
end $$;

-- ---------------------------------------------------------------------------------------
-- Itens e conquistas
-- ---------------------------------------------------------------------------------------
create table public.itens (
  id text primary key,
  nome text not null,
  descricao text not null,
  slot public.slot_item not null,
  raridade public.raridade not null,
  cor text not null check (cor ~ '^#[0-9a-f]{6}$'),
  cor2 text not null check (cor2 ~ '^#[0-9a-f]{6}$'),
  padrao smallint not null check (padrao between 0 and 3),
  brilho numeric(3, 2) not null check (brilho between 0 and 1)
);

create table public.conquistas (
  id text primary key,
  nome text not null,
  categoria text not null check (categoria in ('forca', 'constancia', 'corpo', 'dieta')),
  item_id text not null unique references public.itens (id),
  unidade text not null,
  -- alvo fixo por sexo; nulo quando depende do usuário (peso corporal, meta)
  alvo_m numeric,
  alvo_f numeric,
  descricao_m text not null,
  descricao_f text not null,
  ordem smallint not null
);

create table public.conquistas_usuario (
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  conquista_id text not null references public.conquistas (id),
  obtida_em timestamptz not null default now(),
  primary key (usuario_id, conquista_id)
);

create table public.itens_usuario (
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  item_id text not null references public.itens (id),
  slot public.slot_item not null,
  equipado boolean not null default false,
  obtido_em timestamptz not null default now(),
  primary key (usuario_id, item_id)
);
-- Um item equipado por slot
create unique index itens_usuario_um_por_slot on public.itens_usuario (usuario_id, slot) where equipado;

-- Preenche o slot e, ao equipar, tira o item que estava no mesmo slot
create function public.itens_usuario_slot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    select slot into new.slot from public.itens where id = new.item_id;
  else
    new.slot := old.slot;
    new.item_id := old.item_id;
    new.usuario_id := old.usuario_id;
  end if;
  if new.equipado then
    update public.itens_usuario set equipado = false
    where usuario_id = new.usuario_id and slot = new.slot and item_id <> new.item_id and equipado;
  end if;
  return new;
end $$;
create trigger itens_usuario_slot before insert or update on public.itens_usuario
  for each row execute function public.itens_usuario_slot();

-- Confere os registros do usuário logado e concede as conquistas (e os itens) que faltam.
-- Devolve os ids das conquistas novas. As regras são as mesmas de src/lib/conquistas.ts.
create function public.verificar_conquistas() returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_sexo public.sexo;
  v_ini numeric;
  v_meta numeric;
  v_peso numeric;
begin
  if uid is null then
    raise exception 'É preciso estar logado' using errcode = '42501';
  end if;
  select sexo, peso_inicial, (meta ->> 'pesoKg')::numeric into v_sexo, v_ini, v_meta
  from public.perfis_privados where id = uid;
  if not found then return; end if;
  select kg into v_peso from public.pesagens where usuario_id = uid order by data desc limit 1;
  v_peso := coalesce(v_peso, v_ini);

  return query
  with s as (
    select t.data, e ->> 'exerciseId' as ex, (st ->> 'kg')::numeric as kg
    from public.treinos t
    cross join lateral jsonb_array_elements(t.exercicios) e
    cross join lateral jsonb_array_elements(e -> 'sets') st
    where t.usuario_id = uid and coalesce((st ->> 'reps')::integer, 0) >= 1
  ),
  rec as (
    select coalesce(max(kg) filter (where ex = 'supino_reto_barra'), 0) as supino,
           coalesce(max(kg) filter (where ex = 'agachamento_livre'), 0) as agachamento,
           coalesce(max(kg) filter (where ex in ('levantamento_terra', 'levantamento_terra_sumo')), 0) as terra
    from s
  ),
  n as (select count(*)::numeric as treinos from public.treinos where usuario_id = uid),
  c as (select count(*)::numeric as cardios from public.cardios where usuario_id = uid),
  -- maior sequência de semanas (segunda a domingo) com 3 treinos ou mais
  sem as (
    select coalesce(max(len), 0)::numeric as melhor from (
      select count(*) as len from (
        select w, w - (row_number() over (order by w))::integer * 7 as grp
        from (
          select (data - (extract(isodow from data)::integer - 1)) as w
          from public.treinos where usuario_id = uid
          group by 1 having count(*) >= 3
        ) x
      ) y group by grp
    ) z
  ),
  -- maior sequência de dias seguidos com refeição registrada
  dieta as (
    select coalesce(max(len), 0)::numeric as melhor from (
      select count(*) as len from (
        select d, d - (row_number() over (order by d))::integer as grp
        from (select distinct data as d from public.refeicoes where usuario_id = uid and jsonb_array_length(itens) > 0) x
      ) y group by grp
    ) z
  ),
  medidas (id, atual) as (
    values
      ('primeiro_treino', (select treinos from n)),
      ('treinos_25', (select treinos from n)),
      ('treinos_100', (select treinos from n)),
      ('semanas_4', (select melhor from sem)),
      ('supino_100', (select supino from rec)),
      ('agachamento_140', (select agachamento from rec)),
      ('terra_180', (select terra from rec)),
      ('clube_1000', (select supino + agachamento + terra from rec)),
      ('dieta_14', (select melhor from dieta)),
      ('cardio_10', (select cardios from c))
  ),
  obtidas as (
    select m.id from medidas m join public.conquistas k on k.id = m.id
    where m.atual >= case v_sexo when 'F' then k.alvo_f else k.alvo_m end
    union all
    select 'supino_peso' where (select supino from rec) >= round(v_peso * case v_sexo when 'F' then 0.7 else 1 end)
    union all
    select 'meta_peso' where v_meta is not null and exists (
      select 1 from public.pesagens p
      where p.usuario_id = uid and case when v_meta < v_ini then p.kg <= v_meta + 0.5 else p.kg >= v_meta - 0.5 end
    )
  ),
  novas as (
    insert into public.conquistas_usuario (usuario_id, conquista_id)
    select uid, o.id from obtidas o join public.conquistas k on k.id = o.id
    on conflict do nothing
    returning conquista_id
  ),
  itens_novos as (
    insert into public.itens_usuario (usuario_id, item_id, slot)
    select uid, k.item_id, i.slot
    from novas join public.conquistas k on k.id = novas.conquista_id join public.itens i on i.id = k.item_id
    on conflict do nothing
    returning item_id
  )
  select conquista_id from novas;
end $$;

-- Cartão de um amigo para o comparador (só se a amizade foi aceita)
create function public.cartao_amigo(amigo uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r jsonb;
begin
  if amigo <> auth.uid() and not public.sao_amigos(auth.uid(), amigo) then
    raise exception 'Vocês ainda não são amigos' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'usuario', p.usuario, 'nome', p.nome,
    'avatar', to_jsonb(a) - 'id',
    'itens', coalesce((select jsonb_object_agg(iu.slot, iu.item_id) from public.itens_usuario iu where iu.usuario_id = amigo and iu.equipado), '{}'::jsonb),
    'conquistas', coalesce((select jsonb_agg(cu.conquista_id order by cu.obtida_em) from public.conquistas_usuario cu where cu.usuario_id = amigo), '[]'::jsonb),
    'treinos', (select count(*) from public.treinos t where t.usuario_id = amigo),
    'recordes', (
      select jsonb_build_object(
        'supino', coalesce(max((st ->> 'kg')::numeric) filter (where e ->> 'exerciseId' = 'supino_reto_barra'), 0),
        'agachamento', coalesce(max((st ->> 'kg')::numeric) filter (where e ->> 'exerciseId' = 'agachamento_livre'), 0),
        'terra', coalesce(max((st ->> 'kg')::numeric) filter (where e ->> 'exerciseId' in ('levantamento_terra', 'levantamento_terra_sumo')), 0))
      from public.treinos t
      cross join lateral jsonb_array_elements(t.exercicios) e
      cross join lateral jsonb_array_elements(e -> 'sets') st
      where t.usuario_id = amigo and coalesce((st ->> 'reps')::integer, 0) >= 1)
  ) into r
  from public.perfis p left join public.avatares a on a.id = p.id
  where p.id = amigo;
  return r;
end $$;

-- ---------------------------------------------------------------------------------------
-- Segurança por linha
-- ---------------------------------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.perfis_privados enable row level security;
alter table public.pesagens enable row level security;
alter table public.treinos enable row level security;
alter table public.refeicoes enable row level security;
alter table public.cardios enable row level security;
alter table public.checkins enable row level security;
alter table public.planos_dieta enable row level security;
alter table public.avatares enable row level security;
alter table public.amizades enable row level security;
alter table public.itens enable row level security;
alter table public.conquistas enable row level security;
alter table public.conquistas_usuario enable row level security;
alter table public.itens_usuario enable row level security;

create policy "perfis: logados veem" on public.perfis for select to authenticated using (true);
create policy "perfis: dono edita" on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "privado: só o dono" on public.perfis_privados for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "pesagens: só o dono" on public.pesagens for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "treinos: só o dono" on public.treinos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "refeicoes: só o dono" on public.refeicoes for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "cardios: só o dono" on public.cardios for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "checkins: só o dono" on public.checkins for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "dieta: só o dono" on public.planos_dieta for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy "avatar: dono e amigos veem" on public.avatares for select to authenticated
  using (id = (select auth.uid()) or public.sao_amigos(id, (select auth.uid())));
create policy "avatar: dono cria" on public.avatares for insert to authenticated with check (id = (select auth.uid()));
create policy "avatar: dono muda" on public.avatares for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "amizades: os dois veem" on public.amizades for select to authenticated
  using ((select auth.uid()) in (solicitante, destinatario));
create policy "amizades: pedir" on public.amizades for insert to authenticated
  with check (solicitante = (select auth.uid()) and status = 'pendente');
create policy "amizades: quem recebeu responde" on public.amizades for update to authenticated
  using (destinatario = (select auth.uid()) and status = 'pendente')
  with check (destinatario = (select auth.uid()) and status in ('aceita', 'recusada'));
create policy "amizades: qualquer um desfaz" on public.amizades for delete to authenticated
  using ((select auth.uid()) in (solicitante, destinatario));

create policy "itens: catálogo público" on public.itens for select to anon, authenticated using (true);
create policy "conquistas: catálogo público" on public.conquistas for select to anon, authenticated using (true);

create policy "conquistas do usuário: dono e amigos veem" on public.conquistas_usuario for select to authenticated
  using (usuario_id = (select auth.uid()) or public.sao_amigos(usuario_id, (select auth.uid())));
create policy "itens do usuário: dono e amigos veem" on public.itens_usuario for select to authenticated
  using (usuario_id = (select auth.uid()) or public.sao_amigos(usuario_id, (select auth.uid())));
create policy "itens do usuário: dono equipa" on public.itens_usuario for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Colunas que o app pode mudar direto (o resto só pelas funções)
revoke update on public.itens_usuario from anon, authenticated;
grant update (equipado) on public.itens_usuario to authenticated;
revoke update on public.amizades from anon, authenticated;
grant update (status) on public.amizades to authenticated;
revoke insert, update, delete on public.conquistas_usuario, public.itens, public.conquistas from anon, authenticated;
revoke insert, delete on public.itens_usuario from anon, authenticated;

-- Funções que o app chama
revoke execute on function public.verificar_conquistas() from public, anon;
grant execute on function public.verificar_conquistas() to authenticated;
revoke execute on function public.cartao_amigo(uuid) from public, anon;
grant execute on function public.cartao_amigo(uuid) to authenticated;
revoke execute on function public.pedir_amizade(text) from public, anon;
grant execute on function public.pedir_amizade(text) to authenticated;
