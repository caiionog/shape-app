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
| Personagem | SVG gerado em TypeScript | Ilustração de frente e de lado que muda com gordura, músculo e sexo, sem biblioteca. Ver [06](06-corpo-e-metas.md). |
| PWA | vite-plugin-pwa (Workbox) | Manifesto, ícones, service worker com cache de todos os assets. |
| Ícones | lucide-react | Traço fino, consistente. |
| Fonte | Inter Variable (`@fontsource-variable/inter`) | Embutida, funciona offline. |

## Pastas

```
app/
├── dev/figura.html       galeria de desenvolvimento com todas as variações do personagem
├── docs/                 documentação (este diretório)
├── public/               favicon.svg (logo), ícones PWA (192, 512, maskable) e apple-touch-icon
├── wrangler.jsonc        publicação no Cloudflare (pasta dist, modo SPA)
├── scripts/sync-data.mjs copia ../dados/*.json para src/data antes do dev/build
├── scripts/catalogo-sql.mjs gera a migração do catálogo de itens e conquistas
├── supabase/migrations/  banco da nuvem (tabelas, RLS, funções); testes em supabase/testes
└── src/
    ├── App.tsx           layout, navegação (barra inferior no celular, lateral no desktop), rotas por hash
    ├── components/
    │   ├── ui.tsx        design system
    │   ├── sheets.tsx    check-in, peso, cardio, seletor de alimento e de exercício
    │   ├── Corpo.tsx     estimativa de gordura, personagem atual/meta, escolha de meta
    │   ├── Itens.tsx     amostra de item, selo de raridade, celebração de conquista nova
    │   ├── Conta.tsx     cadastro (nome, @usuário, e-mail)
    │   ├── Figura2D.tsx  personagem de frente e de lado, com os itens das conquistas
    │   ├── InstalarApp.tsx aviso para instalar como app no celular
    │   └── Periodizacao.tsx cartão e ajustes da periodização
    ├── data/             JSONs de alimentos, exercícios e cardios
    ├── lib/
    │   ├── types.ts      tipos do domínio
    │   ├── db.ts         esquema Dexie, backup/importação
    │   ├── hooks.ts      consultas reativas e metas do dia
    │   ├── science.ts    TMB, GET, metas, tendência de peso, volume, fadiga
    │   ├── corpo.ts      % gordura, estado corporal, meta, recomendação de objetivo
    │   ├── figura2d.ts   formas do personagem (frente e lado) em caminhos SVG
    │   ├── periodizacao.ts mesociclos, RIR, volume, deload, DUP
    │   ├── splits.ts     11 divisões de treino e o ranqueamento
    │   ├── dietGen.ts    gerador de dieta por orçamento, refeições por dia e restrições
    │   ├── porcoes.ts    alimentos por unidade (ovo, pão, fatia, colher) e embalagens da lista de compras
    │   ├── planoDia.ts   plano salvo valendo a cada dia e o progresso do que foi marcado
    │   ├── limites.ts    faixas aceitas nos campos numéricos (idade, peso, meta, orçamento, porções…)
    │   ├── rascunho.ts   rascunho do treino em andamento (não perde séries se o app fechar)
    │   ├── data.ts       carga dos JSONs, mapas e macros
    │   ├── date.ts       datas locais (YYYY-MM-DD)
    │   ├── itens.ts      catálogo de itens e raridades
    │   ├── conquistas.ts regras das conquistas, recordes e progresso
    │   ├── conta.ts      validação do cadastro e servidor local
    │   ├── amigos.ts     código do cartão de amigo (montar, codificar, validar)
    │   ├── instalar.ts   plataforma, pedido de instalação e quando lembrar
    │   ├── sincronizar.ts sincronização aparelho ↔ nuvem (ganchos do Dexie, enviar, baixar)
    │   ├── nuvem.ts      Supabase: cliente, login, sessão, quando sincronizar
    │   ├── amigosNuvem.ts pedidos de amizade e cartões vindos do servidor
    │   └── nav.ts        ação pendente entre abas
    └── pages/            Onboarding, Hoje, Treino, Dieta, Evolucao, Amigos, Perfil, Conquistas
```

## Modelo de dados (IndexedDB `shape-app`, versão 2)

| Tabela | Chave | Conteúdo |
|---|---|---|
| `profile` | `id = 'me'` | Perfil, objetivo, meta, periodização, divisão ativa, GET adaptativo. |
| `weights` | `++id`, `&date` | Uma pesagem por dia. |
| `workouts` | `++id`, `date` | Treino: nome, dia da divisão, exercícios com séries `{kg, reps, rir}` e alvo. |
| `meals` | `++id`, `date` | Refeição: nome e itens comidos `{foodId, grams, plano?}`. `plano: true` marca um item do plano alimentar que foi marcado como comido (v0.10). |
| `cardio` | `++id`, `date` | Atividade, minutos e kcal acima do repouso. |
| `checkins` | `date` | Fadiga 1–10, sono (h), dor 1–5. |
| `dietPlans` | `id = 'atual'` | Plano automático salvo. Vale para todos os dias a partir de `criadoEm`. |
| `conta` | `id = 'me'` | Cadastro local: nome, `@usuário`, e-mail (v0.5). |
| `amigos` | `usuario` | Cartão de cada amigo: avatar, itens, recordes, conquistas (v0.5). |

O perfil guarda também as conquistas ganhas (`conquistas`, com data), os itens vestidos (`visual`), o que entra no cartão de amigo (`compartilhar`) e as preferências da dieta automática (`dieta`: refeições por dia, restrição, suplementos e alimentos excluídos). O backup (`versao: 2`) leva conta e amigos e aceita backups da versão 1.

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
