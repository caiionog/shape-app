# 6. Corpo, personagem e metas (`src/lib/corpo.ts`, `src/components/Personagem.tsx`)

## Estimativa de % de gordura

Três caminhos, escolhidos pelo usuário:

| Modo | Como | Precisão |
|---|---|---|
| Pelo espelho | 4 perguntas: gomos do abdômen, veias, dobra de pele ao lado do umbigo, formato da cintura. Cada resposta corresponde a um % típico por sexo e o resultado é a média. | ±4 pontos |
| Fita métrica | Fórmula da Marinha dos EUA (Hodgdon e Beckett, 1984) com cintura, pescoço e altura (e quadril, para mulheres). | ±3 pontos |
| Sei meu % | Valor de bioimpedância, DEXA ou dobras. | O do método |

Sem nenhuma informação, o app estima pelo IMC (Deurenberg et al., 1991) e avisa que é estimativa.

## Estado corporal

Combina % de gordura e FFMI (índice de massa livre de gordura). Os limiares femininos são 8 pontos acima dos masculinos.

| Estado | Regra (homens) |
|---|---|
| Gordo | ≥ 30% |
| Acima do peso | 23–30% |
| Forte | FFMI ≥ 22 e 15–21% |
| Normal | 17–23% |
| Magro | FFMI < 18,5 (ou IMC < 20 sem % conhecido) |
| Seco | < 10% |
| Definido | 10–13% |
| Atlético | 13–17% |

## Personagem

SVG paramétrico com dois controles de 0 a 1:

- **gordura** = `(%gordura − ajuste_sexo − 6) / 28`: alarga cintura, quadril e membros, cria a barriga e apaga os gomos do abdômen;
- **músculo** = `(FFMI − 17) / 8` (H) ou `(FFMI − 14) / 8` (M), ou derivado do IMC: alarga ombros, peito e braços e mostra peitoral e deltoides.

A altura escala o corpo (0,92–1,08). O personagem atual é verde e o da meta é ciano.

## Meta

- O usuário escolhe o **estado-meta** (seco, definido, atlético, forte, normal). O app sugere o **peso-meta** mantendo a massa magra atual: `peso = massa_magra ÷ (1 − %gordura_alvo)`, com +3% de massa magra para "atlético" e +6% para "forte". O peso pode ser ajustado à mão.
- **Previsão:** `semanas = |peso_meta − peso| ÷ ritmo_do_objetivo`. Se o objetivo leva o peso na direção contrária, o app avisa.

## Objetivo recomendado

O usuário escolhe livremente. O app mostra a recomendação com o motivo (regras de Helms, Aragon e Iraki; seção 2.3 do doc de ciência):

| Situação (homens; mulheres +10 pontos) | Recomendação |
|---|---|
| Menor de 18 anos | Manutenção |
| ≥ 25% de gordura | Cutting |
| 20–25%, iniciante | Recomposição |
| 20–25%, com experiência | Cutting |
| Meta de peso abaixo do atual | Cutting |
| 15–20% com meta de ganhar peso | Bulking limpo |
| 15–20% sem meta de ganho | Recomposição |
| < 15% | Bulking limpo |
