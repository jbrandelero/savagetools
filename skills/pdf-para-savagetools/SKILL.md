---
name: pdf-para-savagetools
description: Converte o PDF de um livro de Savage Worlds (SWADE) que a pessoa possui em um livro JSON do SavageTools, só para uso pessoal dela. Extrai o texto do PDF (duas colunas, tabelas, OCR), faz o inventário, escreve Vantagens, Complicações, poderes, equipamento, raças, regras e bestiário no formato do app, com efeitos, requisitos e árvore de categorias, e confere tudo contra as páginas. Use sempre que a pessoa mandar um PDF de Savage Worlds e quiser usá-lo no SavageTools ou Swade Tools, falar em "passar o livro para o app", "converter PDF em JSON", "importar meu compêndio", ou quiser completar, corrigir ou validar um livro convertido assim. Para livros de outros sistemas (D&D, Lancer, Cyberpunk), que pedem conversão de regras, prefira migrar-rpg-savage, se existir.
---

# PDF para livro do SavageTools

## Antes de tudo: de quem é o livro e para quem é o resultado

Livros de RPG têm dono. Esta skill passa para outro formato um livro que a pessoa **já tem**, para ela usar na mesa dela. As condições são três, e nenhuma é negociável:

1. **A pessoa precisa possuir o livro**: comprou o PDF ou o exemplar, ou recebeu do editor ou do autor.
2. **O resultado não pode ser distribuído**: nem de graça, nem em parte. Isso inclui repositório público, link compartilhado, grupo, servidor de Discord e mandar para o resto da mesa.
3. **Só essa pessoa pode usar o resultado.** Outro jogador que queira o livro no app precisa ter o seu exemplar e fazer a sua própria conversão.

**Diga isso e peça a confirmação antes de abrir o PDF**, com estas palavras ou parecidas:

> Antes de começar: esta conversão é só para quem possui o livro. O arquivo que eu gerar é para seu uso pessoal: não pode ser publicado, compartilhado nem repassado, nem para a sua mesa. Você possui este livro e concorda com isso?

Espere um "sim" claro. Se a pessoa já afirmou as duas coisas no pedido, basta lembrar a regra em uma frase e seguir. A confirmação vale para um livro; outro PDF pede outra.

Não converta quando:
- ela diz que não tem o livro, que baixou de um site de cópias, ou que é de outra pessoa;
- ela quer publicar, vender ou repassar o resultado;
- o PDF pede senha para abrir ou tem proteção (DRM). Não quebre a proteção: peça o arquivo que a loja entrega para ela.

Se a marca-d'água traz o nome de outra pessoa, pergunte antes de continuar. Ao recusar, ofereça o que dá para fazer: um livro com material próprio dela, ou com conteúdo cuja licença permita (e aí siga a licença).

Durante e depois do trabalho:
- Entregue o arquivo **só para ela**, na conversa ou na pasta dela. Não publique em artefato, página, projeto compartilhado ou Git. Se ela pedir para subir em um repositório, lembre a regra e não suba.
- `montar.py` põe no livro uma entrada "Uso pessoal" e o sufixo `-uso-pessoal` no nome do arquivo. Não os retire.
- **Registre as regras com texto seu.** Cada entrada diz tudo o que a regra faz (números, condições, exceções) em frases novas e curtas, com o número da página. Ficção, exemplos longos, contos e ilustrações ficam no livro. Isso respeita o autor e deixa a consulta mais rápida: quem quiser o texto inteiro abre o livro na página indicada.
- Termine a entrega repetindo a regra em uma frase.

## O que você entrega

Um arquivo `<livro>-uso-pessoal.json` que passa em `validar.py` com 0 erros, tem todas as entradas do inventário, e um relatório curto: o que entrou, o que ficou de fora e o que a pessoa deve conferir.

## Referências

| Arquivo | Leia quando |
|---|---|
| [extracao.md](references/extracao.md) | For tirar o texto do PDF, ou ele vier embaralhado |
| [tipos.md](references/tipos.md) | For escrever entradas: campos de cada tipo, com exemplos |
| [efeitos.md](references/efeitos.md) | Uma entrada mudar números da ficha, pedir requisito ou dar escolha |
| [cenario.md](references/cenario.md) | O livro tiver árvore própria, montagem de veículos, contadores, graus ou eras |
| [revisao.md](references/revisao.md) | Antes de cada entrega |

