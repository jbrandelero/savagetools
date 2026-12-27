# SavageTools

Um compêndio de consulta no estilo 5etools para **Savage Worlds Adventure
Edition (SWADE)** — multi-livro, bilíngue, offline-first e 100 % client-side.

_A reference compendium in the style of 5etools for **Savage Worlds Adventure
Edition (SWADE)** — multi-book, bilingual, offline-first and 100 % client-side._

---

# 🇧🇷 Português

## ⚠️ Isenção de responsabilidade

**Leia antes de usar.** O mesmo aviso aparece na página inicial e na página de
Livros do aplicativo.

Este é um aplicativo de consulta **não oficial, feito por fãs**, sem qualquer
afiliação, patrocínio ou endosso da Pinnacle Entertainment Group, de qualquer
editora licenciada ou de qualquer detentor de direitos. Savage Worlds, Savage
Worlds Edição Aventura (SWADE) e todos os nomes, logotipos e marcas
relacionados são marcas registradas de seus respectivos donos.

Este aplicativo **não hospeda, não distribui e não fornece nenhum conteúdo de
jogo próprio**. Cada livro fica exclusivamente no seu próprio navegador
(armazenamento local) e é carregado por você. Você é o único responsável por
garantir que possui os direitos sobre qualquer conteúdo que adicionar e pela
forma como o utiliza.

As regras, vantagens, poderes e demais textos dos livros de Savage Worlds são
protegidos por direitos autorais da Pinnacle Entertainment Group e das editoras
licenciadas. Por isso o aplicativo é apenas o **leitor**: nenhum texto oficial
acompanha uma instalação pública. Use a aba **Livros** para enviar o seu próprio
conteúdo (em JSON) ou criar material homebrew. Nada é enviado para servidor
algum — não existe backend, conta de usuário ou telemetria.

## Funcionalidades

### Biblioteca e livros

- **Multi-livro**: vários livros ativos ao mesmo tempo alimentam uma única
  consulta unificada.
- **Ligar/desligar livros** com um clique — na página inicial (pelas capas) ou
  na página de Livros.
- **Tudo no navegador (IndexedDB)**: os livros vivem só no seu dispositivo;
  nenhum dado sai dele.
- **Enviar livro (JSON)** — vários arquivos de uma vez, com validação e
  mensagens de erro claras.
- **Criar livro homebrew** direto na interface (título, sigla, idiomas).
- **Editar livros existentes**: ao editar um livro pré-carregado ele é
  "adotado" como livro do usuário e nunca mais é sobrescrito por atualizações.
- **Baixar/exportar** qualquer livro como JSON.
- **Remover livro** da biblioteca do navegador.
- **Capas embutidas**: cada livro carrega a capa como data URI base64 dentro do
  próprio JSON; livros sem capa recebem uma capa determinística gerada na hora.
- **Selo de idiomas** e **categoria** (Core / Compêndio / Homebrew / Exemplo) em
  cada livro.
- **Livro de exemplo** incluído como demonstração — ele some automaticamente
  assim que qualquer livro de verdade é adicionado.
- **Re-seed versionado**: quando os dados incluídos mudam, os livros de origem
  "seed" são atualizados sem tocar nos livros enviados por você.

### Consulta e navegação

- **10 tipos navegáveis**: Vantagens, Complicações, Poderes, Perícias,
  Equipamentos, Armas, Armaduras, Raças, Regras e Bestiário (Veículos entram em
  Equipamentos e Regras de Cenário em Regras).
- **Página inicial** com estante de capas, contagem por tipo e atalhos de
  navegação em duas linhas de cinco itens.
- **Visão dividida (split view)**: tabela à esquerda, ficha completa à direita.
- **Tabelas com colunas por tipo** (dano, PA, CDT, alcance, PP, duração,
  Resistência, Aparar…), ordenáveis por qualquer coluna.
- **Menu superior agrupado** ao estilo 5etools: Personagem, Poderes, Regras,
  Equipamento, Bestiário — com dropdowns.
- **Menu móvel** (hambúrguer) com toda a navegação em grade.
- **Omnisearch difuso** (Fuse.js) com atalho **Ctrl+K**, navegação por teclado
  e resultados ponderados (nome > tags > resumo > descrição).
- **Filtros facetados tri-estado** ao estilo 5etools: cada faceta (fonte, grau,
  categoria) cicla entre ignorar → exigir (azul) → excluir (vermelho), mais um
  campo de busca textual dentro da lista.
- **Autolink de termos**: qualquer nome de item reconhecido no texto vira link
  automaticamente, sem nenhuma marcação no JSON. O link prefere o mesmo livro,
  depois um livro Core — e nunca aponta para outro livro qualquer.
