# 6. Corpo, personagem e metas (`src/lib/corpo.ts`, `src/lib/anatomia.ts`, `src/components/Corpo3D.tsx`)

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

## Personagem 3D

![Variações do corpo 3D](img/personagens.jpg)

![Frente, lado e costas](img/corpo3d-vistas.jpg)

O personagem é um **corpo 3D paramétrico** que gira. Dois controles de 0 a 1 definem o formato:

- **gordura** = `(%gordura − ajuste_sexo − 6) / 28`: alarga cintura, quadril, coxas e braços, cria barriga e flancos, engrossa pescoço e queixo e apaga os gomos do abdômen;
- **músculo** = `(FFMI − 17) / 8` (H) ou `(FFMI − 14) / 8` (M), ou derivado do IMC: alarga ombros, dorsais (V), peitoral, deltoides, trapézio, braços, quadríceps e panturrilhas.

O sexo muda as proporções: ombros mais estreitos, cintura mais fina, quadril mais largo, **seios e glúteos grandes** (continuam grandes no corpo atlético, como pedido), top esportivo e rabo de cavalo. A altura escala o corpo (0,94–1,06). O corpo atual tem luz de contorno verde e o da meta, ciano.

### Como girar

- **Arrastar** com o mouse ou o dedo (horizontal). Ao soltar, o giro continua com inércia. Na vertical a página rola normalmente (`touch-action: pan-y`).
- Botões **Frente**, **Lado** e **Costas** levam o corpo até a vista com animação.
- Botão de **giro automático** (ligado ao abrir; desligado se o sistema pede menos movimento).
- **Setas do teclado** giram 22,5° quando o corpo está em foco.
- O corpo atual e o da meta **giram juntos**, para comparar do mesmo ângulo.
- Na plataforma, as marcas e o ponto colorido giram com o corpo e indicam para onde ele está virado.

### Como é feito

- **Sem biblioteca 3D.** O corpo é um campo de distância (SDF) desenhado por *raymarching* num shader WebGL2 (`src/lib/shaderCorpo.ts`). Isso deixa a pele contínua e orgânica e custa ~29 kB no pacote (11 kB comprimidos), contra ~150 kB comprimidos do three.js.
- `src/lib/anatomia.ts` monta o corpo com 22 elipsoides e 8 cones arredondados num esqueleto de 1,75 m (cabeça, tronco, peitoral ou seios, dorsais, deltoides, glúteos, braços, mãos, coxas, panturrilhas, pés). As partes se fundem com união suave (`smin`). Gomos do abdômen, sulco da coluna e umbigo são deslocamentos pequenos na superfície. Tudo que depende de gordura, músculo e sexo é calculado uma vez em TypeScript e vai para o shader como *uniforms*.
- Luz de estúdio: luz principal com sombra suave, preenchimento azulado, contorno na cor de destaque, oclusão de ambiente, mapeamento de tons ACES e antisserrilhado pela distância mínima ao raio. A sombra no chão é calculada pelo próprio corpo.
- **Desempenho:** um único contexto WebGL fora da tela (`src/lib/motor3d.ts`) desenha todos os corpos e cada visualizador copia a imagem para seu canvas, então o shader compila uma vez só. O corpo só é redesenhado quando gira ou muda; para fora da tela (IntersectionObserver) ou com a aba oculta. Volumes envolventes por grupo (cabeça, tronco, braço, perna) evitam calcular partes longe do raio. Se o aparelho não acompanha, a resolução cai enquanto o corpo gira e volta ao parar.
- **Sem WebGL2**, ou se o contexto for perdido, o app mostra o personagem 2D em SVG (`src/components/Personagem.tsx`).
- Para ver todas as variações lado a lado: `npm run dev` e abra `http://localhost:5173/dev/galeria.html` (aceita `?yaw=1.57` e `?so=Mulher`).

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
