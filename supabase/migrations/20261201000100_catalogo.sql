-- Catálogo de itens e conquistas. GERADO por scripts/catalogo-sql.mjs: não edite à mão.
-- Rode de novo (npm run sql:catalogo) quando mudar src/lib/itens.ts ou src/lib/conquistas.ts.

insert into public.itens (id, nome, descricao, slot, raridade, cor, cor2, padrao, brilho) values
  ('regata_basica', 'Regata básica', 'A primeira de muitas.', 'top', 'comum', '#3b404c', '#6b7280', 0, 0),
  ('regata_disciplina', 'Regata Disciplina', 'Para quem anota o que come.', 'top', 'raro', '#173a2a', '#c8ff4d', 1, 0),
  ('regata_constancia', 'Regata Constância', '25 treinos registrados.', 'top', 'raro', '#123845', '#5ee7ff', 1, 0),
  ('regata_veterano', 'Regata Veterano', '100 treinos registrados.', 'top', 'epico', '#241a45', '#a78bfa', 2, 0.2),
  ('regata_centuriao', 'Regata do Centurião', 'Preta com emblema e acabamento dourado.', 'top', 'lendario', '#121116', '#ffc857', 3, 1),
  ('regata_olimpo', 'Regata do Olimpo', 'Dourada, só para o clube dos 1000 lb.', 'top', 'lendario', '#8a6414', '#f0c75e', 2, 1),
  ('short_meta', 'Shorts da Meta', 'Peso da meta alcançado.', 'short', 'epico', '#0f2f3d', '#5ee7ff', 1, 0),
  ('short_tita', 'Shorts do Titã', 'Vinho com faixa dourada.', 'short', 'lendario', '#4a0d1a', '#ffc857', 1, 0.8),
  ('cinturao_ferro', 'Cinturão de Ferro', 'Couro escuro e fivela dourada.', 'cintura', 'lendario', '#3d2414', '#ffc857', 0, 0.7),
  ('munhequeiras', 'Munhequeiras', 'Supino com o próprio peso.', 'punhos', 'raro', '#c8ff4d', '#c8ff4d', 0, 0),
  ('faixa_foco', 'Faixa do Foco', 'Quatro semanas sem falhar.', 'cabeca', 'epico', '#ff6b8b', '#ff6b8b', 0, 0),
  ('tenis_corrida', 'Tênis de corrida', 'Dez sessões de cardio.', 'pes', 'raro', '#2f97b8', '#f4f4f5', 0, 0.2)
on conflict (id) do update set nome = excluded.nome, descricao = excluded.descricao, slot = excluded.slot,
  raridade = excluded.raridade, cor = excluded.cor, cor2 = excluded.cor2, padrao = excluded.padrao, brilho = excluded.brilho;

insert into public.conquistas (id, nome, categoria, item_id, unidade, alvo_m, alvo_f, descricao_m, descricao_f, ordem) values
  ('primeiro_treino', 'Primeiro passo', 'constancia', 'regata_basica', 'treino', 1, 1, 'Registre seu primeiro treino.', 'Registre seu primeiro treino.', 1),
  ('treinos_25', 'Constância', 'constancia', 'regata_constancia', 'treinos', 25, 25, 'Registre 25 treinos.', 'Registre 25 treinos.', 2),
  ('treinos_100', 'Veterano', 'constancia', 'regata_veterano', 'treinos', 100, 100, 'Registre 100 treinos.', 'Registre 100 treinos.', 3),
  ('semanas_4', 'Sem falhar', 'constancia', 'faixa_foco', 'semanas', 4, 4, 'Treine 3 vezes ou mais por semana, 4 semanas seguidas.', 'Treine 3 vezes ou mais por semana, 4 semanas seguidas.', 4),
  ('supino_100', 'Clube dos 100', 'forca', 'regata_centuriao', 'kg', 100, 60, 'Supino reto com barra: 100 kg.', 'Supino reto com barra: 60 kg.', 5),
  ('supino_peso', 'O próprio peso', 'forca', 'munhequeiras', 'kg', null, null, 'Supino reto com barra com o seu peso corporal.', 'Supino reto com barra com 70% do seu peso.', 6),
  ('agachamento_140', 'Pernas de titã', 'forca', 'short_tita', 'kg', 140, 90, 'Agachamento livre: 140 kg.', 'Agachamento livre: 90 kg.', 7),
  ('terra_180', 'Puxada de ferro', 'forca', 'cinturao_ferro', 'kg', 180, 115, 'Levantamento terra: 180 kg.', 'Levantamento terra: 115 kg.', 8),
  ('clube_1000', 'Clube dos 1000 lb', 'forca', 'regata_olimpo', 'kg', 454, 295, 'Supino + agachamento + terra somando 454 kg (1000 lb).', 'Supino + agachamento + terra somando 295 kg.', 9),
  ('meta_peso', 'Meta alcançada', 'corpo', 'short_meta', 'kg', null, null, 'Chegue ao peso da sua meta (meio quilo de margem).', 'Chegue ao peso da sua meta (meio quilo de margem).', 10),
  ('dieta_14', 'Disciplina', 'dieta', 'regata_disciplina', 'dias', 14, 14, 'Registre refeições 14 dias seguidos.', 'Registre refeições 14 dias seguidos.', 11),
  ('cardio_10', 'Fôlego', 'corpo', 'tenis_corrida', 'sessões', 10, 10, 'Registre 10 sessões de cardio.', 'Registre 10 sessões de cardio.', 12)
on conflict (id) do update set nome = excluded.nome, categoria = excluded.categoria, item_id = excluded.item_id,
  unidade = excluded.unidade, alvo_m = excluded.alvo_m, alvo_f = excluded.alvo_f,
  descricao_m = excluded.descricao_m, descricao_f = excluded.descricao_f, ordem = excluded.ordem;
