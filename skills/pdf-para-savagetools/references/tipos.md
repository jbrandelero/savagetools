# Entradas, tipo por tipo

Os exemplos são inventados. Só `type` e `name` são obrigatórios no esquema, mas uma entrada útil tem também `summary`, `description`, `page` e, quando houver números, `fields`.

## O que vale para todas

| Campo | Regra |
|---|---|
| `type` | `edge`, `hindrance`, `power`, `skill`, `gear`, `weapon`, `armor`, `vehicle`, `ancestry`, `rule`, `setting-rule`, `bestiary` |
| `name` | Texto ou `{ "pt-BR": …, "en": … }` |
| `key` | `tipo:nome-em-ingles`, sempre em inglês. `montar.py` cria a partir do nome em inglês; em livro só em português, escreva a `key` |
| `category`, `subcategory`, `path` | Lugar na árvore; ver [cenario.md](cenario.md) |
| `summary` | Uma frase: o efeito, com o número principal. Aparece nas cartas e listas |
| `description` | A regra completa, com texto seu. Quebre linha com `\n` |
| `page` | Página impressa |
| `tags` | Detalhes para busca e seletores. Em minúsculas, sem espaço |
| `autolink: false` | Para nomes comuns ("Luz", "Medo") não virarem link em todo texto |

Em textos, `NOME: explicação` no começo da linha vira item destacado, e `· ` vira lista.
Nome de outra entrada citado no texto vira link sozinho; escreva-o igual ao `name`.

## Vantagem (`edge`)
```json
{ "type": "edge", "key": "edge:lamplighter", "name": { "pt-BR": "Acendedor", "en": "Lamplighter" },
  "category": "professional", "rank": "seasoned",
  "requirements": "Experiente, Consertar d6+",
  "summary": "Ignora 2 pontos de penalidade de iluminação.",
  "description": "O personagem ignora até 2 pontos de penalidade de iluminação enquanto leva uma lanterna acesa.",
  "page": 41,
  "fields": { "req": [{ "rank": "seasoned" }, { "trait": ["Consertar"], "die": 6 }] } }
```
Categorias prontas: `background`, `combat`, `leadership`, `power`, `professional`, `social`, `weird`, `legendary`, `arcane-background`. Requisitos e efeitos: [efeitos.md](efeitos.md).

## Complicação (`hindrance`)
`category` diz a gravidade: `minor`, `major` ou `minor/major`. Na mista, descreva as duas versões e, nos efeitos, use `[valor da Menor, valor da Maior]`.

## Poder (`power`)
```json
{ "type": "power", "key": "power:glass-rain", "name": { "pt-BR": "Chuva de Vidro", "en": "Glass Rain" },
  "rank": "novice", "summary": "Estilhaços ferem uma área.",
  "description": "Quem estiver no Modelo Médio sofre 2d6 de dano.\n\nModificadores\nFORTE (+2): O dano sobe para 3d6.\nSELETIVO (+1): Poupa os aliados.",
  "page": 88,
  "fields": { "pp": "2", "range": "Astúcia", "duration": "Instantâneo" } }
```
O Construtor de Poderes lê os modificadores **do texto**: uma linha `Modificadores` e, abaixo, `NOME (+custo): efeito`, um por linha. O custo pode ser `+1/+2`. Em livro só em inglês, ponha também a versão em português para o Construtor os achar.
Modificadores que servem a qualquer poder são entradas próprias: `type: "power"`, `category: "modifier"`, `fields.cost`.
Opcionais: `source` (ver `powerSources`), `alignment`, `damage`, `base` (chave do poder que empresta os modificadores), `upgrades`.

## Perícia (`skill`)
`fields.attribute`: `{ "pt-BR": "Agilidade", "en": "Agility" }`.

