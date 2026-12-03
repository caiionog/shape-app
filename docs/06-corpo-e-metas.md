# 6. Corpo, personagem e metas (`src/lib/corpo.ts`, `src/lib/figura2d.ts`, `src/components/Figura2D.tsx`)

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

![Personagem de frente e de lado](img/personagem-2d.jpg)

![Personagem com itens](img/personagem-2d-itens.jpg)

O personagem é uma **ilustração em vetor, de frente e de lado**, que muda com o corpo. Aparece no Perfil (atual e meta lado a lado), na escolha de meta, nas Conquistas, na celebração de item novo e no comparador de amigos. Dois controles de 0 a 1 definem o formato:

- **gordura** = `(%gordura − ajuste_sexo − 6) / 28`: alarga cintura, quadril e coxas, cria a barriga de lado, a dobra abaixo do umbigo, os flancos e a papada, e apaga as linhas do abdômen;
- **músculo** = `(FFMI − 17) / 8` (H) ou `(FFMI − 14) / 8` (M), ou derivado do IMC: alarga ombros, dorsais (V), braços e coxas, projeta peitoral, glúteo e panturrilha e deixa as linhas dos músculos mais fortes.

O sexo muda as proporções: na mulher, ombros menores, cintura mais fina, quadril e coxas mais largos, seios e glúteos maiores, top esportivo e rabo de cavalo. A altura escala o corpo (0,94–1,06). O corpo atual tem contorno verde e o da meta, ciano.


### Como é feito

- **Estilo:** formas chapadas sem contorno, como pede a skill *illustration-flat* (MengTo/skills). O volume vem de uma meia-lua de sombra do lado direito e de luz do lado esquerdo de cada forma (a forma, deslocada, vira máscara de si mesma). Músculos e dobras são linhas finas na cor da sombra da pele, com opacidade que cresce com a definição. A única cor de destaque é o contorno verde (agora) ou ciano (meta); itens lendários somam um brilho dourado.
- **Medidas:** contornos em centímetros de um corpo de 175 cm (~7,8 cabeças), escritos como pontos que dependem de gordura, músculo e sexo e ligados por curvas Catmull-Rom (`src/lib/figura2d.ts`). Na frente: pescoço, trapézio, ombro, axila, dorsais (V), costelas, cintura, crista ilíaca, quadril, coxa, joelho, panturrilha, tornozelo e pé, com espaço entre as pernas. De lado: perfil do rosto, peitoral ou seio, barriga, púbis, coxa, joelho, canela, pé, calcanhar, panturrilha, posteriores, glúteo, lombar, escápula e nuca. Os braços são montados ao longo do eixo ombro, cotovelo, punho e dedos, com a largura de cada músculo em cada ponto.
- **Gordura** alarga cintura, quadril e coxas, cria a barriga de lado, a dobra abaixo do umbigo, os flancos e a papada. **Músculo** alarga ombros, dorsais, braços e coxas, projeta peitoral, glúteo e panturrilha e deixa as linhas mais fortes.
- **Escala:** a caixa de cada vista é fixa (72 × 184 cm na frente, 50 × 184 de lado), então um corpo mais largo aparece mais largo, e não menor.
- Para ver todas as variações: `npm run dev` e abra `/dev/figura.html` (aceita `?so=Mulher`, `?itens=regata_centuriao,cinturao_ferro`, `?vista=lado` e `?h=600`).

### Corpo 3D (v0.3 a v0.6, retirado na v0.7)

De v0.3 a v0.6 o app tinha um corpo 3D que girava, desenhado por *raymarching* de campos de distância num shader WebGL2 próprio (73 primitivas em 10 grupos, sombreamento de sulcos, itens pintados no shader). Na v0.6 ganhou a opção 2D e, na v0.7, o Caio pediu para tirar o 3D: o app ficou só com o personagem 2D, mais leve e igual em qualquer aparelho. O código do 3D (`anatomia.ts`, `shaderCorpo.ts`, `motor3d.ts`, `Corpo3D.tsx` e a galeria `dev/galeria.html`) continua no histórico do Git, no commit `e733147` (tag `v0.6`), para voltar se um dia fizer sentido.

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
