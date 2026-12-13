# Monta o jogo. Gera:
#   docs/index.html          versão publicada no GitHub Pages (com partida online)
#   dist/almas-impuras.html  versão sem rede (a prévia usada no chat)
import base64, glob, hashlib, json, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r=lambda p:open(p,encoding='utf-8').read()
js=lambda t:'<script>\n'+t+'</script>\n'
# com id: o código do motor e do bot é reaproveitado para criar os workers do bot (src/ui.js, botPool)
jsid=lambda t,i:'<script id="%s">\n'%i+t+'</script>\n'
# quem tem versão diferente de regras ou cartas não pode jogar junto
# versão do jogo (subir a cada atualização publicada; a primeira é a Alpha 0.1.0)
VERSAO='0.2.3'; FASE='Alpha'
# REVISAO: correção publicada sem mudar o número; entra no BUILD para os apps instalados oferecerem o arquivo novo
REVISAO=0
NOME_VERSAO='%s %s'%(FASE,VERSAO)
# a versão entra no código: cada nova VERSAO publicada faz os aplicativos instalados oferecerem a atualização
version=hashlib.sha1((r('src/engine.js')+r('assets/cards.js')+r('src/net.js')+VERSAO+FASE+str(REVISAO)).encode()).hexdigest()[:8]
head=('<title>Almas Impuras</title>\n'
 '<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">\n'
 '<meta name="theme-color" content="#0c0508"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Almas Impuras">\n'
 '<link rel="stylesheet" href="fontes/fontes.css">\n'
 '<style>\n'+r('src/style.css')+'</style>\n')
sfx={os.path.splitext(os.path.basename(f))[0]:base64.b64encode(open(f,'rb').read()).decode() for f in sorted(glob.glob('assets/sfx/*.mp3'))}
faixas=[('abertura-flecha-de-ebano','Abertura: Flecha de Ébano'),('adrien-x-timur','Adrien x Timur (guerra)'),('batalha-lavoisier','Batalha contra Lavoisier'),
 ('lord-of-ashes','Lord of Ashes: Batalha Final no Continente Voador'),('tema-minerva','Tema de Minerva'),('tema-naim','Tema de Naim'),
 ('tema-rudiguer','Tema de Rudiguer'),('tema-strivenhart','Tema de Strivenhart'),('you-wanted-this','You Wanted This')]
faixas+=[('tema-timur','Tema do Timur'),('tema-kairos','Tema de Kairos'),('tema-kanzai','Tema de Kanzai')]
# menu: começa numa faixa sorteada e o jogador escolhe pelo tocador
# as do menu também ficam na lista da batalha (o jogador pode escolher pelo tocador)
menu=[('menu-firelink-shrine','Firelink Shrine'),('menu-gwyn-lord-of-cinder','Gwyn, Lord of Cinder'),('menu-main-menu','Main Menu')]
music={'menu':[{'name':n,'src':'audio/%s.mp3'%f} for f,n in menu],'game':[{'name':n,'src':'audio/%s.mp3'%f} for f,n in faixas+menu]}
sound=lambda m:js('const SFX_DATA=%s;\nconst MUSIC=%s;\n'%(json.dumps(sfx),json.dumps(m)))
# site/aplicativos: as cartas são arquivos em docs/cartas/ (index.html leve); a prévia do chat leva tudo embutido
cartas=json.load(open('assets/cartas.json'))
# Forja: lista das cartas oficiais (números, palavras-chave, elemento, região) para comparar cartas novas com as do jogo
import subprocess
_of=subprocess.run(['node','-e',"const E=require('./src/engine.js');const o={};for(const[k,c]of Object.entries(E.CARDS))if(!c.created&&!c.token)o[k]={n:c.name,t:c.type,c:c.cost,a:c.power??null,v:c.health??null,e:c.elements||[],r:c.region||'',k:c.keywords||[],b:c.barrier||0};process.stdout.write(JSON.stringify(o))"],capture_output=True,text=True)
if _of.returncode==0 and _of.stdout:
  open('docs/cartas/oficiais.json','w',encoding='utf-8').write(_of.stdout)
