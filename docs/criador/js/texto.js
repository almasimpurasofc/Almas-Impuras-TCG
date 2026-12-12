/* Almas Impuras · Card Creator — texto rico no canvas.
   Entende os códigos do Card Conjurer ({bold}, {/bold}, {i}, {italic}, {fontcolor#hex}, {fontsizeN}, {center}, {left}, {right},
   {line}, {lns}, {year}, {N} = símbolo de número) e os próprios: {kw}…{/kw} (palavra-chave), {frase}…{/frase}, {mana},
   {elemento:Fogo}, {regiao:Panko}. Quebra linhas, encolhe até caber e avisa quando não cabe. */
(function (root) {
  'use strict';
  const D = root.AIDados;
  const temEspac = (() => { try { return 'letterSpacing' in document.createElement('canvas').getContext('2d'); } catch (e) { return false; } })();

  function fonteCSS(st, tam) {
    return (st.italico ? 'italic ' : '') + (st.negrito && !st.fonteNegrito ? 'bold ' : (st.peso || 400) + ' ') + tam + 'px "' + st.fonte + '", serif';
  }
  function medir(ctx, txt, st, tam) {
    ctx.font = fonteCSS(st, tam);
    if (temEspac) ctx.letterSpacing = (st.espac || 0) + 'px';
    return ctx.measureText(txt).width + (temEspac ? 0 : (st.espac || 0) * txt.length);
  }

  /* lê o texto e devolve os pedaços: palavra, espaço, quebra, símbolo, alinhamento */
  function ler(src, base, ano) {
    const out = [];
    const pilha = [];
    let st = { ...base, rel: 0 };
    const empurra = (mud) => { pilha.push(st); st = { ...st, ...mud }; };
    const solta = () => { if (pilha.length) st = pilha.pop(); };
    const re = /\{([^{}]*)\}|(\n)|( +)|([^{}\n ]+)/g;
    let m;
    while ((m = re.exec(src || ''))) {
      if (m[2]) { out.push({ t: 'br' }); continue; }
      if (m[3]) { out.push({ t: 'sp', st }); continue; }
      if (m[4]) { out.push({ t: 'pal', txt: m[4], st }); continue; }
      const c = m[1], cl = c.toLowerCase();
      if (cl === 'bold' || cl === 'b') empurra({ negrito: true, ...(base.estiloNegrito || {}) });
      else if (cl === 'italic' || cl === 'i') empurra({ italico: true });
      else if (cl === 'kw') empurra({ negrito: true, ...(base.estiloChave || base.estiloNegrito || {}) });
      else if (cl === 'frase') empurra({ italico: true, ...(base.estiloFrase || {}) });
      else if (cl === '/bold' || cl === '/b' || cl === '/italic' || cl === '/i' || cl === '/kw' || cl === '/frase' || cl === '/fontcolor' || cl === '/fontsize') solta();
      else if (cl.startsWith('estilo:')) { const pe = (base.partes || {})[c.slice(7)] || {}; const mud = {}; for (const k of ['fonte', 'peso', 'cor', 'italico', 'negrito', 'espac', 'contorno', 'sombra', 'opac']) if (pe[k] != null && pe[k] !== '') mud[k] = pe[k]; if (pe.tamRel) mud.escala = (st.escala || 1) * pe.tamRel; empurra(mud); }
      else if (cl === '/estilo') solta();
      else if (cl === 'par') out.push({ t: 'br', gap: 2 });
      else if (cl.startsWith('fontcolor')) empurra({ cor: c.slice(9).trim() || base.cor });
      else if (cl.startsWith('fontsize')) { const v = parseFloat(c.slice(8)); empurra({ rel: (st.rel || 0) + (isNaN(v) ? 0 : v) }); }
      else if (cl === 'center' || cl === 'left' || cl === 'right') out.push({ t: 'al', a: cl === 'center' ? 'center' : cl });
      else if (cl === 'line') out.push({ t: 'br', gap: 1 });
      else if (cl === 'lns') out.push({ t: 'br', gap: 0 });
      else if (cl === 'year' || cl === 'ano') out.push({ t: 'pal', txt: String(ano), st });
      /* {2} do Card Conjurer (símbolo de número): aqui sai como número no próprio texto — "Barreira 2" */
      else if (/^\d{1,2}$/.test(c)) { const ant = out[out.length - 1]; if (ant && ant.t === 'pal') out.push({ t: 'sp', st }); out.push({ t: 'pal', txt: c, st }); }
      else if (cl === 'mana') out.push({ t: 'sym', k: 'mana', st });
      else if (cl.startsWith('elemento:')) out.push({ t: 'sym', k: 'elemento', v: c.slice(9), st });
      else if (cl.startsWith('regiao:')) out.push({ t: 'sym', k: 'regiao', v: c.slice(7), st });
      /* códigos desconhecidos (ex.: {artist}, {down30}) não aparecem, mas continuam no texto salvo */
    }
    return out;
  }

  /* monta as linhas para um tamanho; devolve {linhas, altura, largura} */
  function montar(ctx, itens, tam, caixa, base) {
    const linhas = [];
    let cur = { itens: [], w: 0, h: 0, al: base.alinh || 'center', gapAntes: 0 };
    let alinh = base.alinh || 'center', espera = null, primeira = true;
    const tamDe = st => Math.max(6, tam + (st.rel || 0) * (tam / (base.tam || tam))) * (st.escala || 1);
    const fecha = (gap) => { linhas.push(cur); cur = { itens: [], w: 0, h: 0, al: alinh, gapAntes: gap }; espera = null; };
    const largSym = (it, t) => it.k === 'num' ? t * .95 : t * 1.05;
    for (const it of itens) {
      if (it.t === 'al') { alinh = it.a; cur.al = alinh; continue; }
      if (it.t === 'br') { fecha(it.gap === 0 ? 0 : it.gap === 1 ? .55 : it.gap === 2 ? .45 : (cur.itens.length ? .18 : .45)); primeira = false; continue; }
      if (it.t === 'sp') { if (cur.itens.length) espera = it; continue; }
      const t = tamDe(it.st);
      const w = it.t === 'sym' ? largSym(it, t) : medir(ctx, base.caixaAlta ? it.txt.toUpperCase() : it.txt, it.st, t);
      const wsp = espera ? medir(ctx, ' ', espera.st, tamDe(espera.st)) : 0;
      if (!base.umaLinha && cur.itens.length && cur.w + wsp + w > caixa.w) { fecha(0); }
      else if (espera && cur.itens.length) { cur.itens.push({ t: 'sp', w: wsp }); cur.w += wsp; }
      espera = null;
      cur.itens.push({ ...it, w, tam: t });
      cur.w += w; cur.h = Math.max(cur.h, t);
    }
    linhas.push(cur);
    let altura = 0, largura = 0;
    for (const l of linhas) { if (!l.h) l.h = tam; l.alt = l.h * (base.linha || 1.2) + l.gapAntes * tam; altura += l.alt; largura = Math.max(largura, l.w); }
    return { linhas, altura, largura, tam };
  }

  /* encolhe do tamanho do estilo até o mínimo; marca "estoura" se nem o mínimo cabe */
  function ajustar(ctx, src, base, caixa, ano) {
    const itens = ler(src, base, ano);
    const max = base.tam || 40, min = base.auto === false ? max : (base.min || Math.max(8, Math.round(max * .45)));
    let r = null;
    for (let t = max; t >= min; t -= t > 60 ? 2 : 1) {
      r = montar(ctx, itens, t, caixa, base);
      if (r.altura <= caixa.h + .5 && r.largura <= caixa.w + .5) return { ...r, estoura: false };
    }
    return { ...r, estoura: true };
  }

  function desenharPalavra(ctx, txt, st, tam, x, y, base) {
    const s = base.caixaAlta ? txt.toUpperCase() : txt;
    /* o zero da Marcellus parece um O: nos números sai na Montserrat */
    const partes = base.numero && st.fonte === 'Marcellus' ? s.split(/(0)/).filter(Boolean) : [s];
    let cx = x;
    for (const p of partes) {
      const alt = p === '0' && partes.length > 0 && base.numero;
      const sp = alt ? { ...st, fonte: 'Montserrat', peso: 600, negrito: false } : st;
      const tt = alt ? tam * .9 : tam;
      ctx.font = fonteCSS(sp, tt);
      if (temEspac) ctx.letterSpacing = (st.espac || 0) + 'px';
      ctx.globalAlpha = st.opac == null ? 1 : st.opac;
      if (st.contorno && st.contorno.larg) { ctx.save(); ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.strokeStyle = st.contorno.cor; ctx.lineWidth = st.contorno.larg; ctx.strokeText(p, cx, y); ctx.restore(); }
      if (st.brilho) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 14; ctx.fillStyle = st.cor; ctx.fillText(p, cx, y); ctx.restore(); }
      ctx.save();
      if (st.sombra && (st.sombra.x || st.sombra.y || st.sombra.blur)) { ctx.shadowColor = st.sombra.cor || '#000'; ctx.shadowOffsetX = st.sombra.x || 0; ctx.shadowOffsetY = st.sombra.y || 0; ctx.shadowBlur = st.sombra.blur || 0; }
      ctx.fillStyle = st.cor; ctx.fillText(p, cx, y);
      ctx.restore();
      ctx.globalAlpha = 1;
      cx += ctx.measureText(p).width;
    }
  }

  function desenharSimbolo(ctx, it, x, yBase, img) {
    const t = it.tam;
    if (it.k === 'num') {
      /* número num losango vermelho com aro de ouro (como o custo) */
      const cx = x + it.w / 2, cy = yBase - t * .34, r = t * .48;
      ctx.save();
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath();
      const g = ctx.createLinearGradient(0, cy - r, 0, cy + r); g.addColorStop(0, '#d8443a'); g.addColorStop(.55, '#8e1418'); g.addColorStop(1, '#3e0508');
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1.5, t * .07); ctx.strokeStyle = '#d9a94e'; ctx.stroke();
      ctx.font = '600 ' + (t * .56) + 'px "Montserrat", sans-serif'; if (temEspac) ctx.letterSpacing = '0px';
      ctx.fillStyle = '#fff4dc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.v, cx, cy + t * .02);
      ctx.restore();
    } else if (img) {
      const s = t * 1.05; ctx.drawImage(img, x, yBase - t * .82, s, s);
    }
  }

  /* desenha o texto já ajustado dentro da caixa */
  function desenhar(ctx, r, caixa, base, imgSim) {
    if (!r) return;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    let y = caixa.y;
    const va = base.vAlinh || 'center';
    if (va === 'center') y += (caixa.h - r.altura) / 2; else if (va === 'bottom') y += caixa.h - r.altura;
    for (const l of r.linhas) {
      y += l.gapAntes * r.tam;
      const lh = l.h * (base.linha || 1.2);
      const yBase = y + lh / 2 + l.h * .34;
      let x = caixa.x;
      if (l.al === 'center') x += (caixa.w - l.w) / 2; else if (l.al === 'right') x += caixa.w - l.w;
      for (const it of l.itens) {
        if (it.t === 'sp') { x += it.w; continue; }
        if (it.t === 'sym') desenharSimbolo(ctx, it, x, yBase, imgSim && imgSim(it));
        else desenharPalavra(ctx, it.txt, it.st, it.tam, x, yBase, base);
        x += it.w;
      }
      y += lh;
    }
    ctx.restore();
  }

  /* texto sem códigos (para os dados estruturados) */
  function limpo(src) { return String(src || '').replace(/\{(\d{1,2})\}/g, ' $1').replace(/\{[^{}]*\}/g, '').replace(/[ \t]+/g, ' ').trim(); }

  root.AITexto = { ler, ajustar, desenhar, limpo, temEspac };
})(window);
