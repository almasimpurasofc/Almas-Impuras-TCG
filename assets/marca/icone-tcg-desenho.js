/* Desenho da logo do TCG (assets/marca/icone-tcg.png): o olho de dragão da marca numa carta, duas cartas em leque mostrando o verso
   de verdade (assets/marca/verso-carta.png) e a faixa "TCG". Renderizado com Playwright (node este-arquivo.js) em 1024 px; o olho veio do
   ícone redondo (icon-512 da Ficha) em base64 (olho.b64). Depois: copiar para assets/marca/icone-tcg.png, rodar build.py e app/recursos.py. */
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512},deviceScaleFactor:2});
const olho='data:image/png;base64,'+fs.readFileSync('olho.b64','utf8');const verso='data:image/png;base64,'+fs.readFileSync('/home/user/almas-impuras-tcg/assets/marca/verso-carta.png').toString('base64');
const fonte='file:///home/user/almas-impuras-tcg/docs/fontes/';
await p.setContent(`<html><head><style>
@font-face{font-family:M;src:url(${fonte}marcellus-400-latin.woff2)}
body{margin:0;width:512px;height:512px;overflow:hidden;background:transparent}
.fundo{position:absolute;inset:0;border-radius:96px;background:radial-gradient(70% 70% at 50% 40%,#5a0f1c,#22060c 60%,#0a0204);box-shadow:inset 0 0 0 6px #0a0204,inset 0 0 0 10px #d3a85c,inset 0 0 0 12px #5a3510}
.carta{position:absolute;left:50%;top:50%;width:236px;height:330px;margin:-165px 0 0 -118px;border-radius:16px;transform-origin:50% 120%}
.verso{background:url(${verso}) center/cover;box-shadow:0 0 0 5px #d9a94e,0 0 0 7px #3a2208,0 10px 24px #000c}

.v1{transform:rotate(-16deg) translateX(-4px)}.v2{transform:rotate(16deg) translateX(4px)}
.frente{background:#0a0204;box-shadow:0 0 0 6px #f0d08a,0 0 0 9px #8a5a1c,0 0 0 11px #1a0806,0 14px 30px #000e;overflow:hidden}
.frente img{position:absolute;left:50%;top:40%;width:340px;height:340px;margin:-170px 0 0 -170px}
.frente::before{content:"";position:absolute;inset:0;z-index:2;border-radius:16px;box-shadow:inset 0 0 0 4px #1a0806,inset 0 0 0 7px #d9a94e88,inset 0 0 30px #000c}
.losango{position:absolute;z-index:3;left:14px;top:14px;width:42px;height:42px;transform:rotate(45deg);background:linear-gradient(135deg,#d0283c,#6a0812);box-shadow:0 0 0 3px #f0d08a,0 0 0 5px #3a2208}
.faixa{position:absolute;z-index:4;left:50%;bottom:62px;transform:translateX(-50%);padding:6px 30px 4px;font:400 64px/1 M,serif;letter-spacing:.08em;color:#fff1c4;
 background:linear-gradient(180deg,#b0182c,#6a0812);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%);text-shadow:0 2px 0 #3a0408,0 0 12px #ffb34766}
.faixa-borda{position:absolute;z-index:3;left:50%;bottom:56px;transform:translateX(-50%);width:262px;height:84px;background:linear-gradient(180deg,#fff1c4,#c0903e 50%,#6a4214);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%)}
</style></head><body><div class="fundo"></div>
<div class="carta verso v1"></div><div class="carta verso v2"></div>
<div class="carta frente"><img src="${olho}"><i class="losango"></i></div>
<div class="faixa-borda"></div><div class="faixa">TCG</div>
</body></html>`);await p.waitForTimeout(500);
await p.screenshot({path:'tcg-1024.png',omitBackground:true});await b.close()})();
