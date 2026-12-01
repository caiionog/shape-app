# 7. Dados

Os três arquivos ficam em `dados/` (pasta do projeto) e são copiados para `src/data/` por `scripts/sync-data.mjs`.

## `alimentos_precos_br.json` (v1.1.0, 120 itens)

```jsonc
{
  "id": "peito_frango_file", "nome": "Filé de peito de frango",
  "categoria": "proteina_animal", "subcategoria": "aves",
  "qualidade": "limpo",                       // limpo | moderado | sujo
  "permitido_em": ["cutting", "manutencao", "bulking_limpo", "bulking_sujo"],
  "preco": { "brl_por_kg": 22.0, "faixa_brl_por_kg": { "min": 17, "max": 30 }, "fonte": "...", "confianca": "media" },
  "fator_aproveitamento": 1.0,
  "macros_por_100g": { "estado": "cru", "kcal": 119, "proteina_g": 21.5, "carboidrato_g": 0, "gordura_g": 3.0, "fibra_g": 0, "fonte": "TACO" },
  "custos_derivados": { "brl_por_kg_comestivel": 22.0, "brl_por_100g_proteina": 10.23, "brl_por_1000_kcal": 18.49 }
}
```

Categorias: proteína animal, proteína vegetal, laticínios, carboidratos, frutas, vegetais, gorduras, suplementos, ultraprocessados. Macros: TACO 4ª ed., USDA ou média de rótulos. Preços: Procon-SP/DIEESE (out/2026) e estimativas de varejo.

## `exercicios.json` (130 exercícios, 12 grupos)

```jsonc
{
  "grupos_musculares": [{ "id": "peito", "nome": "Peito", "regiao": "superior",
    "series_semanais": { "minimo": 8, "alvo_min": 12, "alvo_max": 20, "maximo_recuperavel": 22 },
    "frequencia_semanal_recomendada": 2 }],
  "exercicios": [{ "id": "supino_reto_barra", "nome": "Supino reto com barra",
    "musculos_primarios": ["peito"], "musculos_secundarios": ["triceps", "ombros"],
    "equipamento": "barra", "tipo": "composto", "credito_series": { "peito": 1, "triceps": 0.5, "ombros": 0.5 } }]
}
```

Grupos: peito, costas, ombros, bíceps, tríceps, antebraço, trapézio, quadríceps, posteriores, glúteos, panturrilhas, abdômen.

## `cardios.json` (71 atividades)

```jsonc
{ "id": "jiu_jitsu", "nome": "Jiu-jitsu", "met": 10.3, "categoria": "luta",
  "intensidade": "vigorosa", "codigo_compendium": "15430", "grupos_afetados": [] }
```

Categorias: caminhada, escada, corrida, ciclismo, aparelhos, condicionamento, dança e aulas, mobilidade, esportes (futebol, futsal, vôlei, basquete, tênis, beach tennis…), natação e lutas (jiu-jitsu, muay thai, MMA, judô, boxe…). Fonte: Compendium of Physical Activities 2011.
