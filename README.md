![SavageTools: compêndio, fichas e mesa de jogo para Savage Worlds](docs/faixa.svg)

# 🇧🇷 Português

**[Abrir o SavageTools](https://savagetools.vercel.app/)** · [Read in English](#-english)

Um compêndio no estilo 5etools para **Savage Worlds Edição Aventura (SWADE)**: você consulta os
seus livros, monta a ficha e joga com ela na mesa. Ele roda inteiro no navegador, funciona sem
internet e não pede conta.

> [!IMPORTANT]
> **Nenhum conteúdo oficial vem junto.** O SavageTools é só o leitor: você envia os livros que
> possui, em JSON, e eles ficam apenas no seu navegador. É um projeto não oficial, feito por fãs.
> [Leia a isenção de responsabilidade](#isenção-de-responsabilidade).

**Nesta página:** [O que ele faz](#o-que-ele-faz) · [Como rodar](#como-rodar) · [Converter um PDF](#skill-converter-um-pdf-em-livro) · [Formato do livro](#formato-do-livro) · [Estrutura](#estrutura-do-projeto) · [Isenção](#isenção-de-responsabilidade) · [Créditos](#créditos)

> [!TIP]
> Quer só experimentar? O app já abre com um **livro de exemplo** original, com um caso de cada
> recurso. Ele some quando você adiciona o seu primeiro livro.

## O que ele faz

| Consultar | Jogar | Criar |
|---|---|---|
| [Vários livros](#biblioteca-e-livros) em uma busca só | [Ficha](#ficha) com contas e requisitos conferidos | [Livros próprios](#edição-de-conteúdo), direto na interface |
| [Filtros, prévias e links](#consulta-e-navegação) automáticos | [Modo de jogo](#modo-de-jogo) com dados 3D | [Naves e veículos](#montador) peça por peça |
| [Poderes](#poderes) com o custo somado na hora | [Turno guiado](#fazer-uma-ação), ação por ação | [Visual do app](#skins), com CSS se você quiser |
| [Favoritos](#favoritos) e [versões de cada livro](#variações-entre-livros) | [Encontros](#encontros) para o Mestre | [Ficha em PDF](#exportar-a-ficha) para imprimir |

### Biblioteca e livros

Envie, crie, edite e exporte livros. Vários ficam ativos ao mesmo tempo.

<details>
<summary>Ver tudo</summary>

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
  assim que qualquer livro de verdade é adicionado. Traz um caso de cada recurso
  (efeitos, escolhas, montador, contador, eras, personagem pronto…) e serve de
  modelo para escrever o seu: `public/data/books/swade-example.json`.
- **Re-seed versionado**: quando os dados incluídos mudam, os livros de origem
  "seed" são atualizados sem tocar nos livros enviados por você.

</details>

### Consulta e navegação

Dez tipos de conteúdo em tabelas com filtros, busca por **Ctrl+K** e termos que viram links sozinhos.

<details>
<summary>Ver tudo</summary>

- **10 tipos navegáveis**: Vantagens, Complicações, Poderes, Perícias,
  Equipamentos, Armas, Armaduras, Raças, Regras e Bestiário (Veículos entram em
  Equipamentos e Regras de Cenário em Regras).
- **Página inicial** com estante de capas, contagem por tipo e atalhos de
  navegação em duas linhas de cinco itens.
- **Visão dividida (split view)**: tabela à esquerda, ficha completa à direita.
- **Tabelas com colunas por tipo** (dano, PA, CDT, alcance, PP, duração,
  Resistência, Aparar…), ordenáveis por qualquer coluna.
- **Menu superior agrupado** ao estilo 5etools: Personagem, Poderes, Regras,
  Equipamento, Bestiário — com dropdowns e submenus.
- **Árvore de categorias** desenhada por cada livro, com quantos níveis ele quiser. Ela
  vira os submenus, os botões acima da lista e os grupos dentro dela.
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

</details>

### Variações entre livros

O mesmo item em livros diferentes aparece uma vez só, e você escolhe a versão.

<details>
<summary>Ver tudo</summary>

- Itens que representam o **mesmo objeto de jogo** em livros diferentes são
  agrupados por uma chave canônica.
- **Seletor de variação** na ficha para escolher qual versão exibir; a escolha é
  lembrada por objeto.
- A tabela sinaliza quantas versões existem e permite **expandir a linha** para
  ver e escolher cada variação.

</details>

### Poderes

Combine modificadores e veja o custo em Pontos de Poder na hora.

<details>
<summary>Ver tudo</summary>

- **Construtor de Poderes**: escolha um poder e combine modificadores para ver o
  **custo total em PP** em tempo real.
- **Modificadores do próprio poder** extraídos automaticamente do texto da
  descrição (o bloco "Modificadores" é interpretado e listado).
- **Modificadores gerais** (categoria `modifier`) com página própria no menu.
- **Custos de múltiplos valores** (`+1/+2/+4`) com escolha do valor desejado.
- **Modificadores personalizados** (homebrew) por poder, com nome, PP e
  descrição.
- **Salvar combinações** nos Favoritos e reabrir/atualizar depois.

</details>

### Favoritos

Uma página com tudo o que você marcou com a estrela.

<details>
<summary>Ver tudo</summary>

- **Favoritar qualquer item** pela estrela ☆ na ficha.
- Página de **Favoritos** agrupada por tipo, com as combinações de poder salvas.
- Favoritos de livros desativados continuam listados, marcados como
  indisponíveis.

</details>

### Personagens

Do personagem recém-criado ao combate, sem sair do app.

Cada personagem tem uma **ficha**, para montar e evoluir, e um **modo de jogo**, para
usar na mesa. Os dois ficam só no seu navegador: exporte em JSON para ter uma cópia.

#### Ficha

<details>
<summary>Ver tudo</summary>

- **Ficha completa de SWADE**: atributos, perícias, vantagens, complicações,
  ancestralidade, poderes, armas, armaduras, equipamento, progressos e retrato.
- **Vários personagens** no mesmo navegador, com duplicar, exportar e importar
  em JSON.
- **Personagens prontos** do bestiário viram ficha com um clique.
- **Cálculo automático** de Aparar, Resistência, Movimentação, carga, estágio e
  pontos de criação (5 de atributo e 12 de perícia por padrão, ajustáveis).
- **Efeitos somados sozinhos**: Vantagens, Complicações, ancestralidades, habilidades
  raciais e itens mudam a ficha com o que o livro declara em `fields.effects`
  (Bloquear dá +1 no Aparar, Lento reduz a Movimentação). Fichas antigas são
  atualizadas quando você as abre com uma versão nova do livro.
- **Escolhas e opções**: listas de opções (manobras, votos, sub-raças, a perícia de
  Erudito) viram menus na própria Vantagem.
- **Requisitos conferidos**: vantagens e poderes ficam travados até o personagem
  cumprir Estágio, características e vantagens exigidas (dá para ignorar). Vale para
  `fields.req` e também para o texto de `requirements` ("Veterano, Bloquear"); o que o
  app não reconhece fica a critério da mesa e não trava.
- **Janela de adicionar** com busca, filtros e, em telas largas, a prévia do item ao
  passar o mouse. Ela abre só com o que o personagem já pode escolher; dá para ver o resto.
- **Modificações de item**: instale peças em armas, armaduras e equipamento. A
  ficha confere espaços e grau e soma os efeitos.
- **Itens "conforme a base"** (chassis e armas genéricas) perguntam qual é o item
  de base.
- **Poderes com a sua cara**: nome personalizado e manifestação de cada poder.
- **Companheiros**: outro personagem seu, uma nave ou veículo montado, uma criatura do
  bestiário ou qualquer entrada do catálogo vai junto com a ficha.
- **Artes**: até três imagens nas Notas, vistas inteiras ao toque.
- **Progressos conferidos**: a ficha avisa quando um atributo sobe cedo demais.

Na criação, e depois nas configurações da ficha, você escolhe:

- **Livros** de onde a ficha pode tirar conteúdo, e as **eras da campanha** (uma ou
  várias) nos livros que usam `fields.era`.
- **Rolar no app** ou não. Desligado, o modo de jogo só informa e controla, para quem
  usa dados de verdade.
- **Nome da moeda** (Ouro, se você não mudar), **controle de munição** e **controle de
  peso**.
- **Visual dos dados 3D**: modelos prontos, cores dos dados, do Dado Selvagem e dos
  números, e acabamento em plástico, metal ou cristal.
- **Regras de Ambientação**: Nasce um Herói, Sem Pontos de Poder, Pura Sorte, Dano
  Severo, Cura Rápida, Especialização de Perícias e dado de Riqueza.

</details>

#### Modo de jogo

![Modo de jogo: situação do personagem à esquerda, cartas de armas no centro e rolagens à direita](docs/modo-de-jogo.webp)

<details>
<summary>Ver tudo</summary>

Ocupa a tela toda, sem o menu do site, com botões grandes para tablet e celular.

- **Rolagens** com ases, Dado Selvagem e as penalidades já contadas, em **dados 3D**
  que caem na tela. No celular, o resultado é um aviso que some ao toque.
- **Situação**: ferimentos, fadiga, estados, Benes, Convicção, Pontos de Poder, munição,
  **cargas** de itens e **contadores do cenário** (`rules.trackers`), como Corrupção.
  Gastar um Bene joga a moeda.
- **Ação**, na aba Combate: monte a fila do turno em um catálogo com as ações e
  execute uma a uma (veja [Fazer uma ação](#fazer-uma-ação)).
- **Em efeito agora**: um botão no cabeçalho conta o que pesa sobre o personagem;
  tocar nele abre a lista, com os botões para sair dali: recuperar, soltar-se, resistir,
  curar, rolar ou anotar **lesões** e encerrar a Convicção em uso.
- **Poderes ativos** ficam no topo da aba Poderes, para manter ou encerrar.
- **Companheiros**: números, ferimentos, escudos e, para criaturas, as rolagens.
- **Cartas** para perícias, vantagens, armas, poderes e itens, com ícone, números e
  resumo. Um toque puxa a carta com o texto completo.
- **Segure qualquer coisa por 1 segundo** para ver a regra dela. As condições também se
  explicam ao passar o mouse.
- **Busca no cabeçalho**: acha o que está na ficha (já com os botões de rolar), nas
  anotações e nas regras dos livros.
- **Efeitos de situação**: o que só vale às vezes ("contra alvos Feridos") aparece
  junto das rolagens, com a origem de cada um, para marcar quando for verdade.
- **Livro de magias**: escolha o poder, marque os modificadores, leia tudo descrito,
  conjure e favorite predefinições (as mesmas combinações do Construtor de Poderes).
- **Caderno**: páginas em abas coloridas, modelos prontos (diário, pessoas, missões,
  lugares), formatação, listas de tarefas e os nomes dos livros como links.

Sem 3D no aparelho, ou com "reduzir movimento" ligado no sistema, o resultado aparece
direto, sem animação.

</details>

### Encontros

As cenas do Mestre, com criaturas, combate e música.

<details>
<summary>Ver tudo</summary>

- **Encontros em cenas**, para o Mestre: junte criaturas, naves, veículos, regras ou
  qualquer item dos livros em listas com nome.
- **Lista à esquerda, ficha à direita**; o que for citado no texto abre em janelas
  flutuantes, que voltam no mesmo lugar.
- **Combate**: ferimentos, Níveis de Escudo, fadiga, Abalado, Incapacitado e os
  estados de cada participante.
- **Música por cena**: playlists de vídeos do YouTube tocadas ali mesmo.

</details>

### Montador

Naves e veículos montados com as regras que o livro declara.

<details>
<summary>Ver tudo</summary>

- **Naves, veículos ou o que o cenário tiver**: o livro declara a base, as peças e
  os limites (`rules.builds`), e o app confere tudo, calcula o preço e mostra os
  números com o efeito das peças. Dá para partir de uma base vazia ou de um
  modelo pronto. Cada montador ganha um link em Equipamento quando o livro dele
  está ativo.
- **Arte**: cada veículo ou nave pode ter a sua imagem. O que você montou aparece também
  na página de Personagens, no modo de jogo e na ficha exportada de quem o leva.

</details>

### Exportar a ficha

Folhas A4 prontas para imprimir ou salvar em PDF.

<details>
<summary>Ver tudo</summary>

- **Exportar ficha** (na ficha, ou **PDF** na lista de personagens) monta folhas A4 que o
  navegador salva como PDF ou imprime:
  - a **ficha**, com barra lateral para marcar Benes, Ferimentos, Fadiga e condições, e
    um campo para a moeda;
  - os **poderes**, cada um junto dos seus modificadores e predefinições;
  - uma página para cada **companheiro**;
  - **Termos e ações**: as condições, propriedades e regras que a ficha cita e não
    explica, os modificadores gerais de poder e um resumo de todas as ações;
  - opcionais e desligadas no começo: **Artes e história** e **Anotações**.
- A letra diminui para caber; se nem assim couber, continua na folha seguinte.
- A cor pode ser trocada e fica salva no personagem.

</details>

### Fazer uma ação

Monte o turno e execute uma ação por vez, com todos os modificadores já somados.

![Janela de ação: a arma em mãos e botões com ícone e valor para Agrupar, Cobertura e Iluminação](docs/acao.webp)

<details>
<summary>Ver tudo</summary>

- **Ação** (aba Combate) planeja o turno: a primeira tela lista só o que gasta uma
  ação (ataques, poderes, ajuda, defender, mirar…). Movimento, ações livres e
  reações ficam atrás de um botão, no fim da lista. Tocar em uma ação a põe na fila;
  dá para mudar a ordem, tirar, ou marcar como livre a que uma Vantagem não conta.
- **Aparar do alvo** não é pedido: a rolagem corpo a corpo diz até que Aparar ela
  acerta, e o Mestre compara. Os dados de dano ficam ao lado do botão de rolar, com um
  botão para marcar a ampliação.
- **Saiu Curinga** é um marcador ao lado da fila, e **Executar turno** começa: limpa
  o que acabou, soma a penalidade de Ações Múltiplas e de correr, e passa ação por
  ação com o que pesa em cada uma e o que o resultado significa. Terminada uma, a
  próxima se abre sozinha; tocar no resultado o mantém na tela.
- Cada passo já vem com a arma em mãos; o botão de trocar ao lado abre um menu
  radial com as outras. O que pesa na rolagem (Agrupar, Cobertura, Iluminação…)
  são botões com ícone e valor: tocar liga, tocar de novo desliga.
- Reações (evadir, resistir, interromper, Ataque Livre) abrem na hora, sem fila e
  sem as penalidades do turno.
- Em um poder, os modificadores só o preparam: ele é conjurado no botão Ativar, no
  rodapé. Os de toque oferecem em seguida o Ataque de Toque.
- As predefinições salvas de um poder aparecem embaixo do card dele; tocar em uma
  a coloca no card.

</details>

### Skins

Visuais prontos e um editor para fazer o seu.

<details>
<summary>Ver tudo</summary>

- **Clássica, Medieval, Sci-fi e Star Wars**, cada uma em versão clara e escura.
- **Personalizada**: parte de uma das outras e abre um editor na própria página,
  com as cores da versão clara e da escura, fontes, tamanho do texto e cantos.
  Um aviso aparece quando um texto fica difícil de ler sobre a cor escolhida.
- **CSS próprio** na Personalizada, para o que o editor não alcança: variáveis
  (`:root { --st-accent: teal; }`) ou as classes `.st-*` listadas na página.
- **Skins de livros**: um livro pode trazer as suas em `skins` (base, valores das
  variáveis para a versão clara e a escura, CSS). Elas aparecem na página Skins
  enquanto o livro está ativo, e *Colocar em um livro* leva a sua Personalizada
  para dentro de um. CSS de livro não pode apontar para outros sites.
- **Exportar e importar** como `.css`. Importe só arquivos em que confia: CSS
  pode carregar imagens de outros sites.
- **Modo seguro**: abra `#/skins?safe` se o seu CSS esconder a interface.

</details>

### Idiomas

Interface e conteúdo em português e inglês, escolhidos em separado.

<details>
<summary>Ver tudo</summary>

- **Idioma da interface**: Português (pt-BR) e Inglês (en).
- **Idioma do conteúdo**: independente da interface; as opções vêm dos idiomas
  que os livros ativos declaram.
- **Fallback gracioso**: correspondência exata → idioma base → primeiro idioma
  disponível.
- **Um livro carrega vários idiomas**: qualquer campo de texto (`name`,
  `summary`, `description`, `requirements`) pode ser um texto simples ou um mapa
  `{ "pt-BR": …, "en": … }`.

</details>

### Edição de conteúdo

Um editor de itens com os campos certos para cada tipo.

<details>
<summary>Ver tudo</summary>

- **Editor de itens** embutido: criar, editar e excluir entradas em qualquer
  livro do usuário.
- **Campos por tipo**: o formulário mostra os campos certos para arma,
  armadura, equipamento, poder, perícia e criatura.
- **Chave canônica automática** (derivada do tipo + nome em inglês), com opção
  de definir manualmente para casar variações entre edições traduzidas.
- **Notificações (toasts)** ao salvar.

</details>

### Aplicativo

Instalável, com tema claro e escuro, e sem servidor.

<details>
<summary>Ver tudo</summary>

- **PWA instalável** (manifest + service worker) com botão "Instalar app".
- **Tema claro/escuro** com alternância no topo, persistido.
- **Layout de altura fixa** com rolagem só na área de conteúdo — e a barra de
  rolagem só aparece quando é realmente necessária.
- **Preferências persistidas** (livros ativos, favoritos, variações, tema,
  idiomas, combinações, links ignorados) via `localStorage`.
- **Zero backend**: build estático, sem conta, sem servidor. A
  única medição é a contagem de visitas do Vercel Web Analytics.

</details>

## Como rodar

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # typecheck + build de produção
npm run typecheck      # só a checagem de tipos
npm run validate:books # valida todos os JSONs de livro contra o schema
npm run validate:books -- ../meus-livros   # o mesmo, para uma pasta ou arquivo seu
```

## Skill: converter um PDF em livro

[`skills/pdf-para-savagetools`](skills/pdf-para-savagetools/SKILL.md) ensina o Claude a
passar um livro de Savage Worlds em PDF para o formato do app: ele extrai o texto, faz o
inventário, escreve as entradas com efeitos, requisitos e categorias, e confere tudo
contra as páginas.

> [!WARNING]
> **Só para quem possui o livro, e só para uso próprio.**
>
> - Você precisa **possuir o livro** que vai converter.
> - O resultado **não pode ser distribuído**: nem publicado, vendido, compartilhado ou
>   repassado, no todo ou em parte, nem para a sua mesa.
> - **Só você pode usá-lo.** Outro jogador precisa do seu próprio exemplar e da sua
>   própria conversão.
>
> A skill pede essa confirmação antes de abrir o PDF, recusa arquivos protegidos e marca o
> livro gerado como de uso pessoal. Este repositório não aceita livros convertidos: não
> os envie em commits, issues ou pull requests.

**Instalar**

- **Claude (web ou desktop):** compacte a pasta `skills/pdf-para-savagetools` em um `.zip`
  e envie nas configurações de skills.
- **Claude Code:** copie a pasta para `~/.claude/skills/`.

**Usar**

1. Anexe o PDF e peça: *"Eu tenho este livro. Converta para o SavageTools, para meu uso."*
2. Confirme que possui o livro e que não vai distribuir o resultado.
3. Em livros grandes, a conversão sai por capítulos: diga por onde começar.
4. Receba o `<livro>-uso-pessoal.json` e importe em **Livros → Enviar livro (JSON)**. Ele
   fica só no seu navegador.
5. Leia o relatório: ele diz o que ficou de fora e o que conferir com o livro aberto.

Também serve para um só capítulo ou para corrigir um livro já convertido. Para adaptar
livros de **outros sistemas**, as regras precisam ser convertidas, e ela não faz isso.

## Formato do livro

```jsonc
{
  "id": "meu-livro",
  "title": "Meu Livro",
  "abbrev": "ML",
  "languages": ["pt-BR", "en"],
  "category": "homebrew",              // core | compendium | homebrew | example
  "skins": [{                           // visuais que o livro traz
    "id": "dunas", "name": { "pt-BR": "Dunas", "en": "Dunes" },
    "base": "medieval",                 // classic | medieval | scifi | starwars
    "light": { "--st-accent": "#8a3b12" }, "dark": { "--st-accent": "#e0a040" }
  }],
  "branch": ["star-wars"],              // opcional: galho onde fica tudo deste livro
  "categories": {                       // nomes (e ordem) dos passos da árvore
    "star-wars": { "pt-BR": "Star Wars", "en": "Star Wars" }
  },
  "cover": "data:image/jpeg;base64,…", // opcional — uma capa é gerada se faltar
  "entries": [ /* ... */ ]
}
```

### Formato da entrada

Cada Vantagem, arma, poder ou criatura é uma entrada: nome, categoria, efeitos e opções.

<details>
<summary>Ver a referência completa</summary>

```jsonc
{
  "id": "edge.alerta",
  "key": "edge:alertness",        // chave canônica de deduplicação (sempre em inglês)
  "type": "edge",                 // edge | hindrance | power | skill | gear |
                                  // weapon | armor | vehicle | ancestry |
                                  // rule | setting-rule | bestiary
  "name": { "pt-BR": "Alerta", "en": "Alertness" },
  "category": "background",       // o submenu; use um dos prontos ou invente o seu
  "subcategory": "…",             // opcional: grupo dentro da categoria
  "path": ["…", "…"],             // opcional: o lugar exato na árvore
  "rank": "novice",               // novice | seasoned | veteran | heroic | legendary
  "requirements": "…",
  "summary": "…",
  "description": "…",
  "page": 40,
  "tags": [],
  "fields": {}                    // dados por tipo (pp, damage, range, …)
}
```

#### Organizar em categorias

O livro desenha a própria árvore, com quantos níveis quiser. Ela vira os submenus,
os botões acima das listas e os grupos dentro delas.

| Campo | O que faz | Exemplo |
|---|---|---|
| `branch` (livro) | Primeiros passos da árvore, para o livro inteiro | `["star-wars"]` |
| `category`, `subcategory` | O que a coisa **é** e **qual** delas; vêm depois do `branch` | `"weapon-mods"`, `"blaster"` |
| `path` (entrada) | O lugar exato, no lugar de tudo acima | `["star-wars", "armas", "raras"]` |
| `categories` (livro) | Nome de cada passo e, se quiser, a ordem entre os irmãos | `{ "melee": { "name": { "pt-BR": "Corpo a Corpo" }, "order": 1 } }` |
| `rules.fittings` | Em que cada modificação encaixa; vira *Encaixa em* e *Aceita* na tela | `{ "part": { "tag": "…" }, "hosts": [{ "tag": "…" }] }` |

1. Um cenário com muito conteúdo próprio usa `branch`: tudo dele fica em um galho
   só, separado do livro básico.
2. Os nomes prontos estão em `src/i18n/categories.ts` (`melee`, `ranged`,
   `vehicle-weapon`, `ship-weapon`, `weapon-mods`, `vehicles`, `consumables`,
   `beasts`…); o que o livro escrever em `categories` vale mais que eles.
3. Com `order` os passos vêm na ordem dada; sem ela, por nome.
4. `category` continua valendo para as regras (gravidade de Complicação,
   modificador de poder), mesmo quando `path` muda o lugar.
5. `npm run validate:books` avisa de passo sem nome, modificação sem lugar e lista
   com mais de 60 entradas sem divisão.

Campos opcionais que o app entende em `fields`:

| Campo | Onde | O que faz |
|---|---|---|
| `req` | vantagem | Condições estruturadas: `rank`, `edge`, `hindrance`, `trait` + `die`, `power`, `any`, `text` |
| `source`, `alignment`, `base`, `upgrades` | poder | Perícia arcana, alinhamento, poder que empresta os modificadores, versões superiores |
| `traits` | ancestralidade | `[{code, value, name}]`; vão para a ficha |
| `grades`, `slots` | equipamento | Graus do item; o app pergunta qual e calcula o preço |
| `effects` | vantagem, complicação, habilidade, item, peça | O que muda na ficha; ver Efeitos |
| `optionList` | vantagem | Chave da regra com as opções à escolha; ver Listas de opções |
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

#### Efeitos

`effects` é uma lista, e cada item diz o que muda na ficha:

```jsonc
"effects": [
  { "stat": "parry", "add": 1 },
  { "stat": "roll", "trait": "Perceber", "add": 2 },
  { "stat": "roll", "trait": "Espírito", "add": 2,
    "when": "situation", "text": { "pt-BR": "em Testes de Medo", "en": "on Fear checks" } }
]
```

`add` soma, `times` multiplica e `set` troca o valor. O número pode ser fixo, `"G"` ou
`"2G"` (conforme o grau do item), ou uma lista com um valor por grau. Em uma Complicação,
a lista é o valor da versão Menor e o da Maior: `"add": [-1, -2]`.

| `stat` | O que muda |
|---|---|
| `parry`, `toughness`, `armor`, `naturalArmor`, `size`, `pace`, `running`, `fly` | Valores derivados |
| `roll`, `attribute`, `skill` (com `trait`) | Bônus na rolagem; tipos de dado a mais no atributo ou na perícia |
| `start`, `natural` (com `set`) | Dado inicial da característica em `trait`; arma natural |
| `wounds`, `ignoreWounds`, `bennies`, `pp` | Limite de Ferimentos, penalidades ignoradas, Benes, Pontos de Poder |
| `load`, `minStr` | Força contada a mais para carga e para Força Mínima |
| `edges`, `attributePoints`, `skillPoints` | Pontos de criação |
| `attack`, `damage`, `ap`, `range`, `reach`, `shots`, `rof`, `raiseDie`, `raiseDamage` | Armas |
| `property` (com `grant` ou `remove`) | Dá ou tira uma propriedade do item, pela chave da regra |

Com `"when": "situation"` e `text`, o efeito só conta quando o jogador o marca, e `stat`
também pode ser `any-roll`, `powerRoll`, `powerDamage` ou `targetResist`. Com
`"when": "unarmored"`, vale só sem armadura no tronco. Os nomes em `trait` são os das
perícias e atributos, em português ou inglês.

Vantagens, Complicações e ancestralidades só mudam a ficha pelo que declaram ali. Em
itens sem `effects`, o app ainda tenta ler `fields.notes` em português ("Dano +G").

#### Listas de opções

Quando a regra pede uma escolha, uma entrada de regra lista as opções em
`fields.options` (`[{key, name, text, effects}]`) e a Vantagem aponta para ela com
`fields.optionList`. A ficha mostra o menu e soma os efeitos do que for escolhido.

#### Outros campos

`imageFull`, no próprio item, é a versão grande de `image`.
`"autolink": false`, também no próprio item, impede que um nome comum ("Luz") vire link
dentro dos textos.

No livro, `requires` lista os `id` dos livros de que ele depende.

</details>

### Regras do cenário

O que o cenário tem de próprio, como graus, montadores, contadores e eras.

<details>
<summary>Ver a referência completa</summary>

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

Numa peça de montagem, o preço e o que ela ocupa podem ser um número ou uma conta
com um campo da base: `"10000*size"`, `"size/2"` (arredonda para cima), `"size"`.
O campo `max` da peça diz quantas vezes ela pode ser instalada.

Só `id`, `type` e `name` são obrigatórios. **`id` e `key` são sempre em inglês**
(estáveis entre idiomas) e são derivados automaticamente do tipo + nome em
inglês quando omitidos. Um livro só em português precisa definir `key`
explicitamente em inglês (ex.: `"key": "edge:alertness"`) para se alinhar como
variação de um objeto já existente.

</details>

## Estrutura do projeto

<details>
<summary>Ver as pastas</summary>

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
  lib/                       dedupe, filtros, busca, regras de SWADE, efeitos,
                             requisitos, montador, rolagens
  lib/dice3d/                dados e moeda em 3D (carregado só quando preciso)
  store/                     biblioteca e preferências, personagens, montagens
  hooks/                     seletores derivados (grupos, entradas, i18n, PWA)
  components/                NavBar, DataTable, FilterBox, Omnisearch,
                             EntryView, EntryEditor, PowerBuilderPanel…
  components/character/      ficha, cartas, caderno, livro de magias, dados
  pages/                     Home, Browse, EntryDetail, Favorites, Books,
                             Characters, CharacterPlay, Encounters, Builds, Skins
  i18n/                      dicionários de interface (en, pt-BR)
scripts/validate-books.mjs   validação dos livros
```

</details>

## Stack

- Vite + React 18 + TypeScript
- React Router (hash router)
- Zustand + persistência em `localStorage`
- IndexedDB para os livros
- Fuse.js para a busca difusa
- three.js para os dados 3D
- Tailwind CSS (tema escuro por padrão)

## Desenvolvido com Claude

Este projeto foi **desenvolvido usando o [Claude](https://claude.ai) (Claude
Code), da Anthropic** — da arquitetura do aplicativo e dos componentes React ao
formato de livro em JSON e à documentação que você está lendo.

## Isenção de responsabilidade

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
conteúdo (em JSON) ou criar material homebrew. Seus livros e fichas não são
enviados para servidor algum — não existe backend nem conta de usuário. O site
usa o Vercel Web Analytics apenas para contar visitas.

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

**[Open SavageTools](https://savagetools.vercel.app/)** · [Ler em português](#-português)

A compendium in the style of 5etools for **Savage Worlds Adventure Edition (SWADE)**: look things
up in your books, build a character sheet and play with it at the table. It runs entirely in the
browser, works offline and needs no account.

> [!IMPORTANT]
> **No official content is included.** SavageTools is only the reader: you upload the books you
> own, as JSON, and they stay in your browser. This is an unofficial, fan-made project.
> [Read the disclaimer](#disclaimer).

**On this page:** [What it does](#what-it-does) · [Running it](#running-it) · [Converting a PDF](#skill-turning-a-pdf-into-a-book) · [Book format](#book-format) · [Layout](#project-layout) · [Disclaimer](#disclaimer) · [Credits](#credits)

> [!TIP]
> Just want to try it? The app opens with an original **example book** that has a case of every
> feature. It goes away when you add your first book.

## What it does

| Look up | Play | Create |
|---|---|---|
| [Many books](#library-and-books) in a single search | [Sheet](#sheet) with sums and requirements checked | [Your own books](#content-editing), right in the interface |
| Automatic [filters, previews and links](#browsing-and-lookup) | [Play mode](#play-mode) with 3D dice | [Ships and vehicles](#builder), piece by piece |
| [Powers](#powers) with the cost added up live | [Guided turn](#taking-an-action), action by action | [The look of the app](#skins-1), with CSS if you like |
| [Favorites](#favorites) and [each book's version](#variations-across-books) | [Encounters](#encounters) for the GM | [Sheet as PDF](#exporting-the-sheet), to print |

### Library and books

Upload, create, edit and export books. Several can be active at once.

<details>
<summary>See everything</summary>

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
  soon as any real book is added. It has one case of every feature (effects,
  choices, builder, tracker, eras, ready-made character…) and works as a model for
  writing your own: `public/data/books/swade-example.json`.
- **Versioned re-seed**: when bundled data changes, seed-origin books refresh
  without touching the books you uploaded.

</details>

### Browsing and lookup

Ten kinds of content in tables with filters, search on **Ctrl+K** and terms that link themselves.

<details>
<summary>See everything</summary>

- **10 browsable types**: Edges, Hindrances, Powers, Skills, Gear, Weapons,
  Armor, Ancestries, Rules and Bestiary (Vehicles fold into Gear and Setting
  Rules into Rules).
- **Home page** with a cover shelf, per-type counts and navigation shortcuts
  laid out as two rows of five.
- **Split view**: table on the left, full entry sheet on the right.
- **Per-type table columns** (damage, AP, RoF, range, PP, duration, Toughness,
  Parry…), sortable by any column.
- **Grouped top nav**, 5etools-style: Character, Powers, Rules, Gear, Bestiary —
  with dropdowns and submenus.
- **Category tree** drawn by each book, as deep as it wants. It becomes the submenus, the
  buttons above the list and the groups inside it.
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

</details>

### Variations across books

The same item in different books shows up once, and you pick the version.

<details>
<summary>See everything</summary>

- Entries that represent the **same game object** in different books are grouped
  under one canonical key.
- A **variation picker** on the entry sheet chooses which version to show; the
  choice is remembered per object.
- The table flags how many versions exist and lets you **expand the row** to see
  and pick each variation.

</details>

### Powers

Combine modifiers and see the Power Point cost as you go.

<details>
<summary>See everything</summary>

- **Power Builder**: pick a power, stack modifiers and see the **total PP cost**
  update live.
- **The power's own modifiers** are parsed straight out of its description text
  (the "Modifiers" block is detected and listed).
- **General modifiers** (category `modifier`) get their own menu entry.
- **Multi-value costs** (`+1/+2/+4`) with a picker for the chosen value.
- **Custom (homebrew) modifiers** per power, with name, PP and description.
- **Save combinations** to Favorites and reopen/update them later.

</details>

### Favorites

One page with everything you starred.

<details>
<summary>See everything</summary>

- **Favorite any entry** with the ☆ star on its sheet.
- A **Favorites** page grouped by type, alongside saved power combinations.
- Favorites from disabled books stay listed, marked as unavailable.

</details>

### Characters

From a brand new character to combat, without leaving the app.

Each character has a **sheet**, to build and advance, and a **play mode**, to use at the
table. Both live only in your browser: export to JSON to keep a copy.

#### Sheet

<details>
<summary>See everything</summary>

- **Full SWADE sheet**: attributes, skills, edges, hindrances, ancestry, powers,
  weapons, armor, gear, advances and portrait.
- **Many characters** in one browser, with duplicate and JSON export/import.
- **Ready-made characters** in the bestiary become a sheet in one click.
- **Automatic math** for Parry, Toughness, Pace, load, Rank and creation points (5 for
  attributes and 12 for skills by default, adjustable).
- **Effects added on their own**: edges, hindrances, ancestries, ancestral abilities and
  items change the sheet by what the book states in `fields.effects` (Block gives +1
  Parry, Slow lowers Pace). Older sheets catch up when opened with a newer version of
  the book.
- **Choices and options**: option lists (maneuvers, vows, sub-species, the skill of
  Scholar) become menus on the edge itself.
- **Companions**: another of your characters, a ship or vehicle you built, a creature
  from the bestiary or any catalog entry goes along with the sheet.
- **Art**: up to three images under Notes, seen whole at a tap.
- **Checked Advances**: the sheet warns when an attribute goes up too soon.
- **Checked requirements**: edges and powers stay locked until the character meets
  the Rank, traits and edges they ask for (can be ignored). Works from `fields.req`
  and also from the `requirements` text ("Veteran, Block"); what the app does not
  recognize is left to the table and locks nothing.
- **Add window** with search, filters and, on wide screens, a preview of the item under
  the mouse. It opens with only what the character can already choose; the rest is a tick
  away.
- **Item modifications**: install parts in weapons, armor and gear. The sheet checks
  slots and grade, and adds the effects.
- **"As the base" items** (chassis and generic weapons) ask for the base item.
- **Make powers your own**: a custom name and a trapping for each power.

At creation, and later in the sheet's settings, you choose:

- The **books** the sheet may draw from, and the **campaign eras** (one or several) in
  books that use `fields.era`.
- **Roll in the app** or not. When off, play mode only informs and keeps count, for
  those with real dice.
- **Name of the currency** (Gold, unless you change it), **ammunition** and **weight**
  tracking.
- **Look of the 3D dice**: ready-made sets, colors of the dice, the Wild Die and the
  numbers, and a plastic, metal or crystal finish.
- **Setting Rules**: Born a Hero, No Power Points, Dumb Luck, Gritty Damage, Fast
  Healing, Skill Specialization and the Wealth die.

</details>

#### Play mode

![Play mode, in Portuguese: status on the left, weapon cards in the middle and rolls on the right](docs/modo-de-jogo.webp)

<details>
<summary>See everything</summary>

It takes the whole screen, without the site's menu, with big buttons for tablets and
phones.

- **Action**, in the Combat tab: queue the turn from a catalogue of every action and
  maneuver and take them one by one (see [Taking an action](#taking-an-action)).
- **In effect now**: a button on the header counts what weighs on the character;
  tapping it opens the list, with the buttons to get out of it: recover, break free,
  hold on, heal, roll or note **injuries** and end the Conviction in use.
- **Active powers** are at the top of the Powers tab, to maintain or end.
- **Companions**: their numbers, wounds, shields and, for creatures, their rolls.
- **Rolls** with aces, the Wild Die and penalties already counted, in **3D dice** that
  tumble over the screen. On phones the result is a notice that goes away at a tap.
- **Status**: wounds, fatigue, states, Bennies, Conviction, Power Points, ammunition,
  item **charges** and **setting trackers** (`rules.trackers`), such as Corruption.
  Spending a Benny flips the coin.
- **Cards** for skills, edges, weapons, powers and items, with an icon, numbers and a
  summary. A tap pulls up the card with the full text.
- **Hold anything for 1 second** to see its rule. Conditions also explain themselves
  under the mouse.
- **Search in the header**: finds what is on the sheet (with its roll buttons), in the
  notes and in the rules of the books.
- **Situational effects**: what only counts now and then ("against Wounded targets")
  sits by the rolls, with where each one comes from, to be ticked when it is true.
- **Spellbook**: pick a power, tick its modifiers, read all of them described, cast, and
  favorite presets (the same combinations as the Power Builder).
- **Notebook**: pages in colored tabs, templates (journal, people, quests, places),
  formatting, task lists and the books' names as links.

Without 3D on the device, or with "reduce motion" on in the system, results show up
right away, with no animation.

</details>

### Encounters

The GM’s scenes, with creatures, combat and music.

<details>
<summary>See everything</summary>

- **Encounters in scenes**, for the GM: gather creatures, ships, vehicles, rules or any
  entry of the books in named lists.
- **List on the left, sheet on the right**; whatever the text mentions opens in floating
  windows that come back to the same place.
- **Combat**: wounds, Shield levels, fatigue, Shaken, Incapacitated and the states of
  each participant.
- **Music per scene**: playlists of YouTube videos played right there.

</details>

### Builder

Ships and vehicles put together under the rules the book declares.

<details>
<summary>See everything</summary>

- **Ships, vehicles or whatever the setting has**: the book declares the base, the
  parts and the limits (`rules.builds`), and the app checks it all, works out the
  price and shows the numbers with what the parts change. Start from an empty
  base or from a ready-made model. Each builder gets a link under Gear while its
  book is active.
- **Art**: each vehicle or ship can have a picture. What you put together also shows up
  under Characters, in play mode and on the exported sheet of whoever takes it along.

</details>

### Exporting the sheet

A4 pages ready to print or save as PDF.

<details>
<summary>See everything</summary>

- **Export sheet** (on the sheet, or **PDF** in the list of characters) lays out A4 pages
  that the browser saves as a PDF or prints:
  - the **sheet**, with a side bar to mark Bennies, Wounds, Fatigue and conditions, and a
    field for the currency;
  - the **powers**, each one with its modifiers and presets;
  - a page for each **companion**;
  - **Terms and actions**: the conditions, properties and rules the sheet names and does
    not explain, the general power modifiers and a summary of every action;
  - optional and off at first: **Art and story** and **Notes**.
- The text shrinks to fit; if it still does not, it goes on to the next page.
- The color can be changed and is saved with the character.

</details>

### Taking an action

Plan the turn and take one action at a time, with every modifier already added.

![Action window, in Portuguese: the weapon in hand, and buttons with an icon and a value for Gang Up, Cover and Light](docs/acao.webp)

<details>
<summary>See everything</summary>

- **Action** (Combat tab) plans the turn: the first screen lists only what costs an
  action (attacks, powers, help, defending, aiming…). Movement, free actions and
  reactions are behind a button at the end of the list. Tapping an action puts it in
  the queue; it can be moved, removed, or marked as free when an Edge makes it so.
- **The target's Parry** is never asked: a melee roll says up to which Parry it hits, and
  the Game Master compares. The damage dice stay next to the roll button, with a button
  to mark a raise.
- **I drew a Joker** is a marker beside the queue, and **Take the turn** begins it:
  clears what is over, adds the Multi-Action and running penalties, and goes action
  by action, with what weighs on each and what the result means. When one is over the
  next opens by itself; touching the result keeps it on screen.
- Each step starts with the weapon in hand; the swap button beside it opens a
  radial menu with the others. What weighs on the roll (Gang Up, Cover, Light…) is
  buttons with an icon and a value: tap to turn on, tap again to turn off.
- Reactions (evade, resist, interrupt, Free Attack) open at once, with no queue and
  none of the turn's penalties.
- For a power, modifiers only set it up: it is cast with the Activate button, in the
  footer. Those that need a touch then offer the Touch Attack.
- Saved presets of a power show under its card; tapping one puts it in the card.

</details>

### Skins

Ready-made looks and an editor to make your own.

<details>
<summary>See everything</summary>

- **Classic, Medieval, Sci-fi and Star Wars**, each in light and dark.
- **Custom**: starts from one of the others and opens an editor on the page, with
  the colors of the light and the dark version, fonts, text size and corners. A
  warning shows when a text gets hard to read over the chosen color.
- **Your own CSS** in the Custom skin, for what the editor does not reach:
  variables (`:root { --st-accent: teal; }`) or the `.st-*` classes listed there.
- **Skins from books**: a book can bring its own in `skins` (base, values of the
  variables for the light and the dark version, CSS). They show on the Skins
  page while the book is active, and *Put in a book* takes your Custom skin into
  one. CSS in a book cannot point to other sites.
- **Export and import** as `.css`. Only import files you trust: CSS can load
  images from other sites.
- **Safe mode**: open `#/skins?safe` if your CSS hides the interface.

</details>

### Languages

Interface and content in Portuguese and English, chosen separately.

<details>
<summary>See everything</summary>

- **Interface language**: Portuguese (pt-BR) and English (en).
- **Content language**: independent from the interface; the options come from
  the languages the active books declare.
- **Graceful fallback**: exact match → base language → first available.
- **One book carries many languages**: any text field (`name`, `summary`,
  `description`, `requirements`) may be a plain string or a
  `{ "pt-BR": …, "en": … }` map.

</details>

### Content editing

An item editor with the right fields for each type.

<details>
<summary>See everything</summary>

- **Built-in entry editor**: create, edit and delete entries in any user book.
- **Per-type fields**: the form shows the right fields for weapon, armor, gear,
  power, skill and creature entries.
- **Automatic canonical key** (derived from type + English name), with a manual
  override so translated editions line up as variations.
- **Toast notifications** on save.

</details>

### App

Installable, with light and dark themes, and no server.

<details>
<summary>See everything</summary>

- **Installable PWA** (manifest + service worker) with an "Install app" button.
- **Light/dark theme** toggle in the top bar, persisted.
- **Fixed-height layout** with scrolling confined to the content area — and the
  scrollbar only appears when it is actually needed.
- **Persisted preferences** (active books, favorites, variations, theme,
  languages, power builds, ignored links) via `localStorage`.
- **Zero backend**: static build, no account, no server. The only
  measurement is the visit count from Vercel Web Analytics.

</details>

## Running it

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # typecheck + production build
npm run typecheck      # type check only
npm run validate:books # validate every book JSON against the schema
npm run validate:books -- ../my-books      # the same, for a folder or file of yours
```

## Skill: turning a PDF into a book

[`skills/pdf-para-savagetools`](skills/pdf-para-savagetools/SKILL.md) (in Portuguese)
teaches Claude to bring a Savage Worlds book in PDF into the format of the app: it takes
the text out, lists what the book has, writes the entries with effects, requirements and
categories, and checks it all against the pages.

> [!WARNING]
> **Only for those who own the book, and only for their own use.**
>
> - You have to **own the book** you convert.
> - The result **may not be distributed**: not published, sold, shared or passed on, in
>   whole or in part, not even to your table.
> - **Only you may use it.** Another player needs a copy of their own and a conversion of
>   their own.
>
> The skill asks you to confirm this before it opens the PDF, refuses protected files and
> marks the book it makes as personal use. This repository takes no converted books: do not
> send them in commits, issues or pull requests.

**Install**

- **Claude (web or desktop):** zip the folder `skills/pdf-para-savagetools` and upload it in
  the skills settings.
- **Claude Code:** copy the folder to `~/.claude/skills/`.

**Use**

1. Attach the PDF and ask: *"I own this book. Convert it to SavageTools, for my own use."*
2. Confirm that you own the book and will not distribute the result.
3. Large books are converted by chapters: say where to start.
4. Take the `<book>-uso-pessoal.json` and import it under **Books → Upload book (JSON)**. It
   stays in your browser only.
5. Read the report: it says what was left out and what to check with the book open.

It also works for a single chapter, or to fix a book already converted. Books of **other
systems** need their rules converted, which it does not do.

## Book format

```jsonc
{
  "id": "my-book",
  "title": "My Book",
  "abbrev": "MB",
  "languages": ["pt-BR", "en"],
  "category": "homebrew",              // core | compendium | homebrew | example
  "skins": [{                           // looks the book brings
    "id": "dunes", "name": { "pt-BR": "Dunas", "en": "Dunes" },
    "base": "medieval",                 // classic | medieval | scifi | starwars
    "light": { "--st-accent": "#8a3b12" }, "dark": { "--st-accent": "#e0a040" }
  }],
  "branch": ["star-wars"],              // optional: branch that holds all of this book
  "categories": {                       // names of the categories the book makes up
    "star-wars": { "pt-BR": "Star Wars", "en": "Star Wars" }
  },
  "cover": "data:image/jpeg;base64,…", // optional — one is generated if missing
  "entries": [ /* ... */ ]
}
```

### Entry format

Each Edge, weapon, power or creature is an entry: name, category, effects and options.

<details>
<summary>See the full reference</summary>

```jsonc
{
  "id": "edge.alerta",
  "key": "edge:alertness",        // canonical dedup key (always English)
  "type": "edge",                 // edge | hindrance | power | skill | gear |
                                  // weapon | armor | vehicle | ancestry |
                                  // rule | setting-rule | bestiary
  "name": { "pt-BR": "Alerta", "en": "Alertness" },
  "category": "background",       // the submenu; use a ready one or make up yours
  "subcategory": "…",             // optional: group inside the category
  "path": ["…", "…"],             // optional: the exact place in the tree
  "rank": "novice",               // novice | seasoned | veteran | heroic | legendary
  "requirements": "…",
  "summary": "…",
  "description": "…",
  "page": 40,
  "tags": [],
  "fields": {}                    // type-specific data (pp, damage, range, …)
}
```

#### Sorting into categories

The book draws its own tree, as deep as it wants. It becomes the submenus, the
buttons above the lists and the groups inside them.

| Field | What it does | Example |
|---|---|---|
| `branch` (book) | First steps of the tree, for the whole book | `["star-wars"]` |
| `category`, `subcategory` | What the thing **is** and **which** one; they follow `branch` | `"weapon-mods"`, `"blaster"` |
| `path` (entry) | The exact place, instead of all the above | `["star-wars", "weapons", "rare"]` |
| `categories` (book) | Name of each step and, if wanted, its order among siblings | `{ "melee": { "name": { "en": "Melee" }, "order": 1 } }` |
| `rules.fittings` | What each modification goes in; shown as *Goes in* and *Takes* | `{ "part": { "tag": "…" }, "hosts": [{ "tag": "…" }] }` |

1. A setting with a lot of its own uses `branch`: all of it stays in one branch,
   apart from the core book.
2. The ready names are in `src/i18n/categories.ts` (`melee`, `ranged`,
   `vehicle-weapon`, `ship-weapon`, `weapon-mods`, `vehicles`, `consumables`,
   `beasts`…); what the book writes in `categories` comes before them.
3. With `order` the steps come in that order; without it, by name.
4. `category` still counts for the rules (Hindrance severity, power modifiers),
   even when `path` changes the place.
5. `npm run validate:books` warns about steps with no name, modifications with
   nowhere to go and undivided lists of more than 60 entries.

Optional `fields` the app understands:

| Field | On | What it does |
|---|---|---|
| `req` | edge | Structured conditions: `rank`, `edge`, `hindrance`, `trait` + `die`, `power`, `any`, `text` |
| `source`, `alignment`, `base`, `upgrades` | power | Arcane skill, alignment, power that lends its modifiers, costlier versions |
| `traits` | ancestry | `[{code, value, name}]`; copied to the sheet |
| `grades`, `slots` | gear | Grades of the item; the app asks which and works out the price |
| `effects` | edge, hindrance, ability, item, part | What changes on the sheet; see Effects |
| `optionList` | edge | Key of the rule with the options to pick from; see Option lists |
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

#### Effects

`effects` is a list, and each item says what changes on the sheet:

```jsonc
"effects": [
  { "stat": "parry", "add": 1 },
  { "stat": "roll", "trait": "Notice", "add": 2 },
  { "stat": "roll", "trait": "Spirit", "add": 2,
    "when": "situation", "text": { "pt-BR": "em Testes de Medo", "en": "on Fear checks" } }
]
```

`add` adds, `times` multiplies and `set` replaces. The number can be fixed, `"G"` or
`"2G"` (by the item's grade), or a list with one value per grade. In a hindrance the list
is the Minor amount and the Major one: `"add": [-1, -2]`.

| `stat` | What it changes |
|---|---|
| `parry`, `toughness`, `armor`, `naturalArmor`, `size`, `pace`, `running`, `fly` | Derived stats |
| `roll`, `attribute`, `skill` (with `trait`) | Bonus to the roll; more die types in the attribute or skill |
| `start`, `natural` (with `set`) | Starting die of the one in `trait`; natural weapon |
| `wounds`, `ignoreWounds`, `bennies`, `pp` | Wound limit, penalties ignored, Bennies, Power Points |
| `load`, `minStr` | Strength counted as higher for load and for Minimum Strength |
| `edges`, `attributePoints`, `skillPoints` | Creation points |
| `attack`, `damage`, `ap`, `range`, `reach`, `shots`, `rof`, `raiseDie`, `raiseDamage` | Weapons |
| `property` (with `grant` or `remove`) | Gives the item a property or takes one away, by the key of its rule |

With `"when": "situation"` and a `text`, it only counts when the player ticks it, and
`stat` may also be `any-roll`, `powerRoll`, `powerDamage` or `targetResist`. With
`"when": "unarmored"` it counts only without torso armor. The names in `trait` are those
of skills and attributes, in Portuguese or English.

Edges, hindrances and ancestries only change the sheet by what they state there. For
items without `effects` the app still tries to read the Portuguese `fields.notes`
("Dano +G").

#### Option lists

When a rule asks for a choice, a rule entry lists the options in `fields.options`
(`[{key, name, text, effects}]`) and the edge points to it with `fields.optionList`. The
sheet shows the menu and adds the effects of what is picked.

#### Other fields

`imageFull`, on the entry itself, is the large version of `image`.
`"autolink": false`, also there, keeps a common word ("Light") from linking inside texts.

On the book, `requires` lists the `id`s of the books it builds on.

</details>

### Setting rules

What the setting has of its own, such as grades, builders, trackers and eras.

<details>
<summary>See the full reference</summary>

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

In a build part, the price and what it takes up may be a number or a sum with a
field of the base: `"10000*size"`, `"size/2"` (rounded up), `"size"`. The part's
`max` field says how many times it can be fitted.

Only `id`, `type` and `name` are required. **`id` and `key` are always in
English** (language-stable) and are auto-derived from type + the English name
when omitted. A Portuguese-only book must set `key` explicitly in English (e.g.
`"key": "edge:alertness"`) to line up as a variation of an existing object.

</details>

## Project layout

<details>
<summary>See the folders</summary>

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
  lib/                       dedupe, filters, search, SWADE rules, effects,
                             requirements, builder, rolls
  lib/dice3d/                3D dice and coin (loaded only when needed)
  store/                     library and preferences, characters, builds
  hooks/                     derived selectors (groups, entries, i18n, PWA)
  components/                NavBar, DataTable, FilterBox, Omnisearch,
                             EntryView, EntryEditor, PowerBuilderPanel…
  components/character/      sheet, cards, notebook, spellbook, dice
  pages/                     Home, Browse, EntryDetail, Favorites, Books,
                             Characters, CharacterPlay, Encounters, Builds, Skins
  i18n/                      UI dictionaries (en, pt-BR)
scripts/validate-books.mjs   book validation
```

</details>

## Stack

- Vite + React 18 + TypeScript
- React Router (hash router)
- Zustand + `localStorage` persistence
- IndexedDB for the books
- Fuse.js fuzzy search
- three.js for the 3D dice
- Tailwind CSS (dark theme by default)

## Built with Claude

This project was **developed using [Claude](https://claude.ai) (Claude Code) by
Anthropic** — from the app architecture and React components to the book JSON
format and the documentation you are reading.

## Disclaimer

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
homebrew. Your books and sheets are never sent to a server — there is no
backend and no user account. The site uses Vercel Web Analytics only to count
visits.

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
