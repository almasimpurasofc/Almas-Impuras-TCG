/* Almas Impuras · Card Creator — modelo da carta e desenho no canvas.
   Uma carta (projeto) tem dados comuns (tipo, elemento, região, velocidade) e uma ou duas formas (base e evoluída).
   Cada forma tem os campos e a lista de camadas, da de baixo para a de cima. Camadas "auto" seguem o layout de
   AIDados.caixas(); ao mover uma camada no modo avançado ela passa a ter caixa própria (auto = false). */
(function (root) {
  'use strict';
  const D = root.AIDados, T = root.AITexto;
  const W = D.W, H = D.H;
  const BASE_MOLDURAS = 'molduras/';
  let aoCarregar = () => {};
  let manifesto = { pecas: {} };

  /* ---------- imagens (molduras, peças, brasões, artes) ---------- */
  const cache = new Map();
  function img(src) {
    if (!src) return null;
    let e = cache.get(src);
    if (!e) {
      const im = new Image();
      e = { im, ok: false, erro: false };
      im.onload = () => { e.ok = true; aoCarregar(); };
      im.onerror = () => { e.erro = true; };
      im.decoding = 'async';
      im.src = src;
      cache.set(src, e);
    }
    return e.ok ? e.im : null;
  }
  const artes = new Map(); /* chave -> objectURL (as artes ficam no IndexedDB como Blob, na resolução original) */
  function urlArte(chave) { return artes.get(chave) || null; }
  function registrarArte(chave, url) { artes.set(chave, url); }
  async function carregarManifesto() {
    try { manifesto = await (await fetch(BASE_MOLDURAS + 'molduras.json')).json(); } catch (e) { /* sem peças soltas */ }
  }
  function esperar(src) {
    return new Promise(ok => { const e0 = img(src); if (e0) return ok(e0); const e = cache.get(src); if (!e) return ok(null); const t0 = Date.now();
      const v = () => { if (e.ok) ok(e.im); else if (e.erro || Date.now() - t0 > 20000) ok(null); else setTimeout(v, 30); }; v(); });
  }
  const svgUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  function iconeElemento(nome) { return root.Icones ? img(svgUrl(root.Icones.elemento(nome).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"'))) : null; }
  function iconeMana() { return root.RUNAS && root.RUNAS.mana ? img(root.RUNAS.mana) : null; }
  const srcMoldura = (el, v) => BASE_MOLDURAS + 'base-' + D.slug(el) + '-' + v + '.webp';
  const ouroCampeao = v => v === 'campeao' || v === 'magiacampeao';
  const srcPeca = (p, v) => BASE_MOLDURAS + p + '-' + (ouroCampeao(v) ? 'campeao' : 'normal') + '.webp';
  const srcRegiao = r => BASE_MOLDURAS + 'regiao-' + D.slug(r) + '.webp';

  /* ---------- modelo ---------- */
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  function camadasPadrao() {
    const C = (id, nome, tipo, extra) => ({ id, nome, tipo, visivel: true, bloqueada: false, auto: true, estilo: {}, ...extra });
    return [
      C('arte', 'Arte', 'arte', { campo: 'arte' }),
      C('moldura', 'Moldura', 'moldura', { grupo: 'Moldura' }),
      C('brasaoPeca', 'Aro do brasão', 'peca', { peca: 'brasao', grupo: 'Moldura' }),
      C('ataquePeca', 'Espada (ataque)', 'peca', { peca: 'ataque', grupo: 'Moldura' }),
      C('vidaPeca', 'Escudo (vida)', 'peca', { peca: 'vida', grupo: 'Moldura' }),
      C('regiao', 'Região (brasão)', 'icone', { campo: 'regiao' }),
      C('custo', 'Mana', 'texto', { campo: 'custo' }),
      C('nome', 'Nome', 'texto', { campo: 'nome' }),
      C('elementoRot', 'Elemento (fita)', 'texto', { campo: 'elementoRot', grupo: 'Fita do elemento' }),
      C('regiaoRot', 'Região (fita)', 'texto', { campo: 'regiaoRot', grupo: 'Fita do elemento' }),
      C('caixa', 'Caixa de texto', 'fluxo', { campo: 'texto', grupo: 'Caixa de texto' }),
      C('palavras', 'Palavras-chave', 'parte', { campo: 'palavras', fluxo: 'caixa', grupo: 'Caixa de texto' }),
      C('habilidades', 'Habilidades', 'parte', { campo: 'habilidades', fluxo: 'caixa', grupo: 'Caixa de texto' }),
      C('evolucao', 'Requisitos de evolução', 'parte', { campo: 'evolucao', fluxo: 'caixa', grupo: 'Caixa de texto' }),
      C('frase', 'Frase de efeito', 'parte', { campo: 'frase', fluxo: 'caixa', grupo: 'Caixa de texto' }),
      C('tipoRot', 'Classificação', 'texto', { campo: 'tipoRot' }),
      C('ataque', 'Ataque', 'texto', { campo: 'ataque' }),
      C('vida', 'Vida', 'texto', { campo: 'vida' }),
      C('creditos', 'Créditos', 'texto', { campo: 'creditos' })
    ];
  }
  function novaForma(extra) {
    return { nome: '', custo: '', ataque: '', vida: '', palavras: [], habilidades: '', evolucao: '', frase: '', autor: '', creditos: '', classificacao: '',
      numeros: null, molduraManual: '', arte: null, camadas: camadasPadrao(), ...extra };
  }
  function novaCarta(extra) {
    const agora = Date.now();
    return { id: uid(), formato: 'almas-impuras-carta', versao: 1, criada: agora, atualizada: agora, modo: 'simples', forma: 'base',
      dados: { tipo: 'criatura', elemento: 'Neutro', regiao: '', velocidade: 'Rápida' }, formas: { base: novaForma(), evoluida: null }, magia: '', campeao: '', ...extra };
  }
  /* parte da evolução: só campeões têm forma evoluída */
  function criarEvoluida(c) {
    const b = c.formas.base;
    c.formas.evoluida = novaForma({ nome: b.nome, custo: b.custo, ataque: b.ataque, vida: b.vida, palavras: b.palavras.slice(), creditos: b.creditos });
  }

  /* ---------- textos de cada campo ---------- */
  function textoDo(c, f, campo) {
    const d = c.dados;
    switch (campo) {
      case 'nome': return String(f.nome || '');
      case 'custo': return f.custo === '' || f.custo == null ? '' : String(f.custo);
      case 'ataque': return f.ataque === '' || f.ataque == null ? '' : String(f.ataque);
      case 'vida': return f.vida === '' || f.vida == null ? '' : String(f.vida);
      case 'elementoRot': return d.elemento || 'Neutro';
      case 'regiaoRot': return d.regiao || '';
      case 'tipoRot': return D.classificacao(d, f);
      case 'creditos': return (f.creditos || D.CREDITOS).replace('{ano}', String(new Date().getFullYear()));
      case 'palavras': return (f.palavras || []).filter(Boolean).map(p => '{kw}' + p + '{/kw}').join('{kw}, {/kw}');
      case 'habilidades': return f.habilidades || '';
      case 'evolucao': return f.evolucao ? '{bold}' + D.SUBIR + '{/bold} ' + f.evolucao : '';
      case 'frase': return f.frase ? '{frase}' + f.frase + '{/frase}' + (f.autor ? '{lns}{fontsize-14}— ' + f.autor + '{/fontsize}' : '') : '';
    }
    return '';
  }

  /* condição automática de cada camada (além do olho no painel de camadas) */
  function aparece(c, f, L) {
    if (!L.visivel) return false;
    const nums = D.mostraNumeros(c.dados, f);
    if (L.campo === 'ataque' || L.campo === 'vida' || L.peca === 'ataque' || L.peca === 'vida') return nums;
    if (L.campo === 'regiao' || L.campo === 'regiaoRot' || L.peca === 'brasao') return !!c.dados.regiao;
    return true;
  }
  function caixaDe(c, f, L) {
    if (L.auto === false && L.box) return L.box;
    const v = D.variante(c.dados, f), cx = D.caixas(v, !D.mostraNumeros(c.dados, f));
    if (L.tipo === 'peca') { const p = manifesto.pecas[L.peca + '-' + (ouroCampeao(v) ? 'campeao' : 'normal')]; return p ? { x: p.x, y: p.y, w: p.w, h: p.h } : { x: 0, y: 0, w: 0, h: 0 }; }
    if (L.tipo === 'moldura') return { x: 0, y: 0, w: W, h: H };
    if (L.campo === 'regiao') return cx.brasao;
    if (L.fluxo || L.tipo === 'fluxo') return cx.texto;
    if (L.campo && cx[L.campo]) return cx[L.campo];
    if (L.box) return L.box;
    return { x: 200, y: 200, w: 400, h: 100 };
  }
  function estiloDe(c, f, L) {
    const base = L.fluxo || L.tipo === 'fluxo' ? D.ESTILO.texto : (D.ESTILO[L.campo] || { fonte: 'Montserrat', tam: 48, cor: '#fff4dc', alinh: 'center' });
    const st = { ...base, ...(L.estilo || {}) };
    if (L.campo === 'elementoRot' && !L.estilo?.tam) { const t = (c.dados.elemento || '').length > 9; st.tam = t ? 26 : 30; st.espac = t ? 2 : 4; }
    if ((L.campo === 'ataque' || L.campo === 'vida') && !L.estilo?.tam && textoDo(c, f, L.campo).length > 2) st.tam = 84;
    return st;
  }

  /* ---------- desenho ---------- */
  function caminhoJanela(ctx) {
    const a = D.ARTE, ch = a.ch;
    ctx.beginPath();
    ctx.moveTo(a.x + ch, a.y); ctx.lineTo(a.x + a.w - ch, a.y); ctx.lineTo(a.x + a.w, a.y + ch); ctx.lineTo(a.x + a.w, a.y + a.h - ch);
    ctx.lineTo(a.x + a.w - ch, a.y + a.h); ctx.lineTo(a.x + ch, a.y + a.h); ctx.lineTo(a.x, a.y + a.h - ch); ctx.lineTo(a.x, a.y + ch); ctx.closePath();
  }
  /* geometria da arte: escala 1 = cobre a janela inteira */
  function geoArte(f, im) {
    const a = f.arte || {}, r = a.recorte || { l: 0, t: 0, r: 0, b: 0 };
    const sw = im.naturalWidth * (1 - r.l - r.r), sh = im.naturalHeight * (1 - r.t - r.b);
    const cover = Math.max(D.ARTE.w / sw, D.ARTE.h / sh);
    const s = cover * (a.escala || 1);
    return { sx: im.naturalWidth * r.l, sy: im.naturalHeight * r.t, sw, sh, s, cx: D.ARTE.x + D.ARTE.w / 2 + (a.x || 0), cy: D.ARTE.y + D.ARTE.h / 2 + (a.y || 0), rot: (a.rot || 0) * Math.PI / 180 };
  }
  /* onde o rosto marcado (arte.rosto = fração da imagem) cai na carta */
  function rostoNaCarta(f, im) {
    const a = f.arte; if (!a || !a.rosto || !im) return null;
    const g = geoArte(f, im), px = a.rosto.x * im.naturalWidth - g.sx - g.sw / 2, py = a.rosto.y * im.naturalHeight - g.sy - g.sh / 2;
    const c = Math.cos(g.rot), s = Math.sin(g.rot);
    return { x: g.cx + (px * c - py * s) * g.s, y: g.cy + (px * s + py * c) * g.s, r: (a.rosto.r || .08) * g.sw * g.s };
  }
  /* enquadra pela prioridade do rosto: a arte cobre a janela inteira e o rosto fica na parte livre (abaixo da faixa do nome) */
  function ajustarAoRosto(f, im) {
    const a = f.arte; if (!a || !a.rosto || !im) return false;
    a.rot = 0;
    const g0 = geoArte({ arte: { ...a, escala: 1, x: 0, y: 0 } }, im);
    const fx = a.rosto.x * im.naturalWidth - g0.sx, fy = a.rosto.y * im.naturalHeight - g0.sy, r = (a.rosto.r || .08) * g0.sw;
    let escala = Math.max(1, a.escala || 1);
    /* se o rosto (com cabelo e queixo) não cabe na parte livre, volta para a escala que cobre a janela */
    const livre = D.LIVRE.y1 - D.LIVRE.y0;
    if (r * 3.2 * g0.s * escala > livre) escala = 1;
    const s = g0.s * escala, dw = g0.sw * s, dh = g0.sh * s;
    const alvoX = D.ARTE.x + D.ARTE.w / 2, alvoY = D.LIVRE.y0 + livre * .42;
    /* posição do centro da imagem para o rosto cair no alvo, limitada para não abrir espaço vazio */
    let cx = alvoX - (fx - g0.sw / 2) * s, cy = alvoY - (fy - g0.sh / 2) * s;
    const mx = (dw - D.ARTE.w) / 2, my = (dh - D.ARTE.h) / 2, c0x = D.ARTE.x + D.ARTE.w / 2, c0y = D.ARTE.y + D.ARTE.h / 2;
    cx = Math.min(c0x + mx, Math.max(c0x - mx, cx)); cy = Math.min(c0y + my, Math.max(c0y - my, cy));
    a.escala = escala; a.x = Math.round(cx - c0x); a.y = Math.round(cy - c0y);
    return true;
  }
  /* detector de rostos do navegador (Chrome no Android e no Mac, quando disponível) */
  async function detectarRosto(im) {
    if (!('FaceDetector' in root)) return null;
    try {
      const fd = new root.FaceDetector({ fastMode: false, maxDetectedFaces: 5 });
      const r = await fd.detect(im);
      if (!r.length) return null;
      const b = r.sort((p, q) => q.boundingBox.width * q.boundingBox.height - p.boundingBox.width * p.boundingBox.height)[0].boundingBox;
      return { x: (b.x + b.width / 2) / im.naturalWidth, y: (b.y + b.height / 2) / im.naturalHeight, r: b.width / 2 / im.naturalWidth };
    } catch (e) { return null; }
  }
  function desenharArte(ctx, f, L, solta) {
    if (!f.arte || !f.arte.chave) return;
    const url = urlArte(f.arte.chave); const im = url && img(url);
    if (!im) return;
    const g = geoArte(f, im);
    ctx.save();
    if (!solta) { caminhoJanela(ctx); ctx.clip(); }
    ctx.translate(g.cx, g.cy); ctx.rotate(g.rot);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, g.sx, g.sy, g.sw, g.sh, -g.sw * g.s / 2, -g.sh * g.s / 2, g.sw * g.s, g.sh * g.s);
    ctx.restore();
  }
  function imgSimbolo(c) {
    return it => it.k === 'elemento' ? iconeElemento(it.v || c.dados.elemento) : it.k === 'regiao' ? img(srcRegiao(it.v || c.dados.regiao)) : it.k === 'mana' ? iconeMana() : null;
  }

  /* desenha a carta inteira; devolve avisos e as caixas de cada camada (para a seleção na pré-visualização) */
  function desenhar(ctx, c, fk, op) {
    op = op || {};
    const f = c.formas[fk] || c.formas.base, escala = op.escala || 1;
    const avisos = [], caixas = {};
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    ctx.clearRect(0, 0, W, H);
    /* cantos arredondados da carta (corners 60, como no Card Conjurer) */
    ctx.save();
    if (op.cantos !== false) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(0, 0, W, H, 64) : ctx.rect(0, 0, W, H); ctx.clip(); }
    const v = D.variante(c.dados, f), el = D.elementoMoldura(c.dados, f);
    const fluxos = {};
    for (const L of f.camadas) {
      if (L.fluxo) { (fluxos[L.fluxo] = fluxos[L.fluxo] || []).push(L); }
    }
    for (const L of f.camadas) {
      if (L.fluxo) continue; /* partes saem junto com a caixa delas */
      const b = caixaDe(c, f, L); caixas[L.id] = b;
      if (!aparece(c, f, L)) continue;
      ctx.save();
      if (L.estilo && L.estilo.opac != null && L.tipo !== 'texto') ctx.globalAlpha = L.estilo.opac;
      if (L.tipo === 'arte') desenharArte(ctx, f, L, op.arteSolta);
      else if (L.tipo === 'moldura') { const im = img(srcMoldura(el, v)); if (im) ctx.drawImage(im, 0, 0, W, H); }
      else if (L.tipo === 'peca') { const im = img(srcPeca(L.peca, v)); if (im) ctx.drawImage(im, b.x, b.y, b.w, b.h); }
      else if (L.tipo === 'icone') { const im = L.campo === 'regiao' ? img(srcRegiao(c.dados.regiao)) : null; if (im) ctx.drawImage(im, b.x, b.y, b.w, b.h); }
      else if (L.tipo === 'imagem') { const url = urlArte(L.chave); const im = url && img(url); if (im) ctx.drawImage(im, b.x, b.y, b.w, b.h); }
      else if (L.tipo === 'texto' || L.tipo === 'fluxo') {
        let src, base = estiloDe(c, f, L);
        if (L.tipo === 'fluxo') {
          const partes = (fluxos[L.id] || []).filter(p => aparece(c, f, p)), pedacos = [];
          base = { ...base, partes: {} };
          for (const p of partes) {
            const t = textoDo(c, f, p.campo);
            if (!t) continue;
            base.partes[p.id] = p.estilo || {};
            pedacos.push('{estilo:' + p.id + '}' + t + '{/estilo}');
            caixas[p.id] = b;
          }
          src = pedacos.join('{par}');
          base.estiloNegrito = { fonte: 'Marcellus', peso: 400, cor: D.TINTA.chave, espac: 1, fonteNegrito: true };
          base.estiloChave = { fonte: 'Marcellus', peso: 400, cor: D.TINTA.chave, espac: 1.5, escala: 1.12, fonteNegrito: true };
          base.estiloFrase = { cor: D.TINTA.frase, peso: 400 };
        } else src = L.campo ? textoDo(c, f, L.campo) : (L.texto || '');
        if (src) {
          const r = T.ajustar(ctx, src, base, b, new Date().getFullYear());
          T.desenhar(ctx, r, b, base, imgSimbolo(c));
          if (r && r.estoura) avisos.push({ camada: L.id, msg: '"' + L.nome + '" não cabe na área dela, mesmo no menor tamanho.' });
        }
      }
      ctx.restore();
    }
    ctx.restore();
    if (f.arte && f.arte.rosto && f.arte.chave) {
      const im = img(urlArte(f.arte.chave)), p = rostoNaCarta(f, im);
      if (p && (p.y - p.r * .9 < D.LIVRE.y0 || p.y + p.r * .6 > D.LIVRE.y1 || p.x < D.ARTE.x || p.x > D.ARTE.x + D.ARTE.w)) avisos.push({ camada: 'arte', msg: 'O rosto está cortado ou sob a faixa do nome: use "Ajustar ao rosto" na aba Arte.' });
      if (p && op.marcarRosto) { ctx.save(); ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 4 / escala; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(20, p.r), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    }
    return { avisos, caixas };
  }

  root.AIRender = { W, H, img, esperar, registrarArte, urlArte, carregarManifesto, desenhar, novaCarta, novaForma, criarEvoluida, camadasPadrao, textoDo, aparece, caixaDe, estiloDe, geoArte, rostoNaCarta, ajustarAoRosto, detectarRosto, uid,
    srcMoldura, srcPeca, srcRegiao, caminhoJanela, set aoCarregar(fn) { aoCarregar = fn; }, get manifesto() { return manifesto; } };
})(window);
