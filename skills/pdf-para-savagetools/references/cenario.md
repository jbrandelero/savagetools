# O que é do livro inteiro

## `livro.json`
```json
{
  "id": "nome-do-livro", "title": "Título do Livro", "abbrev": "TDL",
  "languages": ["pt-BR"], "category": "compendium",
  "version": "1ª edição", "publisher": "Editora", "requires": ["swade-core"],
  "branch": ["nome-do-livro"],
  "categories": { "nome-do-livro": { "name": { "pt-BR": "Nome Curto" }, "order": 1 } }
}
```
`id` não muda depois de importado: é por ele que o app atualiza o livro. `requires` lista os `id` dos livros que as chaves citadas usam. `publisher` credita a editora de verdade. Não ponha a capa do livro; sem `cover` o app desenha uma.

## Árvore de categorias
Vira os submenus, os botões acima da lista e os grupos dentro dela.

1. `branch` (livro): os primeiros passos de tudo o que é do livro. Use em cenários; um compêndio de regras gerais costuma ficar sem.
2. `category` e `subcategory` (entrada) vêm depois do `branch`.
3. `path` (entrada): o lugar exato, no lugar dos anteriores. Escreva o caminho inteiro.
4. `categories` (livro): nome e ordem de cada passo. Os prontos estão em `assets/categorias.json`; prefira-os.

Divida quando uma lista passar de 60 entradas. Não crie passo com uma ou duas entradas só. Agrupe por como a pessoa **procura** (tipo de arma), e não por capítulo.
`category` continua valendo para as regras (gravidade de Complicação, `modifier` de poder), mesmo com `path`.

## `rules`: o que o cenário tem de próprio
Ponha em `livro.json`. Use só o que o livro pede.

**Contador** de mesa (Corrupção, Sanidade, Fama):
```json
"trackers": [{ "id": "fracture", "name": "Fissura", "min": 0, "max": 5, "rule": "rule:fracture",
  "when": [{ "prefix": "arcane-background" }] }]
```
Sem `when`, vale para todos.

**Fontes de poder** com perícia própria (os poderes levam `fields.source`):
```json
"powerSources": [{ "id": "glass", "name": "Vidromancia", "skill": "skill:glassmancy" }]
```

**Peças que entram em itens** (miras, runas):
```json
"fittings": [{ "id": "scope", "name": "Miras", "part": { "tag": "mira" }, "hosts": [{ "type": "weapon", "tag": "arma-de-fogo" }] }]
```

**Montagem** de veículos, naves, robôs ou bases: base com pontos, peças que os gastam.
```json
"builds": [{ "id": "boat", "name": "Barcos",
  "base": { "name": "Casco", "match": { "prefix": "boat-hull" } },
  "parts": [{ "id": "mod", "name": "Peças", "match": { "prefix": "boat-mod" }, "price": { "field": "cost" } }],
  "limits": [{ "id": "points", "name": "Pontos", "total": "points", "uses": "points", "parts": ["mod"] }],
  "stats": ["size", "handling", "topSpeed", "toughness", "crew"] }]
```
A base traz os números e `points` (total); cada peça traz `points` (gasto) e `effects`.

**Graus** de qualidade: `grades.scale: [{ id, name, value, price }]`; no efeito, `"G"` vale o grau.

**Eras**: `fields.era: ["A"]` nas entradas, e uma regra com `fields.eras: [{ code, name }]`.

**Seletores** (`match`, `part`, `hosts`, `when`) escolhem por `prefix` da chave, `key`, `type`, `category` e `tag`; tudo o que estiver escrito precisa bater. Um modelo com todos os recursos é o Livro Exemplo do app (`public/data/books/swade-example.json`).
