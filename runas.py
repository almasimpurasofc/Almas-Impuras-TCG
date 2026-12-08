"""Gera src/runas.js com as runas de mana (assets/runas/*.png, brancas com transparência) em data URI.
As runas vêm da ficha do RPG Almas Impuras. A runa de Mana (genérica) é desenhada em SVG aqui."""
import base64, os
from PIL import Image
import io
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'runas')
out = {}
for f in sorted(os.listdir(D)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(D, f)).convert('RGBA')
    im.thumbnail((128, 128), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
    out[f[:-4]] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
MANA = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><g fill='none' stroke='white' stroke-linecap='round' stroke-linejoin='round'>"
        "<path d='M74 7 33 88' stroke-width='7'/><path d='M20 41c20 2 40 9 57 22' stroke-width='6.5'/><path d='M77 63 32 88' stroke-width='6.5'/></g>"
        "<circle cx='40' cy='23' r='5.5' fill='white'/></svg>")
out['mana'] = 'data:image/svg+xml;base64,' + base64.b64encode(MANA.encode()).decode()
js = ("/* Runas de mana (geradas por runas.py a partir de assets/runas; não editar à mão). */\n(function (root) {\n  const RUNAS = {\n"
      + ',\n'.join("    %s: '%s'" % (k, v) for k, v in out.items())
      + "\n  };\n  if (typeof module !== 'undefined' && module.exports) module.exports = RUNAS;\n  else {\n    root.RUNAS = RUNAS;\n"
      "    /* para o CSS: --runa-<nome> */\n    if (root.document) for (const k of Object.keys(RUNAS)) root.document.documentElement.style.setProperty('--runa-' + k, 'url(' + RUNAS[k] + ')');\n  }\n})(typeof window !== 'undefined' ? window : globalThis);\n")
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'runas.js'), 'w').write(js)
print(len(js), 'bytes;', ', '.join(out))
