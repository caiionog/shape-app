# 3. Ciência e fórmulas

Fonte principal: doc **"Ciência da hipertrofia, dieta e composição corporal"** (pesquisa feita no projeto). Código: `src/lib/science.ts` e `src/lib/corpo.ts`.

## Gasto energético

| Item | Fórmula | Fonte |
|---|---|---|
| TMB sem % de gordura | Mifflin-St Jeor: `10·peso + 6,25·altura − 5·idade + 5 (H) / −161 (M)` | Mifflin et al., 1990; Frankenfield et al., 2005 |
| TMB com % de gordura (IMC < 30) | Cunningham: `500 + 22 · massa magra` | Cunningham, 1980; Tinsley et al., 2019 |
| GET | `TMB × fator` (1,2 / 1,375 / 1,55 / 1,725 / 1,9) | — |
| GET adaptativo | Com 14+ dias de pesagem e 10+ dias de diário: `observado = ingestão média − Δpeso_tendência × kcal/kg ÷ dias`. Ao aplicar: `0,7 × atual + 0,3 × observado` | Seção 7.4 do doc de ciência |

## Metas por objetivo

| Objetivo | Ritmo-alvo (% do peso/semana) | Proteína (g/kg) |
|---|---|---|
| Cutting | −0,75 | 2,2 |
| Manutenção | 0 | 1,8 |
| Recomposição | −0,15 | 2,2 |
| Bulking limpo | +0,5 (iniciante) / +0,375 (intermediário) / +0,25 (avançado) | 1,8 |
| Bulking agressivo | +1,0 (+0,75 avançado) | 1,6 |

- `kcal = GET + ritmo_kg × kcal_por_kg ÷ 7`, com 7.700 kcal/kg para perder e 6.500 para ganhar.
- Mínimo de 1.500 kcal (H) / 1.200 (M), com alerta. Alerta também se ficar abaixo da TMB.
- Gordura: `max(0,6 g/kg, 25% das kcal)` (30% no bulking agressivo). Carboidrato: o restante.
- Proteína em obesidade (IMC ≥ 30): calculada sobre o peso de IMC 25.
- Cardio: `kcal = MET × peso × horas` (Compendium 2011). Soma à meta do dia `(MET − 1) × peso × horas`, para não contar duas vezes o repouso.

## Peso

- Tendência: média móvel exponencial, alfa 0,15, que filtra água e intestino.
- Ritmo real: variação da tendência nos últimos 14 dias, em kg/semana.

## Volume e frequência

- Contagem fracionada: exercício direto = 1 série, indireto = 0,5 (Pelland et al., 2024).
- Faixas por grupo vêm de `exercicios.json` (`series_semanais`): iniciante `[mínimo, alvo_min]`, intermediário `[alvo_min, alvo_max]`, avançado `[alvo_min, máximo_recuperável]`.
- Fadiga média da semana ≥ 5 reduz a faixa em 15%. ≥ 7 reduz em 40%.
- Frequência: dias distintos na semana com crédito ≥ 1 série. Meta de 2× (Schoenfeld et al., 2016).
- 1RM estimado: Epley, `carga × (1 + reps/30)`.

## Fadiga e prontidão

`prontidão = 100 × (0,6 · (10 − fadiga)/9 + 0,2 · (5 − dor)/4 + 0,2 · (sono − 4)/4)`

| Prontidão | Recomendação | Efeito no treino gerado |
|---|---|---|
| < 35 | Descanso ou cardio leve | Séries × 0,5 |
| 35–54 | 1 série a menos, RIR 2–3 | Séries × 0,75 |
| 55–74 | Treino normal, RIR 1–2 | — |
| ≥ 75 | Buscar progressão | Séries × 1,15 (só na periodização autorregulada) |

## Composição corporal

Ver [06-corpo-e-metas.md](06-corpo-e-metas.md).

## Limites dos campos (`src/lib/limites.ts`, v0.10)

Fora da faixa, o campo mostra o erro e o botão de continuar ou salvar fica desligado. Nos campos com − e +, o valor volta para o limite ao sair do campo.

| Campo | Faixa | Motivo |
|---|---|---|
| Idade | 14 a 100 anos | Mifflin-St Jeor foi validada em adultos; de 14 a 17 o app avisa e evita metas agressivas |
| Altura | 120 a 230 cm | Faixa adulta realista; a nuvem aceita 100 a 250 |
| Peso (perfil e balança) | 30 a 300 kg | A nuvem aceita 25 a 400. A balança avisa se mudar mais de 5 kg da última pesagem |
| % de gordura | 3 a 60% | Gordura essencial ~3% (H) e ~12% (M), segundo o ACE; acima de 60% as estimativas perdem sentido |
| Fita métrica | cintura 40–200, pescoço 20–70, quadril 50–200 cm | Fora disso a fórmula da Marinha dá valores sem sentido |
| Peso-meta | IMC de 18,5 a 35 para a altura | 18,5 é o limite de baixo peso da OMS; acima de 35 deixa de ser meta de físico |
| Orçamento | R$ 150 a R$ 20.000 por mês | Abaixo de ~R$ 5/dia nenhuma combinação fecha as metas |
| Porção de alimento | 1 a 2.000 g, ou 0,5 a 30 unidades | Evita digitação errada (ex.: 10.000 g) |
| Cardio | 5 a 600 min | |
| Sono | 0 a 16 h | |
| Carga e repetições | 0 a 600 kg, 0 a 100 reps | Recorde mundial de agachamento fica abaixo de 600 kg |

## Porções por unidade (`src/lib/porcoes.ts`, v0.10)

Peso da parte comestível de 1 unidade, da tabela de **Medidas caseiras** da Faculdade de Nutrição da UFG (Silva MR), usada em inquéritos alimentares: ovo 50 g, pão francês 50 g, fatia de pão de forma 25 g, banana prata 75 g, banana nanica 100 g, maçã 130 g, laranja 150 g, morango 15 g, uva 12 g, fatia de mamão 200 g, fatia de melancia 300 g, fatia de abacaxi 90 g, tomate 100 g, fatia de muçarela 15 g, fatia de minas 30 g, castanha-do-pará 4 g, copo de leite 240 ml, colher de sopa de azeite 10 g, de óleo 8 g, de linhaça ou chia 10 g, de mel 15 g, pão de queijo 30 g, salsicha 45 g. Iogurte, bisnaguinha, hambúrguer, salgados e latas seguem a embalagem típica do `alimentos_precos_br.json`. Suplementos em pó: dose de 30 g do rótulo.

## Referências

Mifflin 1990 · Cunningham 1980 · Frankenfield 2005 · Tinsley 2019 · Hodgdon e Beckett 1984 (Marinha dos EUA) · Deurenberg 1991 · Morton 2018 · Helms 2014, 2023 · Iraki 2019 · Barakat 2020 · Garthe 2011 · Murphy e Koehler 2022 · Schoenfeld 2016, 2017, 2021 · Pelland 2024 · Refalo 2023 · Robinson 2024 · Ainsworth 2011 (Compendium) · OMS (IMC) · ACE (gordura essencial) · UFG, Medidas caseiras · Rhea 2002 e Zourdos 2016 (DUP) · Israetel (Renaissance Periodization).
