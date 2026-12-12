#!/usr/bin/env python3
"""Almas Impuras · Card Creator — monta docs/criador/molduras/ (WebP) e molduras.json a partir de molduras/molde.html.
As peças soltas (espada, escudo, brasão) são recortadas no tamanho delas; o JSON guarda onde cada uma fica (em 1500 × 2100)."""
import json, os, subprocess, sys, tempfile
from PIL import Image
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(RAIZ, 'docs', 'criador', 'molduras')
os.makedirs(DEST, exist_ok=True)
tmp = tempfile.mkdtemp()
subprocess.run(['node', os.path.join(RAIZ, 'criador', 'gerar_molduras.js'), tmp], check=True)
manifesto = {'escala': 2, 'largura': 1500, 'altura': 2100, 'pecas': {}}
for nome in sorted(os.listdir(tmp)):
    im = Image.open(os.path.join(tmp, nome)).convert('RGBA')
    base = nome[:-4]
    if base.startswith('base-'):
        im.save(os.path.join(DEST, base + '.webp'), 'WEBP', quality=92, method=4)
        mini = im.copy(); mini.thumbnail((180, 252)); mini.save(os.path.join(DEST, 'mini-' + base + '.webp'), 'WEBP', quality=85)
    else:
        caixa = im.getchannel('A').getbbox()
        peca = im.crop(caixa)
        peca.save(os.path.join(DEST, base + '.webp'), 'WEBP', quality=94, method=4)
        if not base.startswith('regiao-'):
            manifesto['pecas'][base] = {'x': caixa[0] / 2, 'y': caixa[1] / 2, 'w': peca.width / 2, 'h': peca.height / 2}
    print(nome, im.size)
json.dump(manifesto, open(os.path.join(DEST, 'molduras.json'), 'w'), indent=1)