## Arma (`weapon`)
```json
{ "type": "weapon", "key": "weapon:reed-spear", "name": { "pt-BR": "Lança de Junco", "en": "Reed Spear" },
  "category": "melee", "page": 52,
  "fields": { "damage": "For+d6", "ap": "1", "minStr": "d6", "weight": "3", "cost": "100", "notes": "Alcance 1, duas mãos" } }
```
À distância: some `range` (`"12/24/48"`), `rof`, `shots`. Todos são texto. A ficha lê de `notes` coisas como `Aparar +1` e `Alcance 1`.
Categorias: `melee`, `ranged`, `firearm`, `special`, `vehicle-weapon`, `ship-weapon`. Subcategorias: `medieval`, `modern`, `futuristic`, `pistols`, `rifles`, `shotguns`, `smgs`, `machine-guns`, `lasers`, `grenades`, `launchers`…

Arma com dois modos (corpo a corpo e arremesso): uma entrada, com o segundo modo em `notes`. Se os números mudam muito, duas entradas.

**Propriedades** que o livro nomeia viram regras (`category: "gear-rules"`, `subcategory: "weapon-properties"`, `autolink: false`), e a arma as cita em `notes`. Assim elas aparecem na página de termos da ficha exportada.

## Armadura (`armor`)
`fields`: `armor` (`"+2"`), `minStr`, `weight`, `cost`, `notes`; escudo usa `category: "shield"`, `parry`, `cover`. Escreva no nome ou em `notes` o que ela cobre: `(tronco, braços)`.

## Equipamento (`gear`)
`fields`: `cost`, `weight`, `notes`, `charges` (usos: `3` ou `{ "max": 3, "per": "day" }`), `effects`.
**Veículo**: `category: "vehicles"`, `subcategory` `ground`/`air`/`watercraft`/`spaceship`, com `size`, `handling`, `topSpeed`, `toughness` (`"14 (4)"`), `crew` (`"1+5"`), `cost`, `wounds`, `notes`.

## Ancestralidade (`ancestry`)
Na descrição, uma linha por habilidade: `NOME: efeito`. Em `fields.traits`, a mesma lista em dados:
```json
"traits": [{ "code": "tough-hide", "value": 1, "name": { "pt-BR": "COURO GROSSO", "en": "TOUGH HIDE" },
  "effects": [{ "stat": "toughness", "add": 1 }] }]
```
`value` é o custo da habilidade; use o do livro, e omita se ele não disser. `choose: ["Perceber", "Furtividade"]` com `die: 6` abre um menu de perícias.

## Regra (`rule`, `setting-rule`)
Categorias úteis: `core`, `combat`, `situational`, `character-creation`, `setting`, `gm`, `powers`, `gear-rules`, `hazard`, `tools`.
Uma regra por assunto que alguém procuraria pelo nome. Um capítulo inteiro em uma entrada não serve para consulta; uma por parágrafo também não.
Tabela de rolagem: uma linha por resultado, `1-4: …`.

## Criatura e personagem (`bestiary`)
```json
{ "type": "bestiary", "key": "bestiary:reed-stalker", "name": { "pt-BR": "Espreitador do Junco", "en": "Reed Stalker" },
  "category": "beasts", "summary": "Predador que caça na água rasa.", "page": 120,
  "description": "Ataca quem anda sozinho e foge ao ser ferido.",
  "fields": { "wildCard": false,
    "attributes": "Agilidade d8, Astúcia d6 (A), Espírito d6, Força d10, Vigor d8",
    "skills": "Atletismo d8, Furtividade d10, Lutar d8, Perceber d8",
    "pace": "6", "parry": "6", "toughness": "8 (1)",
    "specialAbilities": "Armadura +1: Couro molhado.\nMordida: For+d6.\nTamanho +1: Pesa como um cavalo." } }
```
- `(A)` marca Astúcia de animal. Copie as perícias que o livro traz, sem completar por conta própria.
- `specialAbilities`: uma por linha, `Nome: efeito`. Equipamento e poderes entram aí também, com PP.
- `danger` (1 a 6) só se o livro der um nível parecido.
- Categorias: `beasts`, `humanoids`, `monsters`, `undead`, `elementals`, `robots`, `plants`, `spirits`, `crowds`, `ready-characters`.

**Personagem pronto** vira ficha com um clique se tiver `category: "ready-characters"` e, em `fields`, `ancestry`, `edges`, `hindrances` (chaves) e `assembly.equipment: [{ "key": "weapon:…", "qty": 1 }]`.
