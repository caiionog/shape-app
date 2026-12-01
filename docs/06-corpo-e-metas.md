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

O sexo muda as proporções. Na mulher: ombros e trapézio menores, deltoides mais delicados, cintura mais fina, pelve mais larga com o ponto mais largo mais baixo (curva longa da cintura ao quadril), **seios em gota e glúteos grandes e redondos** (continuam grandes no corpo atlético, como pedido), coxas mais cheias por fora, joelhos mais juntos, rosto menor com queixo e mandíbula mais finos, top esportivo e rabo de cavalo. No homem, a musculatura aparece por grupos (lista abaixo) e some aos poucos com a gordura. A altura escala o corpo (0,94–1,06). O corpo atual tem luz de contorno verde e o da meta, ciano.

**Músculos modelados (v0.5):** peitoral em placa inclinada com inserção no ombro, deltoide em três cabeças (anterior, lateral, posterior), trapézio, esternocleidomastoideo, serrátil anterior, abdômen em três fileiras de gomos com linha alba, oblíquos, linhas do "V" (ligamento inguinal), dorsais, escápula, infraespinhal e redondo maior (o desenho das costas abaixo do ombro), eretores da coluna, glúteo máximo e médio, bíceps, braquial, tríceps (cabeças longa e lateral), braquiorradial, flexores e extensores do antebraço, mão com quatro dedos e polegar, quadríceps (vasto lateral, reto femoral e vasto medial em gota), adutores, posteriores da coxa, patela, tibial anterior, sóleo, gastrocnêmio em duas cabeças, calcanhar e dedos do pé. A definição (`def`) cresce com o músculo, cai com a gordura e é mais suave na mulher. Na v0.5, a definição também deixa a união entre músculos mais dura (até 35% menos suave), o que marca a separação entre eles; o peitoral fica fora dessa regra para não virar uma bola.

**Rosto:** estilo manequim esculpido (testa, órbitas rasas, maçãs, nariz, lábios discretos, queixo, orelhas), sem globo ocular. Olhos detalhados viravam uma máscara no tamanho em que o corpo aparece no app.

### Como girar

- **Arrastar** com o mouse ou o dedo (horizontal). Ao soltar, o giro continua com inércia. Na vertical a página rola normalmente (`touch-action: pan-y`).
- Botões **Frente**, **Lado** e **Costas** levam o corpo até a vista com animação.
- Botão de **giro automático** (ligado ao abrir; desligado se o sistema pede menos movimento).
- **Setas do teclado** giram 22,5° quando o corpo está em foco.
- O corpo atual e o da meta **giram juntos**, para comparar do mesmo ângulo.
- Na plataforma, as marcas e o ponto colorido giram com o corpo e indicam para onde ele está virado.

### Como é feito