| Script | Para quê |
|---|---|
| `scripts/extrair.py` | PDF → um texto por página, já em ordem de leitura, e um índice |
| `scripts/montar.py` | Junta as partes, cria `id` e `key`, põe o aviso e grava o livro |
| `scripts/validar.py` | Esquema, chaves, referências, requisitos, efeitos, categorias |
| `scripts/conferir.py` | Compara com o inventário e com o PDF: o que falta, número que não está na página, texto copiado |

Precisam de Python 3 com `pdfplumber` e `jsonschema`; para páginas escaneadas, também `poppler-utils` e `tesseract` com o idioma do livro.

`assets/book.schema.json` e `assets/categorias.json` são cópias. Se puder, use o esquema atual de `github.com/jbrandelero/savagetools` (`src/schema/book.schema.json`), porque ele muda; passe com `--esquema`.

## Passo a passo

Trabalhe em uma pasta própria, uma por livro:

```
trabalho/
  paginas/p001.txt …   indice.json      (extrair.py)
  livro.json                            cabeçalho do livro
  inventario.json                       tudo o que o livro tem
  partes/10-vantagens.json …            entradas, por capítulo
```

### 1. Confirmar a posse
Veja acima. Nada antes disso.

### 2. Extrair e reconhecer
```bash
python3 scripts/extrair.py livro.pdf -o trabalho
```
Leia o resumo: páginas sem texto (escaneadas), colunas, diferença entre a página do arquivo e a impressa. Depois leia o sumário e olhe a imagem de uma página de cada tipo (texto corrido, tabela, ficha de criatura): o texto extraído engana, e a imagem não.

Descubra também:
- **Edição.** SWADE serve direto. Livros de edições antigas (Deluxe, Explorer) têm regras que mudaram: pergunte se é para manter como está ou atualizar, e marque o que atualizou.
- **Tamanho.** Um livro grande não cabe em uma leva. Diga o plano por capítulos e entregue por partes, começando pelo que a pessoa vai usar primeiro.
- **O que já existe.** Se ela tem o livro básico no app, não repita: uma Vantagem idêntica à do básico não entra de novo; uma versão alterada usa a **mesma `key`** e vira variação.

### 3. Fazer o inventário
Antes de escrever qualquer entrada, liste **tudo** em `inventario.json`, a partir das páginas e não da memória:

```json
[{ "type": "edge", "name": "Nome no livro", "page": 41 }]
```

`page` é a página impressa. Sem essa lista, o que falta só aparece no meio de uma sessão. Cruze com as tabelas-resumo e o índice remissivo do próprio livro.

### 4. Desenhar a árvore
Decida as categorias antes de escrever (veja [cenario.md](references/cenario.md)). Um cenário com muito conteúdo próprio ganha um `branch`; um compêndio de regras costuma usar só as categorias prontas.

### 5. Escrever as entradas
Um arquivo por capítulo em `partes/`, cada um com uma lista de entradas. Comece por regras, propriedades e perícias, porque o resto aponta para elas.

Para cada entrada: abra a página, entenda a regra, escreva com texto seu, preencha `fields` e `page`. O número que a ficha usa vai em campo ou em efeito, e não só no texto. Não invente o que o livro não diz: se um dado falta, deixe o campo fora e anote no relatório.

Tabelas de armas e equipamento rendem mais com um script que lê a linha e gera as entradas; confira a primeira, a última e três do meio com a imagem.

### 6. Montar, validar e conferir
Depois de **cada** capítulo, e não só no fim:
```bash
python3 scripts/montar.py trabalho
python3 scripts/validar.py trabalho/*-uso-pessoal.json --com swade-core.json
python3 scripts/conferir.py trabalho
```
`--com` recebe os outros livros que este cita (o básico, por exemplo). Corrija em `partes/` e monte de novo; o que for corrigido só no livro final se perde na próxima montagem.

### 7. Revisar e entregar
Siga [revisao.md](references/revisao.md). Envie o arquivo, diga como importar (**Livros → Enviar livro (JSON)**), e feche com:

> Lembrando: este arquivo é só para seu uso, porque você possui o livro. Não publique nem repasse.

## Pedidos menores

- **Só um capítulo ou uma tabela:** os mesmos passos, com inventário só dele. A confirmação de posse continua.
- **Corrigir um livro já convertido:** edite `partes/`, se existir; senão, trabalhe em cópia do JSON e rode `validar.py`.
- **Traduzir junto:** guarde os dois idiomas em `{ "pt-BR": …, "en": … }`. Use os termos da edição brasileira quando a pessoa tiver o livro básico em português; na dúvida, pergunte.
