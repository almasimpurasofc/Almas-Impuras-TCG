/* Desenho da logo da Forja (docs/criador/logo-forja.png): o olho de dragão da marca em tons de brasa, aro de ouro, dois martelos
   cruzados, bigorna e a faixa "FORJA". Renderizado com Playwright (node este-arquivo.js 2 saida.png) em 1024 px; o olho veio do ícone
   redondo (icon-512 da Ficha) em base64 (olho.b64) e a fonte é a Marcellus de docs/fontes. Depois: python3 forja/recursos.py. */
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512},deviceScaleFactor:+(process.argv[2]||1)});
const olho='data:image/png;base64,'+fs.readFileSync('olho.b64','utf8');
const fonte='file:///home/user/almas-impuras-tcg/docs/fontes/';
await p.setContent(`<html><head><style>
@font-face{font-family:M;src:url(${fonte}marcellus-400-latin.woff2)}
body{margin:0;width:512px;height:512px;overflow:hidden;background:transparent}
.fundo{position:absolute;inset:0;border-radius:96px;background:radial-gradient(70% 60% at 50% 62%,#7a2a08,#2a0a06 55%,#0a0204);box-shadow:inset 0 0 0 6px #0a0204,inset 0 0 0 10px #d3a85c,inset 0 0 0 12px #5a3510}
.brasa{position:absolute;inset:0;border-radius:96px;background:radial-gradient(40% 30% at 50% 78%,#ff8a2a88,transparent 70%)}
.martelos{position:absolute;left:50%;top:44%;width:0;height:0}
.m{position:absolute;left:-14px;top:-200px;width:28px;height:300px;transform-origin:14px 200px;border-radius:8px;background:linear-gradient(90deg,#3a1a0c,#8a4a22,#2a1208);box-shadow:0 0 0 3px #1a0804}
.m::before{content:"";position:absolute;left:-46px;top:-6px;width:120px;height:62px;border-radius:10px;background:linear-gradient(180deg,#8a847c,#3a3632 40%,#141210);box-shadow:0 0 0 3px #0c0a08,inset 0 8px 0 #ffffff22}
.m::after{content:"";position:absolute;left:-2px;top:-10px;width:32px;height:70px;border-radius:4px;background:linear-gradient(180deg,#fbe7ad,#a8762c);box-shadow:0 0 0 2px #5a3510}
.m1{transform:rotate(-40deg)}.m2{transform:rotate(40deg)}
.olho{position:absolute;left:50%;top:44%;width:300px;height:300px;margin:-150px 0 0 -150px;border-radius:50%;overflow:hidden;
 box-shadow:0 0 0 8px #f0d08a,0 0 0 12px #8a5a1c,0 0 0 15px #1a0806,0 0 40px 10px #ff7a1a66,0 14px 30px #000e}
.olho img{width:100%;height:100%;filter:sepia(1) saturate(4.5) hue-rotate(-12deg) brightness(1.05) contrast(1.1)}
.olho::after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 40px #000c,inset 0 -30px 50px #ff5a1a55}
.bigorna{position:absolute;left:50%;top:330px;width:250px;margin-left:-125px;height:64px}
.bigorna svg{width:100%;height:100%;filter:drop-shadow(0 4px 6px #000)}
.faixa-borda{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);width:330px;height:86px;background:linear-gradient(180deg,#fff1c4,#c0903e 50%,#6a4214);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%)}
.faixa{position:absolute;left:50%;bottom:50px;transform:translateX(-50%);width:310px;height:74px;display:grid;place-items:center;font:400 58px/1 M,serif;letter-spacing:.1em;color:#fff1c4;
 background:linear-gradient(180deg,#b0182c,#6a0812);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%,6% 50%);text-shadow:0 2px 0 #3a0408,0 0 12px #ffb34766}
.fa{position:absolute;width:6px;height:6px;border-radius:50%;background:#ffe2a0;box-shadow:0 0 8px 2px #ff9a3c}
</style></head><body><div class="fundo"></div><div class="brasa"></div>
<div class="martelos"><i class="m m1"></i><i class="m m2"></i></div>
<div class="olho"><img src="${olho}"></div>
<div class="bigorna"><svg viewBox="0 0 250 64"><defs><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe7ad"/><stop offset="1" stop-color="#9a6a24"/></linearGradient></defs>
<path d="M10 6h176c26 0 46-6 60-16-2 22-20 38-46 40h-10v8c0 6-5 10-10 10H76c-5 0-10-4-10-10v-8H40C22 30 10 20 10 6z" fill="url(#o)" stroke="#3a2208" stroke-width="3"/><path d="M84 48h80l10 14H74z" fill="url(#o)" stroke="#3a2208" stroke-width="3"/></svg></div>
<div class="faixa-borda"></div><div class="faixa">FORJA</div>
<i class="fa" style="left:120px;top:300px"></i><i class="fa" style="left:392px;top:292px"></i><i class="fa" style="left:96px;top:262px;width:4px;height:4px"></i><i class="fa" style="left:414px;top:250px;width:4px;height:4px"></i><i class="fa" style="left:140px;top:236px;width:3px;height:3px"></i>
</body></html>`);await p.waitForTimeout(500);
await p.screenshot({path:process.argv[3]||'forja2.png',omitBackground:true});await b.close()})();
