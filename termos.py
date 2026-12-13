#!/usr/bin/env python3
"""Almas Impuras - onde cada palavra-chave e cada carta citada aparece no texto das cartas.

Lê o texto das imagens de assets/cartas com o Tesseract (OCR em português; `apt-get install
tesseract-ocr tesseract-ocr-por`) e grava src/termos.js: window.TERMOS = {id: [[chave, x, y, l, a], ...]},
com a posição em % da carta. Na carta ampliada, passar o dedo ou o mouse por cima mostra a explicação
(TERMO_DESC em src/ui.js) ou a carta citada (chave "c:<id>").

Rodar de novo ao trocar a imagem de uma carta. Termo novo: incluir em TERMOS abaixo e em TERMO_DESC."""
import glob, os, re, subprocess, tempfile, unicodedata, difflib, json
from PIL import Image, ImageOps

# frases procuradas: chave -> variações (as mais longas primeiro, para "Troca Rápida" não virar "Rápida")
TERMOS = {
    'c:fusao': ['Isabel Eldrac e Amanda Mitler'],
    'c:baldric': ['Baldric Eldrac, o Cavaleiro do Tormento'],
    'c:amalia': ['Amalia Gowen, a Princesa de Crimson'],
    'c:isabel': ['Isabel Eldrac, a Princesa de Valandur'],
    'c:escudo': ['Escudo da Ignorância'],
    'c:espada': ['Espada da Honra'],
    'c:espadas': ['Espadas Luminosas'],
    'c:troca': ['Troca Rápida'],
    'c:pocao': ['Poção de Cura'],
    'c:lobo': ['Lobo Atroz'],
    'c:timur': ['Timur De Lest'],
    'c:amanda': ['Amanda Mitler'],
    'c:helena': ['Helena Crispin'],
    'c:victor': ['Victor Reynard'],
    'c:marko': ['Marko'],
    'c:cleiton': ['Cleiton'],
    'c:magma': ['Disparo de Magma'],
    'c:rudiguer': ['Rüdiguer Beenfrost'],
    'k:temporal': ['Temporal'],
    'k:ataque_rapido': ['Ataque Rápido'],
    'k:ataque_duplo': ['Ataque Duplo'],
    'k:escudo_feitico': ['Escudo de Feitiço'],
    'k:subir': ['Subir de Nível'],
    'k:municao': ['Munição Alquímica'],
    'k:alma': ['Pontos de Alma'],
    'k:ficha': ['ficha de ataque'],
    'k:reserva': ['reserva de mana'],
    'k:atropelar': ['Atropelar'],
    'k:barreira': ['Barreira'],
    'k:elusivo': ['Elusivo'],
    'k:oculto': ['Oculto'],
    'k:furia': ['Fúria'],
    'k:desafiador': ['Desafiador'],
    'k:esquiva': ['Esquiva'],
    'k:fugaz': ['Fugaz'],
    'k:consumivel': ['Consumível'],
    'k:paralisado': ['Paralisada', 'Paralisado', 'paraliso'],
    'k:imune': ['imune'],
    'k:rapida': ['Rápido', 'Rápida'],
    'k:lenta': ['Lento', 'Lenta'],
    'k:reacao': ['Reação'],
}
# a carta não explica a si mesma
PROPRIA = {'timur': 'timur', 'timur_up': 'timur', 'marko': 'marko', 'marko_up': 'marko', 'marko_tf': 'marko', 'marko_up_tf': 'marko',
           'troca': 'troca', 'isabel': 'isabel', 'amanda': 'amanda', 'espadas': 'espadas', 'helena': 'helena', 'victor': 'victor',
           'pocao': 'pocao', 'lobo': 'lobo', 'espada': 'espada', 'escudo': 'escudo', 'fusao': 'fusao', 'baldric': 'baldric', 'baldric_up': 'baldric',
           'amalia': 'amalia', 'amalia_up': 'amalia', 'cleiton': 'cleiton', 'cleiton_up': 'cleiton', 'magma': 'magma',
           'rudiguer': 'rudiguer', 'rudiguer_up': 'rudiguer'}

