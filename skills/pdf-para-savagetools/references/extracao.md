# Tirar o texto do PDF

```bash
python3 scripts/extrair.py livro.pdf -o trabalho                 # tudo
python3 scripts/extrair.py livro.pdf -o trabalho --paginas 40-62 # páginas do arquivo
python3 scripts/extrair.py livro.pdf -o trabalho --ocr por       # OCR só nas páginas sem texto
python3 scripts/extrair.py livro.pdf --tabelas 55                # tabelas de uma página, em JSON
```

O resultado é um `paginas/pNNN.txt` por página (NNN = página do arquivo) e `indice.json`, com:
- `diferenca`: página impressa − página do arquivo. `page` nas entradas é sempre a **impressa**.
- `paginas[].colunas` e `paginas[].sem_texto`.
- `sumario`: os marcadores do PDF, quando existem.

## Ver a página
O texto perde negrito, caixas e colunas de tabela. Sempre que algo parecer estranho, gere a imagem e olhe:
```bash
pdftoppm -r 110 -f 55 -l 55 -png livro.pdf /tmp/pag
```

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| Frases das duas colunas misturadas | Rode com `--colunas 2`; em página mista, recorte com `--colunas 1` e reordene olhando a imagem |
| Tabela virou linhas sem coluna | `--tabelas N`. Se vier vazia, leia a imagem e transcreva os números |
| Letras coladas ou trocadas (`fi`, `fl`, acentos) | Fonte sem mapa de caracteres: `--ocr por --forcar --paginas N` |
| Palavra partida com hífen no fim da linha | O script já junta; confira nomes compostos |
| Símbolos de naipe, dado ou ícone sumiram | Veja a imagem. Curinga costuma ser um ícone antes do nome |
| Página inteira sem texto | Escaneada: OCR. Confira cada número com a imagem; OCR troca 1/l, 5/S, 8/B e perde o sinal de menos |
| `PDF protegido` | Pare. Peça à pessoa o arquivo que ela recebeu da loja; não remova a proteção |

## Onde os erros se escondem
- Menos (`-2`) que vira traço longo ou some.
- Resistência com armadura: `9 (2)` quebrada em duas linhas.
- Requisitos que continuam na linha seguinte.
- Notas de rodapé de tabela (`*`, `†`), que mudam a regra de uma linha.
- Texto de caixa lateral que entra no meio da entrada vizinha.
- Erratas: se a pessoa tiver a errata oficial, ela vale mais que o livro. Anote na descrição.
