# Shape — app de treino e dieta (PWA)

Primeiro módulo do **Assistente Pessoal**. Documentação completa em [`docs/`](docs/):

1. [Visão geral](docs/01-visao-geral.md)
2. [Arquitetura](docs/02-arquitetura.md)
3. [Ciência e fórmulas](docs/03-ciencia-e-formulas.md)
4. [Treino e periodização](docs/04-treino-e-periodizacao.md)
5. [Dieta automática](docs/05-dieta-automatica.md)
6. [Corpo, personagem e metas](docs/06-corpo-e-metas.md)
7. [Dados](docs/07-dados.md)
8. [Inteligência artificial](docs/08-ia.md)
9. [Próximos passos](docs/09-roadmap.md)

![Celular](docs/img/celular.jpg)

![Perfil no desktop](docs/img/desktop-perfil.jpg)

![Personagem de frente e de lado](docs/img/personagem-2d.jpg)

React + Vite + TypeScript, Tailwind CSS v4, Motion, Dexie (IndexedDB, offline), Recharts, vite-plugin-pwa, personagem em SVG gerado em TypeScript. Interface em português (Brasil), feita para celular e desktop.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ (pronto para Cloudflare Pages)
```

`npm run dev` e `npm run build` copiam automaticamente os JSONs de `../dados/` (alimentos, exercícios, cardios) para `src/data/`.

## Deploy no Cloudflare Pages
Plano gratuito. Cada push na `main` publica de novo sozinho.

1. Crie a conta em dash.cloudflare.com.
2. Workers & Pages > Create > Pages > Connect to Git e escolha `caiionog/shape-app`.
3. Project name: o nome do app (vira `nome.pages.dev`).
4. Framework preset: None. Build command `npm run build`. Build output directory `dist`.
5. Save and Deploy. O Node 22 vem do arquivo `.node-version`.

Os JSONs de `src/data/` estão no repositório, então o build não precisa da pasta `../dados`.

## O que tem
- **Onboarding**: nome, sexo, idade, altura, peso, % de gordura (espelho, fita ou valor), atividade, experiência, dias de treino, meta de físico e peso, objetivo (com recomendação) e orçamento.
- **Hoje**: check-in de fadiga (1–10), dor e sono → nota de prontidão e recomendação do dia; calorias e macros; treino do dia pela divisão ativa; peso; cardio.
- **Treino**: periodização (linear, ondulatória, blocos, autorregulada) com deload; registro de séries (carga, reps, RIR) com alvo da semana, "última vez" e 1RM estimado; 11 divisões (Full Body, AB, Upper/Lower, ABC, PPL, ABCD, UL+PPL, PHAT, Arnold, ABCDE, HIT) ranqueadas por dias, nível e evidência.
- **Dieta**: diário manual por refeição e plano automático por orçamento e objetivo (inclui bulking agressivo com ~25% de ultraprocessados), troca de alimentos, lista de compras.
- **Evolução**: peso + tendência (média móvel), ritmo real vs alvo, volume semanal por grupo (contagem fracionada) vs faixa-alvo ajustada pela fadiga, frequência por grupo, fadiga, calorias, força (1RM), GET adaptativo.
- **Perfil**: personagem de frente e de lado que muda com gordura, músculo e sexo, atual e meta lado a lado; estado corporal, previsão da meta, objetivo recomendado, backup/importação em JSON e "Resetar tudo".

## Ciência (resumo; detalhes em docs/03)
TMB Mifflin-St Jeor ou Cunningham (com % gordura); GET = TMB × fator de atividade; meta = GET + ritmo semanal × kcal/kg ÷ 7; proteína 1,6–2,2 g/kg; gordura ≥ 0,6 g/kg e 25–30% kcal; GET adaptativo = 0,7 × atual + 0,3 × observado (≥14 dias). Volume: faixas por grupo de `dados/exercicios.json`, reduzidas 15% (fadiga moderada) ou 40% (alta).

## Próximos passos
Ver [docs/09-roadmap.md](docs/09-roadmap.md).