- **Prévia ao passar o mouse** no termo autolinkado, com selo da fonte.
- **Ignorar autolink**: termos que gerarem falso positivo podem ser silenciados
  individualmente e a escolha fica salva.
- **URLs compartilháveis** (hash router): tipo, filtro de categoria e item
  selecionado vivem na URL.

### Variações entre livros

- Itens que representam o **mesmo objeto de jogo** em livros diferentes são
  agrupados por uma chave canônica.
- **Seletor de variação** na ficha para escolher qual versão exibir; a escolha é
  lembrada por objeto.
- A tabela sinaliza quantas versões existem e permite **expandir a linha** para
  ver e escolher cada variação.

### Poderes

- **Construtor de Poderes**: escolha um poder e combine modificadores para ver o
  **custo total em PP** em tempo real.
- **Modificadores do próprio poder** extraídos automaticamente do texto da
  descrição (o bloco "Modificadores" é interpretado e listado).
- **Modificadores gerais** (categoria `modifier`) com página própria no menu.
- **Custos de múltiplos valores** (`+1/+2/+4`) com escolha do valor desejado.
- **Modificadores personalizados** (homebrew) por poder, com nome, PP e
  descrição.
- **Salvar combinações** nos Favoritos e reabrir/atualizar depois.

### Favoritos

- **Favoritar qualquer item** pela estrela ☆ na ficha.
- Página de **Favoritos** agrupada por tipo, com as combinações de poder salvas.
- Favoritos de livros desativados continuam listados, marcados como
  indisponíveis.

### Personagens

- **Ficha completa de SWADE**: atributos, perícias, vantagens, complicações,
  ancestralidade, poderes, armas, armaduras, equipamento, progressos e retrato.
- **Vários personagens** no mesmo navegador, com duplicar, exportar e importar
  em JSON.
- **Pontos de criação ajustáveis**: 5 de atributo e 12 de perícia por padrão.
- **Livros por personagem**: na criação você marca de quais livros a ficha pode
  tirar conteúdo.
- **Com ou sem rolagens**: desligue a opção e o modo de jogo só informa e controla
  (ferimentos, fadiga, estados, Benes, PP, munição), para quem usa dados de verdade.
- **Regras opcionais**: controle de munição e controle de peso, ligados ou
  desligados por personagem.
- **Cálculo automático** de Aparar, Resistência, Movimentação, carga, estágio e
  pontos de criação.
- **Modo de jogo**: rolagens com ases e Dado Selvagem já com as penalidades,
  ferimentos, fadiga, estados, Benes, Pontos de Poder, munição, dano sofrido e
  absorção. Troca rápida entre personagens. Ocupa a tela toda, sem o menu do
  site, e é feito para tablet: botões grandes e tela cheia (F11 ou botão).
- **Consulta rápida** no modo de jogo: perícias, vantagens, armas, poderes e itens são
  cartas com ícone, números e resumo; um toque puxa a carta com o texto completo. A
  busca acha o que está na ficha (já com os botões de rolar) e as regras dos
  livros. Os estados ativos aparecem explicados no topo.
- **Livro de magias** no modo de jogo: escolha o poder, marque os modificadores,
  leia tudo descrito, conjure e favorite predefinições (as mesmas combinações do
  Construtor de Poderes), cada uma com o nome que você quiser.
- **Poderes com a sua cara**: nome personalizado e manifestação de cada poder,
  definidos na ficha.
- **Requisitos conferidos**: vantagens com `fields.req` ficam travadas até o
  personagem cumprir as condições (dá para ignorar).
- **Modificações de item**: instale peças em armas, armaduras e equipamento. A
  ficha confere espaços e grau, e soma ao jogo os efeitos fixos (ataque, dano,
  PA, distância, tiros, Aparar, Armadura, atributos). Efeitos que dependem da
  situação aparecem como texto ao lado do item.
- **Itens "conforme a base"** (chassis e armas genéricas) perguntam qual é o item
  de base.
- **Raça, arquétipo e antecedente** aplicam seus traços na ficha, e as listas de
  opções (manobras, votos, sub-raças) viram menus na Vantagem.
- **Personagens prontos** do bestiário viram ficha com um clique.
- **Filtro por era** nos livros que usam `fields.era`, e **eras da campanha** na ficha: as
  listas só mostram o que existe em alguma das marcadas.
