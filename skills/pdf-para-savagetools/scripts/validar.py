#!/usr/bin/env python3
"""Valida um livro do SavageTools.

  validar.py livro.json [--com swade-core.json outro.json] [--esquema book.schema.json]

ERRO impede o uso ou mostra algo errado; AVISO pede uma olhada. Sai com 1 se houver erro."""
import argparse, json, re, sys
from collections import Counter
from pathlib import Path

try:
    import jsonschema
except ImportError:
    sys.exit('Falta o jsonschema: pip install jsonschema')

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
STATS = set(('attack damage ap parry armor toughness size pace running minStr range shots raiseDie load wounds '
             'ignoreWounds bennies attributePoints skillPoints skill raiseDamage pp naturalArmor edges reach fly '
             'dice rof roll attribute start natural property any-roll powerRoll powerDamage targetResist cost').split())
SO_SITUACAO = {'any-roll', 'powerRoll', 'powerDamage', 'targetResist'}
COM_TRACO = {'roll', 'attribute', 'skill', 'start'}
RANKS = ['novice', 'seasoned', 'veteran', 'heroic', 'legendary']
REQ = {'rank', 'edge', 'hindrance', 'trait', 'die', 'power', 'ancestry', 'any', 'text'}
CHAVE = re.compile(r'^[a-z][a-z-]*:[a-z0-9][\w-]*$')
CAMPOS_CHAVE = ['assembly', 'requires', 'requiresAny', 'optionList', 'base', 'edges', 'hindrances', 'ancestry', 'req']
ESPERADO = {
    'weapon': ['damage'], 'power': ['pp', 'range', 'duration'], 'skill': ['attribute'],
    'bestiary': ['attributes', 'skills', 'pace', 'parry', 'toughness'],
}
ATRIBUTOS = {'agilidade', 'agility', 'astucia', 'smarts', 'espirito', 'spirit', 'forca', 'strength', 'vigor'}


def textos(v):
    return [v] if isinstance(v, str) else list(v.values()) if isinstance(v, dict) else []


def chaves(v):
    if isinstance(v, str):
        return [v] if CHAVE.match(v) else []
    if isinstance(v, dict):
        return [k for x in v.values() for k in chaves(x)]
    return [k for x in v for k in chaves(x)] if isinstance(v, list) else []


