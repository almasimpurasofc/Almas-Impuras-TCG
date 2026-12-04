# Monta o jogo. Gera:
#   docs/index.html          versão publicada no GitHub Pages (com partida online)
#   dist/almas-impuras.html  versão sem rede (a prévia usada no chat)
import hashlib, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r=lambda p:open(p,encoding='utf-8').read()
js=lambda t:'<script>\n'+t+'</script>\n'
# quem tem versão diferente de regras ou cartas não pode jogar junto
version=hashlib.sha1((r('src/engine.js')+r('assets/cards.js')+r('src/net.js')).encode()).hexdigest()[:8]
head=('<title>Almas Impuras</title>\n'
 '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Montserrat:wght@400;600;700&display=swap">\n'
 '<style>\n'+r('src/style.css')+'</style>\n')
body=lambda net:('<div id="app"></div>\n'+js("const BUILD='%s';\n"%version)+js(r('assets/cards.js'))+js(r('src/engine.js'))+net+js(r('src/fx.js'))+js(r('src/ui.js')))
local='<meta name="claude:viewport-fit-sides" content="cover">\n'+head+body('')
net='<script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>\n'+js(r('src/net.js'))
site=('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n'+head+'</head>\n<body>\n'+body(net)+'</body>\n</html>\n')
os.makedirs('dist',exist_ok=True); os.makedirs('docs',exist_ok=True)
open('dist/almas-impuras.html','w',encoding='utf-8').write(local)
open('docs/index.html','w',encoding='utf-8').write(site)
open('docs/.nojekyll','w').close()
print('versão',version,'-',len(site)//1024,'KB')
