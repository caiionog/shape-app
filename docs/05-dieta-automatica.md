# 5. Dieta automática (`src/lib/dietGen.ts`)

## Entrada

Metas do dia (kcal, proteína, gordura, carbo), objetivo, orçamento diário (mensal ÷ 30), semente aleatória e as preferências do perfil (`profile.dieta`, v0.10):

- **Refeições por dia:** 3 (café, almoço, jantar), 4 (+ lanche da tarde), 5 (+ ceia) ou 6 (+ lanche da manhã). Sem escolha, usa 4, ou 5 no bulking e acima de 2.800 kcal.
- **Tipo de alimentação:** como de tudo, vegetariana (sem carnes, peixes e embutidos; ovos e laticínios ficam, e a proteína principal vira PTS, tofu ou ovos) ou sem lactose (sem laticínios, whey concentrado e doces com leite; whey isolado fica).
- **Suplementos:** liga ou desliga whey, albumina e hipercalórico.
- **Alimentos excluídos:** o botão de "não gosto" grava no perfil, então vale nas próximas gerações e em outros aparelhos.

## Como funciona

1. **Filtro por objetivo.** Usa `permitido_em` de cada alimento. Recomposição usa a lista do cutting. Ultraprocessados "sujos" só entram no bulking agressivo.
2. **Estrutura de refeições** com "vagas" por papel:
   - Café: carbo (pão, aveia, cuscuz, tapioca…), proteína (ovo, leite, iogurte…), queijo (opcional), fruta.
   - Almoço e jantar: base (arroz, macarrão, batata, mandioca), feijão/leguminosa (almoço), proteína principal, legume, óleo.
   - Lanche da tarde: carbo, proteína (whey, iogurte, ovo…), oleaginosa. Lanche da manhã (6 refeições): fruta e proteína.
   - Ceia: laticínio ou ovo.
   - Sem lanche da tarde, o que iria nele (oleaginosa no bulking, doce do bulking agressivo) vai para o café.
   - Bulking agressivo: doce no lanche, salgado/fast food no jantar, refrigerante ou suco no almoço, doce na ceia (opcionais), mais proteínas processadas.
3. **450 candidatos.** Para cada vaga sorteia um alimento. Um terço dos candidatos favorece fortemente os mais baratos, outro terço levemente, e o resto é uniforme. A semente torna o resultado reproduzível, e "Gerar outra opção" troca a semente.
4. **Ajuste das porções** (6 iterações): as proteínas principais escalam para fechar a proteína, o óleo fecha a gordura e os carboidratos fecham as calorias. Cada alimento tem limites (ex.: arroz cru 40–260 g, batata 150–800 g). Porções fixas são típicas (2 ovos, 1 copo de leite, 1 dose de whey). No fim, ovos, pães, frutas e fatias ficam em unidades inteiras e colheres em meias (`porcoes.ts`); o resto de 5 em 5 g. O mesmo alimento repetido numa refeição vira um item só.
5. **Pontuação** (menor é melhor): `4·erro_kcal + 3·falta_proteína + excesso_proteína_acima_de_20% + 0,8·erro_gordura + 8·estouro_orçamento + repetição_de_proteína + 0,05·sobra_de_orçamento`. No bulking agressivo também `0,8·|%sujo − 25%|`.
6. Se nada couber no orçamento, mostra o custo da opção mais barata encontrada.

## Plano salvo e diário (v0.10)

- "Salvar como meu plano" grava o plano com `criadoEm = hoje`. Ele vale para **todos os dias a partir dessa data** (`lib/planoDia.ts`).
- No Diário, cada refeição mostra os itens do plano com um círculo para marcar. Marcar grava o item na refeição do dia com `plano: true`; desmarcar apaga. "Comi tudo" marca a refeição inteira. Tocar no item muda a quantidade (e marca como comido).
- Só conta como comido o que está gravado. Por isso o anel de calorias, as barras de macros, a conquista de 14 dias e a nuvem continuam iguais.
- Dá para ver até 6 dias à frente (sem marcar). Dias antes do plano mostram só o que foi registrado. Um plano novo não muda os dias que já passaram.
- Alimentos fora do plano entram com "+ Alimento" e aparecem com um sinal de mais.

## Unidades

Ovo, pão, fruta, fatia, colher, pote e lata aparecem e podem ser escolhidos por unidade ("2 ovos", "1,5 colher de sopa"), com a opção de trocar para gramas. O registro continua em gramas. Pesos e fontes em [03-ciencia-e-formulas.md](03-ciencia-e-formulas.md#porções-por-unidade-srclibporcoests-v010).

## Custos e lista de compras

`custo = gramas × preço_por_kg_comestível ÷ 1000`. Preços de `dados/alimentos_precos_br.json` (Procon-SP/DIEESE out/2026 e estimativas de varejo).

Lista de compras (`itemDeCompra` em `porcoes.ts`), para 7, 15 ou 30 dias:

- Peso de compra = gramas comestíveis × dias ÷ fator de aproveitamento.
- **Embalados** (arroz, flocão, aveia, leite, iogurte, whey, enlatados…): o tamanho vem de `unidade_compra_tipica` e o app arredonda para cima em embalagens inteiras, como "5 pacotes de 500 g" ou "8 caixas de 1 L". O custo cobra as embalagens inteiras.
- **Ovos:** em dúzias, com o total de ovos.
- **A granel** (carnes, frutas, verduras, tubérculos, pão francês, frios): em kg arredondado para cima (de 100 em 100 g; abaixo de 1 kg, de 50 em 50 g), com "cerca de N bananas" quando a fruta tem unidade.
- Verduras vendidas por pé ou maço (alface, couve, espinafre, brócolis) contam pés e maços.

## Resultados de teste (semente 1)

| Objetivo | Meta | Resultado | Custo/dia | Orçamento |
|---|---|---|---|---|
| Cutting | 2.100 kcal / 170 g P | 2.100 / 169 | R$ 24,51 | R$ 25 |
| Bulking limpo | 3.000 / 140 | 2.994 / 156 | R$ 29,36 | R$ 30 |
| Bulking agressivo | 3.600 / 125 | 3.597 / 138 (26% sujo) | R$ 33,29 | R$ 35 |
| Manutenção | 2.500 / 140 | 2.478 / 141 | R$ 14,50 | R$ 12 (não coube; mínimo R$ 14,50) |
