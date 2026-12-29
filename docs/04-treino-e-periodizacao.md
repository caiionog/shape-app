# 4. Treino e periodização

## Divisões (`src/lib/splits.ts`)

| Sigla | Divisão | Dias | Nível | Evidência | Inspiração |
|---|---|---|---|---|---|
| FB | Full Body 3× | 2–3 | Iniciante/Intermediário | Alta | Eric Helms; Schoenfeld 2016 |
| AB | Superiores / Inferiores | 2–4 | Iniciante/Intermediário | Alta | Tradição brasileira |
| UL | Upper / Lower 4× | 4 | Intermediário/Avançado | Alta | Lyle McDonald, Jeff Nippard |
| ABC | Peito+tríceps / Costas+bíceps / Pernas+ombros | 3–6 | Todos | Moderada | Tradição brasileira |
| PPL | Push / Pull / Legs | 3–6 | Intermediário/Avançado | Alta | Nippard, Israetel |
| ABCD | 4 grupos | 4–5 | Intermediário/Avançado | Moderada | Fisiculturismo clássico |
| UL+PPL | Upper/Lower + PPL | 5 | Intermediário/Avançado | Alta | Jeff Nippard |
| PHAT | Powerbuilding | 5 | Intermediário/Avançado | Moderada | Layne Norton |
| Arnold | Peito+costas / Ombros+braços / Pernas ×2 | 6 | Avançado | Moderada | Arnold Schwarzenegger (volume adaptado) |
| ABCDE | Bro split | 5 | Avançado | Baixa | Ronnie Coleman, Jay Cutler |
| HIT | Baixo volume até a falha | 3–4 | Intermediário/Avançado | Baixa | Dorian Yates, Mike Mentzer |

Ranqueamento: +3 se os dias cabem, −distância caso contrário; +2 se o nível bate; +1,5 / +0,5 / 0 pela evidência.

## Periodização (`src/lib/periodizacao.ts`)

Cada mesociclo tem semanas de trabalho e termina com **1 semana de deload** (50% das séries, mesma carga, RIR 4).

| Modelo | Padrão para | Semanas | Como progride |
|---|---|---|---|
| Linear | Iniciante | 6 | RIR 3 → 1. Carga +2,5 kg (superiores) / +5 kg (inferiores) ao bater o topo da faixa. |
| Ondulatória (DUP) | Intermediário | 5 | RIR 3 → 0 e volume 90% → 120%. Os treinos da semana alternam **Pesado** (4–6 reps, +1 RIR), **Moderado** (8–12) e **Leve** (12–20). |
| Blocos | Avançado | 7 | Acumulação (8–15 reps, volume 100–120%) → Intensificação (4–8 reps, 85%) → Realização (2–5 reps, 70%) → Deload. |
| Autorregulada | Qualquer | 6 | RIR 2 fixo. Séries ajustadas pela prontidão do dia. |

- A semana atual é calculada pela data de início do ciclo (sempre uma segunda-feira).
- **Deload antecipado:** com fadiga média alta, o cartão oferece "Fazer deload agora", que move o início do ciclo para que a semana atual vire deload.
- Ao iniciar um treino, o app combina a divisão, a semana do ciclo e a prontidão do dia:
  - séries = `round(séries_da_divisão × volume_da_semana × ajuste_da_prontidão)`, mínimo 1;
  - repetições: blocos e DUP trocam a faixa dos compostos, e os isoladores mantêm a da divisão;
  - RIR inicial de cada série = RIR alvo da semana;
  - o alvo aparece em cada exercício, por exemplo "Alvo: 3× 8–12 · RIR 2".

## Registro e continuidade dos treinos

O treino em edição pode ser salvo como rascunho no aparelho e retomado pela tela de Registro. O rascunho usa armazenamento local do navegador; não sincroniza entre aparelhos. Ao iniciar uma divisão, o app parte dos exercícios personalizados do último treino registrado daquele dia (por exemplo, Upper 1), preservando a ordem e as séries para facilitar a continuidade. As recomendações de divisão consideram o sexo selecionado como um desempate leve em favor de rotinas com mais trabalho de inferiores para perfis femininos; todas as opções continuam disponíveis.
