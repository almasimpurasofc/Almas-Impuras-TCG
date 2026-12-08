# Gera os ícones e a tela de abertura nativa do aplicativo (Android e Windows) a partir da arte do jogo.
# Rodar depois de "python3 build.py" quando o ícone ou o logotipo mudar: python3 app/recursos.py
import base64, glob, io, os, re
from PIL import Image
os.chdir(os.path.dirname(os.path.abspath(__file__)))
BG = (12, 5, 8)
icon = Image.open('../docs/icon-512.png').convert('RGBA')
uri = re.search(r'const IMG_LOGO="data:image/png;base64,([^"]+)"', open('../assets/cards.js').read()).group(1)
logo = Image.open(io.BytesIO(base64.b64decode(uri))).convert('RGBA')

RES = 'android/android/app/src/main/res/'
for d, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    im = icon.resize((s, s), Image.LANCZOS)
    im.save(RES + 'mipmap-%s/ic_launcher.png' % d)
    im.save(RES + 'mipmap-%s/ic_launcher_round.png' % d)
    # ícone adaptável: a arte inteira dentro da área segura (66%), sobre o mesmo fundo
    f = int(s * 108 / 48); fg = Image.new('RGBA', (f, f), (0, 0, 0, 0)); a = int(f * .7)
    fg.paste(icon.resize((a, a), Image.LANCZOS), ((f - a) // 2, (f - a) // 2))
    fg.save(RES + 'mipmap-%s/ic_launcher_foreground.png' % d)
open(RES + 'values/ic_launcher_background.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0C0508</color>\n</resources>\n')

# abertura nativa: o logotipo sobre fundo preto (o jogo continua a mesma cena em HTML)
for f in glob.glob(RES + 'drawable*/splash.png'):
    w, h = Image.open(f).size
    im = Image.new('RGB', (w, h), (0, 0, 0)); lg = logo.copy(); lg.thumbnail((int(min(w, h * 1.6) * .5), int(h * .5)), Image.LANCZOS)
    im.paste(lg, ((w - lg.width) // 2, (h - lg.height) // 2), lg); im.save(f, optimize=True)

# Windows: ícone .ico com vários tamanhos e o .png do instalador
os.makedirs('windows/build', exist_ok=True)
icon.save('windows/build/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
icon.save('windows/build/icon.png')
print('ícones gerados')
