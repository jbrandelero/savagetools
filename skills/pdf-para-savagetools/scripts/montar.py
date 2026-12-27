#!/usr/bin/env python3
"""Monta o livro: livro.json + partes/*.json -> <id>-uso-pessoal.json

  montar.py trabalho [-o pasta]

Cria `key` e `id` que faltarem, tira campos vazios e põe a entrada "Uso pessoal"."""
import argparse, json, re, sys, unicodedata
from pathlib import Path

AVISO = {
    'type': 'rule', 'category': 'core', 'autolink': False, 'tags': ['uso-pessoal'],
    'name': {'pt-BR': 'Uso pessoal', 'en': 'Personal use'},
    'summary': {'pt-BR': 'Só para quem possui o livro. Não distribua.',
                'en': 'Only for the owner of the book. Do not distribute.'},
    'description': {
        'pt-BR': 'Este arquivo foi feito por quem possui o livro original, para uso próprio.\n· Só essa pessoa pode usá-lo.\n· Ele não pode ser publicado, vendido, compartilhado nem repassado, no todo ou em parte.\n· Outro jogador precisa ter o seu próprio exemplar e fazer a sua própria conversão.\nOs direitos do livro são dos autores e da editora.',
        'en': 'This file was made by the owner of the original book, for their own use.\n· Only that person may use it.\n· It may not be published, sold, shared or passed on, in whole or in part.\n· Another player needs a copy of their own and a conversion of their own.\nThe rights to the book belong to its authors and publisher.'},
}


def slug(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r"['’]", '', s)).strip('-')


def limpar(v):
    if isinstance(v, dict):
        return {k: x for k, x in ((k, limpar(x)) for k, x in v.items()) if x not in (None, '', {})}
    return [limpar(x) for x in v] if isinstance(v, list) else v.strip() if isinstance(v, str) else v


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('trabalho')
    a.add_argument('-o', '--saida')
    A = a.parse_args()
    raiz = Path(A.trabalho)
    livro = json.loads((raiz / 'livro.json').read_text(encoding='utf-8'))
    if not livro.get('id'):
        sys.exit('livro.json sem "id"')
    entradas, erros, vistos, sem_en = [], [], {}, []
    for f in sorted((raiz / 'partes').glob('*.json')):
        try:
            lista = json.loads(f.read_text(encoding='utf-8'))
        except ValueError as e:
            erros.append(f'{f.name}: JSON inválido: {e}')
            continue
        for e in lista:
            e = limpar(e)
            nome = e.get('name')
            if not nome or not e.get('type'):
                erros.append(f'{f.name}: entrada sem name ou type: {str(e)[:80]}')
                continue
            if not e.get('key'):
                en = nome.get('en') if isinstance(nome, dict) else None
                if not en and 'en' not in livro.get('languages', [])[:1]:
                    sem_en.append(f'{f.name}: {nome}')
                e['key'] = f"{e['type']}:{slug(en or (nome if isinstance(nome, str) else next(iter(nome.values()))))}"
            e.setdefault('id', e['key'].replace(':', '.'))
            if e['key'] in vistos:
                erros.append(f"{f.name}: chave repetida {e['key']} (já em {vistos[e['key']]})")
            vistos[e['key']] = f.name
            entradas.append(e)
    if erros:
        sys.exit('\n'.join(['Nada gravado:'] + erros))
    k = f"rule:personal-use-{livro['id']}"
    aviso = {'type': 'rule', 'key': k, 'id': k.replace(':', '.'), **{c: v for c, v in AVISO.items() if c != 'type'}}
    livro['entries'] = [aviso] + [e for e in entradas if e['key'] != k]
    destino = Path(A.saida or raiz) / f"{livro['id']}-uso-pessoal.json"
    destino.write_text(json.dumps(livro, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{destino}: {len(entradas)} entradas')
    for s in sem_en:
        print(f'AVISO key feita do nome em português; escreva a key em inglês: {s}')


if __name__ == '__main__':
    main()
