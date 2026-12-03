# 1. Visão geral

**Habitus** (antes Shape) é o primeiro módulo do projeto **Assistente Pessoal**: um app de musculação, dieta e evolução corporal, em português do Brasil, que funciona no celular e no computador e não custa nada para manter.

## O que o app faz

| Área | O que entrega |
|---|---|
| Cadastro inicial | Coleta nome, sexo, idade, altura, peso, % de gordura (por espelho, fita métrica ou valor conhecido), nível de atividade, experiência, dias de treino, meta de físico e de peso, objetivo e orçamento de comida. |
| Hoje | Check-in diário de fadiga, dor e sono, que vira uma nota de prontidão (0–100) e a recomendação de como treinar. Também mostra calorias e macros do dia, o treino do dia com a semana da periodização, o peso e o cardio. |
| Treino | Registro de séries (carga, repetições, RIR), "última vez" e 1RM estimado. Inclui 11 divisões de treino ranqueadas e a periodização em mesociclos com deload. |
| Dieta | Diário manual por refeição e plano automático que cabe no orçamento e segue o objetivo, inclusive bulking agressivo com comida "suja". Permite trocar alimentos e gera lista de compras. |
| Evolução | Peso e tendência, ritmo real vs. alvo, volume semanal e frequência por grupo muscular vs. faixa-alvo (ajustada pela fadiga), fadiga, calorias, força e GET adaptativo. |
| Perfil | Personagem de frente e de lado que muda com o seu corpo (atual e meta), estado corporal, previsão da meta, objetivo recomendado, números, conta, backup e botão "Resetar tudo" (apaga os dados do aparelho e volta ao cadastro). |
| Conquistas | 12 conquistas (constância, força, corpo, dieta) que dão itens para o avatar: regatas, shorts, cinturão, munhequeiras, faixa e tênis. 4 itens lendários, como a Regata do Centurião por 100 kg no supino. |
| Amigos | Cadastro com `@usuário`, cartão de amigo por código e comparador de avatares e recordes lado a lado. |

## Princípios

1. **Baseado em ciência**, com a fonte de cada número. Relatos de atletas e treinadores aparecem como inspiração e são sinalizados como tal.
2. **Escolha do usuário, com recomendação.** O app sugere (divisão, objetivo, periodização) mas não impõe.
3. **Offline primeiro.** Tudo grava no aparelho e funciona sem internet na academia.
4. **Custo zero.** PWA estático e dados locais. O banco do Supabase (plano gratuito) já está desenhado e testado ([10](10-social-e-nuvem.md)); a sincronização fica para a próxima fase.
5. **Informa, não prescreve.** Há alertas para metas agressivas e avisos para menores, gestantes e pessoas com doenças.

## Histórico das decisões

| Data | Decisão | Onde |
|---|---|---|
| 01/12/2026 | Stack: PWA React + Vite + Tailwind + Motion, Dexie offline, Supabase depois, Cloudflare Pages | Doc "Assistente Pessoal — Stack gratuita e skills" |
| 01/12/2026 | Fórmulas e constantes (TMB, GET, macros, volume, RIR) | Doc "Ciência da hipertrofia, dieta e composição corporal" |
| 01/12/2026 | Tabela de alimentos com preço e macros, incluindo ultraprocessados | `dados/alimentos_precos_br.json` |
| 01/12/2026 | Base de 130 exercícios e 71 atividades de cardio | `dados/exercicios.json`, `dados/cardios.json` |
| 01/12/2026 | Primeira versão do app (v0.1) | Este repositório |
| 01/12/2026 | v0.2: sem emojis, periodização, personagem, estimativa de gordura, meta de peso e de estado, recomendação de objetivo | Este repositório |
| 01/12/2026 | v0.3: personagem 3D que gira (arrastar, Frente/Lado/Costas, giro automático), mulher atlética com seios e glúteos grandes | Este repositório |
| 01/12/2026 | v0.4: corpo 3D refeito com referências de escultura anatômica: homem com grupos musculares, mulheres mais femininas (cintura, quadril, seios em gota, glúteos), rosto de manequim | Este repositório |
| 01/12/2026 | v0.5: músculos novos e sombreamento de sulcos (técnicas da skill `shader-dev`), conquistas com itens lendários no avatar, cadastro, amigos por código, comparador e migração SQL do Supabase com RLS | Este repositório |
| 01/12/2026 | v0.6: personagem 2D de frente e de lado, com botão 3D / 2D (estilo da skill `illustration-flat`) | Este repositório |
| 02/12/2026 | v0.7: corpo 3D retirado; o app fica só com o personagem 2D. Versão publicada | Este repositório |
| 03/12/2026 | v0.7.1: botão "Resetar tudo" no Perfil, com confirmação e atalho para exportar backup; build pronto para o Cloudflare Pages (`.node-version`) | Este repositório |
| 03/12/2026 | v0.8: novo nome Habitus e logo; aviso para instalar como app no celular; `wrangler.jsonc` para publicar no Cloudflare | Este repositório |
| 03/12/2026 | v0.9: conta na nuvem (Supabase), sincronização entre aparelhos, amigos pelo @usuário e conquistas conferidas no servidor | Este repositório |
| 03/12/2026 | v0.10: limites nos campos; dieta automática com 3 a 6 refeições, vegetariana, sem lactose e sem suplementos; alimentos por unidade; lista de compras por embalagem; plano valendo todo dia com marcação do que comeu; rascunho do treino | Este repositório |
| 03/12/2026 | App no ar: https://habitus.caio-alves-nog.workers.dev (Cloudflare) | — |
