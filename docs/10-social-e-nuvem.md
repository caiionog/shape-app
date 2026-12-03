# 10. Conquistas, itens, amigos e nuvem

Versão 0.5. O app continua offline e sem servidor. Conquistas, itens, cadastro e amigos já funcionam no aparelho, e o banco do Supabase está desenhado e testado para quando a nuvem for ligada.

## Conquistas e itens

![Conquistas e itens no desktop](img/desktop-conquistas.jpg)

Cada conquista dá um item que o avatar veste. As conquistas são calculadas a partir dos registros (`src/lib/conquistas.ts`) e, uma vez ganhas, ficam salvas em `profile.conquistas` (com a data), então apagar um treino antigo não tira o item.

| Conquista | Regra (homem / mulher) | Item | Raridade |
|---|---|---|---|
| Primeiro passo | 1 treino registrado | Regata básica | Comum |
| Constância | 25 treinos | Regata Constância | Raro |
| Veterano | 100 treinos | Regata Veterano | Épico |
| Sem falhar | 3 ou mais treinos por semana, 4 semanas seguidas | Faixa do Foco | Épico |
| Clube dos 100 | Supino reto com barra: 100 kg / 60 kg | **Regata do Centurião** | Lendário |
| O próprio peso | Supino com o peso do corpo / 70% do peso | Munhequeiras | Raro |
| Pernas de titã | Agachamento livre: 140 kg / 90 kg | **Shorts do Titã** | Lendário |
| Puxada de ferro | Levantamento terra (convencional ou sumô): 180 kg / 115 kg | **Cinturão de Ferro** | Lendário |
| Clube dos 1000 lb | Supino + agachamento + terra: 454 kg / 295 kg | **Regata do Olimpo** | Lendário |
| Meta alcançada | Peso a até 0,5 kg do peso da meta | Shorts da Meta | Épico |
| Disciplina | Refeições registradas 14 dias seguidos | Regata Disciplina | Raro |
| Fôlego | 10 sessões de cardio | Tênis de corrida | Raro |

- **Carga que conta:** a maior carga de uma série com pelo menos 1 repetição. Série com 0 repetições (tentativa falha) não conta.
- **Limites das mulheres:** são metas de jogo escolhidas à mão, não números científicos. Ficam entre 60% e 65% dos limites masculinos, para que a dificuldade seja parecida. "1000 lb" (454 kg) é um marco tradicional de academia.
- **Itens no corpo:** seis lugares (regata, shorts, cinturão, munhequeiras, faixa de cabeça e tênis), um item por lugar. O personagem desenha cada item sobre o corpo, de frente e de lado (cor, segunda cor, padrão, emblema). Os itens lendários têm acabamento dourado e um brilho de contorno dourado.
- **Celebração:** ao ganhar uma conquista nova, abre uma janela com o avatar já vestindo o item e o botão "Vestir".
- Tela: Perfil, cartão "Conquistas", ou `#conquistas`.

O catálogo (`src/lib/itens.ts`) e as regras (`src/lib/conquistas.ts`) são a fonte de verdade. `npm run sql:catalogo` gera a migração do catálogo para o Supabase a partir desses arquivos.

## Cadastro

`src/components/Conta.tsx` e `src/lib/conta.ts`. Nome (2 a 40 letras), usuário (`@`, 3 a 20 caracteres: letras minúsculas, números, `_` e `.`, sem ponto no começo, no fim ou repetido) e e-mail opcional.

Por enquanto a conta fica **só no aparelho** (tabela `conta` do IndexedDB) e serve para o cartão de amigo. A interface `Servidor` em `conta.ts` tem a versão local (`servidorLocal`); a versão do Supabase vai implementar a mesma interface, com o login por e-mail do Supabase Auth e o `@usuário` reservado no servidor.

## Amigos e comparador

Sem servidor, a amizade é por **código de cartão**:

1. Em Amigos, você copia (ou compartilha) o seu código. Ele começa com `HABITUS1.` (códigos antigos com `SHAPE1.` continuam aceitos) e leva nome, `@usuário`, sexo, altura, gordura e músculo do avatar, estado, itens vestidos, recordes de supino, agachamento e terra, número de treinos, conquistas e a data.
2. Peso e % de gordura só entram se você ligar "Mostrar meu peso" e "Mostrar meu % de gordura".
3. O amigo cola o código em "Adicionar amigo". O app confere o formato, os limites de cada número e se os itens existem. Para atualizar os números de um amigo, cole o código novo dele.

