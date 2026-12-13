# Ícones da Forja de Cartas (Android e Windows): o ícone do jogo com um selo dourado de bigorna e martelo.
# Rodar quando o ícone mudar: python3 forja/recursos.py
import glob, os
from PIL import Image, ImageDraw
os.chdir(os.path.dirname(os.path.abspath(__file__)))
base = Image.open('../docs/icon-512.png').convert('RGBA').resize((512, 512), Image.LANCZOS)
selo = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(selo)
cx, cy, r = 372, 372, 120
d.ellipse((cx - r - 8, cy - r - 8, cx + r + 8, cy + r + 8), fill=(20, 6, 10, 255))
d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(122, 12, 24, 255), outline=(240, 208, 138, 255), width=10)
ouro = (240, 200, 120, 255)
# bigorna
d.polygon([(cx - 70, cy - 8), (cx + 62, cy - 8), (cx + 78, cy - 26), (cx + 30, cy - 26), (cx + 30, cy - 40), (cx - 50, cy - 40), (cx - 50, cy - 26), (cx - 92, cy - 22)], fill=ouro)
d.polygon([(cx - 24, cy - 8), (cx + 24, cy - 8), (cx + 18, cy + 30), (cx + 52, cy + 52), (cx - 52, cy + 52), (cx - 18, cy + 30)], fill=ouro)
# martelo inclinado por cima
m = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); dm = ImageDraw.Draw(m)
dm.rectangle((cx - 6, cy - 120, cx + 6, cy - 40), fill=(250, 236, 200, 255)); dm.rectangle((cx - 34, cy - 132, cx + 34, cy - 104), fill=(250, 236, 200, 255))
m = m.rotate(-32, center=(cx, cy - 60), resample=Image.BICUBIC)
selo.alpha_composite(m)
icon = base.copy(); icon.alpha_composite(selo)
icon.save('icone-forja.png')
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
