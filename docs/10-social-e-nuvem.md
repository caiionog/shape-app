# 10. Conquistas, itens, amigos e nuvem

Versão 0.5, nuvem ligada na 0.9. O app continua funcionando offline. Com a conta, os dados sincronizam com o Supabase, as conquistas são conferidas no servidor e os amigos se acham pelo @usuário.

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

Desde a v0.9 a conta é do Supabase Auth (e-mail e senha). O cadastro manda `usuario` e `nome` nos metadados, o gatilho do banco cria o perfil e, se o @ já era de alguém, dá um provisório que a pessoa troca em Editar. A conta fica espelhada na tabela `conta` do IndexedDB (`modo: 'nuvem'`, `nuvemId`). Contas antigas, só do aparelho (`modo: 'local'`), têm o botão "Ativar na nuvem". Sem `.env`, o app volta ao modo antigo (`servidorLocal`).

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
| `20261229000100_ranking_forca.sql` | Tetos de carga, ranking opcional e novas conquistas |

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

### Projeto no ar (v0.9)

O projeto do Supabase foi criado pelo Caio; as duas migrações iniciais já rodaram. A migração do ranking também precisa ser aplicada no banco para habilitar a aba e as novas conquistas. O app usa a URL e a chave **publishable** do `.env` (valores públicos: a chave vai no app de qualquer jeito e só faz o que a RLS deixa). A chave secret nunca entra no app nem no repositório.

Configuração no painel do Supabase:

- Authentication > Sign In / Providers > Email: login por e-mail ligado e **Confirm email desligado**. O e-mail grátis do Supabase só entrega para quem é da equipe do projeto, no máximo 2 por hora ([doc](https://supabase.com/docs/guides/auth/auth-smtp)), então com a confirmação ligada os amigos não conseguem terminar o cadastro. Para ligar de novo, configure um SMTP próprio.
- Authentication > URL Configuration > Site URL: o endereço do app (`https://habitus.caio-alves-nog.workers.dev`).

## Sincronização (v0.9)

Arquivos: `src/lib/sincronizar.ts` (lógica, sem supabase-js), `src/lib/nuvem.ts` (cliente, sessão, quando sincronizar, estado das telas), `src/lib/amigosNuvem.ts` (pedidos e cartões).

- **O app continua offline.** Tudo é gravado no IndexedDB, como antes. Ganchos do Dexie anotam o que mudou ("sujos") e o que foi apagado, e dão a cada treino, refeição e cardio um `nuvemId` (uuid) já na criação. Pesagens e check-ins usam a data como chave; perfil e plano de dieta são uma linha só.
- **Sincronizar** = enviar o que mudou, apagar na nuvem o que foi apagado aqui e baixar o resto. O que está sujo aqui não é sobrescrito. O que sumiu da nuvem (apagado em outro aparelho) some daqui.
- **Primeira vez de uma conta num aparelho:** nuvem vazia, envia tudo. Nuvem com dados, junta os dois: o perfil e o plano de dieta da nuvem vencem; o que só existe no aparelho sobe. Se o aparelho tinha dados de **outra** conta, fica com os da conta que entrou (os da outra continuam na nuvem dela).
- **Quando:** 2,5 s depois de qualquer mudança, ao entrar, ao voltar a internet, ao reabrir o app (se passou 1 minuto) e no botão Sincronizar do Perfil. Sem internet, as mudanças esperam.
- **Depois de enviar:** chama `verificar_conquistas()` (o servidor confere os treinos e dá conquistas e itens), acerta os itens vestidos em `itens_usuario` e envia o avatar (gordura, músculo, estado; peso e % de gordura só se a pessoa escolheu mostrar).
- **Perfil:** os campos com coluna própria vão para `perfis_privados`; o resto do perfil (objetivo, divisão, orçamento, periodização, conquistas guardadas, itens vestidos…) vai em `preferencias`.
- **Sair da conta** mantém os dados no aparelho. **Resetar tudo** apaga o aparelho e a sessão; a nuvem continua.

### Amigos pela nuvem

Com a conta na nuvem, a tela de Amigos troca o código pelo @usuário: **Pedir** chama `pedir_amizade()`, quem recebe vê "Pedidos de amizade" e aceita ou recusa, e cada amigo aceito tem o cartão baixado por `cartao_amigo()` e guardado na tabela local `amigos` (com `nuvemId`), para o comparador funcionar igual. Amigo que ainda não abriu o app com a conta aparece sem avatar. O código `HABITUS1.` continua para quem ainda não tem conta.

### Testes da sincronização

`npm run test:sync` roda `sincronizar.ts` e `amigosNuvem.ts` contra as migrações reais num Postgres em memória (PGlite, com a RLS valendo) e um IndexedDB falso (`fake-indexeddb`). São 38 casos: envio inicial, edição e exclusão, mudança vinda de outro aparelho, aparelho novo juntando com cadastro local, conquistas e item vestido no servidor, pedido, aceite e desfazer de amizade, cartão com peso escondido ou mostrado, troca de conta no mesmo aparelho e RLS barrando a leitura e a exclusão de dados de outra pessoa.

## Ranking de força e privacidade

O ranking global soma a maior carga válida registrada no supino reto com barra, agachamento livre e levantamento terra (incluindo sumô). A pessoa só aparece depois de marcar **Aparecer no ranking**. O cartão público contém nome, @ e essas três marcas; não inclui peso corporal, dieta, histórico completo nem avatar. O RPC `ranking_forca()` retorna no máximo 100 participantes que optaram por participar.

A migração `20261229000100_ranking_forca.sql` cria uma tabela interna com tetos anti-abuso por exercício, deriva-os do equipamento e do grupo muscular e bloqueia registros fora da faixa. Esses tetos são barreiras de plausibilidade, não recordes oficiais: máquinas e técnicas variam, e o app não tem como verificar fisicamente uma série. A mesma migração acrescenta a função segura do ranking e as conquistas novas servidas pela nuvem.

## Monetização

O componente `AnuncioAdSense` só monta um bloco quando `VITE_ADSENSE_CLIENT` e `VITE_ADSENSE_SLOT` têm valores. Copie `.env.example` para `.env.local`, preencha os IDs fornecidos pelo AdSense e refaça o build. Sem esses valores não carrega o script externo nem exibe espaço de anúncio.

O botão **Apoiar o Habitus**, no Perfil, mostra a chave Pix por e-mail `caio.alves.nog@gmail.com` apenas quando aberto e permite copiá-la.
