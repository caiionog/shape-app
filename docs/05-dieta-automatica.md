# 5. Dieta automática (`src/lib/dietGen.ts`)

## Entrada

Metas do dia (kcal, proteína, gordura, carbo), objetivo, orçamento diário (mensal ÷ 30), semente aleatória e alimentos excluídos.

## Como funciona

1. **Filtro por objetivo.** Usa `permitido_em` de cada alimento. Recomposição usa a lista do cutting. Ultraprocessados "sujos" só entram no bulking agressivo.
2. **Estrutura de refeições** com "vagas" por papel:
   - Café: carbo (pão, aveia, cuscuz, tapioca…), proteína (ovo, leite, iogurte…), queijo (opcional), fruta.
   - Almoço e jantar: base (arroz, macarrão, batata, mandioca), feijão/leguminosa (almoço), proteína principal, legume, óleo.
   - Lanche: carbo, proteína (whey, iogurte, ovo…), oleaginosa.
   - Ceia: laticínio ou ovo (no bulking ou acima de 2.800 kcal).
   - Bulking agressivo: doce no lanche, salgado/fast food no jantar, refrigerante ou suco no almoço, doce na ceia (opcionais), mais proteínas processadas.
3. **450 candidatos.** Para cada vaga sorteia um alimento. Um terço dos candidatos favorece fortemente os mais baratos, outro terço levemente, e o resto é uniforme. A semente torna o resultado reproduzível, e "Gerar outra opção" troca a semente.
4. **Ajuste das porções** (6 iterações): as proteínas principais escalam para fechar a proteína, o óleo fecha a gordura e os carboidratos fecham as calorias. Cada alimento tem limites (ex.: arroz cru 40–260 g, batata 150–800 g). Porções fixas são típicas (2 ovos, 250 ml de leite, 30 g de whey).
5. **Pontuação** (menor é melhor): `4·erro_kcal + 3·falta_proteína + excesso_proteína_acima_de_20% + 0,8·erro_gordura + 8·estouro_orçamento + repetição_de_proteína + 0,05·sobra_de_orçamento`. No bulking agressivo também `0,8·|%sujo − 25%|`.
6. Se nada couber no orçamento, mostra o custo da opção mais barata encontrada.

## Custos

`custo = gramas × preço_por_kg_comestível ÷ 1000`. Preços de `dados/alimentos_precos_br.json` (Procon-SP/DIEESE out/2026 e estimativas de varejo). Lista de compras: soma das gramas × dias ÷ fator de aproveitamento.

## Resultados de teste (semente 1)

| Objetivo | Meta | Resultado | Custo/dia | Orçamento |
|---|---|---|---|---|
| Cutting | 2.100 kcal / 170 g P | 2.100 / 169 | R$ 24,51 | R$ 25 |
| Bulking limpo | 3.000 / 140 | 2.994 / 156 | R$ 29,36 | R$ 30 |
| Bulking agressivo | 3.600 / 125 | 3.597 / 138 (26% sujo) | R$ 33,29 | R$ 35 |
| Manutenção | 2.500 / 140 | 2.478 / 141 | R$ 14,50 | R$ 12 (não coube; mínimo R$ 14,50) |
