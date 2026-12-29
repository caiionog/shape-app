# Habitus — app de treino e dieta (PWA)

*Habitus*, em latim, é o porte e a condição do corpo. O app se chamava Shape até a v0.7.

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
npm run build    # gera dist/ (pronto para o Cloudflare)
```

`npm run dev` e `npm run build` copiam automaticamente os JSONs de `../dados/` (alimentos, exercícios, cardios) para `src/data/`.

## Nuvem (Supabase)
URL e chave publishable no `.env` (públicas; a segurança é a RLS do banco). No painel do Supabase: rodar as migrações de `supabase/migrations`, desligar **Confirm email** em Authentication > Sign In / Providers > Email e pôr o endereço do app em Authentication > URL Configuration > Site URL. Detalhes em [docs/10](docs/10-social-e-nuvem.md).

```bash
npm run test:sql    # migrações e RLS (PGlite)
npm run test:sync   # sincronização do app contra as migrações
```

## Publicar no Cloudflare
Plano gratuito. Cada push na `main` publica de novo sozinho. O arquivo `wrangler.jsonc` já diz ao Cloudflare para servir a pasta `dist` como app de uma página só.

1. Em dash.cloudflare.com, abra Workers & Pages > Create > Import a repository e escolha `caiionog/shape-app`.
2. Project name: `habitus`. Tem que ser igual ao `name` do `wrangler.jsonc`.
3. Build command `npm run build`. Deploy command: deixe `npx wrangler deploy`. Não existe campo de pasta de saída nesse fluxo: ela vem do `wrangler.jsonc`.
4. O endereço fica em Workers & Pages > habitus > Domains (workers.dev precisa estar ligado; o `wrangler.jsonc` já liga). Endereço atual: https://habitus.caio-alves-nog.workers.dev

O Node 22 vem do arquivo `.node-version`. Os JSONs de `src/data/` estão no repositório, então o build não precisa da pasta `../dados`.

### Instalar no celular
O app mostra sozinho, 5 segundos depois de abrir no celular, um aviso com o passo a passo para instalar (Android: botão Instalar; iPhone: Compartilhar > Adicionar à Tela de Início). Depois de "Agora não", volta em 7 dias. Também dá para abrir pelo Perfil, em Seus dados > Instalar o app. Não aparece no desktop, dentro de iframe nem no app já instalado.

## O que tem
- **Onboarding**: nome, sexo, idade, altura, peso, % de gordura (espelho, fita ou valor), atividade, experiência, dias de treino, meta de físico e peso, objetivo (com recomendação) e orçamento.
- **Hoje**: check-in de fadiga (1–10), dor e sono → nota de prontidão e recomendação do dia; calorias e macros; treino do dia pela divisão ativa; peso; cardio.
- **Treino**: periodização (linear, ondulatória, blocos, autorregulada) com deload; registro de séries (carga, reps, RIR) com alvo da semana, "última vez" e 1RM estimado; 11 divisões (Full Body, AB, Upper/Lower, ABC, PPL, ABCD, UL+PPL, PHAT, Arnold, ABCDE, HIT) ranqueadas por dias, nível e evidência.
- **Continuidade e conquistas**: rascunho retomável, exercícios personalizados preservados por dia da divisão, tetos anti-abuso por exercício e conquistas de treino, séries, cardio, dieta e progressão.
- **Dieta**: diário manual por refeição e plano automático por orçamento e objetivo (inclui bulking agressivo com ~25% de ultraprocessados), troca de alimentos, lista de compras.
- **Evolução**: peso + tendência (média móvel), ritmo real vs alvo, volume semanal por grupo (contagem fracionada) vs faixa-alvo ajustada pela fadiga, frequência por grupo, fadiga, calorias, força (1RM), GET adaptativo.
- **Perfil**: personagem de frente e de lado que muda com gordura, músculo e sexo, atual e meta lado a lado; estado corporal, previsão da meta, objetivo recomendado, backup/importação em JSON, "Resetar tudo" e "Instalar o app".
- **Amigos e apoio**: ranking voluntário dos três movimentos principais; botão discreto para apoiar via Pix no Perfil. Anúncios responsivos podem ser ativados com `VITE_ADSENSE_CLIENT` e `VITE_ADSENSE_SLOT` depois de configurar o AdSense.

## Ciência (resumo; detalhes em docs/03)
TMB Mifflin-St Jeor ou Cunningham (com % gordura); GET = TMB × fator de atividade; meta = GET + ritmo semanal × kcal/kg ÷ 7; proteína 1,6–2,2 g/kg; gordura ≥ 0,6 g/kg e 25–30% kcal; GET adaptativo = 0,7 × atual + 0,3 × observado (≥14 dias). Volume: faixas por grupo de `dados/exercicios.json`, reduzidas 15% (fadiga moderada) ou 40% (alta).

## Próximos passos
Ver [docs/09-roadmap.md](docs/09-roadmap.md).