- **Efeitos de situação** no modo de jogo: o que só vale às vezes ("contra alvos
  Feridos") aparece junto das rolagens, para marcar quando for verdade.
- **Contadores do cenário** (`rules.trackers`), como Corrupção, e **cargas** de itens.

### Montador

- **Naves, veículos ou o que o cenário tiver**: o livro declara a base, as peças e
  os limites (`rules.builds`), e o app confere tudo, calcula o preço e mostra os
  números com o efeito das peças. Dá para partir de uma base vazia ou de um
  modelo pronto. Cada montador ganha um link em Equipamento quando o livro dele
  está ativo.

### Skins

- **Clássica, Medieval, Sci-fi e Star Wars**, cada uma em versão clara e escura.
- **CSS personalizado** por skin, aplicado enquanto você digita: basta mudar
  variáveis (`:root { --st-accent: teal; }`) ou as classes `.st-*` listadas na
  página Skins.
- **Skins próprias**: crie, renomeie, exporte e importe como `.css`. Importe só
  arquivos em que confia: CSS pode carregar imagens de outros sites.
- **Modo seguro**: abra `#/skins?safe` se o seu CSS esconder a interface.

### Idiomas

- **Idioma da interface**: Português (pt-BR) e Inglês (en).
- **Idioma do conteúdo**: independente da interface; as opções vêm dos idiomas
  que os livros ativos declaram.
- **Fallback gracioso**: correspondência exata → idioma base → primeiro idioma
  disponível.
- **Um livro carrega vários idiomas**: qualquer campo de texto (`name`,
  `summary`, `description`, `requirements`) pode ser um texto simples ou um mapa
  `{ "pt-BR": …, "en": … }`.

### Edição de conteúdo

- **Editor de itens** embutido: criar, editar e excluir entradas em qualquer
  livro do usuário.
- **Campos por tipo**: o formulário mostra os campos certos para arma,
  armadura, equipamento, poder, perícia e criatura.
- **Chave canônica automática** (derivada do tipo + nome em inglês), com opção
  de definir manualmente para casar variações entre edições traduzidas.
- **Notificações (toasts)** ao salvar.

### Aplicativo

- **PWA instalável** (manifest + service worker) com botão "Instalar app".
- **Tema claro/escuro** com alternância no topo, persistido.
- **Layout de altura fixa** com rolagem só na área de conteúdo — e a barra de
  rolagem só aparece quando é realmente necessária.
- **Preferências persistidas** (livros ativos, favoritos, variações, tema,
  idiomas, combinações, links ignorados) via `localStorage`.
- **Zero backend**: build estático, sem conta, sem servidor, sem telemetria.

## Como rodar

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # typecheck + build de produção
npm run typecheck      # só a checagem de tipos
npm run validate:books # valida todos os JSONs de livro contra o schema
npm run validate:books -- ../meus-livros   # o mesmo, para uma pasta ou arquivo seu
```

## Formato do livro

```jsonc
{
  "id": "meu-livro",
  "title": "Meu Livro",
  "abbrev": "ML",
  "languages": ["pt-BR", "en"],
  "category": "homebrew",              // core | compendium | homebrew | example
  "cover": "data:image/jpeg;base64,…", // opcional — uma capa é gerada se faltar
  "entries": [ /* ... */ ]
}
```

### Formato da entrada

```jsonc
{
  "id": "edge.alerta",
  "key": "edge:alertness",        // chave canônica de deduplicação (sempre em inglês)
  "type": "edge",                 // edge | hindrance | power | skill | gear |
                                  // weapon | armor | vehicle | ancestry |
                                  // rule | setting-rule | bestiary
  "name": { "pt-BR": "Alerta", "en": "Alertness" },
  "category": "background",
  "rank": "novice",               // novice | seasoned | veteran | heroic | legendary
  "requirements": "…",
  "summary": "…",
  "description": "…",
  "page": 40,
  "tags": [],
  "fields": {}                    // dados por tipo (pp, damage, range, …)
}
```

Campos opcionais que o app entende em `fields`:

| Campo | Onde | O que faz |
|---|---|---|
| `req` | vantagem | Condições estruturadas: `rank`, `edge`, `trait` + `die`, `power`, `any`, `text` |
| `source`, `alignment`, `base`, `upgrades` | poder | Perícia arcana, alinhamento, poder que empresta os modificadores, versões superiores |
| `traits` | ancestralidade | `[{code, value, name}]`; vão para a ficha |
| `grades`, `slots` | equipamento | Graus do item; o app pergunta qual e calcula o preço |
| `effects` | item, modificação, peça | Efeitos fixos, somados sozinhos; ver abaixo |
| `fittings` | item | Ids dos encaixes (`rules.fittings`) que ele aceita além dos previstos nas regras |
| `danger` | criatura | Nível de perigo, de 1 a 6 |
| `rank` | equipamento aprimorado | Estágio mínimo para usar |
| `era` | qualquer | Lista de eras; alimenta o filtro |
| `choose`, `die`, `effects` | cada item de `traits` | Perícias à escolha (com o dado inicial) e efeitos do traço |
| `charges` | item | Usos por dia: um número ou `{max, per}` |
| `extraOptions` | vantagem | Quantas opções a mais ela dá em listas já abertas |
| `requires`, `requiresAny` | peça de montagem | Outras peças exigidas: todas, ou qualquer uma |
| `minHull`, `maxHull` | peça de montagem | Menor e maior tamanho em que cabe |
| `wounds`, `shields` | nave, veículo | Ferimentos e Níveis de Escudo no combate dos Encontros |
| `assembly.equipment` | personagem pronto | `[{key, qty}]`, o que ele carrega |

Cada item de `effects` diz o que muda: `{"stat": "damage", "add": "G"}`. `add` soma,
`times` multiplica e `set` troca o valor. O número pode ser fixo, `"G"` ou `"2G"`
(conforme o grau), ou uma lista com um valor por grau. `stat: "roll"` e
`"attribute"` pedem `trait`. Sem `effects`, o app ainda tenta ler `fields.notes` em
português ("Dano +G"). Um item
da lista com `"when": "situation"` e `text` só conta quando o jogador o marca; além dos
valores comuns, `stat` pode ser `any-roll`, `powerRoll`, `powerDamage` ou `targetResist`.
`{"stat": "property", "grant": "rule:…"}` (ou `remove`) dá ou tira uma propriedade do
item. Vantagens, Complicações e traços também aceitam `effects`.

`imageFull`, no próprio item, é a versão grande de `image`.
`"autolink": false`, também no próprio item, impede que um nome comum ("Luz") vire link
dentro dos textos.

No livro, `requires` lista os `id` dos livros de que ele depende.

### Regras do cenário

O app não conhece nenhum cenário pelo nome. O que um livro tem de próprio vai no
bloco `rules`, ao lado de `entries`:

```jsonc
"rules": {
  "grades": {                       // graus de qualidade
    "scale": [{ "id": "standard", "name": "Padrão", "value": 1, "price": 500 }]
  },
  "builds": [{                      // coisas montadas a partir de uma base
    "id": "vehicle",
    "name": "Veículos",
    "base": { "name": "Porte", "match": { "prefix": "vehicle-chassis" } },
    "parts": [{
      "id": "mod", "name": "Modificações",
      "match": { "prefix": "vehicle-mod" }, "price": { "field": "cost" }
    }],
    "limits": [{                    // total: campo da base; uses: campo da peça
      "id": "points", "name": "Pontos", "total": "points", "uses": "points",
      "parts": ["mod"]
    }],
    "stats": ["handling", "topSpeed", "toughness"]
  }],
  "fittings": [{                    // peças que entram em itens da ficha
    "id": "blaster", "name": "Modificações de blaster",
    "part": { "tag": "blaster-mod" }, "hosts": [{ "type": "weapon", "tag": "blaster" }]
  }],
  "trackers": [{                    // contados no modo de jogo
    "id": "corruption", "name": "Corrupção", "min": 0, "max": 5,
    "when": [{ "prefix": "arcane-background" }], "rule": "rule:corruption"
  }],
  "powerSources": [{                // `fields.source` dos poderes e a perícia rolada
    "id": "forca", "name": "Força", "skill": "skill:use-the-force"
  }],
  "labels": { "motor": "Motor" }    // nomes das tags e siglas do livro
}
```

Um seletor (`match`, `part`, `hosts`) escolhe itens por `prefix` da chave, `key`,
`type`, `category` e `tag`; tudo o que estiver escrito precisa bater. Todos os
campos estão comentados em `src/types/rules.ts`. Um bloco com erro é ignorado e a
página Livros avisa qual foi.

Só `id`, `type` e `name` são obrigatórios. **`id` e `key` são sempre em inglês**
(estáveis entre idiomas) e são derivados automaticamente do tipo + nome em
inglês quando omitidos. Um livro só em português precisa definir `key`
explicitamente em inglês (ex.: `"key": "edge:alertness"`) para se alinhar como
variação de um objeto já existente.

## Estrutura do projeto

```
public/data/
  manifest.json              livros disponíveis para o seed inicial
  books/*.json               um arquivo por livro
src/
  types/                     modelos Entry / Book
  schema/book.schema.json    JSON Schema (usado por validate:books)
  data/loader.ts             carrega e normaliza livros
  data/db.ts                 persistência em IndexedDB
  data/columns.tsx           colunas de tabela por tipo
  lib/                       dedupe, filtros, busca, texto localizado, fontes,
                             construtor de poderes
  store/useLibrary.ts        livros ativos, preferências, tema, idiomas
  hooks/                     seletores derivados (grupos, entradas, i18n, PWA)
  components/                NavBar, DataTable, FilterBox, Omnisearch,
                             EntryView, EntryEditor, PowerBuilderPanel…
  pages/                     Home, Browse, EntryDetail, Favorites, Books
  i18n/                      dicionários de interface (en, pt-BR)
scripts/validate-books.mjs   validação dos livros
```

## Stack

- Vite + React 18 + TypeScript
- React Router (hash router)
- Zustand + persistência em `localStorage`
- IndexedDB para os livros
- Fuse.js para a busca difusa
- Tailwind CSS (tema escuro por padrão)

## Desenvolvido com Claude

Este projeto foi **desenvolvido usando o [Claude](https://claude.ai) (Claude
Code), da Anthropic** — da arquitetura do aplicativo e dos componentes React ao
formato de livro em JSON e à documentação que você está lendo.

## Créditos

- Fontes das skins: Cinzel, EB Garamond, Orbitron, Rajdhani, Barlow e Barlow
  Condensed, via [Fontsource](https://fontsource.org/), sob a SIL Open Font
  License 1.1.
- Ícones do modo de jogo: [game-icons.net](https://game-icons.net), de Lorc,
  Delapouite, Lord Berandas, Skoll, sbed, John Colburn, Carl Olsen, DarkZaitzev
  e Caro Asercion — [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/),
  sem os fundos. A autoria de cada um está em `src/assets/game-icons.svg`.
- Ícone do app: “Mighty spanner” de [Lorc](https://lorcblog.blogspot.com/) via
  [game-icons.net](https://game-icons.net/1x1/lorc/mighty-spanner.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Ícone de Curinga (Encontros): “Card joker” de
  [Delapouite](https://delapouite.com/) via
  [game-icons.net](https://game-icons.net/1x1/delapouite/card-joker.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Ícone de Estados (Encontros): “Power button” de
  [Lord Berandas](https://www.deviantart.com/berandas) via
  [game-icons.net](https://game-icons.net/1x1/lord-berandas/power-button.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Ícone de Incapacitado (Encontros): “Dead head” de
  [Delapouite](https://delapouite.com/) via
  [game-icons.net](https://game-icons.net/1x1/delapouite/dead-head.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Ícone de Abalado (Encontros): “Helmet head shot” de
  [Lorc](https://lorcblog.blogspot.com/) via
  [game-icons.net](https://game-icons.net/1x1/lorc/helmet-head-shot.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

---

# 🇬🇧 English

## ⚠️ Disclaimer

**Read before using.** The same notice is shown on the app's Home and Books
pages.

This is an **unofficial, fan-made** reference tool with no affiliation with,
sponsorship by, or endorsement from Pinnacle Entertainment Group, any licensed
publisher, or any rights holder. Savage Worlds, the Savage Worlds Adventure
Edition (SWADE), and all related names, logos, and marks are trademarks of their
respective owners.

This application **hosts, distributes, and provides no game content of its
own**. Every book lives solely in your own browser (local storage) and is loaded
there by you. You alone are responsible for ensuring you hold the rights to any
content you add, and for how you use it.

The rules, edges, powers and other text from the Savage Worlds books are
copyrighted by Pinnacle Entertainment Group and its licensed publishers. That is
why the app is only the **reader**: no official text ships with a public
install. Use the **Books** tab to upload your own content (as JSON) or create
homebrew. Nothing is ever sent to a server — there is no backend, no user
account and no telemetry.

## Features

### Library and books

- **Multi-book**: any number of active books feed a single unified compendium.
- **Toggle books on/off** with one click — from the Home page (cover shelf) or
  the Books page.
- **Everything in the browser (IndexedDB)**: books live on your device only;
  no data ever leaves it.
- **Upload books (JSON)** — several files at once, with validation and clear
  error messages.
- **Create a homebrew book** right in the UI (title, abbreviation, languages).
- **Edit existing books**: editing a bundled book "adopts" it as a user book, so
  data updates never overwrite your changes.
- **Download/export** any book as JSON.
- **Remove a book** from the browser library.
- **Embedded covers**: each book carries its cover as a base64 data URI inside
  the JSON; books without one get a deterministic generated cover.
- **Language badge** and **category** (Core / Compendium / Homebrew / Example)
  on every book.
- **Bundled example book** as a starter demo — it disappears automatically as
  soon as any real book is added.
- **Versioned re-seed**: when bundled data changes, seed-origin books refresh
  without touching the books you uploaded.

### Browsing and lookup

- **10 browsable types**: Edges, Hindrances, Powers, Skills, Gear, Weapons,
  Armor, Ancestries, Rules and Bestiary (Vehicles fold into Gear and Setting
  Rules into Rules).
- **Home page** with a cover shelf, per-type counts and navigation shortcuts
  laid out as two rows of five.
- **Split view**: table on the left, full entry sheet on the right.
- **Per-type table columns** (damage, AP, RoF, range, PP, duration, Toughness,
  Parry…), sortable by any column.
- **Grouped top nav**, 5etools-style: Character, Powers, Rules, Gear, Bestiary —
  with dropdowns.
- **Mobile menu** (hamburger) with the whole navigation in a grid.
- **Fuzzy omnisearch** (Fuse.js) with a **Ctrl+K** shortcut, keyboard navigation
  and weighted results (name > tags > summary > description).
- **Tri-state faceted filters**, 5etools-style: each facet (source, rank,
  category) cycles ignore → require (blue) → exclude (red), plus a text filter
  over the list.
- **Automatic term linking**: any recognized entry name inside a text becomes a
  link with no markup in the JSON. Links prefer the same book, then a Core book
  — never an arbitrary other book.
- **Hover preview** on linked terms, with a source badge.
- **Ignore a link**: false-positive terms can be silenced individually and the
  choice is remembered.
- **Shareable URLs** (hash router): type, category filter and selected entry all
  live in the URL.

### Variations across books

- Entries that represent the **same game object** in different books are grouped
  under one canonical key.
- A **variation picker** on the entry sheet chooses which version to show; the
  choice is remembered per object.
- The table flags how many versions exist and lets you **expand the row** to see
  and pick each variation.

### Powers

- **Power Builder**: pick a power, stack modifiers and see the **total PP cost**
  update live.
- **The power's own modifiers** are parsed straight out of its description text
  (the "Modifiers" block is detected and listed).
- **General modifiers** (category `modifier`) get their own menu entry.
- **Multi-value costs** (`+1/+2/+4`) with a picker for the chosen value.
- **Custom (homebrew) modifiers** per power, with name, PP and description.
- **Save combinations** to Favorites and reopen/update them later.

### Favorites

- **Favorite any entry** with the ☆ star on its sheet.
- A **Favorites** page grouped by type, alongside saved power combinations.
- Favorites from disabled books stay listed, marked as unavailable.

### Characters

- **Full SWADE sheet**: attributes, skills, edges, hindrances, ancestry, powers,
  weapons, armor, gear, advances and portrait.
- **Many characters** in one browser, with duplicate and JSON export/import.
- **Adjustable creation points**: 5 for attributes and 12 for skills by default.
- **Books per character**: at creation you tick which books the sheet may draw
  from.
- **With or without rolls**: switch it off and play mode only informs and keeps count
  (wounds, fatigue, states, Bennies, PP, ammunition), for those with real dice.
- **Optional rules**: ammunition and weight tracking, on or off per character.
- **Automatic math** for Parry, Toughness, Pace, load, Rank and creation points.
- **Play mode**: acing rolls with the Wild Die and current penalties applied,
  wounds, fatigue, states, Bennies, Power Points, ammunition, incoming damage
  and Soak rolls. Quick switching between characters. It takes the whole screen,
  without the site's menu, and is made for tablets: big buttons and full screen
  (F11 or a button).
- **Quick reference** in play mode: skills, edges, weapons, powers and items are
  cards with an icon, numbers and a summary; a tap pulls up the card with the full
  text. The
  search finds what is on the sheet (with its roll buttons) and the rules in the
  books. Active conditions are explained at the top.
- **Spellbook** in play mode: pick a power, tick its modifiers, read all of them
  described, cast, and favorite presets (the same combinations as the Power
  Builder), each with a name of your choice.
- **Make powers your own**: a custom name and a trapping for each power, set on
  the sheet.
- **Checked requirements**: edges with `fields.req` stay locked until the
  character meets the conditions (can be ignored).
- **Item modifications**: install parts in weapons, armor and gear. The sheet
  checks slots and grade, and adds the constant effects in play (attack, damage,
  AP, range, shots, Parry, Armor, attributes). Situational effects show as text
  next to the item.
- **"As the base" items** (chassis and generic weapons) ask for the base item.
- **Ancestry, archetype and background** apply their traits to the sheet, and
  option lists (maneuvers, vows, sub-species) become menus on the edge.
- **Ready-made characters** in the bestiary become a sheet in one click.
- **Era filter** for books that use `fields.era`, and **campaign eras** on the sheet: the
  lists only show what exists in one of those ticked.
- **Situational effects** in play mode: what only counts now and then ("against Wounded
  targets") sits by the rolls, to be ticked when it is true.
- **Setting trackers** (`rules.trackers`), such as Corruption, and item **charges**.

### Builder

- **Ships, vehicles or whatever the setting has**: the book declares the base, the
  parts and the limits (`rules.builds`), and the app checks it all, works out the
  price and shows the numbers with what the parts change. Start from an empty
  base or from a ready-made model. Each builder gets a link under Gear while its
  book is active.

### Skins

- **Classic, Medieval, Sci-fi and Star Wars**, each in light and dark.
- **Custom CSS** per skin, applied as you type: change variables
  (`:root { --st-accent: teal; }`) or the `.st-*` classes listed on the Skins
  page.
- **Your own skins**: create, rename, export and import them as `.css`. Only
  import files you trust: CSS can load images from other sites.
- **Safe mode**: open `#/skins?safe` if your CSS hides the interface.

### Languages

- **Interface language**: Portuguese (pt-BR) and English (en).
- **Content language**: independent from the interface; the options come from
  the languages the active books declare.
- **Graceful fallback**: exact match → base language → first available.
- **One book carries many languages**: any text field (`name`, `summary`,
  `description`, `requirements`) may be a plain string or a
  `{ "pt-BR": …, "en": … }` map.

### Content editing

- **Built-in entry editor**: create, edit and delete entries in any user book.
- **Per-type fields**: the form shows the right fields for weapon, armor, gear,
  power, skill and creature entries.
- **Automatic canonical key** (derived from type + English name), with a manual
  override so translated editions line up as variations.
- **Toast notifications** on save.

### App

- **Installable PWA** (manifest + service worker) with an "Install app" button.
- **Light/dark theme** toggle in the top bar, persisted.
- **Fixed-height layout** with scrolling confined to the content area — and the
  scrollbar only appears when it is actually needed.
- **Persisted preferences** (active books, favorites, variations, theme,
  languages, power builds, ignored links) via `localStorage`.
- **Zero backend**: static build, no account, no server, no telemetry.

## Running it

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # typecheck + production build
npm run typecheck      # type check only
npm run validate:books # validate every book JSON against the schema
npm run validate:books -- ../my-books      # the same, for a folder or file of yours
```

## Book format

```jsonc
{
  "id": "my-book",
  "title": "My Book",
  "abbrev": "MB",
  "languages": ["pt-BR", "en"],
  "category": "homebrew",              // core | compendium | homebrew | example
  "cover": "data:image/jpeg;base64,…", // optional — one is generated if missing
  "entries": [ /* ... */ ]
}
```

### Entry format

```jsonc
{
  "id": "edge.alerta",
  "key": "edge:alertness",        // canonical dedup key (always English)
  "type": "edge",                 // edge | hindrance | power | skill | gear |
                                  // weapon | armor | vehicle | ancestry |
                                  // rule | setting-rule | bestiary
  "name": { "pt-BR": "Alerta", "en": "Alertness" },
  "category": "background",
  "rank": "novice",               // novice | seasoned | veteran | heroic | legendary
  "requirements": "…",
  "summary": "…",
  "description": "…",
  "page": 40,
  "tags": [],
  "fields": {}                    // type-specific data (pp, damage, range, …)
}
```

Optional `fields` the app understands:

| Field | On | What it does |
|---|---|---|
| `req` | edge | Structured conditions: `rank`, `edge`, `trait` + `die`, `power`, `any`, `text` |
| `source`, `alignment`, `base`, `upgrades` | power | Arcane skill, alignment, power that lends its modifiers, costlier versions |
| `traits` | ancestry | `[{code, value, name}]`; copied to the sheet |
| `grades`, `slots` | gear | Grades of the item; the app asks which and works out the price |
| `effects` | item, modification, part | Constant effects, added on their own; see below |
| `fittings` | item | Ids of the fittings (`rules.fittings`) it takes besides those the rules give it |
| `danger` | creature | Danger level, 1 to 6 |
| `rank` | enhanced gear | Lowest rank that can use it |
| `era` | any | List of eras; feeds the filter |
| `choose`, `die`, `effects` | each item of `traits` | Skills to choose from (with the starting die) and effects of the trait |
| `charges` | item | Uses a day: a number or `{max, per}` |
| `extraOptions` | edge | How many more options it gives from lists already open |
| `requires`, `requiresAny` | build part | Other parts it needs: all of them, or any one |
| `minHull`, `maxHull` | build part | Smallest and largest size it fits |
| `wounds`, `shields` | ship, vehicle | Wounds and Shield levels in the Encounters combat |
| `assembly.equipment` | ready-made character | `[{key, qty}]`, what they carry |

Each item of `effects` says what changes: `{"stat": "damage", "add": "G"}`. `add`
adds, `times` multiplies and `set` replaces. The number can be fixed, `"G"` or
`"2G"` (by grade), or a list with one value per grade. `stat: "roll"` and
`"attribute"` need a `trait`. Without `effects` the app still tries to read the
Portuguese `fields.notes` ("Dano +G"). One with `"when": "situation"` and a `text`
only counts when the player ticks it; besides the usual ones, its `stat` may be
`any-roll`, `powerRoll`, `powerDamage` or `targetResist`. `{"stat": "property",
"grant": "rule:…"}` (or `remove`) gives the item a property or takes one away. Edges,
hindrances and traits take `effects` too.

`imageFull`, on the entry itself, is the large version of `image`.
`"autolink": false`, also there, keeps a common word ("Light") from linking inside texts.

On the book, `requires` lists the `id`s of the books it builds on.

### Setting rules

The app knows no setting by name. What a book has of its own goes in the `rules`
block, next to `entries`:

```jsonc
"rules": {
  "grades": {                       // quality grades
    "scale": [{ "id": "standard", "name": "Padrão", "value": 1, "price": 500 }]
  },
  "builds": [{                      // things put together from a base
    "id": "vehicle",
    "name": "Veículos",
    "base": { "name": "Porte", "match": { "prefix": "vehicle-chassis" } },
    "parts": [{
      "id": "mod", "name": "Modificações",
      "match": { "prefix": "vehicle-mod" }, "price": { "field": "cost" }
    }],
    "limits": [{                    // total: field of the base; uses: field of the part
      "id": "points", "name": "Pontos", "total": "points", "uses": "points",
      "parts": ["mod"]
    }],
    "stats": ["handling", "topSpeed", "toughness"]
  }],
  "fittings": [{                    // parts that go into items on a sheet
    "id": "blaster", "name": "Modificações de blaster",
    "part": { "tag": "blaster-mod" }, "hosts": [{ "type": "weapon", "tag": "blaster" }]
  }],
  "trackers": [{                    // counted in play mode
    "id": "corruption", "name": "Corruption", "min": 0, "max": 5,
    "when": [{ "prefix": "arcane-background" }], "rule": "rule:corruption"
  }],
  "powerSources": [{                // `fields.source` of powers and the skill rolled
    "id": "forca", "name": "Force", "skill": "skill:use-the-force"
  }],
  "labels": { "motor": "Engine" }   // names of the book's tags and bare words
}
```

A selector (`match`, `part`, `hosts`) picks entries by key `prefix`, `key`, `type`,
`category` and `tag`; everything written has to match. Every field is commented in
`src/types/rules.ts`. A block with a mistake is ignored, and the Books page says
which one.

Only `id`, `type` and `name` are required. **`id` and `key` are always in
English** (language-stable) and are auto-derived from type + the English name
when omitted. A Portuguese-only book must set `key` explicitly in English (e.g.
`"key": "edge:alertness"`) to line up as a variation of an existing object.

## Project layout

```
public/data/
  manifest.json              books available for the initial seed
  books/*.json               one file per book
src/
  types/                     Entry / Book models
  schema/book.schema.json    JSON Schema (used by validate:books)
  data/loader.ts             fetch + normalize books
  data/db.ts                 IndexedDB persistence
  data/columns.tsx           per-type table columns
  lib/                       dedupe, filters, search, localized text, sources,
                             power builder
  store/useLibrary.ts        active books, prefs, theme, languages
  hooks/                     derived selectors (groups, entries, i18n, PWA)
  components/                NavBar, DataTable, FilterBox, Omnisearch,
                             EntryView, EntryEditor, PowerBuilderPanel…
  pages/                     Home, Browse, EntryDetail, Favorites, Books
  i18n/                      UI dictionaries (en, pt-BR)
scripts/validate-books.mjs   book validation
```

## Stack

- Vite + React 18 + TypeScript
- React Router (hash router)
- Zustand + `localStorage` persistence
- IndexedDB for the books
- Fuse.js fuzzy search
- Tailwind CSS (dark theme by default)

## Built with Claude

This project was **developed using [Claude](https://claude.ai) (Claude Code) by
Anthropic** — from the app architecture and React components to the book JSON
format and the documentation you are reading.

## Credits

- Skin fonts: Cinzel, EB Garamond, Orbitron, Rajdhani, Barlow and Barlow
  Condensed, via [Fontsource](https://fontsource.org/), under the SIL Open Font
  License 1.1.
- Play mode icons: [game-icons.net](https://game-icons.net), by Lorc, Delapouite,
  Lord Berandas, Skoll, sbed, John Colburn, Carl Olsen, DarkZaitzev and Caro
  Asercion — [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), without
  their backgrounds. Each author is listed in `src/assets/game-icons.svg`.
- App icon: “Mighty spanner” by [Lorc](https://lorcblog.blogspot.com/) via
  [game-icons.net](https://game-icons.net/1x1/lorc/mighty-spanner.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Wild Card icon (Encounters): “Card joker” by
  [Delapouite](https://delapouite.com/) via
  [game-icons.net](https://game-icons.net/1x1/delapouite/card-joker.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- States icon (Encounters): “Power button” by
  [Lord Berandas](https://www.deviantart.com/berandas) via
  [game-icons.net](https://game-icons.net/1x1/lord-berandas/power-button.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Incapacitated icon (Encounters): “Dead head” by
  [Delapouite](https://delapouite.com/) via
  [game-icons.net](https://game-icons.net/1x1/delapouite/dead-head.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Shaken icon (Encounters): “Helmet head shot” by
  [Lorc](https://lorcblog.blogspot.com/) via
  [game-icons.net](https://game-icons.net/1x1/lorc/helmet-head-shot.html) —
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