CAIXA = (150, 1170, 1350, 2045)   # caixa de texto das cartas (1500 x 2100; moldura nova, pergaminho)
norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())

def parecido(a, b):
    a, b = norm(a), norm(b)
    if not a or not b: return False
    if len(b) <= 3: return a == b
    return a == b or (abs(len(a) - len(b)) <= 2 and difflib.SequenceMatcher(None, a, b).ratio() >= .84)

def palavras(arq):
    im = Image.open(arq).convert('L')
    W, H = im.size
    x0, y0, x1, y1 = [round(v * W / 1500) if i % 2 == 0 else round(v * H / 2100) for i, v in enumerate(CAIXA)]
    corte = im.crop((x0, y0, x1, y1))
    # texto escuro no pergaminho (moldura nova); na moldura antiga era claro sobre fundo escuro
    corte = ImageOps.autocontrast(corte if sum(corte.getdata()) / (corte.width * corte.height) > 128 else ImageOps.invert(corte))
    with tempfile.NamedTemporaryFile(suffix='.png') as t:
        corte.save(t.name)
        tsv = subprocess.run(['tesseract', t.name, '-', '-l', 'por', '--psm', '6', 'tsv'], capture_output=True, text=True).stdout
    out = []
    for ln in tsv.splitlines()[1:]:
        c = ln.split('\t')
        if len(c) < 12 or not c[11].strip() or c[0] != '5': continue
        out.append({'t': c[11], 'linha': (c[2], c[3], c[4]), 'x': int(c[6]) + x0, 'y': int(c[7]) + y0, 'w': int(c[8]), 'h': int(c[9])})
    return out, W, H

# palavras que aparecem na frase da carta (itálico) e não são a palavra-chave: não marcar
IGNORAR = {'percepcao': ('k:oculto',)}

def procura(ws, W, H, eu):
    usada, achados = [False] * len(ws), []
    frases = sorted(((k, v) for k, vs in TERMOS.items() for v in vs), key=lambda kv: -len(kv[1].split()))
    for chave, frase in frases:
        if chave.startswith('c:') and PROPRIA.get(eu) == chave[2:]: continue
        if chave in IGNORAR.get(eu, ()): continue
        alvo = [p for p in frase.split() if norm(p)]
        for i in range(len(ws)):
            j, ok = i, []
            for p in alvo:
                while j < len(ws) and not norm(ws[j]['t']): j += 1   # pula "|" e pontuação solta
                if j >= len(ws) or usada[j] or not parecido(ws[j]['t'], p): ok = None; break
                ok.append(j); j += 1
            if not ok: continue
            for k in ok: usada[k] = True
            # um retângulo por linha (a frase pode quebrar de linha)
            grupos = {}
            for k in ok: grupos.setdefault(ws[k]['linha'], []).append(ws[k])
            for g in grupos.values():
                x, y = min(w['x'] for w in g), min(w['y'] for w in g)
                x2, y2 = max(w['x'] + w['w'] for w in g), max(w['y'] + w['h'] for w in g)
                m = 10
                achados.append([chave, round((x - m) / W * 100, 2), round((y - m) / H * 100, 2), round((x2 - x + 2 * m) / W * 100, 2), round((y2 - y + 2 * m) / H * 100, 2)])
    return achados

def main():
    tudo = {}
    for arq in sorted(glob.glob('assets/cartas/*.jpg')):
        eu = os.path.basename(arq)[:-4]
        ws, W, H = palavras(arq)
        a = procura(ws, W, H, eu)
        if a: tudo[eu] = sorted(a, key=lambda r: (r[2], r[1]))
        print(eu, ' '.join(sorted({r[0] for r in a})))
    with open('src/termos.js', 'w', encoding='utf-8') as f:
        f.write('/* Onde cada palavra-chave e carta citada aparece nas cartas (gerado por termos.py; não editar à mão).\n'
                '   [chave, x, y, largura, altura] em % da carta. */\nwindow.TERMOS = {\n'
                + ',\n'.join('  %s: %s' % (k, json.dumps(v, ensure_ascii=False)) for k, v in tudo.items()) + '\n};\n')

if __name__ == '__main__':
    main()
