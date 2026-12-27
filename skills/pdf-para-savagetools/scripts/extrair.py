#!/usr/bin/env python3
"""Tira o texto de um PDF, uma página por arquivo, em ordem de leitura.

  extrair.py livro.pdf -o trabalho [--paginas 10-40,55] [--colunas 1|2] [--ocr por [--forcar]]
  extrair.py livro.pdf --tabelas 55

Use só com livros que a pessoa possui. PDFs protegidos são recusados."""
import argparse, collections, json, re, subprocess, sys, tempfile
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    sys.exit('Falta o pdfplumber: pip install pdfplumber')


def paginas(texto, total):
    if not texto:
        return list(range(1, total + 1))
    out = []
    for p in texto.split(','):
        a, _, b = p.partition('-')
        out += range(int(a), int(b or a) + 1)
    return [n for n in out if 1 <= n <= total]


def linhas(palavras):
    """Junta palavras na mesma altura."""
    out = []
    for w in sorted(palavras, key=lambda w: (w['top'], w['x0'])):
        meio = (w['top'] + w['bottom']) / 2
        for l in reversed(out[-4:]):
            if l['top'] <= meio <= l['bottom']:
                l['w'].append(w)
                break
        else:
            out.append({'top': w['top'], 'bottom': w['bottom'], 'w': [w]})
    for l in out:
        l['w'].sort(key=lambda w: w['x0'])
    return out


def calha(palavras, largura):
    """Posição x do vão entre duas colunas, ou None."""
    if len(palavras) < 60:
        return None
    melhor = None
    for i in range(40, 61):
        x = largura * i / 100
        cruzam = sum(w['x0'] < x < w['x1'] for w in palavras)
        if melhor is None or cruzam < melhor[0]:
            melhor = (cruzam, x)
    cruzam, x = melhor
    esq = sum(w['x1'] <= x for w in palavras)
    dir_ = sum(w['x0'] >= x for w in palavras)
    # Em uma coluna só, quase toda linha tem palavra em cima do meio.
    if cruzam > len(linhas(palavras)) * 0.2 or min(esq, dir_) < len(palavras) * 0.2:
        return None
    # Centro do vão mais largo perto dali.
    a = max((w['x1'] for w in palavras if w['x1'] <= x), default=x)
    b = min((w['x0'] for w in palavras if w['x0'] >= x), default=x)
    return (a + b) / 2


def texto_de(ls):
    return [' '.join(w['text'] for w in l['w']) for l in ls]


def ler(pagina, colunas=None):
    ws = pagina.extract_words(x_tolerance=1.5, y_tolerance=2, keep_blank_chars=False)
    x = None if colunas == 1 else calha(ws, pagina.width)
    if x is None and colunas == 2:
        x = pagina.width / 2
    if x is None:
        return texto_de(linhas(ws)), 1
    # Título ou tabela de lado a lado separa blocos; dentro deles, esquerda e depois direita.
    out, esq, dir_ = [], [], []

    def fechar():
        out.extend(texto_de(linhas(esq)) + texto_de(linhas(dir_)))
        esq.clear(), dir_.clear()

    for l in linhas(ws):
        a = max((w['x1'] for w in l['w'] if w['x0'] < x), default=None)
        b = min((w['x0'] for w in l['w'] if w['x0'] >= x), default=None)
        # Uma palavra em cima do vão, ou só um espaço comum entre as duas metades.
        if a and (a > x or b and b - a < (l['bottom'] - l['top']) * 0.45):
            fechar()
            out.extend(texto_de([l]))
        else:
            for w in l['w']:
                (esq if w['x1'] <= x else dir_).append(w)
    fechar()
    return out, 2


def juntar(ls):
    """Desfaz a hifenização de fim de linha."""
    return re.sub(r'(?<=[a-zà-ú])[-\u00ad]\n(?=[a-zà-ú])', '', '\n'.join(ls)).replace('\u00ad', '')


def ocr(pdf, n, idioma):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['pdftoppm', '-r', '300', '-f', str(n), '-l', str(n), '-gray', '-png', pdf, d + '/p'], check=True)
        img = next(Path(d).glob('*.png'))
        r = subprocess.run(['tesseract', str(img), '-', '-l', idioma], capture_output=True, text=True)
        if r.returncode:
            sys.exit('OCR falhou: ' + r.stderr.strip()[:300])
        return r.stdout