![Comparador de avatares](img/desktop-comparador.jpg)

O **comparador** mostra os dois avatares lado a lado, girando juntos, com os itens de cada um, e barras para supino, agachamento, terra, total, treinos, conquistas e, se o amigo permitiu, peso e % de gordura.

**Limite do modo sem servidor:** o código é um texto, então alguém pode editá-lo e mostrar recordes falsos. Na nuvem isso acaba: a amizade é pelo `@usuário`, o cartão vem da função `cartao_amigo()` e as conquistas só são dadas pelo servidor a partir dos treinos.

## Banco do Supabase

Arquivos em `supabase/migrations/`:

| Arquivo | O que faz |
|---|---|
| `20261201000000_shape_inicial.sql` | Tipos, tabelas, funções, gatilhos, RLS e permissões |
| `20261201000100_catalogo.sql` | Catálogo de itens e conquistas (gerado por `npm run sql:catalogo`) |

### Tabelas

| Tabela | Conteúdo | Quem vê |
|---|---|---|
| `perfis` | `@usuário` e nome | Qualquer pessoa logada (para buscar amigos) |
| `perfis_privados` | Sexo, idade, altura, objetivo, meta, preferências de privacidade | Só o dono |
| `pesagens`, `treinos`, `refeicoes`, `cardios`, `checkins`, `planos_dieta` | O mesmo modelo do app | Só o dono |
| `series` (view) | Séries dos treinos, uma por linha | Só o dono |
| `avatares` | Sexo, altura, gordura, músculo, estado; peso e % de gordura se o dono permitir | Dono e amigos |
| `amizades` | Pedido, status e datas | As duas pessoas |
| `itens`, `conquistas` | Catálogo | Qualquer pessoa logada |
| `conquistas_usuario`, `itens_usuario` | O que cada um ganhou e o que está vestindo | Dono e amigos |

### Segurança

- **RLS em todas as tabelas.** Visitante sem login não lê nada.
- **Perfil criado no cadastro:** um gatilho em `auth.users` cria o perfil com o `@usuário` pedido. Se o usuário for inválido ou já existir, recebe um provisório (`shape_…`). Sem nome válido, o nome vira o usuário.
- **Conquistas e itens só pelo servidor:** a pessoa não pode inserir conquista nem item. A função `verificar_conquistas()` lê os treinos, pesagens, refeições e cardios do próprio usuário, aplica as regras e entrega o que faltar. A única coluna que o usuário muda em `itens_usuario` é `equipado`; vestir um item tira o outro do mesmo lugar (gatilho e índice único parcial).
- **Amizade:** `pedir_amizade('@usuario')` cria o pedido. Só quem recebeu pode aceitar ou recusar (só a coluna `status` é editável). Pedido repetido, nas duas direções, é barrado.
- **Privacidade do avatar:** um gatilho apaga peso e % de gordura do avatar se o dono não ligou o compartilhamento.
- **Cartão do amigo:** `cartao_amigo(id)` só responde se a amizade estiver aceita, e devolve avatar, itens vestidos, conquistas, recordes e número de treinos. Os treinos em si continuam privados.

### Testes

`npm run test:sql` roda as migrações num Postgres em memória ([PGlite](https://pglite.dev)), com um esquema `auth` parecido com o do Supabase, e confere 30 casos: cadastro, usuário repetido, conquistas certas (e sem duplicar), tentativa de se dar um item, troca de item no mesmo lugar, privacidade do avatar, amizade, cartão do amigo e acesso de visitante. Não precisa de conta nem de Docker.

### Como aplicar quando a conta existir

1. Criar o projeto no Supabase (plano gratuito). Ainda não foi criado: depende da aprovação do Caio.
2. `npx supabase link --project-ref <id>` e `npx supabase db push`, ou colar os dois arquivos, em ordem, no SQL Editor.
3. Em Authentication, ligar login por e-mail e mandar `usuario` e `nome` nos metadados do cadastro.
4. No app: implementar `Servidor` com `@supabase/supabase-js`, enviar os registros do IndexedDB na primeira entrada e chamar `verificar_conquistas()` depois de salvar um treino.