- **Sem biblioteca 3D.** O corpo é um campo de distância (SDF) desenhado por *raymarching* num shader WebGL2 (`src/lib/shaderCorpo.ts`). Isso deixa a pele contínua e orgânica e custa ~29 kB no pacote (11 kB comprimidos), contra ~150 kB comprimidos do three.js. O motor com a anatomia e o shader ocupa ~22 kB (8,5 kB comprimidos).
- `src/lib/anatomia.ts` monta o corpo com **56 elipsoides e 17 cones arredondados** num esqueleto de 1,75 m, organizados em **10 grupos** (tronco superior, tronco inferior, cabeça, cabelo, braço, antebraço, mão, coxa, perna, pé). Dentro do grupo as partes se fundem com união suave (`smin`); depois os grupos se fundem entre si, com suavidade que cresce com a gordura. Gomos do abdômen, serrátil, linhas do "V", sulco da coluna, eretores e umbigo são deslocamentos pequenos na superfície (`relevo` no shader).
- **O código GLSL dos grupos é gerado** a partir da lista `GRUPOS` em `anatomia.ts` (`glslGrupos` e `glslFuncoes`). Para criar um músculo: some o nome em `NOMES_E` ou `NOMES_C`, ponha no grupo e defina a medida em `anatomia()`. Não há índice para manter igual à mão.
- Os parâmetros (centro, raios, rotação e suavidade de cada primitiva, mais a cápsula de cada grupo) vão para o shader num **bloco de uniforms** (UBO, `std140`), calculado uma vez em TypeScript para cada combinação de sexo, gordura e músculo. O bloco evita o limite de vetores de uniform comuns em celulares.
- **Espelho suave:** as partes pares são descritas só do lado esquerdo e o shader espelha com `sqrt(x² + ε²)` no lugar de `|x|`, o que tira o vinco no meio do rosto, do peito e do top.
- **Volumes envolventes:** cada grupo tem uma cápsula; longe dela o shader devolve a distância até a cápsula, sem calcular as partes. Na faixa final da margem o valor passa aos poucos para a distância da cápsula, para o campo não saltar (um salto ali aparecia como pontos claros nas junções, como coxa e quadril em corpos com mais gordura). A margem cresce com a suavidade da união.
- Luz de estúdio: luz principal com sombra suave, preenchimento azulado, contorno na cor de destaque, oclusão de ambiente, mapeamento de tons ACES e antisserrilhado pela distância mínima ao raio. A sombra no chão é calculada pelo próprio corpo.
- **Sulcos e volumes (v0.5):** o shader mede a curvatura da superfície com quatro amostras do campo em tetraedro (as mesmas usadas para a normal). Onde a superfície afunda (entre deltoide e peitoral, entre as cabeças do quadríceps, nos gomos do abdômen) a pele escurece; onde ela sobe, ganha um pouco de luz. Isso desenha os músculos sem precisar de textura. No tecido das roupas o efeito é mais fraco.
- **Pele (v0.5):** iluminação envolvente (*wrap lighting*), uma aproximação barata da luz que atravessa a pele, com um leve tom quente na borda da sombra. Itens dourados usam reflexo metálico na cor do item.
- **Itens (v0.5):** regata, shorts, cinturão, munhequeiras, faixa de cabeça e tênis são pintados pelo shader sobre o corpo, a partir de um bloco de 9 vetores (`blocoRoupa` em `src/lib/itens.ts`). A posição do punho e da cabeça vem de `anatomia().marcas`. Na galeria, `?itens=regata_centuriao,cinturao_ferro` veste os itens. Ver [10](10-social-e-nuvem.md).
- **Desempenho:** um único contexto WebGL fora da tela (`src/lib/motor3d.ts`) desenha todos os corpos e cada visualizador copia a imagem para seu canvas, então o shader compila uma vez só. O corpo só é redesenhado quando gira ou muda; para fora da tela (IntersectionObserver) ou com a aba oculta. Volumes envolventes por grupo (cabeça, tronco, braço, perna) evitam calcular partes longe do raio. Se o aparelho não acompanha, a resolução cai enquanto o corpo gira e volta ao parar.
- **Sem WebGL2**, ou se o contexto for perdido, o app mostra o personagem 2D (abaixo).
- Para ver todas as variações lado a lado: `npm run dev` e abra `http://localhost:5173/dev/galeria.html` (aceita `?yaw=1.57`, `?so=Mulher` e o tamanho de cada corpo com `?w=600&h=840`).

## Personagem 2D (v0.6)

![Personagem 2D de frente e de lado](img/personagem-2d.jpg)

![Personagem 2D com itens](img/personagem-2d-itens.jpg)

Ilustração em vetor, **de frente e de lado**, com os mesmos controles de gordura, músculo, sexo e altura do 3D e os mesmos itens das conquistas. O botão **3D / 2D** fica junto dos controles do corpo (Perfil, Conquistas, comparador de amigos) e a escolha é salva no perfil (`estiloCorpo`). Sem WebGL2, o app usa o 2D direto.

- **Estilo:** formas chapadas sem contorno, como pede a skill *illustration-flat* (MengTo/skills). O volume vem de uma meia-lua de sombra do lado direito e de luz do lado esquerdo de cada forma (a forma, deslocada, vira máscara de si mesma). Músculos e dobras são linhas finas na cor da sombra da pele, com opacidade que cresce com a definição. A única cor de destaque é o contorno verde (agora) ou ciano (meta), como no 3D; itens lendários somam um brilho dourado.
- **Medidas:** contornos em centímetros de um corpo de 175 cm (~7,8 cabeças), escritos como pontos que dependem de gordura, músculo e sexo e ligados por curvas Catmull-Rom (`src/lib/figura2d.ts`). Na frente: pescoço, trapézio, ombro, axila, dorsais (V), costelas, cintura, crista ilíaca, quadril, coxa, joelho, panturrilha, tornozelo e pé, com espaço entre as pernas. De lado: perfil do rosto, peitoral ou seio, barriga, púbis, coxa, joelho, canela, pé, calcanhar, panturrilha, posteriores, glúteo, lombar, escápula e nuca. Os braços são montados ao longo do eixo ombro, cotovelo, punho e dedos, com a largura de cada músculo em cada ponto.
- **Gordura** alarga cintura, quadril e coxas, cria a barriga de lado, a dobra abaixo do umbigo, os flancos e a papada. **Músculo** alarga ombros, dorsais, braços e coxas, projeta peitoral, glúteo e panturrilha e deixa as linhas mais fortes.
- **Escala:** a caixa de cada vista é fixa (72 × 184 cm na frente, 50 × 184 de lado), então um corpo mais largo aparece mais largo, e não menor.
- Para ver todas as variações: `npm run dev` e abra `/dev/figura.html` (aceita `?so=Mulher`, `?itens=regata_centuriao,cinturao_ferro`, `?vista=lado` e `?h=600`).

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