def diferenca(textos):
    """Página impressa menos página do arquivo, pelo número solto no topo ou no pé."""
    c = collections.Counter()
    for n, t in textos.items():
        ls = [l for l in t.split('\n') if l.strip()]
        for l in ls[:2] + ls[-2:]:
            for m in re.findall(r'(?:^|\s)(\d{1,3})(?=\s|$)', l) if len(l) < 60 else []:
                c[int(m) - n] += 1
    if not c:
        return None
    d, vezes = c.most_common(1)[0]
    return d if vezes >= max(2, len(textos) * 0.3) else None


def sumario(pdf):
    try:
        out = []
        for nivel, titulo, dest, *_ in pdf.doc.get_outlines():
            out.append({'nivel': nivel, 'titulo': titulo})
        return out
    except Exception:
        return []


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('pdf')
    a.add_argument('-o', '--saida', default='trabalho')
    a.add_argument('--paginas')
    a.add_argument('--colunas', type=int, choices=[1, 2])
    a.add_argument('--ocr', metavar='IDIOMA', help='por, eng… só nas páginas sem texto')
    a.add_argument('--forcar', action='store_true', help='OCR também nas páginas com texto')
    a.add_argument('--tabelas', type=int, metavar='PAGINA')
    A = a.parse_args()
    try:
        pdf = pdfplumber.open(A.pdf)
    except Exception as e:
        if 'assword' in repr(e) or 'ncrypt' in repr(e):
            sys.exit('PDF protegido por senha. Peça à pessoa o arquivo que ela recebeu da loja; não remova a proteção.')
        sys.exit(f'O PDF não abriu ({e}). Pode estar danificado ou protegido: confira em um leitor de PDF.')
    if not pdf.doc.is_extractable:
        sys.exit('PDF protegido: o editor não permite extrair o texto. Pare aqui e não remova a proteção.')
    if A.tabelas:
        print(json.dumps(pdf.pages[A.tabelas - 1].extract_tables(), ensure_ascii=False, indent=1))
        return
    pasta = Path(A.saida, 'paginas')
    pasta.mkdir(parents=True, exist_ok=True)
    arq = Path(A.saida, 'indice.json')
    velho = json.loads(arq.read_text()) if arq.exists() else {}
    info = {p['pagina']: p for p in velho.get('paginas', [])}
    for n in paginas(A.paginas, len(pdf.pages)):
        pg = pdf.pages[n - 1]
        ls, cols = ler(pg, A.colunas)
        t = juntar(ls)
        vazia = len(t.strip()) < 40
        feito = bool(A.ocr and (vazia or A.forcar))
        if feito:
            t = juntar(ocr(A.pdf, n, A.ocr).split('\n'))
        (pasta / f'p{n:03d}.txt').write_text(t.strip() + '\n', encoding='utf-8')
        info[n] = {'pagina': n, 'letras': len(t), 'colunas': cols, 'sem_texto': vazia and not feito, 'ocr': feito}
        pg.close()
    textos = {int(f.stem[1:]): f.read_text(encoding='utf-8') for f in sorted(pasta.glob('p*.txt'))}
    dif = diferenca(textos)
    ps = [info[n] for n in sorted(info)]
    arq.write_text(json.dumps({'pdf': Path(A.pdf).name, 'total': len(pdf.pages), 'diferenca': dif,
                               'sumario': sumario(pdf), 'paginas': ps}, ensure_ascii=False, indent=1), encoding='utf-8')
    vazias = [p['pagina'] for p in ps if p['sem_texto']]
    print(f"{len(ps)} de {len(pdf.pages)} páginas em {pasta}")
    print(f"Duas colunas em {sum(p['colunas'] == 2 for p in ps)}; OCR em {sum(p['ocr'] for p in ps)}")
    print(f"Sem texto (escaneada ou só arte): {vazias or 'nenhuma'}")
    if dif is None:
        print('Página impressa: não deu para descobrir. Veja na imagem e escreva "diferenca" em indice.json')
    else:
        print(f'Página impressa = página do arquivo {dif:+d}')


if __name__ == '__main__':
    main()
