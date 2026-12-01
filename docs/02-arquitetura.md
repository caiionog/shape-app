# 2. Arquitetura

## Stack

| Camada | Tecnologia | Por quê |
|---|---|---|
| Linguagem | TypeScript 7 | Tipos em todo o domínio (perfil, treino, refeição). |
| UI | React 19 + Vite 8 | Build rápido, PWA estático. |
| Estilo | Tailwind CSS v4 (`@theme` em `src/index.css`) | Tema escuro com tokens de cor (lime, cyan, violet, amber, rose). |
| Componentes | `src/components/ui.tsx`, no estilo shadcn/ui | Componentes próprios (Card, Button, Segmented, Sheet, Ring, Stepper…). O pacote shadcn/ui não foi instalado: os componentes ficam no código, como o shadcn propõe. |
| Animação | Motion (`motion/react`) | Transições de tela, indicadores com `layoutId`, sheets com mola. |
| Dados locais | Dexie 4 (IndexedDB) + `dexie-react-hooks` | Offline; `useLiveQuery` re-renderiza quando o banco muda. |
| Gráficos | Recharts 3 | Peso, fadiga, calorias. Carregado sob demanda (lazy) na aba Evolução. |
| 3D | WebGL2 puro (shader próprio, sem biblioteca) | Corpo 3D por raymarching de SDF, shader gerado da lista de grupos de `anatomia.ts`; ~8,5 kB comprimidos. Ver [06](06-corpo-e-metas.md). |
| PWA | vite-plugin-pwa (Workbox) | Manifesto, ícones, service worker com cache de todos os assets. |
| Ícones | lucide-react | Traço fino, consistente. |
| Fonte | Inter Variable (`@fontsource-variable/inter`) | Embutida, funciona offline. |

## Pastas

```
app/
├── dev/galeria.html      galeria de desenvolvimento com todas as variações do corpo 3D
├── docs/                 documentação (este diretório)
├── public/               favicon.svg, ícones PWA
├── scripts/sync-data.mjs copia ../dados/*.json para src/data antes do dev/build
├── scripts/catalogo-sql.mjs gera a migração do catálogo de itens e conquistas
├── supabase/migrations/  banco da nuvem (tabelas, RLS, funções); testes em supabase/testes
└── src/
    ├── App.tsx           layout, navegação (barra inferior no celular, lateral no desktop), rotas por hash
    ├── components/
    │   ├── ui.tsx        design system
    │   ├── sheets.tsx    check-in, peso, cardio, seletor de alimento e de exercício
    │   ├── Corpo.tsx     estimativa de gordura, personagem atual/meta, escolha de meta
    │   ├── Corpo3D.tsx   corpo 3D que gira (arrastar, Frente/Lado/Costas, giro automático) e veste os itens
    │   ├── Itens.tsx     amostra de item, selo de raridade, celebração de conquista nova
    │   ├── Conta.tsx     cadastro (nome, @usuário, e-mail)
    │   ├── Figura2D.tsx  personagem 2D de frente e de lado (estilo 2D ou sem WebGL2)
    │   └── Periodizacao.tsx cartão e ajustes da periodização
    ├── data/             JSONs de alimentos, exercícios e cardios
    ├── lib/
    │   ├── types.ts      tipos do domínio
    │   ├── db.ts         esquema Dexie, backup/importação
    │   ├── hooks.ts      consultas reativas e metas do dia
    │   ├── science.ts    TMB, GET, metas, tendência de peso, volume, fadiga
    │   ├── corpo.ts      % gordura, estado corporal, meta, recomendação de objetivo
    │   ├── anatomia.ts   músculos e medidas do corpo 3D (gordura, músculo, sexo) e geração do GLSL dos grupos
    │   ├── shaderCorpo.ts shader WebGL2 do corpo (raymarching de SDF)
    │   ├── figura2d.ts   formas do personagem 2D (frente e lado) em caminhos SVG
    │   ├── motor3d.ts    contexto WebGL compartilhado e estado do giro
    │   ├── periodizacao.ts mesociclos, RIR, volume, deload, DUP
    │   ├── splits.ts     11 divisões de treino e o ranqueamento
    │   ├── dietGen.ts    gerador de dieta por orçamento
    │   ├── data.ts       carga dos JSONs, mapas e macros
    │   ├── date.ts       datas locais (YYYY-MM-DD)
    │   ├── itens.ts      catálogo de itens, raridades e bloco de roupa do shader
    │   ├── conquistas.ts regras das conquistas, recordes e progresso
    │   ├── conta.ts      validação do cadastro e servidor local
    │   ├── amigos.ts     código do cartão de amigo (montar, codificar, validar)
    │   └── nav.ts        ação pendente entre abas
    └── pages/            Onboarding, Hoje, Treino, Dieta, Evolucao, Amigos, Perfil, Conquistas
```

## Modelo de dados (IndexedDB `shape-app`, versão 2)

| Tabela | Chave | Conteúdo |
|---|---|---|
| `profile` | `id = 'me'` | Perfil, objetivo, meta, periodização, divisão ativa, GET adaptativo. |
| `weights` | `++id`, `&date` | Uma pesagem por dia. |
| `workouts` | `++id`, `date` | Treino: nome, dia da divisão, exercícios com séries `{kg, reps, rir}` e alvo. |
| `meals` | `++id`, `date` | Refeição: nome e itens `{foodId, grams}`. |
| `cardio` | `++id`, `date` | Atividade, minutos e kcal acima do repouso. |
| `checkins` | `date` | Fadiga 1–10, sono (h), dor 1–5. |
| `dietPlans` | `id = 'atual'` | Plano automático salvo. |
| `conta` | `id = 'me'` | Cadastro local: nome, `@usuário`, e-mail (v0.5). |
| `amigos` | `usuario` | Cartão de cada amigo: avatar, itens, recordes, conquistas (v0.5). |

O perfil guarda também as conquistas ganhas (`conquistas`, com data), os itens vestidos (`visual`) e o que entra no cartão de amigo (`compartilhar`). O backup (`versao: 2`) leva conta e amigos e aceita backups da versão 1.

Campos novos no perfil entram sem migração, porque o Dexie só indexa as chaves listadas.

## Fluxo

1. `App` lê o perfil. Sem perfil, mostra o Onboarding.
2. Cada página usa hooks de `lib/hooks.ts`. Toda gravação vai direto ao Dexie e a interface se atualiza sozinha.
3. As metas do dia (`useMetasDoDia`) combinam perfil, peso de tendência e cardio do dia.
4. A navegação usa `location.hash` (`#hoje`, `#treino`…), então o botão voltar funciona.

## Comandos

```bash
npm install
npm run dev     # sincroniza ../dados e abre http://localhost:5173
npm run build   # tsc + vite build → dist/
npm run preview
```

## Próxima fase: sincronização

Plano (do doc de stack): tabelas espelhadas no Supabase com Row Level Security, sincronização ao abrir o app e ao voltar ao primeiro plano (o iOS não sincroniza em segundo plano) e login por e-mail. Precisa de uma conta Supabase do Caio.
