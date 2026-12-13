# Ícones da Forja de Cartas (Android e Windows) a partir da logo própria (docs/criador/logo-forja.png).
# Rodar quando o ícone mudar: python3 forja/recursos.py
import glob, os
from PIL import Image, ImageDraw
os.chdir(os.path.dirname(os.path.abspath(__file__)))
# a logo da Forja (docs/criador/logo-forja.png; desenho em forja/logo-forja-desenho.js): olho de dragão em brasa, martelos, bigorna e faixa FORJA
icon = Image.open('../docs/criador/logo-forja.png').convert('RGBA').resize((512, 512), Image.LANCZOS)
RES = 'android/android/app/src/main/res/'
for dd, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
    im = icon.resize((s, s), Image.LANCZOS); im.save(RES + 'mipmap-%s/ic_launcher.png' % dd); im.save(RES + 'mipmap-%s/ic_launcher_round.png' % dd)
    f = int(s * 108 / 48); fg = Image.new('RGBA', (f, f), (0, 0, 0, 0)); a = int(f * .7); fg.paste(icon.resize((a, a), Image.LANCZOS), ((f - a) // 2, (f - a) // 2)); fg.save(RES + 'mipmap-%s/ic_launcher_foreground.png' % dd)
open(RES + 'values/ic_launcher_background.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0C0508</color>\n</resources>\n')
for f in glob.glob(RES + 'drawable*/splash.png'):
    w, h = Image.open(f).size; im = Image.new('RGB', (w, h), (12, 5, 8)); lg = icon.copy(); lg.thumbnail((int(min(w, h) * .4),) * 2, Image.LANCZOS); im.paste(lg, ((w - lg.width) // 2, (h - lg.height) // 2), lg); im.save(f, optimize=True)
os.makedirs('windows/build', exist_ok=True)
icon.save('windows/build/icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]); icon.save('windows/build/icon.png')
print('ícones da Forja gerados')
