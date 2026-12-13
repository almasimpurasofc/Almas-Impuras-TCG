# Monta a Forja de Cartas para os aplicativos (Android e Windows): copia docs/criador para forja/site (ignorado pelo git),
# leva junto as fontes e o ícone que a página busca na pasta de cima (../fontes, ../icon-192.png) e grava docs/criador/versao.json.
# Rodar depois de mudar a Forja:  python3 forja/montar.py   (e suba FORJA para os aplicativos avisarem da versão nova)
import hashlib, json, os, shutil
os.chdir(os.path.dirname(os.path.abspath(__file__)))

FORJA = '1.0.0'   # versão dos aplicativos da Forja: suba a cada mudança publicada
REL = f'https://github.com/almasimpurasofc/Almas-Impuras-TCG/releases/download/forja-v{FORJA}/'

CRI = '../docs/criador'
h = hashlib.sha1()
for d, _, fs in sorted(os.walk(CRI)):
    for f in sorted(fs):
        if f == 'versao.json': continue
        p = os.path.join(d, f); h.update(p.encode()); h.update(open(p, 'rb').read())
json.dump({'numero': FORJA, 'build': h.hexdigest()[:8], 'apk': REL + 'Forja-de-Cartas.apk', 'exe': REL + 'Forja-de-Cartas-Setup.exe'},
          open(CRI + '/versao.json', 'w'), ensure_ascii=False)

shutil.rmtree('site', ignore_errors=True)
shutil.copytree(CRI, 'site')
shutil.copytree('../docs/fontes', 'site/fontes')
shutil.copy('../docs/icon-192.png', 'site/icon-192.png')
html = open('site/index.html', encoding='utf-8').read().replace('../fontes/', 'fontes/').replace('../icon-192.png', 'icon-192.png')
open('site/index.html', 'w', encoding='utf-8').write(html)
print(f'Forja {FORJA} montada em forja/site (build {h.hexdigest()[:8]})')
