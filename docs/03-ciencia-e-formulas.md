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

## Referências

Mifflin 1990 · Cunningham 1980 · Frankenfield 2005 · Tinsley 2019 · Hodgdon e Beckett 1984 (Marinha dos EUA) · Deurenberg 1991 · Morton 2018 · Helms 2014, 2023 · Iraki 2019 · Barakat 2020 · Garthe 2011 · Murphy e Koehler 2022 · Schoenfeld 2016, 2017, 2021 · Pelland 2024 · Refalo 2023 · Robinson 2024 · Ainsworth 2011 (Compendium) · Rhea 2002 e Zourdos 2016 (DUP) · Israetel (Renaissance Periodization).
