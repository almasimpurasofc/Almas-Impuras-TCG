# Monta o jogo. Gera:
#   docs/index.html          versão publicada no GitHub Pages (com partida online)
#   dist/almas-impuras.html  versão sem rede (a prévia usada no chat)
import base64, glob, hashlib, json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r=lambda p:open(p,encoding='utf-8').read()
js=lambda t:'<script>\n'+t+'</script>\n'
# quem tem versão diferente de regras ou cartas não pode jogar junto
version=hashlib.sha1((r('src/engine.js')+r('assets/cards.js')+r('src/net.js')).encode()).hexdigest()[:8]
head=('<title>Almas Impuras</title>\n'
 '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus&family=Montserrat:wght@400;600;700&display=swap">\n'
 '<style>\n'+r('src/style.css')+'</style>\n')
sfx={os.path.splitext(os.path.basename(f))[0]:base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('assets/sfx/*.mp3'))}
faixas=[('abertura-flecha-de-ebano','Abertura: Flecha de Ébano'),('adrien-x-timur','Adrien x Timur (guerra)'),('batalha-lavoisier','Batalha contra Lavoisier'),
 ('lord-of-ashes','Lord of Ashes: Batalha Final no Continente Voador'),('tema-minerva','Tema de Minerva'),('tema-naim','Tema de Naim'),
 ('tema-rudiguer','Tema de Rudiguer'),('tema-strivenhart','Tema de Strivenhart'),('you-wanted-this','You Wanted This')]
music={'menu':'audio/menu.mp3','game':[{'name':n,'src':'audio/%s.mp3'%f} for f,n in faixas]}
sound=lambda m:js('const SFX_DATA=%s;\nconst MUSIC=%s;\n'%(json.dumps(sfx),json.dumps(m)))
body=lambda net,m=None:('<div id="app"></div>\n'+js("const BUILD='%s';\n"%version)+js(r('assets/cards.js'))+js(r('src/engine.js'))+net+sound(m)+js(r('src/fx.js'))+js(r('src/dialogos.js'))+js(r('src/chat.js'))+js(r('src/ui.js')))
local='<meta name="claude:viewport-fit-sides" content="cover">\n'+head+body('')
net='<script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>\n'+js(r('src/net.js'))
site=('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n'+head+'</head>\n<body>\n'+body(net,music)+'</body>\n</html>\n')
os.makedirs('dist',exist_ok=True); os.makedirs('docs',exist_ok=True)
open('dist/almas-impuras.html','w',encoding='utf-8').write(local)
open('docs/index.html','w',encoding='utf-8').write(site)
open('docs/.nojekyll','w').close()
print('versão',version,'-',len(site)//1024,'KB')
