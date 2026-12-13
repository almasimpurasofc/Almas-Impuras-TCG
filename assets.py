# Gera assets/cards.js a partir de assets/cartas/<id>.jpg (1500x2100) e assets/marca/.
# Para trocar ou adicionar uma carta: ponha a imagem na pasta e rode "python3 assets.py".
import base64, glob, io, json, os
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
MAP={os.path.splitext(os.path.basename(f))[0]:f for f in sorted(glob.glob('assets/cartas/*'))}
def uri(im,q):
    b=io.BytesIO(); im.save(b,'JPEG',quality=q,optimize=True,progressive=True)
    return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
full={};art={}
for k,f in MAP.items():
    im=Image.open(f).convert('RGB').resize((1500,2100),Image.LANCZOS)
    full[k]=uri(im.resize((600,840),Image.LANCZOS),80)
    art[k]=uri(im.crop((212,212,1288,1001)).resize((300,220),Image.LANCZOS),80)  # parte livre da janela da arte (moldura nova: abaixo do nome, acima da fita)
open('assets/cards.js','w').write('const IMG_FULL='+json.dumps(full)+';\nconst IMG_ART='+json.dumps(art)+';\n')
# o site e os aplicativos carregam as cartas como arquivos (docs/cartas/), não dentro do index.html
import hashlib
os.makedirs('docs/cartas',exist_ok=True)
for old in glob.glob('docs/cartas/*.jpg'): os.remove(old)
lista={}
for k in MAP:
    for suf,u in (('',full[k]),('-a',art[k])):
        b=base64.b64decode(u.split(',',1)[1]); open('docs/cartas/%s%s.jpg'%(k,suf),'wb').write(b)
    lista[k]=hashlib.sha1(base64.b64decode(full[k].split(',',1)[1])+base64.b64decode(art[k].split(',',1)[1])).hexdigest()[:6]
open('assets/cartas.json','w').write(json.dumps(lista,sort_keys=True))

from PIL import ImageDraw, ImageFilter
def png(im):
    b=io.BytesIO(); im.save(b,'PNG',optimize=True); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
# logotipo: tira o branco de fora do contorno
logo=Image.open('assets/marca/logo.jpg').convert('RGB').resize((1000,552),Image.LANCZOS)
m=logo.copy()
for xy in [(0,0),(999,0),(0,551),(999,551),(500,550),(900,450),(500,1)]:
    if min(m.getpixel(xy))>235: ImageDraw.floodfill(m,xy,(255,0,255),thresh=42)
alpha=Image.new('L',logo.size,255)
alpha.putdata([0 if px==(255,0,255) else 255 for px in m.getdata()])
logo=logo.convert('RGBA'); logo.putalpha(alpha.filter(ImageFilter.GaussianBlur(.6)))
logo=logo.crop(alpha.getbbox()); logo.thumbnail((720,420),Image.LANCZOS)
icon=Image.open('assets/marca/icone.jpg').convert('RGB').resize((400,400),Image.LANCZOS).convert('RGBA')
mask=Image.new('L',(1600,1600),0); ImageDraw.Draw(mask).ellipse((22,50,1578,1548),fill=255)
icon.putalpha(mask.resize((400,400),Image.LANCZOS)); icon.thumbnail((160,160),Image.LANCZOS)
back=Image.open('assets/marca/verso.png').convert('RGBA'); bg=Image.new('RGB',back.size,(0,0,0)); bg.paste(back,(0,0),back)
open('assets/cards.js','a').write('const IMG_LOGO='+json.dumps(png(logo))+';\nconst IMG_ICON='+json.dumps(png(icon))+';\nconst IMG_BACK='+json.dumps(uri(bg.resize((300,420),Image.LANCZOS),82))+';\n')

# artes da tela inicial: assets/arte/<id>.jpg -> docs/arte/<id>.jpg (grande) e <id>-p.jpg (miniatura)
os.makedirs('docs/arte',exist_ok=True)
for f in sorted(glob.glob('assets/arte/*.jpg')):
    k=os.path.splitext(os.path.basename(f))[0]; im=Image.open(f).convert('RGB')
    g=im.copy(); g.thumbnail((1600,900),Image.LANCZOS); g.save('docs/arte/%s.jpg'%k,quality=78,optimize=True,progressive=True)
    t=im.copy(); t.thumbnail((420,240),Image.LANCZOS); t.save('docs/arte/%s-p.jpg'%k,quality=76,optimize=True)

# artes da abertura para as cartas que não são campeões: recorte da arte da própria carta
# (os ids vêm da lista FALAS de src/abertura.js; quem já tem assets/arte fica com ela)
import re
falas=re.search(r'const FALAS = \[(.*?)\n  \]', open('src/abertura.js',encoding='utf-8').read(), re.S).group(1)
# (e as magias de campeão, para a arte em tela cheia da carta ampliada)
for k in re.findall(r"\['([a-z_]+)',", falas)+['criar_mun','espada_escudo','resiliencia','transfiguracao','remanejo','magma_campeao']:
    if os.path.exists('assets/arte/%s.jpg'%k) or not os.path.exists('assets/cartas/%s.jpg'%k): continue
    im=Image.open('assets/cartas/%s.jpg'%k).convert('RGB').crop((90,214,1410,1000))
    im.save('docs/arte/%s.jpg'%k,quality=74,optimize=True,progressive=True)
