# CLAUDE.md

App **Habitus** (módulo de treino e dieta do projeto Assistente Pessoal; chamava-se Shape até a v0.7). PWA offline em português do Brasil.

Nomes internos antigos ficam como estão para não perder dados: banco IndexedDB `shape-app`, repositório `shape-app`, códigos de amigo `SHAPE1.` (ainda aceitos; os novos usam `HABITUS1.`).

## Stack
React 19 + Vite 8 + TypeScript, Tailwind v4 (tokens em `src/index.css`), Motion, Dexie (IndexedDB), Recharts (lazy), vite-plugin-pwa, lucide-react, Inter Variable.

## Comandos
- Publicação: Cloudflare Workers com arquivos estáticos (`wrangler.jsonc`, `name: habitus`, pasta `dist`, modo SPA). Passo a passo no README.
- `npm run dev`, `npm run build` (ambos rodam `scripts/sync-data.mjs`, que copia `../dados/*.json` para `src/data/` quando existir)
- Sempre rode `npm run build` (inclui `tsc -b`) antes de entregar.

## Convenções
- Lógica pura em `src/lib/` (sem React); telas em `src/pages/`; componentes em `src/components/`.
- Datas como string local `YYYY-MM-DD` (`lib/date.ts`). Nunca use `toISOString()` para datas do usuário.
- Toda constante científica deve citar a fonte em comentário ou em `docs/03-ciencia-e-formulas.md`.
- Textos de interface em pt-BR, sem emojis, frases curtas, números com `fmt()`/`brl()`.
- Novos campos do perfil são opcionais (sem migração Dexie).

## Design system
- Fundo `#0b0b10`, cartões `bg-white/[0.035]` com borda `white/[0.07]` e `rounded-3xl`.
- Acentos: lime `#c8ff4d` (primário), cyan `#5ee7ff`, violet `#a78bfa`, amber `#ffc857`, rose `#ff6b8b`.
- Gráficos usam a paleta validada `#7fae25, #2f97b8, #c98a2a, #8a6ae0` (ver `pages/Evolucao.tsx`).
- Componentes base em `src/components/ui.tsx`: Card, Button, Input, Segmented, Chip, Badge, Ring, Bar, Sheet, Stepper, Empty.
- Mobile: barra inferior flutuante. Desktop (≥ lg): barra lateral.

## Personagem (2D, frente e lado)
- Formas em `src/lib/figura2d.ts` (só TypeScript, medidas em cm de um corpo de 175 cm, y para cima, curvas Catmull-Rom); desenho e itens em `src/components/Figura2D.tsx`.
- Estilo da skill illustration-flat: formas chapadas sem contorno, volume por meia-lua de sombra/luz, linhas de músculo na cor da sombra da pele. Sem degradê, exceto na regata de padrão 2.
- Para conferir mudanças visuais: `npm run dev` e abra `/dev/figura.html` (`?so=`, `?itens=id1,id2`, `?vista=frente|lado`, `?h=`).
- Não existe mais corpo 3D (retirado na v0.7 a pedido do Caio). O código antigo está no commit `e733147`.

## Conquistas, amigos e Supabase
- Catálogo em `src/lib/itens.ts`, regras em `src/lib/conquistas.ts`. Ao mudar um dos dois, rode `npm run sql:catalogo` para regerar `supabase/migrations/*_catalogo.sql` e ajuste as regras de `verificar_conquistas()` na migração inicial.
- Migrações em `supabase/migrations/`; teste com `npm run test:sql` (PGlite, sem conta). Toda tabela nova precisa de RLS.
- Nuvem ligada na v0.9 (`.env` com URL e chave publishable; nunca a secret). Sincronização em `lib/sincronizar.ts` (ganchos do Dexie marcam o que mudou; grave sempre pelo Dexie, nunca direto no IndexedDB), cliente e sessão em `lib/nuvem.ts`, amigos em `lib/amigosNuvem.ts`. Teste com `npm run test:sync`.
- Ao criar uma tabela local nova que deva sincronizar: coluna na migração, conversão em `paraNuvem`/`doApp` e gancho em `rastrear()`.
- Não crie conta no Supabase nem publique no Cloudflare sem o Caio pedir.

## Dieta (v0.10)
- Limites dos campos numéricos em `lib/limites.ts` (use `LIMITES`, `erroFaixa` e o `max` do `Stepper` em campo novo).
- Unidades (ovo, pão, fatia, colher) e embalagens da lista de compras em `lib/porcoes.ts`. Registros continuam em gramas.
- O plano salvo vale de `criadoEm` em diante (`lib/planoDia.ts`). Marcar no diário grava o item na refeição com `plano: true`; só o que está gravado conta como comido.
- Preferências da dieta automática ficam em `profile.dieta` (sobem para a nuvem em `preferencias`).

## Documentação
`docs/` explica arquitetura, fórmulas, periodização, dieta automática, corpo e metas, dados, uso de IA, conquistas, amigos e nuvem. Atualize junto com o código.
