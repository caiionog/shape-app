# CLAUDE.md

App **Shape** (módulo de treino e dieta do projeto Assistente Pessoal). PWA offline em português do Brasil.

## Stack
React 19 + Vite 8 + TypeScript, Tailwind v4 (tokens em `src/index.css`), Motion, Dexie (IndexedDB), Recharts (lazy), vite-plugin-pwa, lucide-react, Inter Variable.

## Comandos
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

## Corpo 3D
- Medidas em `src/lib/anatomia.ts` (só TypeScript), shader em `src/lib/shaderCorpo.ts`, contexto WebGL único e giro em `src/lib/motor3d.ts`, componente em `src/components/Corpo3D.tsx`.
- O GLSL dos grupos é gerado de `GRUPOS` em `anatomia.ts` (`glslGrupos`/`glslFuncoes`); os parâmetros vão num bloco de uniforms. Para um músculo novo: nome em `NOMES_E`/`NOMES_C`, membro no grupo e medida em `anatomia()`.
- Para conferir mudanças visuais: `npm run dev` e abra `/dev/galeria.html` (todas as variações; `?yaw=` fixa o ângulo).
- Personagem 2D (frente e lado): formas em `src/lib/figura2d.ts`, desenho em `src/components/Figura2D.tsx`. Aparece quando o usuário escolhe 2D (botão 3D/2D nos controles, salvo em `profile.estiloCorpo`) e quando não há WebGL2. Galeria: `/dev/figura.html` (`?so=`, `?itens=`, `?vista=frente|lado`, `?h=`).
- Itens no corpo: `blocoRoupa()` em `lib/itens.ts` gera `uRoupa[9]`; o shader lê pela mesma posição (ver comentário em `itens.ts`). Na galeria, `?itens=id1,id2`.

## Conquistas, amigos e Supabase
- Catálogo em `src/lib/itens.ts`, regras em `src/lib/conquistas.ts`. Ao mudar um dos dois, rode `npm run sql:catalogo` para regerar `supabase/migrations/*_catalogo.sql` e ajuste as regras de `verificar_conquistas()` na migração inicial.
- Migrações em `supabase/migrations/`; teste com `npm run test:sql` (PGlite, sem conta). Toda tabela nova precisa de RLS.
- Não crie conta no Supabase nem publique no Cloudflare sem o Caio pedir.

## Documentação
`docs/` explica arquitetura, fórmulas, periodização, dieta automática, corpo e metas, dados, uso de IA, conquistas, amigos e nuvem. Atualize junto com o código.
