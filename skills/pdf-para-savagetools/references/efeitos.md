# Requisitos, efeitos e escolhas

A ficha só muda pelo que está em dados. O texto explica; `fields` faz.

## Requisitos: `fields.req`
Todas as condições da lista precisam valer.

| Forma | Significado |
|---|---|
| `{ "rank": "veteran" }` | Estágio: `novice`, `seasoned`, `veteran`, `heroic`, `legendary` |
| `{ "trait": ["Lutar", "Atirar"], "die": 8 }` | Qualquer uma dessas características em d8 ou mais |
| `{ "edge": ["edge:block"] }` | Qualquer uma dessas Vantagens |
| `{ "hindrance": […] }`, `{ "power": […] }`, `{ "ancestry": […] }` | O mesmo, com Complicação, poder, ancestralidade |
| `{ "any": [ …condições… ] }` | Basta uma |
| `{ "text": "…" }` | A mesa confere |

`trait` usa o nome da perícia ou do atributo; "perícia arcana" vale para qualquer uma. Escreva também `requirements` como texto. Sem `req`, o app tenta ler o texto ("Veterano, Bloquear, Lutar d8+").

## Efeitos: `fields.effects`
```json
"effects": [
  { "stat": "parry", "add": 1 },
  { "stat": "roll", "trait": "Perceber", "add": 2 },
  { "stat": "roll", "trait": "Espírito", "add": 2, "when": "situation", "text": "em Testes de Medo" }
]
```
`add` soma, `times` multiplica, `set` troca.

| `stat` | Muda |
|---|---|
| `parry`, `toughness`, `armor`, `naturalArmor`, `size`, `pace`, `running`, `fly` | Valores derivados |
| `roll` + `trait` | Bônus na rolagem |
| `attribute`, `skill` + `trait` | Tipos de dado a mais |
| `start` + `trait` + `set: "d6"` | Dado inicial |
| `natural` + `set: "d6"` | Arma natural |
| `wounds`, `ignoreWounds`, `bennies`, `pp` | Limite de Ferimentos, penalidade ignorada, Benes, PP |
| `load`, `minStr` | Força a mais para carga ou Força Mínima |
| `edges`, `attributePoints`, `skillPoints` | Pontos de criação |
| `attack`, `damage`, `ap`, `range`, `reach`, `shots`, `rof`, `raiseDie`, `raiseDamage` | Armas |
| `property` + `grant` / `remove` | Dá ou tira uma propriedade, pela chave da regra |
| `any-roll`, `powerRoll`, `powerDamage`, `targetResist` | Só com `when: "situation"` |

### Sempre ou às vezes?
É o erro mais comum. Pergunte: *isto vale o tempo todo?*
- **Sempre** ("Aparar +1") → efeito simples.
- **Às vezes** ("+2 contra mortos-vivos", "ao correr", "à noite") → `"when": "situation"` e um `text` curto que complete a frase. O jogador marca quando for verdade.
- **Sem armadura** → `"when": "unarmored"`.
- **Não é número** (rerrolar, ação nova, imunidade) → só texto. Não force um efeito.

Não ponha o mesmo bônus em `notes` e em `effects`: conta duas vezes.

## Escolhas: `optionList`
"Escolha uma perícia", "escolha um voto", "escolha uma manobra":
```json
{ "type": "rule", "key": "rule:choice-guild", "name": "Guildas", "category": "character-creation",
  "description": "Cada guilda ensina um ofício.",
  "fields": { "options": [
    { "key": "smiths", "name": "Ferreiros", "text": "Soma +1 em Consertar.",
      "effects": [{ "stat": "roll", "trait": "Consertar", "add": 1 }] } ] } }
```
A Vantagem, a ancestralidade ou a regra aponta com `"optionList": "rule:choice-guild"`.