def dobrar(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)).strip()


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('livro')
    a.add_argument('--com', nargs='*', default=[])
    a.add_argument('--esquema', default=str(ASSETS / 'book.schema.json'))
    A = a.parse_args()
    ler = lambda f: json.loads(Path(f).read_text(encoding='utf-8'))
    d, outros = ler(A.livro), [ler(f) for f in A.com]
    prontas = ler(ASSETS / 'categorias.json')
    erros, avisos = [], []
    for e in list(jsonschema.Draft7Validator(ler(A.esquema)).iter_errors(d))[:40]:
        onde = list(e.absolute_path)
        nome = ''
        if len(onde) > 1 and onde[0] == 'entries':
            x = d['entries'][onde[1]]
            nome = f" ({x.get('key') or x.get('name')})"
        erros.append(f"esquema: {'/'.join(map(str, onde))}{nome}: {e.message[:160]}")
    entradas = d.get('entries', [])
    vistos = Counter(e.get('key') for e in entradas)
    erros += [f'chave repetida: {k}' for k, n in vistos.items() if n > 1]
    erros += [f'id repetido: {k}' for k, n in Counter(e.get('id') for e in entradas).items() if n > 1 and k]
    K = {e['key']: e for b in outros + [d] for e in b.get('entries', []) if e.get('key')}
    dados = {b['id'] for b in outros} | {d.get('id')}
    faltam = [r for r in d.get('requires', []) if r not in dados]
    if faltam:
        avisos.append(f"livros de `requires` não passados em --com: {', '.join(faltam)}; chaves ausentes viram aviso")
    pericias = {dobrar(t) for e in K.values() if e['type'] == 'skill' for t in textos(e['name'])}
    regras = d.get('rules', {})
    stats = STATS | {s for b in regras.get('builds', []) for s in b.get('stats', [])}

    def aponta(de, k):
        if k not in K:
            (avisos if faltam else erros).append(f'{de}: aponta para {k}, que não existe')

    def requisito(k, r):
        if not isinstance(r, dict) or not set(r) <= REQ or not r:
            erros.append(f'{k}: requisito que o app não entende: {r}')
            return
        if 'rank' in r and r['rank'] not in RANKS:
            erros.append(f"{k}: Estágio desconhecido {r['rank']}")
        if 'trait' in r and 'die' not in r:
            avisos.append(f'{k}: requisito de característica sem `die`')
        for t in ([r['trait']] if isinstance(r.get('trait'), str) else r.get('trait', [])):
            traco(k, t)
        for x in r.get('any', []):
            requisito(k, x)

    def traco(k, t):
        n = dobrar(t)
        if n not in ATRIBUTOS and n not in pericias and pericias and n not in ('pericia arcana', 'arcane skill', 'evasao', 'evasion'):
            avisos.append(f'{k}: característica desconhecida "{t}"')

    def efeitos(k, lista):
        if not isinstance(lista, list):
            erros.append(f'{k}: effects deve ser lista')
            return
        for x in lista:
            s = x.get('stat')
            if s not in stats:
                erros.append(f'{k}: efeito com stat desconhecido: {s}')
            if s in COM_TRACO:
                traco(k, x['trait']) if x.get('trait') else erros.append(f'{k}: efeito {s} sem `trait`')
            if x.get('when') == 'situation' and not x.get('text'):
                erros.append(f'{k}: efeito de situação sem `text`')
            if s in SO_SITUACAO and x.get('when') != 'situation':
                erros.append(f'{k}: {s} só funciona com "when": "situation"')
            if s == 'property':
                for c in (x.get('grant'), x.get('remove')):
                    if c:
                        aponta(k, c)
            elif not any(c in x for c in ('add', 'times', 'set')):
                erros.append(f'{k}: efeito {s} sem add, times ou set')

    nomes = d.get('categories', {})
    sem_nome, soltas = set(), Counter()
    for e in entradas:
        k, f = e.get('key') or str(e.get('name')), e.get('fields') or {}
        if e.get('key') and not CHAVE.match(e['key']):
            erros.append(f'{k}: key deve ser tipo:nome-em-ingles')
        for c in CAMPOS_CHAVE:
            for x in chaves(f.get(c)):
                aponta(k, x)
        if 'req' in f:
            for r in f['req'] if isinstance(f['req'], list) else [f['req']]:
                requisito(k, r)
        elif e['type'] == 'edge' and not e.get('requirements'):
            avisos.append(f'{k}: Vantagem sem requisitos')
        if 'effects' in f:
            efeitos(k, f['effects'])
        for t in f.get('traits', []) if isinstance(f.get('traits'), list) else []:
            efeitos(k, t.get('effects', []))
        for o in f.get('options', []) if isinstance(f.get('options'), list) else []:
            if isinstance(o, dict):
                efeitos(f"{k} › {o.get('key')}", o.get('effects', []))
        if e['type'] == 'hindrance' and e.get('category') not in ('minor', 'major', 'minor/major'):
            erros.append(f'{k}: Complicação precisa de category minor, major ou minor/major')
        if e['type'] in ('edge', 'power') and e.get('category') != 'modifier' and not e.get('rank'):
            avisos.append(f'{k}: sem rank')
        if not (e['type'] == 'power' and e.get('category') == 'modifier'):
            falta = [c for c in ESPERADO.get(e['type'], []) if c not in f]
            if falta:
                avisos.append(f"{k}: sem {', '.join(falta)}")
        if e['type'] == 'power':
            for t in textos(e.get('description', '')):
                m = re.split(r'(?:^|\n)(?:Modificadores?|Modifiers?)\s*:?\s*\n', t)
                for l in m[1].split('\n') if len(m) > 1 else []:
                    if l.strip() and not re.match(r'.+?\([+\-−][^)]*\)\s*:?', l):
                        avisos.append(f'{k}: modificador fora do formato NOME (+1): texto → {l[:50]}')
        if e['type'] not in ('weapon', 'armor', 'gear', 'vehicle') and not e.get('description'):
            avisos.append(f'{k}: sem description')
        if 'page' not in e and 'uso-pessoal' not in e.get('tags', []):
            avisos.append(f'{k}: sem page')
        if e.get('subcategory') and not e.get('category'):
            erros.append(f'{k}: subcategory sem category')
        passos = e.get('path') or d.get('branch', []) + [c for c in (e.get('category'), e.get('subcategory')) if c]
        sem_nome |= {p for p in passos if p not in prontas and p not in nomes}
        if not (len(e['path']) > 1 if e.get('path') else e.get('subcategory')):
            soltas[' / '.join([e['type']] + passos)] += 1
    for p in sorted(sem_nome):
        erros.append(f'categoria sem nome: "{p}" (dê um em `categories`, ou use uma de assets/categorias.json)')
    avisos += [f'{n} entradas em {p}: divida em subcategorias' for p, n in soltas.items() if n > 60]
    for x in chaves({c: regras.get(c) for c in ('trackers', 'powerSources')}):
        aponta('rules', x)
    if not any('uso-pessoal' in e.get('tags', []) for e in entradas):
        erros.append('falta a entrada "Uso pessoal": gere o livro com montar.py')
    for x in erros:
        print('ERRO ', x)
    # O mesmo aviso em muitas entradas vira uma linha só.
    grupos = {}
    for x in avisos:
        k, _, m = x.partition(': ')
        grupos.setdefault(m or k, []).append(k)
    for m, ks in grupos.items():
        print('AVISO', f"{m} — {len(ks)}: {', '.join(ks[:6])}{'…' if len(ks) > 6 else ''}" if m != ks[0] else m)
    print(f"\n{len(entradas)} entradas {dict(Counter(e['type'] for e in entradas))}\nERROS {len(erros)}, AVISOS {len(avisos)}")
    sys.exit(bool(erros))


if __name__ == '__main__':
    main()
