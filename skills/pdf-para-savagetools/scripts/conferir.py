#!/usr/bin/env python3
"""Compara o livro montado com o inventário e com as páginas do PDF.

  conferir.py trabalho [--copia 12]

Mostra: o que está no inventário e não no livro (e o contrário), números de `fields` que não
aparecem perto do nome dela na página, e trechos com N ou mais palavras seguidas iguais às do PDF."""
import argparse, json, re, sys, unicodedata
from pathlib import Path


def dobrar(s):
    s = unicodedata.normalize('NFD', s.lower().replace('−', '-').replace('–', '-'))
    return ''.join(c for c in s if not unicodedata.combining(c))


palavras = lambda s: re.findall(r'[a-z0-9]+', dobrar(s))
textos = lambda v: [v] if isinstance(v, str) else list(v.values()) if isinstance(v, dict) else []
nome = lambda s: ' '.join(palavras(s))


def valores(v):
    if isinstance(v, str):
        return [v]
    if isinstance(v, dict):
        return valores(v.get('pt-BR') or next(iter(v.values()), ''))
    return []


NUM = re.compile(r'd?\d+(?:\.\d+)*')


def perto(t, e):
    """O pedaço da página que trata da entrada: a linha da tabela, ou o texto depois do nome."""
    t = t.replace(',', '.')
    ls = t.split('\n')
    nomes = [n for n in (nome(x) for x in textos(e['name'])) if n]
    achou = [i for i, l in enumerate(ls) if any(n in nome(l) for n in nomes)]
    if not achou:
        return t
    # A ficha de uma criatura é longa; a linha de uma tabela, não.
    alcance = 3 if e['type'] in ('weapon', 'armor', 'gear') else 60
    return '\n'.join(l for i in achou for l in ls[i:i + alcance])


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('trabalho')
    a.add_argument('--copia', type=int, default=12, help='palavras seguidas iguais que contam como cópia')
    A = a.parse_args()
    raiz = Path(A.trabalho)
    livros = list(raiz.glob('*-uso-pessoal.json'))
    if len(livros) != 1:
        sys.exit(f'Esperava um livro *-uso-pessoal.json em {raiz}, achei {len(livros)}. Rode montar.py.')
    es = [e for e in json.loads(livros[0].read_text(encoding='utf-8'))['entries'] if 'uso-pessoal' not in e.get('tags', [])]
    indice = json.loads((raiz / 'indice.json').read_text(encoding='utf-8'))
    pag = {int(f.stem[1:]): f.read_text(encoding='utf-8') for f in (raiz / 'paginas').glob('p*.txt')}
    problemas = 0

    inv = raiz / 'inventario.json'
    if inv.exists():
        lista = json.loads(inv.read_text(encoding='utf-8'))
        tem = {(e['type'], nome(t)) for e in es for t in textos(e['name'])}
        faltam = [i for i in lista if (i['type'], nome(i['name'])) not in tem]
        pedidos = {(i['type'], nome(i['name'])) for i in lista}
        extra = [e['key'] for e in es if not any((e['type'], nome(t)) in pedidos for t in textos(e['name']))]
        print(f'INVENTÁRIO {len(lista) - len(faltam)} de {len(lista)}')
        for i in faltam:
            print(f"  FALTA {i['type']}: {i['name']} (pág. {i.get('page', '?')})")
        if extra:
            print(f"  Fora do inventário: {', '.join(extra)}")
        problemas += len(faltam)
    else:
        print('INVENTÁRIO ausente: sem ele não dá para saber o que falta')
        problemas += 1

    dif = indice.get('diferenca')
    if dif is None:
        print('NÚMEROS não conferidos: "diferenca" está vazia em indice.json')
    else:
        achados = []
        for e in es:
            n = e.get('page')
            if n is None or n - dif not in pag:
                continue
            # A entrada pode continuar na página seguinte.
            t = ' '.join(pag.get(n - dif + i, '') for i in (0, 1))
            soltos = set(NUM.findall(perto(t, e)))
            fora = {}
            for c, v in (e.get('fields') or {}).items():
                for x in valores(v):
                    ruins = [m for m in NUM.findall(x.replace(',', '.')) if m not in soltos]
                    if ruins:
                        fora[c] = x[:60]
            if fora:
                achados.append(f"  {e['key']} (pág. {n}): {fora}")
        print(f'NÚMEROS que não estão na página: {len(achados)}')
        print('\n'.join(achados[:60]))
        problemas += len(achados)

    N = A.copia
    grams = {}
    for n, t in pag.items():
        w = palavras(t)
        for i in range(len(w) - N + 1):
            grams.setdefault(tuple(w[i:i + N]), n)
    copias = []
    for e in es:
        for c in ('summary', 'description', 'fields'):
            v = e.get(c)
            for t in (textos(v) if c != 'fields' else [x for y in (v or {}).values() for x in valores(y)]):
                # Linha de dados (atributos, perícias, preços) é igual em qualquer texto.
                if len(re.findall(r'\d', t)) * 6 > len(t.split()) * 4 and c == 'fields':
                    continue
                w = palavras(t)
                h = next((i for i in range(len(w) - N + 1) if tuple(w[i:i + N]) in grams), None)
                if h is not None:
                    copias.append(f"  {e['key']} ({c}): \"{' '.join(w[h:h + N])}…\"")
                    break
    print(f'TRECHOS iguais ao livro ({N}+ palavras): {len(copias)}. Reescreva com texto seu.')
    print('\n'.join(copias[:60]))
    problemas += len(copias)
    print(f"\n{'Tudo certo' if not problemas else f'{problemas} ponto(s) para ver'}")
    sys.exit(bool(problemas))


if __name__ == '__main__':
    main()