marca=''.join(l+'\n' for l in r('assets/cards.js').split('\n') if l.startswith(('const IMG_LOGO','const IMG_ICON','const IMG_BACK')))
cards_site=('const IMG_FULL=%s;\nconst IMG_ART=%s;\n'%(json.dumps({k:'cartas/%s.jpg?%s'%(k,h) for k,h in cartas.items()}),json.dumps({k:'cartas/%s-a.jpg?%s'%(k,h) for k,h in cartas.items()})))+marca
body=lambda net,m=None,cards=None:('<div id="app"></div>\n'+js("const BUILD='%s';\nconst VERSAO=%s;\n"%(version,json.dumps({'numero':VERSAO,'fase':FASE,'nome':NOME_VERSAO})))+js(cards or r('assets/cards.js'))+jsid(r('src/engine.js'),'src-engine')+jsid(r('src/bot.js'),'src-bot')+net+sound(m)+js(r('src/runas.js'))+js(r('src/termos.js')+'\nwindow.ARTES=%s;'%json.dumps(sorted(f[:-4] for f in os.listdir('docs/arte') if f.endswith('.jpg') and not f.endswith('-p.jpg'))))+js(r('src/icones.js'))+js(r('src/fx.js'))+js(r('src/dialogos.js'))+js(r('src/conta.js'))+js(r('src/chat.js'))+js(r('src/abertura.js'))+js(r('src/notas.js'))+js(r('src/lembretes.js'))+js(r('src/tutorial.js'))+js(r('src/ui.js')))
# a prévia do chat não tem a pasta fontes/: usa o Google Fonts
local='<meta name="claude:viewport-fit-sides" content="cover">\n'+head.replace('fontes/fontes.css','https://fonts.googleapis.com/css2?family=Marcellus&family=Montserrat:wght@400;600;700&display=swap')+body('')
net='<script src="peerjs.min.js"></script>\n'+js(r('src/net.js'))
site=('<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n'
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
 '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n'+head+'</head>\n<body>\n'+body(net,music,cards_site)+'</body>\n</html>\n')
os.makedirs('dist',exist_ok=True); os.makedirs('docs',exist_ok=True)
open('dist/almas-impuras.html','w',encoding='utf-8').write(local)
open('docs/index.html','w',encoding='utf-8').write(site)
open('docs/.nojekyll','w').close()
# ícone do aplicativo: olho do dragão com "TCG" no estilo do logotipo
from PIL import Image, ImageDraw, ImageFont
def app_icon(size):
    # logo do TCG (0.2.2 rev3): o olho de dragão da marca dentro de uma carta, com duas cartas em leque e a faixa "TCG"
    # (para não se confundir com o ícone redondo da Ficha/APP). Desenho em assets/marca/icone-tcg-desenho.js; imagem pronta em icone-tcg.png
    return Image.open('assets/marca/icone-tcg.png').convert('RGB').resize((size,size),Image.LANCZOS)
for n,s in [('icon-192.png',192),('icon-512.png',512),('apple-touch-icon.png',180)]: app_icon(s).save('docs/'+n,optimize=True)
open('docs/manifest.webmanifest','w').write(json.dumps({'name':'Almas Impuras TCG','short_name':'Almas Impuras','start_url':'./','display':'fullscreen','orientation':'any','background_color':'#0c0508','theme_color':'#0c0508','icons':[{'src':'icon-192.png','sizes':'192x192','type':'image/png'},{'src':'icon-512.png','sizes':'512x512','type':'image/png','purpose':'any maskable'}]}))
# o aplicativo (Android/Windows) compara com este arquivo para saber se há atualização
REL='https://github.com/almasimpurasofc/Almas-Impuras-TCG/releases/latest/download/'
open('docs/versao.json','w').write(json.dumps({'numero':VERSAO,'fase':FASE,'nome':NOME_VERSAO,'build':version,'apk':REL+'Almas-Impuras.apk','exe':REL+'Almas-Impuras-Setup.exe'},ensure_ascii=False))
print(NOME_VERSAO,'versão',version,'-',len(site)//1024,'KB')
