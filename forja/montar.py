# Monta a Forja de Cartas para os aplicativos (Android e Windows): copia docs/criador para forja/site (ignorado pelo git),
# leva junto as fontes que a página busca na pasta de cima (../fontes) e grava docs/criador/versao.json.
# Rodar depois de mudar a Forja:  python3 forja/montar.py   (e suba FORJA para os aplicativos avisarem da versão nova)
import hashlib, json, os, re, shutil
os.chdir(os.path.dirname(os.path.abspath(__file__)))

FORJA = '1.2.0'   # versão dos aplicativos da Forja: suba a cada mudança publicada
REL = f'https://github.com/almasimpurasofc/Almas-Impuras-TCG/releases/download/forja-v{FORJA}/'

CRI = '../docs/criador'
# build: impressão digital da Forja (sem o versao.json e sem o próprio número no <meta name="forja-build">), gravada nos dois lugares:
# a abertura (js/abertura.js) compara e, no site, recarrega uma vez se a página guardada for velha
META = re.compile(r'<meta name="forja-build" content="[^"]*">')
h = hashlib.sha1()
for d, _, fs in sorted(os.walk(CRI)):
    for f in sorted(fs):
        if f == 'versao.json': continue
        p = os.path.join(d, f); dado = open(p, 'rb').read()
        if f == 'index.html' and d == CRI: dado = META.sub('', dado.decode('utf-8')).encode('utf-8')
        h.update(p.encode()); h.update(dado)
BUILD = h.hexdigest()[:8]
ih = open(CRI + '/index.html', encoding='utf-8').read()
open(CRI + '/index.html', 'w', encoding='utf-8').write(META.sub(f'<meta name="forja-build" content="{BUILD}">', ih))
json.dump({'numero': FORJA, 'build': BUILD, 'apk': REL + 'Forja-de-Cartas.apk', 'exe': REL + 'Forja-de-Cartas-Setup.exe'},
          open(CRI + '/versao.json', 'w'), ensure_ascii=False)

shutil.rmtree('site', ignore_errors=True)
shutil.copytree(CRI, 'site')
shutil.copytree('../docs/fontes', 'site/fontes')
html = open('site/index.html', encoding='utf-8').read().replace('../fontes/', 'fontes/')
open('site/index.html', 'w', encoding='utf-8').write(html)
print(f'Forja {FORJA} montada em forja/site (build {BUILD})')
