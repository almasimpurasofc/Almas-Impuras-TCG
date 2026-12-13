/* Almas Impuras · Card Creator — a interface: estado, painéis, pré-visualização interativa, histórico, biblioteca e exportação. */
(function (root) {
  'use strict';
  const D = root.AIDados, T = root.AITexto, R = root.AIRender, A = root.AIArmazem, CC = root.AIConjurer, Z = root.AIZip;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- ícones ---------- */
  const IC = {
    livro: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7"/>', mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
    desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', refazer: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
    salvar: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>', tela: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', subir: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    moldura: '<rect x="4" y="3" width="16" height="18" rx="2"/><rect x="7" y="6" width="10" height="8"/><path d="M8 17h8"/>', arte: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
    texto: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', camadas: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', olhoOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0122 12s-1.2 2.1-3.3 4M6.2 6.2C3.6 8 2 12 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', aberto: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 017.5-2"/>',
    copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    pega: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>', abrir: '<path d="M4 4h7v7H4zM13 13h7v7h-7zM14 4h6v6M4 14v6h6"/>',
    nuvem: '<path d="M7 18h10a4 4 0 00.6-7.95A6 6 0 006.2 9.1 4.5 4.5 0 007 18z"/><path d="M12 11v5M9.8 13.8 12 16l2.2-2.2"/>',
    girar: '<path d="M20 12a8 8 0 11-2.3-5.6M20 4v5h-5"/>', centro: '<circle cx="12" cy="12" r="2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>', lapis: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>'
  };
  const ic = n => '<i data-ic="' + n + '"><svg viewBox="0 0 24 24">' + (IC[n] || '') + '</svg></i>';
  function pintarIcones(el) { (el || document).querySelectorAll('i[data-ic]:empty').forEach(i => { i.innerHTML = '<svg viewBox="0 0 24 24">' + (IC[i.dataset.ic] || '') + '</svg>'; }); }

  /* ---------- estado ---------- */
  const E = { carta: null, aba: 'info', sel: null, zoom: 0, ajustado: true, hist: [], futuro: [], ultimoHist: '', camadaTexto: 'nome', menu: null };
  const forma = () => E.carta.formas[E.carta.forma] || E.carta.formas.base;
  const fk = () => (E.carta.formas[E.carta.forma] ? E.carta.forma : 'base');

  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), ms || 2600); }
  function aviso(titulo, html, botoes) {
    return new Promise(ok => {
      const d = $('#dlgAviso'); $('#avisoTitulo').textContent = titulo; $('#avisoCorpo').innerHTML = html;
      const ac = $('#avisoAcoes'); ac.innerHTML = '';
      (botoes || [['OK', true, 'ouro']]).forEach(([rot, v, cls]) => { const b = document.createElement('button'); b.className = 'bt ' + (cls || ''); b.textContent = rot; b.onclick = () => { d.close(); ok(v); }; ac.appendChild(b); });
      d.onclose = () => ok(undefined);
      d.showModal();
    });
  }

  /* ---------- histórico (desfazer / refazer) ---------- */
  function snapshot() { return JSON.stringify(E.carta); }
  let tHist = null;
  function marcarHist(imediato) {
    clearTimeout(tHist);
    const f = () => { const s = snapshot(); if (s === E.ultimoHist) return; E.hist.push(E.ultimoHist); if (E.hist.length > 120) E.hist.shift(); E.ultimoHist = s; E.futuro = []; botoesHist(); };
    if (imediato) f(); else tHist = setTimeout(f, 380);
  }
  function desfazer() { if (!E.hist.length) return; clearTimeout(tHist); E.futuro.push(snapshot()); const s = E.hist.pop(); E.carta = JSON.parse(s); E.ultimoHist = s; aposTrocar(); botoesHist(); }
  function refazer() { if (!E.futuro.length) return; E.hist.push(snapshot()); const s = E.futuro.pop(); E.carta = JSON.parse(s); E.ultimoHist = s; aposTrocar(); botoesHist(); }
  function botoesHist() { $('[data-acao=desfazer]').disabled = !E.hist.length; $('[data-acao=refazer]').disabled = !E.futuro.length; }

  /* ---------- salvamento automático ---------- */
  let tSalvar = null, sujo = false;
  function estadoSalvo(txt, ok) { const s = $('#estadoSalvo'); s.textContent = txt; s.classList.toggle('ok', !!ok); }
  function agendarSalvar() { sujo = true; estadoSalvo('Alterações não salvas'); clearTimeout(tSalvar); tSalvar = setTimeout(salvar, 1200); }
  /* miniatura da biblioteca: espera moldura, peças e arte carregarem antes de desenhar (senão sai vazia) */
  const MINIV = 2;
  async function miniatura(c) {
    try { await prontoParaExportar(c); } catch (e) { /* desenha com o que houver */ }
    c.minV = MINIV;
    const cv = document.createElement('canvas'); cv.width = 300; cv.height = 420;
    R.desenhar(cv.getContext('2d'), c, c.formas[c.forma] ? c.forma : 'base', { escala: 300 / R.W });
    return cv.toDataURL('image/webp', .82);
  }
  async function salvar() {
    clearTimeout(tSalvar);
    E.carta.atualizada = Date.now();
    try {
      /* histórico da carta: uma versão a cada 3 min de edição (ou ao salvar à mão), até 15; vai junto com a carta (e para a nuvem) */
      const foto = JSON.stringify(Object.assign({}, E.carta, { miniatura: undefined, hist: undefined })), hv = E.carta.hist || (E.carta.hist = []), ult = hv[hv.length - 1];
      if (!ult || (ult.json !== foto && (Date.now() - ult.t > 180000 || salvar.forcar))) { hv.push({ t: Date.now(), json: foto }); if (hv.length > 15) hv.shift(); }
      salvar.forcar = false;
      E.carta.miniatura = await miniatura(E.carta);
      await A.salvar(E.carta);
      if (root.AINuvem) root.AINuvem.salvar(E.carta);
      sujo = false;
      const h = new Date(); estadoSalvo('Salvo às ' + String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0') + (A.volatil ? ' (só nesta aba)' : ''), true);
      localStorage.setItem('criador:ultima', E.carta.id);
    } catch (e) { estadoSalvo('Erro ao salvar'); console.error(e); }
  }

  /* ---------- mudanças ---------- */
  function mudou(op) {
    op = op || {};
    agendarRender();
    marcarHist(op.imediato);
    agendarSalvar();
    if (op.painel) montarPainel();
  }

  /* ---------- pré-visualização ---------- */
  const tela = $('#tela'), folha = $('#folha'), palco = $('#palco');
  let tRender = 0, ultimasCaixas = {};
  function agendarRender() { if (tRender) return; tRender = requestAnimationFrame(() => { tRender = 0; render(); }); }
  function escalaTela() {
    const w = folha.clientWidth || 300;
    return Math.min(2, Math.max(.2, (w * Math.min(2, root.devicePixelRatio || 1)) / R.W));
  }
  function render() {
    if (!E.carta) return;
    const e = escalaTela(), W = Math.round(R.W * e), H = Math.round(R.H * e);
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; }
    const ctx = tela.getContext('2d');
    const r = R.desenhar(ctx, E.carta, fk(), { escala: e, marcarRosto: E.aba === 'arte' });
    ultimasCaixas = r.caixas;
    $('#avisos').textContent = r.avisos.map(a => a.msg).join(' ');
    desenharSelecao();
  }
  function aplicarZoom() {
    const disp = palco.getBoundingClientRect();
    let z = E.zoom;
    if (E.ajustado || !z) { z = Math.max(.1, Math.min((disp.width - 40) / R.W, (disp.height - 40) / R.H)); E.zoom = z; }
    folha.style.width = R.W * z + 'px'; folha.style.height = R.H * z + 'px';
    $('#zoomTxt').textContent = Math.round(z * 100) + '%';
    render();
  }
  function zoomPor(f) { E.ajustado = false; E.zoom = Math.max(.1, Math.min(2, (E.zoom || .3) * f)); aplicarZoom(); }
  function pontoCarta(ev) { const r = tela.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * R.W, y: (ev.clientY - r.top) / r.height * R.H }; }
  function camada(id) { return forma().camadas.find(l => l.id === id); }
  function desenharSelecao() {
    const s = $('#selecao');
    const L = E.sel && camada(E.sel);
    if (!L || E.carta.modo !== 'avancado' || L.tipo === 'moldura') { s.hidden = true; return; }
    let b = ultimasCaixas[L.id] || R.caixaDe(E.carta, forma(), L);
    if (L.tipo === 'arte') b = D.ARTE;
    const k = folha.clientWidth / R.W;
    Object.assign(s.style, { left: b.x * k + 'px', top: b.y * k + 'px', width: b.w * k + 'px', height: b.h * k + 'px' });
    s.querySelector('.alca').hidden = L.tipo === 'arte' || L.tipo === 'peca' || L.tipo === 'parte';
    s.hidden = false;
  }
  /* camada sob o ponteiro (de cima para baixo), ignorando moldura, travadas e escondidas */
  function camadaEm(p) {
    const f = forma(), lista = f.camadas.slice().reverse();
    for (const L of lista) {
      if (L.bloqueada || L.tipo === 'moldura' || L.fluxo || !R.aparece(E.carta, f, L)) continue;
      const b = L.tipo === 'arte' ? D.ARTE : (ultimasCaixas[L.id] || R.caixaDe(E.carta, f, L));
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return L;
    }
    return null;
  }
  let arrasto = null;
  tela.addEventListener('pointerdown', ev => {
    if (!E.carta) return;
    if (E.marcandoRosto) {
      const f = forma(), im = f.arte && R.img(R.urlArte(f.arte.chave));
      if (im) {
        const p = pontoCarta(ev), g = R.geoArte(f, im), dx = p.x - g.cx, dy = p.y - g.cy, c = Math.cos(-g.rot), s = Math.sin(-g.rot);
        const ix = (dx * c - dy * s) / g.s + g.sw / 2 + g.sx, iy = (dx * s + dy * c) / g.s + g.sh / 2 + g.sy;
        f.arte.rosto = { x: Math.min(1, Math.max(0, ix / im.naturalWidth)), y: Math.min(1, Math.max(0, iy / im.naturalHeight)), r: .07 };
        E.marcandoRosto = false; R.ajustarAoRosto(f, im); mudou({ imediato: true }); montarPainel(); toast('Rosto marcado e enquadrado.');
      }
      return;
    }
    const p = pontoCarta(ev), f = forma();
    let L;
    if (E.carta.modo === 'avancado') { L = camadaEm(p); E.sel = L ? L.id : null; if (L && L.campo && L.tipo !== 'arte') E.camadaTexto = L.id; if (E.aba === 'camadas' || E.aba === 'textos') montarPainel(); desenharSelecao(); }
    else L = camada('arte');
    if (!L || L.bloqueada) return;
    if (L.tipo === 'arte' && !(f.arte && f.arte.chave)) return;
    tela.setPointerCapture(ev.pointerId); tela.classList.add('arrastando');
    const b0 = L.tipo === 'arte' ? null : { ...(ultimasCaixas[L.id] || R.caixaDe(E.carta, f, L)) };
    arrasto = { L, p0: p, b0, a0: f.arte ? { ...f.arte } : null, grupo: L.grupo && E.carta.modo === 'avancado' && ev.altKey ? f.camadas.filter(x => x.grupo === L.grupo && !x.fluxo) : null };
    if (arrasto.grupo) arrasto.caixas0 = arrasto.grupo.map(x => ({ ...(ultimasCaixas[x.id] || R.caixaDe(E.carta, f, x)) }));
  });
  tela.addEventListener('pointermove', ev => {
    if (!arrasto) return;
    const p = pontoCarta(ev), dx = p.x - arrasto.p0.x, dy = p.y - arrasto.p0.y, f = forma();
    if (arrasto.L.tipo === 'arte') { f.arte.x = Math.round(arrasto.a0.x + dx); f.arte.y = Math.round(arrasto.a0.y + dy); }
    else if (arrasto.grupo) arrasto.grupo.forEach((x, i) => { x.auto = false; x.box = { ...arrasto.caixas0[i], x: Math.round(arrasto.caixas0[i].x + dx), y: Math.round(arrasto.caixas0[i].y + dy) }; });
    else { const L = arrasto.L; L.auto = false; L.box = { ...arrasto.b0, x: Math.round(arrasto.b0.x + dx), y: Math.round(arrasto.b0.y + dy) }; }
    agendarRender();
  });
  const soltarArrasto = () => { if (!arrasto) return; arrasto = null; tela.classList.remove('arrastando'); mudou(); if (E.aba === 'arte' || E.aba === 'camadas' || E.aba === 'textos') montarPainel(); };
  tela.addEventListener('pointerup', soltarArrasto); tela.addEventListener('pointercancel', soltarArrasto);
  tela.addEventListener('wheel', ev => {
    const f = forma();
    if (!f.arte || !f.arte.chave) return;
    if (E.carta.modo === 'avancado' && E.sel !== 'arte') return;
    ev.preventDefault();
    f.arte.escala = Math.max(.1, Math.min(8, (f.arte.escala || 1) * (ev.deltaY < 0 ? 1.05 : 1 / 1.05)));
    agendarRender(); mudou();
  }, { passive: false });
  tela.addEventListener('dblclick', ev => {
    const L = camadaEm(pontoCarta(ev));
    if (!L) return;
    const alvo = { nome: 'nome', custo: 'custo', ataque: 'ataque', vida: 'vida', caixa: 'habilidades', tipoRot: 'classificacao', creditos: 'creditos' }[L.id];
    if (alvo) { trocarAba('info'); setTimeout(() => { const el = $('[data-f="' + alvo + '"]'); if (el) { el.focus(); el.select && el.select(); } }, 30); }
  });
  /* redimensionar pela alça */
  $('#selecao .alca').addEventListener('pointerdown', ev => {
    ev.stopPropagation();
    const L = camada(E.sel); if (!L) return;
    const b0 = { ...(ultimasCaixas[L.id] || R.caixaDe(E.carta, forma(), L)) }, p0 = pontoCarta(ev), alca = ev.currentTarget;
    alca.setPointerCapture(ev.pointerId);
    const mover = e2 => { const p = pontoCarta(e2); L.auto = false; L.box = { ...b0, w: Math.max(20, Math.round(b0.w + p.x - p0.x)), h: Math.max(14, Math.round(b0.h + p.y - p0.y)) }; agendarRender(); };
    const fim = () => { alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', fim); mudou(); montarPainel(); };
    alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', fim);
  });
  new ResizeObserver(() => aplicarZoom()).observe(palco);

  /* ---------- artes (arquivos) ---------- */
  async function carregarArtesDa(c) {
    const chaves = new Set();
    for (const f of Object.values(c.formas)) { if (!f) continue; if (f.arte && f.arte.chave) chaves.add(f.arte.chave); f.camadas.forEach(l => l.chave && chaves.add(l.chave)); }
    for (const k of chaves) {
      if (R.urlArte(k)) continue;
      const b = await A.obterImagem(k);
      if (b) R.registrarArte(k, URL.createObjectURL(b));
    }
  }
  async function guardarImagem(blob) {
    const chave = 'arte-' + R.uid();
    await A.salvarImagem(chave, blob);
    R.registrarArte(chave, URL.createObjectURL(blob));
    await R.esperar(R.urlArte(chave));
    return chave;
  }
  async function usarArte(arquivo) {
    if (!arquivo || !/^image\//.test(arquivo.type)) { toast('Escolha um arquivo de imagem (PNG, JPG, WebP…).'); return; }
    const chave = await guardarImagem(arquivo);
    forma().arte = { chave, x: 0, y: 0, escala: 1, rot: 0, recorte: { l: 0, t: 0, r: 0, b: 0 }, nome: arquivo.name };
    const im = R.img(R.urlArte(chave)), rosto = im && await R.detectarRosto(im);
    if (rosto) { forma().arte.rosto = rosto; R.ajustarAoRosto(forma(), im); }
    mudou({ imediato: true });
    if (E.aba === 'arte') montarPainel();
    toast(forma().arte.rosto ? 'Arte aplicada com o rosto enquadrado abaixo do nome.' : 'Arte aplicada. Marque o rosto (aba Arte) para ele ficar sempre visível.');
  }

  /* ---------- carregar / trocar de carta ---------- */
  function aposTrocar() {
    document.body.classList.toggle('simples', E.carta.modo !== 'avancado');
    $$('[data-modo]').forEach(b => b.classList.toggle('on', b.dataset.modo === (E.carta.modo || 'simples')));
    const camp = E.carta.dados.tipo === 'campeao';
    $('#formas').hidden = !camp;
    $$('[data-forma]').forEach(b => { b.classList.toggle('on', b.dataset.forma === fk()); if (b.dataset.forma === 'evoluida') b.disabled = !E.carta.formas.evoluida; });
    if (E.carta.modo !== 'avancado' && E.aba === 'camadas') E.aba = 'info';
    carregarArtesDa(E.carta).then(agendarRender);
    montarPainel(); agendarRender();
  }
  async function abrirCarta(c) {
    if (sujo) await salvar();
    E.carta = c; E.sel = null; E.hist = []; E.futuro = []; E.ultimoHist = snapshot(); botoesHist();
    await carregarArtesDa(c);
    aposTrocar();
    localStorage.setItem('criador:ultima', c.id);
    estadoSalvo(c.miniatura ? 'Salvo' : 'Nova carta', !!c.miniatura);
  }
  function novaCarta(extra) { const c = R.novaCarta(extra); c.modo = (E.carta && E.carta.modo) || 'simples'; return c; }

  /* ---------- painéis ---------- */
  const painel = $('#painel');
  function trocarAba(a) { E.aba = a; $$('[data-aba]').forEach(b => b.classList.toggle('on', b.dataset.aba === a)); montarPainel(); }
  function montarPainel() {
    if (!E.carta) return;
    $$('[data-aba]').forEach(b => b.classList.toggle('on', b.dataset.aba === E.aba));
    const fn = { info: painelInfo, molduras: painelMolduras, arte: painelArte, textos: painelTextos, camadas: painelCamadas, exportar: painelExportar }[E.aba] || painelInfo;
    const rolagem = painel.scrollTop;
    painel.innerHTML = fn();
    pintarIcones(painel);
    ligar[E.aba] && ligar[E.aba]();
    painel.scrollTop = rolagem;
  }
  const secao = (titulo, corpo, cls) => '<div class="secao ' + (cls || '') + '"><h3><span>' + titulo + '</span></h3>' + corpo + '</div>';
  const campo = (rot, html, extra) => '<label class="campo"><span>' + rot + (extra ? '<em>' + extra + '</em>' : '') + '</span>' + html + '</label>';
  const txt = (f, v, ph, tipo) => '<input type="' + (tipo || 'text') + '" data-f="' + f + '" value="' + esc(v) + '" placeholder="' + esc(ph || '') + '">';
  const svgIco = s => s.replace('<svg', '<svg width="24" height="24"');

  function painelInfo() {
    const c = E.carta, d = c.dados, f = forma(), camp = d.tipo === 'campeao', magia = d.tipo === 'magia', nums = D.mostraNumeros(d, f);
    let h = '';
    h += secao('Tipo de carta', '<div class="escolhas">' + Object.entries(D.TIPOS).map(([k, n]) => '<button class="escolha tipo ' + (d.tipo === k ? 'on' : '') + '" data-tipo="' + k + '">' + n + '</button>').join('') + '</div>'
      + (magia ? '<label class="check" style="margin-top:10px"><input type="checkbox" data-magiacamp ' + (d.magiaCampeao ? 'checked' : '') + '> Magia de campeão (moldura dourada com coroa)</label>' : '')
      + (magia ? '<div class="linha" style="margin-top:10px">' + campo('Velocidade', '<select data-d="velocidade">' + D.VELOCIDADES.map(v => '<option ' + (d.velocidade === v ? 'selected' : '') + '>' + v + '</option>').join('') + '</select>') + '</div>' : ''));
    h += secao('Elemento', '<div class="escolhas">' + D.ELEMENTOS.map(e => '<button class="escolha ' + (d.elemento === e ? 'on' : '') + '" data-elemento="' + e + '">' + svgIco(root.Icones.elemento(e)) + e + '</button>').join('') + '</div>');
    h += secao('Região', '<div class="escolhas"><button class="escolha ' + (!d.regiao ? 'on' : '') + '" data-regiao="">Nenhuma</button>' + D.REGIOES.map(r => '<button class="escolha ' + (d.regiao === r ? 'on' : '') + '" data-regiao="' + r + '">' + svgIco(root.Icones.regiao(r)) + r + '</button>').join('') + '</div>');
    h += secao(camp ? (fk() === 'evoluida' ? 'Forma evoluída' : 'Forma base') : 'Carta',
      '<div class="linha">' + campo('Nome', txt('nome', f.nome, 'Nome da carta')) + '</div>'
      + '<div class="linha num-grande">' + campo('Mana', txt('custo', f.custo, '0', 'text'))
      + (nums ? campo('Ataque', txt('ataque', f.ataque, '0', 'text')) + campo('Vida', txt('vida', f.vida, '0', 'text')) : '') + '</div>'
      + '<label class="check"><input type="checkbox" data-numeros ' + (nums ? 'checked' : '') + '> Mostrar ataque e vida (espada e escudo)' + (magia ? ' — magias começam sem' : '') + '</label>'
      + '<div class="linha">' + campo('Classificação', txt('classificacao', f.classificacao, D.classificacao(d, { ...f, classificacao: '' })), 'vazio = automática') + '</div>');
    h += secao('Palavras-chave', '<div class="chips" id="chips">' + (f.palavras.length ? f.palavras.map((p, i) => {
      const def = D.PALAVRAS.find(x => p.startsWith(x.nome)), n = def && def.n ? (p.slice(def.nome.length).trim() || '') : null;
      return '<span class="chip">' + esc(def ? def.nome : p) + (n !== null ? '<input type="text" inputmode="numeric" data-kwn="' + i + '" value="' + esc(n) + '" placeholder="n">' : '') + '<button data-kwdel="' + i + '" title="Remover">' + ic('x') + '</button></span>';
    }).join('') : '<span class="dica" style="margin:4px">Nenhuma. Toque numa palavra abaixo para adicionar.</span>') + '</div>'
      + '<div class="biblio-palavras">' + D.PALAVRAS.filter(p => !['Rápida', 'Lenta', 'Foco', 'Reação'].includes(p.nome)).map(p => '<button data-kwadd="' + esc(p.nome) + '" title="' + esc(p.desc) + '">' + esc(p.nome) + '</button>').join('') + '</div>');
    h += secao('Habilidades', barraFmt('habilidades') + '<textarea data-f="habilidades" rows="5" placeholder="Ex.: Ao me invocar, conceda {bold}Barreira{2}{/bold} a um aliado.">' + esc(f.habilidades) + '</textarea>'
      + '<p class="dica">Códigos do Card Conjurer: {bold}…{/bold}, {i}…{/i}, {2} (número), {mana}, {elemento:Fogo}, {regiao:Panko}. Enter quebra a linha.</p>');
    if (camp) h += secao('Requisitos de evolução', '<textarea data-f="evolucao" rows="2" placeholder="Ex.: Eu abati 2 criaturas ou campeões inimigos.">' + esc(f.evolucao) + '</textarea><p class="dica">Sai depois de "Subir de Nível:" em destaque.</p>');
    h += secao('Frase de efeito', '<div class="linha">' + campo('Frase', '<textarea data-f="frase" rows="2" placeholder="Frase em itálico">' + esc(f.frase) + '</textarea>') + '</div><div class="linha">' + campo('Autor', txt('autor', f.autor, 'opcional')) + campo('Créditos', txt('creditos', f.creditos, D.CREDITOS), '{ano} = ano atual') + '</div>');
    if (camp) {
      const temEv = !!c.formas.evoluida;
      h += secao('Evolução do campeão', (temEv ? '<p class="dica">As duas formas compartilham tipo, elemento e região. Nome, números, habilidades e arte são de cada forma.</p><div class="botoes"><button class="bt" data-acao="irForma" data-v="' + (fk() === 'base' ? 'evoluida' : 'base') + '">Editar forma ' + (fk() === 'base' ? 'evoluída' : 'base') + '</button><button class="bt" data-acao="comparar">Comparar</button><button class="bt perigo" data-acao="semEvoluida">Remover forma evoluída</button></div>'
        : '<p class="dica">Crie a forma evoluída (copia nome, números e palavras-chave da base).</p><div class="botoes"><button class="bt ouro" data-acao="criarEvoluida">Criar forma evoluída</button></div>'));
    }
    if (camp || magia) h += secao(camp ? 'Magia do campeão' : 'Campeão desta magia', '<div class="linha">' + campo(camp ? 'Magia vinculada' : 'Campeão vinculado', '<select data-vinculo>' + '<option value="">Nenhuma</option></select>') + '</div>' + (camp ? '<div class="botoes"><button class="bt" data-acao="criarMagia">Criar magia do campeão</button><button class="bt" data-acao="abrirVinculo">Abrir vinculada</button></div>' : '<div class="botoes"><button class="bt" data-acao="abrirVinculo">Abrir campeão</button></div>'));
    h += secao('Comparar com as cartas do jogo', '<div id="cmpOficiais"><p class="dica">Carregando as cartas oficiais…</p></div>');
    h += secao('Identificador', '<div class="linha">' + campo('ID para o jogo', txt('idJogo', c.dados.idJogo || '', idAuto(c)), 'vazio = automático') + '</div>');
    return h;
  }
  /* identificador no estilo do jogo (sold_panko, maya): minúsculas sem acento, palavras unidas por _ */
  const idDe = n => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const idAuto = c => idDe(c.formas.base.nome) || 'carta';
  function barraFmt(alvo) {
    return '<div class="barra-fmt" data-alvo="' + alvo + '">'
      + '<button class="bt" data-fmt="bold" title="Destaque (negrito vermelho, como palavra-chave)"><b>B</b></button>'
      + '<button class="bt" data-fmt="i" title="Itálico"><em>I</em></button>'
      + '<button class="bt" data-fmt="kw" title="Inserir palavra-chave">Palavra-chave ▾</button>'
      + '<button class="bt" data-fmt="modelo" title="Frases prontas no formato certo">Modelos ▾</button>'
      + '<button class="bt" data-fmt="num" title="Inserir número (código {2} do Card Conjurer)">{N}</button>'
      + '<button class="bt" data-fmt="sim" title="Inserir símbolo">Símbolo ▾</button>'
      + '<button class="bt" data-fmt="subir" title="Inserir Subir de Nível:">Subir de Nível</button>'
      + '</div>';
  }
  function envolver(ta, a, b) {
    const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
    ta.value = v.slice(0, s) + a + v.slice(s, e) + (b || '') + v.slice(e);
    ta.selectionStart = s + a.length; ta.selectionEnd = e + a.length;
    ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function menuEm(bt, itens) {
    fecharMenu();
    const m = document.createElement('div'); m.className = 'menu';
    m.innerHTML = itens.map((it, i) => '<button data-i="' + i + '">' + it.html + '</button>').join('');
    document.body.appendChild(m);
    const r = bt.getBoundingClientRect();
    m.style.left = Math.min(r.left, innerWidth - 260) + 'px'; m.style.top = Math.min(r.bottom + 4, innerHeight - 330) + 'px';
    m.onclick = e => { const b = e.target.closest('button'); if (!b) return; itens[+b.dataset.i].fn(); fecharMenu(); };
    E.menu = m;
    setTimeout(() => document.addEventListener('pointerdown', fecharFora, true), 0);
  }
  const fecharFora = e => { if (E.menu && !E.menu.contains(e.target)) fecharMenu(); };
  function fecharMenu() { if (E.menu) { E.menu.remove(); E.menu = null; } document.removeEventListener('pointerdown', fecharFora, true); }

  const ligar = {};
  ligar.info = () => {
    const c = E.carta, f = forma();
    painel.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => {
      c.dados.tipo = b.dataset.tipo;
      if (c.dados.tipo !== 'campeao' && c.forma === 'evoluida') c.forma = 'base';
      for (const fm of Object.values(c.formas)) if (fm) fm.numeros = null;
      mudou({ imediato: true }); aposTrocar();
    });
    painel.querySelectorAll('[data-elemento]').forEach(b => b.onclick = () => { c.dados.elemento = b.dataset.elemento; mudou({ imediato: true, painel: true }); });
    painel.querySelectorAll('[data-regiao]').forEach(b => b.onclick = () => { c.dados.regiao = b.dataset.regiao; mudou({ imediato: true, painel: true }); });
    painel.querySelectorAll('[data-d]').forEach(i => i.onchange = () => { c.dados[i.dataset.d] = i.value; mudou({ imediato: true }); });
    const mc = painel.querySelector('[data-magiacamp]'); if (mc) mc.onchange = () => { c.dados.magiaCampeao = mc.checked; mudou({ imediato: true, painel: true }); };
    painel.querySelectorAll('[data-f]').forEach(i => i.oninput = () => {
      const k = i.dataset.f;
      if (k === 'idJogo') c.dados.idJogo = i.value.trim(); else f[k] = i.value;
      mudou();
    });
    const nb = painel.querySelector('[data-numeros]'); if (nb) nb.onchange = () => { f.numeros = nb.checked; mudou({ imediato: true, painel: true }); };
    painel.querySelectorAll('[data-kwadd]').forEach(b => b.onclick = () => { const def = D.PALAVRAS.find(p => p.nome === b.dataset.kwadd); f.palavras.push(def.nome + (def.n ? ' 1' : '')); mudou({ imediato: true, painel: true }); });
    painel.querySelectorAll('[data-kwdel]').forEach(b => b.onclick = () => { f.palavras.splice(+b.dataset.kwdel, 1); mudou({ imediato: true, painel: true }); });
    painel.querySelectorAll('[data-kwn]').forEach(i => i.oninput = () => { const k = +i.dataset.kwn, def = D.PALAVRAS.find(p => f.palavras[k].startsWith(p.nome)); f.palavras[k] = def.nome + (i.value.trim() ? ' ' + i.value.trim() : ''); mudou(); });
    painel.querySelectorAll('.barra-fmt [data-fmt]').forEach(b => b.onclick = () => {
      const ta = painel.querySelector('[data-f="' + b.closest('.barra-fmt').dataset.alvo + '"]');
      const k = b.dataset.fmt;
      if (k === 'bold') envolver(ta, '{bold}', '{/bold}');
      else if (k === 'i') envolver(ta, '{i}', '{/i}');
      else if (k === 'num') envolver(ta, '{' + (prompt('Número:', '1') || '1').replace(/\D/g, '').slice(0, 2) + '}', '');
      else if (k === 'subir') envolver(ta, '{bold}' + D.SUBIR + '{/bold} ', '');
      else if (k === 'modelo') menuEm(b, D.MODELOS.map(m => ({ html: esc(m.nome) + '<small>' + esc(m.t.replace(/\{\/?(bold|i)\}/g, '')) + '</small>', fn: () => envolver(ta, m.t, '') })));
      else if (k === 'kw') menuEm(b, D.PALAVRAS.map(p => ({ html: esc(p.nome) + '<small>' + esc(p.desc) + '</small>', fn: () => envolver(ta, '{bold}' + p.nome + (p.n ? '{1}' : '') + '{/bold}', '') })));
      else if (k === 'sim') menuEm(b, [{ html: 'Runa de mana {mana}', fn: () => envolver(ta, '{mana}', '') }]
        .concat(D.ELEMENTOS.map(e => ({ html: svgIco(root.Icones.elemento(e)).replace('width="24" height="24"', 'width="18" height="18" style="vertical-align:middle"') + ' ' + e, fn: () => envolver(ta, '{elemento:' + e + '}', '') })))
        .concat(D.REGIOES.map(r => ({ html: svgIco(root.Icones.regiao(r)).replace('width="24" height="24"', 'width="18" height="18" style="vertical-align:middle"') + ' ' + r, fn: () => envolver(ta, '{regiao:' + r + '}', '') }))));
    });
    const vs = painel.querySelector('[data-vinculo]');
    if (vs) A.listar().then(todas => {
      const camp = c.dados.tipo === 'campeao', alvoTipo = camp ? 'magia' : 'campeao', atual = camp ? c.magia : c.campeao;
      vs.innerHTML = '<option value="">Nenhuma</option>' + todas.filter(x => x.id !== c.id && x.dados.tipo === alvoTipo).map(x => '<option value="' + x.id + '" ' + (x.id === atual ? 'selected' : '') + '>' + esc(x.formas.base.nome || '(sem nome)') + '</option>').join('');
      vs.onchange = async () => {
        if (camp) c.magia = vs.value; else c.campeao = vs.value;
        if (vs.value) { const o = await A.obter(vs.value); if (o) { if (camp) o.campeao = c.id; else o.magia = c.id; await A.salvar(o); } }
        mudou({ imediato: true });
      };
    });
  };

  function painelMolduras() {
    const c = E.carta, d = c.dados, f = forma(), auto = !f.molduraManual;
    const atual = D.elementoMoldura(d, f) + ':' + D.variante(d, f);
    let h = secao('Moldura', '<label class="check"><input type="checkbox" data-mauto ' + (auto ? 'checked' : '') + '> Automática (pelo tipo e pelo elemento)</label>'
      + '<label class="check"><input type="checkbox" data-numeros ' + (D.mostraNumeros(d, f) ? 'checked' : '') + '> Mostrar espada (ataque) e escudo (vida)</label>'
      + '<p class="dica">As molduras são as originais do Almas Impuras (molduras/molde.html), em 3000 × 4200, desenhadas por elemento em três versões.</p>');
    for (const [v, nome] of [['normal', 'Criatura e equipamento'], ['campeao', 'Campeão'], ['magia', 'Magia (sem espada e escudo, caixa de texto maior)'], ['magiacampeao', 'Magia de campeão (dourada, com coroa)']]) {
      h += secao(nome, '<div class="galeria">' + D.ELEMENTOS.map(e => {
        const k = e + ':' + v;
        return '<button class="mini ' + (k === atual ? 'on' : '') + '" data-moldura="' + esc(k) + '"><img loading="lazy" src="molduras/mini-base-' + D.slug(e) + '-' + v + '.webp" alt=""><span>' + e + '</span></button>';
      }).join('') + '</div>');
    }
    return h;
  }
  ligar.molduras = () => {
    const f = forma();
    const ma = painel.querySelector('[data-mauto]'); ma.onchange = () => { if (ma.checked) f.molduraManual = ''; else f.molduraManual = D.elementoMoldura(E.carta.dados, f) + ':' + D.variante(E.carta.dados, f); mudou({ imediato: true, painel: true }); };
    painel.querySelector('[data-numeros]').onchange = e => { f.numeros = e.target.checked; mudou({ imediato: true, painel: true }); };
    painel.querySelectorAll('[data-moldura]').forEach(b => b.onclick = () => {
      const [el, v] = b.dataset.moldura.split(':');
      const d = E.carta.dados;
      /* se a escolha bate com o automático, continua automático */
      const fAuto = { ...f, molduraManual: '' };
      if (el === (d.elemento || 'Neutro') && v === D.variante(d, fAuto)) f.molduraManual = ''; else f.molduraManual = b.dataset.moldura;
      if (v === 'magia' || v === 'magiacampeao') { f.numeros = false; E.carta.dados.magiaCampeao = v === 'magiacampeao'; }
      mudou({ imediato: true, painel: true });
    });
  };

  function painelArte() {
    const f = forma(), a = f.arte;
    let h = secao('Arte da carta', '<div class="soltar-arte" id="zonaArte">' + ic('subir') + '<p><b>Arraste uma imagem aqui</b> ou toque para escolher do computador ou do celular.</p><p class="dica">A imagem é guardada na resolução original.</p></div>');
    if (a && a.chave) {
      const url = R.urlArte(a.chave), im = url && R.img(url);
      h += '<div class="arte-info">' + (url ? '<img src="' + url + '" alt="">' : '') + '<div><b>' + esc(a.nome || 'Arte') + '</b><br><span class="dica">' + (im ? im.naturalWidth + ' × ' + im.naturalHeight + ' px' : '') + '</span></div></div>';
      h += secao('Posição', '<p class="dica">Arraste a arte na pré-visualização. Roda do mouse: tamanho.</p>'
        + '<div class="linha">' + campo('Escala', '<input type="range" min="10" max="400" step="1" data-a="escala" value="' + Math.round((a.escala || 1) * 100) + '">', Math.round((a.escala || 1) * 100) + '%') + campo('Rotação', '<input type="range" min="-180" max="180" step="1" data-a="rot" value="' + (a.rot || 0) + '">', (a.rot || 0) + '°') + '</div>'
        + '<div class="linha">' + campo('X', '<input type="number" data-a="x" value="' + Math.round(a.x || 0) + '">') + campo('Y', '<input type="number" data-a="y" value="' + Math.round(a.y || 0) + '">') + '</div>'
        + '<div class="botoes"><button class="bt ouro" data-arte="rosto" title="Enquadra o rosto na parte livre da arte, abaixo da faixa do nome">Ajustar ao rosto</button><button class="bt ' + (E.marcandoRosto ? 'on' : '') + '" data-arte="marcar" title="Clique depois no rosto, na pré-visualização">' + (a.rosto ? 'Remarcar rosto' : 'Marcar rosto') + '</button></div><p class="dica">' + (a.rosto ? 'Rosto marcado: ele tem prioridade no enquadramento.' : 'Marque o rosto para que ele fique sempre visível (fora da faixa do nome).') + '</p>'
        + '<div class="botoes"><button class="bt" data-arte="centro">' + ic('centro') + 'Centralizar</button><button class="bt" data-arte="cobrir">Ajustar à área</button><button class="bt" data-arte="conter">Mostrar inteira</button><button class="bt" data-arte="girar">' + ic('girar') + '90°</button><button class="bt" data-arte="restaurar">Restaurar</button></div>');
      const r = a.recorte || { l: 0, t: 0, r: 0, b: 0 };
      h += secao('Recorte', '<p class="dica">Corta as bordas da imagem original antes de enquadrar.</p><div class="linha">'
        + ['l:Esquerda', 't:Topo', 'r:Direita', 'b:Base'].map(x => { const [k, n] = x.split(':'); return campo(n, '<input type="range" min="0" max="45" step="1" data-rec="' + k + '" value="' + Math.round((r[k] || 0) * 100) + '">', Math.round((r[k] || 0) * 100) + '%'); }).join('') + '</div>');
      h += '<div class="botoes"><button class="bt" data-arte="trocar">Substituir imagem</button><button class="bt perigo" data-arte="remover">' + ic('lixo') + 'Remover arte</button></div>';
    }
    return h;
  }
  ligar.arte = () => {
    const f = forma(), z = $('#zonaArte');
    z.onclick = () => escolherArquivo('image/*', fl => usarArte(fl[0]));
    z.ondragover = e => { e.preventDefault(); z.classList.add('sobre'); };
    z.ondragleave = () => z.classList.remove('sobre');
    z.ondrop = e => { e.preventDefault(); e.stopPropagation(); z.classList.remove('sobre'); usarArte(e.dataTransfer.files[0]); };
    const a = f.arte; if (!a) return;
    painel.querySelectorAll('[data-a]').forEach(i => i.oninput = () => {
      const k = i.dataset.a, v = +i.value;
      a[k] = k === 'escala' ? v / 100 : v;
      const em = i.closest('.campo').querySelector('em'); if (em) em.textContent = k === 'escala' ? v + '%' : k === 'rot' ? v + '°' : '';
      mudou();
    });
    painel.querySelectorAll('[data-rec]').forEach(i => i.oninput = () => { a.recorte = a.recorte || { l: 0, t: 0, r: 0, b: 0 }; a.recorte[i.dataset.rec] = +i.value / 100; i.closest('.campo').querySelector('em').textContent = i.value + '%'; mudou(); });
    painel.querySelectorAll('[data-arte]').forEach(b => b.onclick = () => {
      const k = b.dataset.arte, im = R.img(R.urlArte(a.chave));
      if (k === 'rosto') { if (!a.rosto) { E.marcandoRosto = true; montarPainel(); toast('Clique no rosto na pré-visualização.'); return; } R.ajustarAoRosto(f, im); }
      else if (k === 'marcar') { E.marcandoRosto = !E.marcandoRosto; montarPainel(); if (E.marcandoRosto) toast('Clique no rosto na pré-visualização.'); return; }
      else if (k === 'centro') { a.x = 0; a.y = 0; }
      else if (k === 'cobrir') { a.x = 0; a.y = 0; a.escala = 1; }
      else if (k === 'conter' && im) { const g = R.geoArte({ arte: { ...a, escala: 1 } }, im); const s = Math.min(D.ARTE.w / g.sw, D.ARTE.h / g.sh); a.escala = s / g.s; a.x = 0; a.y = 0; }
      else if (k === 'girar') a.rot = (((a.rot || 0) + 90 + 180) % 360) - 180;
      else if (k === 'restaurar') { a.x = 0; a.y = 0; a.escala = 1; a.rot = 0; a.recorte = { l: 0, t: 0, r: 0, b: 0 }; }
      else if (k === 'trocar') return escolherArquivo('image/*', fl => usarArte(fl[0]));
      else if (k === 'remover') f.arte = null;
      mudou({ imediato: true, painel: true });
    });
  };

  /* textos: estilo de cada camada de texto */
  const FONTES = ['Marcellus', 'Montserrat', 'Georgia', 'Palatino Linotype', 'Times New Roman', 'Garamond', 'Trebuchet MS', 'Verdana', 'Arial'];
  function painelTextos() {
    const f = forma(), textos = f.camadas.filter(l => l.tipo === 'texto' || l.tipo === 'fluxo' || l.tipo === 'parte');
    if (!textos.find(l => l.id === E.camadaTexto)) E.camadaTexto = textos[0] && textos[0].id;
    const L = camada(E.camadaTexto);
    let h = secao('Texto', '<div class="linha">' + campo('Camada', '<select data-tsel>' + textos.map(l => '<option value="' + l.id + '" ' + (l.id === E.camadaTexto ? 'selected' : '') + '>' + esc(l.nome) + '</option>').join('') + '</select>') + '</div>'
      + (L && L.tipo === 'texto' && !L.campo ? campo('Conteúdo', '<textarea data-ltexto rows="3">' + esc(L.texto || '') + '</textarea>') : ''));
    if (!L) return h;
    const parte = L.tipo === 'parte', st = parte ? { ...(L.estilo || {}) } : R.estiloDe(E.carta, f, L), s = L.estilo || {};
    const v = (k, d) => s[k] != null ? s[k] : (st[k] != null ? st[k] : d);
    h += secao('Fonte', '<div class="linha">' + campo('Fonte', '<input type="text" list="listaFontes" data-st="fonte" value="' + esc(v('fonte', parte ? '' : 'Montserrat')) + '" placeholder="' + (parte ? 'a da caixa' : '') + '"><datalist id="listaFontes">' + FONTES.map(x => '<option value="' + x + '">').join('') + '</datalist>')
      + (parte ? campo('Tamanho relativo', '<input type="number" step="0.05" min="0.3" max="3" data-st="tamRel" value="' + (s.tamRel || 1) + '">', '× caixa') : campo('Tamanho', '<input type="number" min="6" max="400" data-st="tam" value="' + v('tam', 40) + '">', 'máximo') + campo('Mínimo', '<input type="number" min="4" max="400" data-st="min" value="' + v('min', Math.round(v('tam', 40) * .45)) + '">', 'ajuste automático'))
      + campo('Cor', '<input type="color" data-st="cor" value="' + (v('cor', '#000000') || '#000000') + '">') + '</div>'
      + '<div class="botoes">'
      + ['negrito:<b>Negrito</b>', 'italico:<em>Itálico</em>', 'caixaAlta:MAIÚSCULAS'].map(x => { const [k, n] = x.split(':'); return '<button class="bt mini ' + (v(k) ? 'on' : '') + '" data-tog="' + k + '">' + n + '</button>'; }).join('')
      + (parte ? '' : ['left:Esquerda', 'center:Centro', 'right:Direita'].map(x => { const [k, n] = x.split(':'); return '<button class="bt mini ' + (v('alinh', 'center') === k ? 'on' : '') + '" data-alinh="' + k + '">' + n + '</button>'; }).join(''))
      + '</div>');
    if (!parte) h += secao('Espaçamento', '<div class="linha">' + campo('Entre linhas', '<input type="number" step="0.02" min="0.6" max="3" data-st="linha" value="' + v('linha', 1.2) + '">') + campo('Entre letras', '<input type="number" step="0.5" min="-10" max="40" data-st="espac" value="' + v('espac', 0) + '">', 'px')
      + campo('Vertical', '<select data-st="vAlinh">' + [['center', 'Centro'], ['top', 'Topo'], ['bottom', 'Base']].map(([k, n]) => '<option value="' + k + '" ' + (v('vAlinh', 'center') === k ? 'selected' : '') + '>' + n + '</option>').join('') + '</select>') + '</div>'
      + '<label class="check"><input type="checkbox" data-st-auto ' + (v('auto', true) !== false ? 'checked' : '') + '> Reduzir o tamanho para caber na área</label>');
    const ct = v('contorno') || {}, sb = v('sombra') || {};
    h += secao('Contorno e sombra', '<div class="linha">' + campo('Contorno', '<input type="color" data-ct="cor" value="' + (ct.cor || '#2a0406') + '">') + campo('Espessura', '<input type="number" min="0" max="40" data-ct="larg" value="' + (ct.larg || 0) + '">', 'px') + '</div>'
      + '<div class="linha">' + campo('Sombra', '<input type="color" data-sb="cor" value="' + (sb.cor || '#000000') + '">') + campo('X', '<input type="number" data-sb="x" value="' + (sb.x || 0) + '">') + campo('Y', '<input type="number" data-sb="y" value="' + (sb.y || 0) + '">') + campo('Desfoque', '<input type="number" min="0" data-sb="blur" value="' + (sb.blur || 0) + '">') + '</div>'
      + campo('Opacidade', '<input type="range" min="0" max="100" data-st="opac" value="' + Math.round(v('opac', 1) * 100) + '">'));
    if (!parte) {
      const b = R.caixaDe(E.carta, f, L);
      h += secao('Posição', '<div class="so-avancado"><div class="linha">' + ['x', 'y', 'w:Largura', 'h:Altura'].map(x => { const [k, n] = x.split(':'); return campo(n || k.toUpperCase(), '<input type="number" data-box="' + k + '" value="' + Math.round(b[k]) + '">'); }).join('') + '</div>'
        + '<p class="dica">' + (L.auto === false ? 'Posição própria (arrastada ou digitada).' : 'Posição automática, pelo layout da moldura.') + '</p></div>'
        + '<div class="botoes"><button class="bt" data-acao="restaurarTexto">Restaurar padrão desta camada</button></div>');
    }
    return h;
  }
  ligar.textos = () => {
    const f = forma(), L = camada(E.camadaTexto);
    const sel = painel.querySelector('[data-tsel]'); if (sel) sel.onchange = () => { E.camadaTexto = sel.value; E.sel = sel.value; montarPainel(); desenharSelecao(); };
    if (!L) return;
    L.estilo = L.estilo || {};
    const lt = painel.querySelector('[data-ltexto]'); if (lt) lt.oninput = () => { L.texto = lt.value; mudou(); };
    painel.querySelectorAll('[data-st]').forEach(i => i.oninput = () => {
      const k = i.dataset.st; let val = i.value;
      if (['tam', 'min', 'linha', 'espac', 'tamRel'].includes(k)) val = val === '' ? undefined : +val;
      if (k === 'opac') val = +val / 100;
      if (val === undefined || val === '') delete L.estilo[k]; else L.estilo[k] = val;
      mudou();
    });
    const au = painel.querySelector('[data-st-auto]'); if (au) au.onchange = () => { L.estilo.auto = au.checked ? undefined : false; if (au.checked) delete L.estilo.auto; mudou(); };
    painel.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { const k = b.dataset.tog; L.estilo[k] = !b.classList.contains('on'); mudou({ painel: true }); });
    painel.querySelectorAll('[data-alinh]').forEach(b => b.onclick = () => { L.estilo.alinh = b.dataset.alinh; mudou({ painel: true }); });
    painel.querySelectorAll('[data-ct]').forEach(i => i.oninput = () => { L.estilo.contorno = { ...(R.estiloDe(E.carta, f, L).contorno || {}), ...(L.estilo.contorno || {}), [i.dataset.ct]: i.dataset.ct === 'larg' ? +i.value : i.value }; mudou(); });
    painel.querySelectorAll('[data-sb]').forEach(i => i.oninput = () => { L.estilo.sombra = { ...(R.estiloDe(E.carta, f, L).sombra || {}), ...(L.estilo.sombra || {}), [i.dataset.sb]: i.dataset.sb === 'cor' ? i.value : +i.value }; mudou(); });
    painel.querySelectorAll('[data-box]').forEach(i => i.oninput = () => { const b = { ...R.caixaDe(E.carta, f, L) }; b[i.dataset.box] = +i.value; L.auto = false; L.box = b; mudou(); });
  };

  /* camadas */
  function painelCamadas() {
    const f = forma();
    let h = '<div class="secao"><h3><span>Camadas</span></h3><p class="dica">De cima para baixo, como ficam na carta. Arraste para reordenar; clique para selecionar; duplo clique no nome para renomear. Na carta, Alt + arrastar move o grupo inteiro.</p><ul class="lista-camadas" id="listaCamadas">';
    const vistos = new Set(), lista = f.camadas.slice().reverse();
    for (const L of lista) {
      if (L.grupo && !vistos.has(L.grupo)) {
        vistos.add(L.grupo);
        const filhos = f.camadas.filter(x => x.grupo === L.grupo), vis = filhos.some(x => x.visivel), trava = filhos.every(x => x.bloqueada);
        h += '<li class="grupo" data-grupo="' + esc(L.grupo) + '"><span class="nome">' + esc(L.grupo) + '</span><button data-gvis title="Mostrar/ocultar grupo" class="' + (vis ? '' : 'off') + '">' + ic(vis ? 'olho' : 'olhoOff') + '</button><button data-gtrava title="Travar grupo">' + ic(trava ? 'cadeado' : 'aberto') + '</button></li>';
        for (const x of filhos.slice().reverse()) h += itemCamada(x, true);
        continue;
      }
      if (!L.grupo) h += itemCamada(L, false);
    }
    h += '</ul><div class="botoes" style="margin-top:10px"><button class="bt" data-acao="novaTexto">' + ic('texto') + 'Texto</button><button class="bt" data-acao="novaImagem">' + ic('arte') + 'Imagem / ornamento</button><button class="bt perigo" data-acao="camadasPadrao">Restaurar camadas padrão</button></div></div>';
    const L = E.sel && camada(E.sel);
    if (L) {
      const b = L.tipo === 'arte' ? D.ARTE : R.caixaDe(E.carta, f, L);
      h += secao('Propriedades: ' + esc(L.nome), '<div class="linha">' + campo('Nome', '<input type="text" data-lp="nome" value="' + esc(L.nome) + '">') + campo('Grupo', '<input type="text" data-lp="grupo" value="' + esc(L.grupo || '') + '" placeholder="nenhum">') + '</div>'
        + (L.tipo !== 'arte' && L.tipo !== 'moldura' && !L.fluxo ? '<div class="linha">' + ['x', 'y', 'w:Largura', 'h:Altura'].map(x => { const [k, n] = x.split(':'); return campo(n || k.toUpperCase(), '<input type="number" data-lbox="' + k + '" value="' + Math.round(b[k]) + '">'); }).join('') + '</div>' : '')
        + campo('Opacidade', '<input type="range" min="0" max="100" data-lop value="' + Math.round(((L.estilo || {}).opac ?? 1) * 100) + '">')
        + '<div class="botoes">' + (L.auto === false ? '<button class="bt" data-acao="restaurarTexto">Voltar à posição automática</button>' : '') + '</div>');
    }
    return h;
  }
  function itemCamada(L, filho) {
    const tipos = { arte: 'arte', moldura: 'moldura', peca: 'moldura', icone: 'símbolo', texto: 'texto', fluxo: 'caixa', parte: 'parte', imagem: 'imagem' };
    return '<li draggable="true" data-id="' + L.id + '" class="' + (filho ? 'filho ' : '') + (E.sel === L.id ? 'on ' : '') + (L.visivel ? '' : 'escondida') + '">'
      + '<span class="pega">' + ic('pega') + '</span><span class="nome">' + esc(L.nome) + '</span><span class="tipo">' + (tipos[L.tipo] || L.tipo) + '</span>'
      + '<button data-vis title="Mostrar/ocultar" class="' + (L.visivel ? '' : 'off') + '">' + ic(L.visivel ? 'olho' : 'olhoOff') + '</button>'
      + '<button data-trava title="Travar">' + ic(L.bloqueada ? 'cadeado' : 'aberto') + '</button>'
      + '<button data-dup title="Duplicar">' + ic('copiar') + '</button><button data-del title="Excluir">' + ic('lixo') + '</button></li>';
  }
  ligar.camadas = () => {
    const f = forma(), ul = $('#listaCamadas');
    ul.querySelectorAll('li[data-id]').forEach(li => {
      const L = camada(li.dataset.id);
      li.onclick = e => { if (e.target.closest('button')) return; E.sel = L.id; if (L.tipo === 'texto' || L.tipo === 'fluxo' || L.tipo === 'parte') E.camadaTexto = L.id; montarPainel(); desenharSelecao(); };
      li.querySelector('.nome').ondblclick = () => { const n = prompt('Nome da camada:', L.nome); if (n) { L.nome = n; mudou({ imediato: true, painel: true }); } };
      li.querySelector('[data-vis]').onclick = () => { L.visivel = !L.visivel; mudou({ imediato: true, painel: true }); };
      li.querySelector('[data-trava]').onclick = () => { L.bloqueada = !L.bloqueada; mudou({ imediato: true, painel: true }); };
      li.querySelector('[data-dup]').onclick = () => duplicarCamada(L);
      li.querySelector('[data-del]').onclick = () => { f.camadas.splice(f.camadas.indexOf(L), 1); if (L.tipo === 'fluxo') f.camadas = f.camadas.filter(x => x.fluxo !== L.id); if (E.sel === L.id) E.sel = null; mudou({ imediato: true, painel: true }); };
      li.ondragstart = e => { e.dataTransfer.setData('text/plain', L.id); e.dataTransfer.effectAllowed = 'move'; };
      li.ondragover = e => { e.preventDefault(); li.classList.add('sobre'); };
      li.ondragleave = () => li.classList.remove('sobre');
      li.ondrop = e => {
        e.preventDefault(); li.classList.remove('sobre');
        const id = e.dataTransfer.getData('text/plain'), M = camada(id); if (!M || M === L) return;
        f.camadas.splice(f.camadas.indexOf(M), 1);
        /* a lista mostra de cima para baixo: soltar sobre um item põe a camada logo acima dele */
        f.camadas.splice(f.camadas.indexOf(L) + 1, 0, M);
        if (L.grupo !== M.grupo && !M.fluxo) M.grupo = L.grupo;
        mudou({ imediato: true, painel: true });
      };
    });
    ul.querySelectorAll('li[data-grupo]').forEach(li => {
      const g = li.dataset.grupo, filhos = f.camadas.filter(x => x.grupo === g);
      li.querySelector('[data-gvis]').onclick = () => { const v = !filhos.some(x => x.visivel); filhos.forEach(x => x.visivel = v); mudou({ imediato: true, painel: true }); };
      li.querySelector('[data-gtrava]').onclick = () => { const v = !filhos.every(x => x.bloqueada); filhos.forEach(x => x.bloqueada = v); mudou({ imediato: true, painel: true }); };
    });
    const L = E.sel && camada(E.sel); if (!L) return;
    painel.querySelectorAll('[data-lp]').forEach(i => i.onchange = () => { const k = i.dataset.lp; L[k] = i.value.trim() || (k === 'grupo' ? undefined : L[k]); if (k === 'grupo' && !L[k]) delete L.grupo; mudou({ imediato: true, painel: true }); });
    painel.querySelectorAll('[data-lbox]').forEach(i => i.oninput = () => { const b = { ...R.caixaDe(E.carta, f, L) }; b[i.dataset.lbox] = +i.value; L.auto = false; L.box = b; mudou(); });
    const op = painel.querySelector('[data-lop]'); if (op) op.oninput = () => { L.estilo = L.estilo || {}; L.estilo.opac = +op.value / 100; mudou(); };
  };
  function duplicarCamada(L) {
    const f = forma(), b = L.tipo === 'arte' ? D.ARTE : R.caixaDe(E.carta, f, L);
    let n;
    if (L.tipo === 'texto' || L.tipo === 'fluxo' || L.tipo === 'parte') n = { id: 'c' + R.uid(), nome: L.nome + ' (cópia)', tipo: 'texto', texto: L.campo ? R.textoDo(E.carta, f, L.campo === 'texto' ? 'habilidades' : L.campo) : L.texto, visivel: true, bloqueada: false, auto: false, box: { ...b, x: b.x + 20, y: b.y + 20 }, estilo: { ...R.estiloDe(E.carta, f, L), ...(L.estilo || {}) } };
    else if (L.tipo === 'imagem') n = { ...JSON.parse(JSON.stringify(L)), id: 'c' + R.uid(), nome: L.nome + ' (cópia)', box: { ...b, x: b.x + 20, y: b.y + 20 } };
    else { toast('Esta camada não pode ser duplicada (é parte da moldura ou da arte).'); return; }
    f.camadas.splice(f.camadas.indexOf(L) + 1, 0, n);
    E.sel = n.id; mudou({ imediato: true, painel: true });
  }

  /* exportação */
  function painelExportar() {
    const camp = E.carta.dados.tipo === 'campeao' && E.carta.formas.evoluida;
    let h = secao('Imagem', '<div class="linha">' + campo('Resolução', '<select id="exEscala"><option value="1">1500 × 2100 (padrão)</option><option value="2">3000 × 4200 (2×)</option></select>') + campo('Qualidade WebP', '<input type="number" id="exQual" min="50" max="100" value="95">', '%') + '</div>'
      + '<label class="check"><input type="checkbox" id="exCantos" checked> Cantos arredondados com fundo transparente</label>'
      + (camp ? '<label class="check"><input type="checkbox" id="exAmbas" checked> Exportar as duas formas (base e evoluída)</label>' : '')
      + '<div class="botoes"><button class="bt ouro" data-acao="exportarPNG">' + ic('baixar') + 'PNG</button><button class="bt" data-acao="exportarWebP">' + ic('baixar') + 'WebP</button></div>'
      + '<p class="dica">A imagem é desenhada pelo mesmo código da pré-visualização: posições, fontes e proporções iguais. Sem marca-d\'água.</p>');
    h += secao('Projeto editável', '<div class="botoes"><button class="bt" data-acao="exportarJSON">' + ic('baixar') + 'JSON do projeto (com as artes)</button><button class="bt" data-acao="importar">' + ic('subir') + 'Importar</button><button class="bt" data-acao="duplicar">' + ic('copiar') + 'Duplicar carta</button></div>'
      + '<p class="dica">Importar aceita: projeto desta forja (.json), backup da biblioteca, carta salva no Card Conjurer (.json) e template .cct (só leitura).</p>');
    h += secao('Card Conjurer', '<div class="botoes"><button class="bt" data-acao="ccCamadas">' + ic('baixar') + 'Carta em camadas (template Angular)</button><button class="bt" data-acao="ccImagem">' + ic('baixar') + 'Carta pronta como imagem</button></div>'
      + '<p class="dica"><b>Em camadas</b>: nome, custo, tipo, regras, ataque, vida, elemento, região e arte editáveis no Card Conjurer, com as molduras do Angular (as do jogo atual). <b>Como imagem</b>: a carta exatamente como aqui, numa camada só.</p>');
    h += secao('Compartilhar por link', '<p class="dica">Gera um link que abre esta carta (com a arte, em resolução menor) na Forja de outra pessoa, como cópia na biblioteca dela.</p><div class="botoes"><button class="bt" data-acao="linkCarta">' + ic('copiar') + 'Gerar link</button></div>');
    h += secao('Dados para o jogo', '<div class="botoes"><button class="bt" data-acao="exportarDados">' + ic('baixar') + 'Dados estruturados (JSON)</button></div><p class="dica">Nome, identificador, tipo, região, elemento, custo, ataque, vida, palavras-chave, habilidades, evolução e vínculos campeão/evoluída/magia. Não altera o jogo: serve para conferir e cadastrar.</p>');
    return h;
  }
  ligar.exportar = () => {};

  /* ---------- exportar ---------- */
  /* nos aplicativos (Android e Windows) quem salva é js/aplicativo.js; no site, o download do navegador */
  function baixar(blob, nome) { if (root.ForjaApp && root.ForjaApp.salvar) return root.ForjaApp.salvar(blob, nome); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  const nomeArq = (c, k) => ((c.dados.idJogo ? idDe(c.dados.idJogo) : idDe(c.formas.base.nome)).replace(/_/g, '-') || 'carta') + (k === 'evoluida' ? '-evoluida' : '');
  async function prontoParaExportar(c) {
    await document.fonts.ready;
    await carregarArtesDa(c);
    const esperas = [];
    for (const k of Object.keys(c.formas)) {
      const f = c.formas[k]; if (!f) continue;
      esperas.push(R.esperar(R.srcMoldura(D.elementoMoldura(c.dados, f), D.variante(c.dados, f))));
      ['ataque', 'vida', 'brasao'].forEach(p => esperas.push(R.esperar(R.srcPeca(p, D.variante(c.dados, f)))));
      if (c.dados.regiao) esperas.push(R.esperar(R.srcRegiao(c.dados.regiao)));
      if (f.arte && f.arte.chave) esperas.push(R.esperar(R.urlArte(f.arte.chave)));
      f.camadas.forEach(l => l.chave && esperas.push(R.esperar(R.urlArte(l.chave))));
    }
    await Promise.all(esperas);
    /* símbolos dentro dos textos carregam ao primeiro desenho */
    const cv = document.createElement('canvas'); cv.width = 150; cv.height = 210;
    for (const k of Object.keys(c.formas)) if (c.formas[k]) R.desenhar(cv.getContext('2d'), c, k, { escala: .1 });
    await new Promise(ok => setTimeout(ok, 120));
  }
  async function imagemDa(c, k, escala, tipo, qual, cantos) {
    const cv = document.createElement('canvas'); cv.width = R.W * escala; cv.height = R.H * escala;
    R.desenhar(cv.getContext('2d'), c, k, { escala, cantos });
    return new Promise(ok => cv.toBlob(ok, tipo, qual));
  }
  const opcoes = () => ({ escala: +(($('#exEscala') || {}).value || 1), qual: +(($('#exQual') || {}).value || 95) / 100, cantos: ($('#exCantos') || { checked: true }).checked, ambas: ($('#exAmbas') || { checked: true }).checked });
  async function exportarImagem(tipo) {
    const c = E.carta, o = opcoes();
    await prontoParaExportar(c);
    const formas = c.dados.tipo === 'campeao' && c.formas.evoluida && o.ambas ? ['base', 'evoluida'] : [fk()];
    for (const k of formas) baixar(await imagemDa(c, k, o.escala, tipo, o.qual, o.cantos), nomeArq(c, k) + (tipo === 'image/png' ? '.png' : '.webp'));
    toast('Exportado: ' + formas.length + ' imagem' + (formas.length > 1 ? 'ns' : '') + '.');
  }
  async function blobParaDataUrl(b) { return new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); }
  async function projetoComArtes(c) {
    const artes = {};
    for (const f of Object.values(c.formas)) {
      if (!f) continue;
      const ks = [f.arte && f.arte.chave, ...f.camadas.map(l => l.chave)].filter(Boolean);
      for (const k of ks) { const b = await A.obterImagem(k); if (b) artes[k] = await blobParaDataUrl(b); }
    }
    const carta = JSON.parse(JSON.stringify(c)); delete carta.miniatura;
    return { formato: 'almas-impuras-projeto', versao: 1, carta, artes };
  }
  async function exportarJSON() { const p = await projetoComArtes(E.carta); baixar(new Blob([JSON.stringify(p)], { type: 'application/json' }), nomeArq(E.carta, 'base') + '.forja.json'); }
  function dadosDa(c) {
    const d = c.dados, id = d.idJogo || idAuto(c), lista = [];
    const uma = (k, f, idx) => ({ id: idx, nome: f.nome, tipo: d.tipo, regiao: d.regiao || null, elemento: d.elemento, custo: num(f.custo), ataque: D.mostraNumeros(d, f) ? num(f.ataque) : null, vida: D.mostraNumeros(d, f) ? num(f.vida) : null,
      velocidade: d.tipo === 'magia' ? d.velocidade : undefined, palavras: f.palavras.slice(), habilidades: T.limpo(f.habilidades), habilidadesFormatado: f.habilidades, evolucao: f.evolucao ? T.limpo(f.evolucao) : undefined,
      frase: f.frase || undefined, autor: f.autor || undefined, classificacao: D.classificacao(d, f) });
    const b = uma('base', c.formas.base, id);
    if (d.tipo === 'campeao' && c.formas.evoluida) { const e = uma('evoluida', c.formas.evoluida, id + '_up'); b.evoluiPara = e.id; e.evoluiDe = b.id; e.criada = true; lista.push(b, e); } else lista.push(b);
    if (c.magia) b.magia = c.magia; if (c.campeao) b.campeao = c.campeao;
    return lista;
  }
  const num = v => v === '' || v == null ? null : (isNaN(+v) ? String(v) : +v);
  async function exportarDados(cartas) {
    const todas = await A.listar(), porId = Object.fromEntries(todas.map(x => [x.id, x]));
    const saida = [];
    for (const c of cartas) {
      const l = dadosDa(c);
      /* vínculos pelo id do jogo */
      for (const x of l) { if (x.magia && porId[x.magia]) x.magia = porId[x.magia].dados.idJogo || idAuto(porId[x.magia]); if (x.campeao && porId[x.campeao]) x.campeao = porId[x.campeao].dados.idJogo || idAuto(porId[x.campeao]); }
      saida.push(...l);
    }
    baixar(new Blob([JSON.stringify({ formato: 'almas-impuras-dados', versao: 1, gerado: new Date().toISOString(), cartas: saida }, null, 1)], { type: 'application/json' }), (cartas.length === 1 ? nomeArq(cartas[0], 'base') : 'cartas') + '.dados.json');
  }
  async function exportarCC(modo) {
    const c = E.carta;
    await prontoParaExportar(c);
    const k = fk(), f = c.formas[k];
    let json;
    if (modo === 'imagem') {
      const png = await blobParaDataUrl(await imagemDa(c, k, 1, 'image/png', 1, false));
      json = CC.exportarImagem(f.nome, png);
    } else {
      let arte = '';
      if (f.arte && f.arte.chave) {
        /* a arte vai já enquadrada como aqui, recortada no tamanho da área de arte do Angular (1420 × 1048) */
        const B = CC.areaArte(c), cv = document.createElement('canvas'); cv.width = Math.round(B.width); cv.height = Math.round(B.height); const ctx = cv.getContext('2d');
        const im = R.img(R.urlArte(f.arte.chave)), g = R.geoArte(f, im);
        const k2 = Math.max(cv.width / D.ARTE.w, cv.height / D.ARTE.h);
        ctx.translate(cv.width / 2, cv.height / 2); ctx.scale(k2, k2); ctx.translate(g.cx - (D.ARTE.x + D.ARTE.w / 2), g.cy - (D.ARTE.y + D.ARTE.h / 2)); ctx.rotate(g.rot);
        ctx.drawImage(im, g.sx, g.sy, g.sw, g.sh, -g.sw * g.s / 2, -g.sh * g.s / 2, g.sw * g.s, g.sh * g.s);
        arte = cv.toDataURL('image/jpeg', .92);
      }
      json = CC.exportarCamadas(c, k, arte);
    }
    baixar(new Blob([JSON.stringify(json)], { type: 'application/json' }), nomeArq(c, k) + (modo === 'imagem' ? '.cardconjurer-imagem.json' : '.cardconjurer.json'));
    toast('Arquivo do Card Conjurer exportado. No Card Conjurer: Creator › "Drag your Card here".');
  }

  /* ---------- importar ---------- */
  function escolherArquivo(accept, fn, multiplo) {
    const i = $('#arquivo'); i.accept = accept || ''; i.multiple = !!multiplo; i.value = '';
    i.onchange = () => fn([...i.files]); i.click();
  }
  async function importarArquivos(arqs) {
    let n = 0, ultima = null;
    for (const a of arqs) {
      try {
        if (/^image\//.test(a.type)) { await usarArte(a); continue; }
        if (/\.cct$/i.test(a.name)) {
          const t = CC.lerCCT(await a.arrayBuffer());
          const imgs = (t.context && t.context.imageSets || []).map(s => s.name + ' (' + s.variants.length + ')').join(', ');
          await aviso('Template do Card Conjurer', '<p><b>' + esc(t.name) + '</b> — ' + esc((t.card && t.card.width) + ' × ' + (t.card && t.card.height)) + '.</p><p>Conjuntos de imagens: ' + esc(imgs) + '.</p><p>Fontes: ' + esc((t.context.fonts || []).map(f => f.name).join(', ')) + '.</p><p class="dica">Templates .cct descrevem as molduras e campos de outro editor; as imagens deles ficam no site do Card Conjurer. Para trazer uma carta, exporte-a no Card Conjurer (Download › JSON) e importe aqui.</p>');
          continue;
        }
        const j = JSON.parse(await a.text());
        if (j.formato === 'almas-impuras-projeto') { ultima = await importarProjeto(j); n++; }
        else if (j.formato === 'almas-impuras-biblioteca') { for (const p of j.projetos) { ultima = await importarProjeto(p); n++; } }
        else if (CC.ehCC(j)) {
          const r = await CC.importar(j);
          for (const ar of r.artes) { await A.salvarImagem(ar.chave, ar.blob); R.registrarArte(ar.chave, URL.createObjectURL(ar.blob)); }
          r.carta.modo = (E.carta && E.carta.modo) || 'simples';
          r.carta.miniatura = await miniatura(r.carta);
          await A.salvar(r.carta); ultima = r.carta; n++;
          if (r.avisos.length) await aviso('Importada do Card Conjurer: ' + esc(r.carta.formas.base.nome), '<ul>' + r.avisos.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>');
        } else throw new Error('Formato desconhecido');
      } catch (e) { console.error(e); toast('Não consegui importar ' + a.name + ': ' + e.message, 4500); }
    }
    if (ultima) { await abrirCarta(ultima); await salvar(); toast(n + ' carta' + (n > 1 ? 's importadas' : ' importada') + '.'); if ($('#dlgBiblioteca').open) montarBiblioteca(); }
  }
  async function importarProjeto(p) {
    const c = p.carta;
    const mapa = {};
    for (const [k, url] of Object.entries(p.artes || {})) {
      const blob = await (await fetch(url)).blob(), nk = 'arte-' + R.uid();
      await A.salvarImagem(nk, blob); R.registrarArte(nk, URL.createObjectURL(blob)); mapa[k] = nk;
    }
    for (const f of Object.values(c.formas)) { if (!f) continue; if (f.arte && mapa[f.arte.chave]) f.arte.chave = mapa[f.arte.chave]; f.camadas.forEach(l => { if (l.chave && mapa[l.chave]) l.chave = mapa[l.chave]; }); }
    if (await A.obter(c.id)) c.id = R.uid();
    c.miniatura = await miniatura(c);
    await A.salvar(c);
    if (root.AINuvem) root.AINuvem.salvar(c);
    return c;
  }

  /* ---------- biblioteca ---------- */
  /* cartas importadas (projeto/biblioteca .json não levam miniatura) ou feitas antes da arte carregar: refaz uma por vez, enquanto a biblioteca está aberta */
  let refazendo = false;
  async function refazerMiniaturas(lista) {
    if (refazendo) return; refazendo = true;
    try {
      for (const c0 of lista.filter(c => !c.miniatura || c.minV !== MINIV)) {
        if (!$('#dlgBiblioteca').open) break;
        const c = await A.obter(c0.id); if (!c) continue;
        c.miniatura = await miniatura(c);
        await A.salvar(c);
        if (E.carta && E.carta.id === c.id) { E.carta.miniatura = c.miniatura; E.carta.minV = c.minV; }
        const img = document.querySelector('#grade .cartao[data-id="' + c.id + '"] img');
        if (img) { img.src = c.miniatura; img.classList.remove('sem-min'); }
      }
    } finally { refazendo = false; }
  }
  async function montarBiblioteca() {
    const todas = await A.listar();
    const q = D.slug($('#busca').value), ft = $('#fTipo').value, fe = $('#fElemento').value, fr = $('#fRegiao').value;
    const lista = todas.filter(c => (!q || D.slug(c.formas.base.nome + ' ' + (c.formas.evoluida ? c.formas.evoluida.nome : '')).includes(q)) && (!ft || c.dados.tipo === ft) && (!fe || c.dados.elemento === fe) && (!fr || c.dados.regiao === fr));
    const g = $('#grade');
    g.innerHTML = lista.length ? lista.map(c => '<div class="cartao ' + (E.carta && c.id === E.carta.id ? 'atual' : '') + '" data-id="' + c.id + '"><input type="checkbox" class="marcar" title="Marcar para exportar em lote">'
      + '<img ' + (c.miniatura ? 'src="' + c.miniatura + '"' : 'class="sem-min"') + ' alt="" data-abrir>'
      + '<div class="nome-c">' + esc(c.formas.base.nome || '(sem nome)') + '</div><div class="meta">' + esc([D.TIPOS[c.dados.tipo], c.dados.elemento, c.dados.regiao].filter(Boolean).join(' · ')) + (c.formas.evoluida ? ' · 2 formas' : '') + '</div>'
      + '<div class="acoes-c"><button class="bt mini" data-abrir>' + ic('abrir') + 'Abrir</button><button class="bt mini ico" data-dup title="Duplicar">' + ic('copiar') + '</button><button class="bt mini ico perigo" data-del title="Excluir">' + ic('lixo') + '</button></div></div>').join('')
      : '<div class="vazio">' + (todas.length ? 'Nenhuma carta com esses filtros.' : 'A biblioteca está vazia. As cartas que você criar aparecem aqui sozinhas.') + '</div>';
    pintarIcones(g);
    g.querySelectorAll('.cartao').forEach(el => {
      const id = el.dataset.id;
      /* seleção: segurar a carta marca; com alguma marcada, um toque na carta marca/desmarca em vez de abrir (botão Abrir continua abrindo) */
      const caixa = el.querySelector('.marcar');
      const alterna = () => { caixa.checked = !caixa.checked; caixa.dispatchEvent(new Event('change', { bubbles: true })); };
      let segura = null, segurou = false;
      const solta = () => { clearTimeout(segura); segura = null; };
      el.addEventListener('pointerdown', e => {
        if (e.button > 0 || e.target.closest('button,input')) return;
        segurou = false; const x0 = e.clientX, y0 = e.clientY;
        segura = setTimeout(() => { segura = null; segurou = true; alterna(); if (navigator.vibrate) try { navigator.vibrate(25); } catch (er) { /* sem vibração */ } }, 450);
        el.onpointermove = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) solta(); };
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, solta));
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('click', e => {
        if (e.target.closest('button,input')) return;
        if (segurou) { segurou = false; e.preventDefault(); e.stopPropagation(); return; }
        if (g.querySelector('.marcar:checked')) { e.preventDefault(); e.stopPropagation(); alterna(); }
      }, true);
      el.querySelectorAll('img[data-abrir],.nome-c').forEach(b => b.onclick = async () => { const c = await A.obter(id); $('#dlgBiblioteca').close(); abrirCarta(c); });
      el.querySelector('button[data-abrir]').onclick = async () => { const c = await A.obter(id); $('#dlgBiblioteca').close(); abrirCarta(c); };
      el.querySelector('[data-dup]').onclick = async () => { const c = await A.obter(id); await duplicar(c, false); montarBiblioteca(); };
      el.querySelector('[data-del]').onclick = async () => {
        const c = await A.obter(id);
        if (!(await aviso('Excluir carta', '<p>Excluir <b>' + esc(c.formas.base.nome || '(sem nome)') + '</b> da biblioteca? Não dá para desfazer.</p>', [['Cancelar', false], ['Excluir', true, 'ouro']]))) { $('#dlgBiblioteca').showModal(); return; }
        await A.apagar(id);
        if (root.AINuvem) root.AINuvem.apagar(id);
        if (E.carta && E.carta.id === id) { const nova = novaCarta(); await abrirCarta(nova); }
        $('#dlgBiblioteca').open || $('#dlgBiblioteca').showModal();
        montarBiblioteca();
      };
      el.querySelector('.marcar').onchange = () => { el.classList.toggle('marcada', caixa.checked); g.classList.toggle('selecionando', !!g.querySelector('.marcar:checked')); $('#btLote').disabled = !g.querySelector('.marcar:checked'); };
    });
    $('#btLote').disabled = true;
    refazerMiniaturas(lista);
  }
  async function duplicar(c, abrir) {
    const n = JSON.parse(JSON.stringify(c)); n.id = R.uid(); n.criada = n.atualizada = Date.now(); n.formas.base.nome = (n.formas.base.nome || 'Carta') + ' (cópia)'; n.magia = ''; n.campeao = ''; delete n.hist;
    await A.salvar(n); if (abrir) await abrirCarta(n); toast('Carta duplicada.');
  }
  async function exportarLote() {
    const ids = $$('#grade .marcar:checked').map(i => i.closest('.cartao').dataset.id);
    if (!ids.length) return;
    toast('Montando o ZIP com ' + ids.length + ' carta(s)…', 6000);
    const arquivos = [], enc = new TextEncoder(), cartas = [], usados = new Set();
    for (const id of ids) {
      const c = await A.obter(id); cartas.push(c);
      await prontoParaExportar(c);
      for (const k of ['base', 'evoluida']) {
        if (!c.formas[k] || (k === 'evoluida' && c.dados.tipo !== 'campeao')) continue;
        let nome = nomeArq(c, k); while (usados.has(nome)) nome += '-2'; usados.add(nome);
        const b = await imagemDa(c, k, 1, 'image/png', 1, true);
        arquivos.push({ nome: nome + '.png', dados: new Uint8Array(await b.arrayBuffer()) });
      }
      const p = await projetoComArtes(c);
      let np = nomeArq(c, 'base'); while (usados.has('p:' + np)) np += '-2'; usados.add('p:' + np);
      arquivos.push({ nome: 'projetos/' + np + '.forja.json', dados: enc.encode(JSON.stringify(p)) });
    }
    const saida = []; for (const c of cartas) saida.push(...dadosDa(c));
    arquivos.push({ nome: 'dados.json', dados: enc.encode(JSON.stringify({ formato: 'almas-impuras-dados', versao: 1, cartas: saida }, null, 1)) });
    baixar(Z.zip(arquivos), 'cartas-almas-impuras.zip');
    toast('ZIP pronto: ' + ids.length + ' carta(s).');
  }

  /* ---------- ações ---------- */
  /* ---------- conta (nuvem) ---------- */
  function montarConta() {
    const N = root.AINuvem, u = N && N.usuario(), st = N ? N.E : {};
    const corpo = $('#contaCorpo');
    if (!N) { corpo.innerHTML = '<p>A conta não carregou.</p>'; return; }
    if (u) corpo.innerHTML = '<p>Conectado como <b>' + esc(N.nome()) + '</b>.</p>'
      + '<p class="dica">As cartas criadas e importadas ficam guardadas na sua conta (as mesmas do jogo) e voltam em qualquer aparelho ao entrar.</p>'
      + (st.erro ? '<p class="erro-txt">' + esc(st.erro) + '</p>' : '<p class="dica">' + (st.trabalhando ? 'Sincronizando…' : st.quando ? 'Sincronizado às ' + st.quando + '.' : '') + '</p>')
      + '<div class="botoes"><button class="bt ouro" data-acao="contaSync">Sincronizar agora</button><button class="bt perigo" data-acao="contaSair">Sair</button></div>';
    else corpo.innerHTML = '<p>Entre com a mesma conta do jogo para não perder as cartas que você cria ou importa.</p>'
      + (root.ForjaApp && root.ForjaApp.app ? '' : '<div class="botoes"><button class="bt ouro" data-acao="contaGoogle">Entrar com Google</button></div>')
      + '<div class="linha"><label class="campo"><span>E-mail</span><input type="text" id="contaMail" autocomplete="email"></label><label class="campo"><span>Senha</span><input type="password" id="contaSenha" autocomplete="current-password"></label></div>'
      + '<div class="botoes"><button class="bt" data-acao="contaEntrar">Entrar</button><button class="bt" data-acao="contaCriar">Criar conta</button></div>'
      + (st.erro ? '<p class="erro-txt">' + esc(st.erro) + '</p>' : '');
    pintarIcones(corpo);
  }
  function contaMudou(st) {
    const N = root.AINuvem, u = N && N.usuario();
    $('#contaNome').textContent = u ? (st.trabalhando ? 'Sincronizando…' : st.semRegras ? 'Conta (sem nuvem)' : 'Na nuvem') : 'Conta';
    $('#btConta').classList.toggle('on', !!u && !st.semRegras);
    if ($('#dlgConta').open) montarConta();
  }
  async function aposSincronizar() {
    if ($('#dlgBiblioteca').open) montarBiblioteca();
    if (E.carta) { const c = await A.obter(E.carta.id); if (c && (c.atualizada || 0) > (E.carta.atualizada || 0)) abrirCarta(c); }
  }
  const ACOES = {
    conta: () => { const N = root.AINuvem; if (N) N.iniciar(); montarConta(); $('#dlgConta').showModal(); },
    contaGoogle: () => root.AINuvem.google(),
    contaEntrar: () => root.AINuvem.email($('#contaMail').value.trim(), $('#contaSenha').value, false),
    contaCriar: () => root.AINuvem.email($('#contaMail').value.trim(), $('#contaSenha').value, true),
    contaSair: () => root.AINuvem.sair().then(montarConta),
    contaSync: () => root.AINuvem.sincronizar().then(n => { toast(n ? n + ' carta(s) vieram da nuvem.' : 'Tudo sincronizado.'); aposSincronizar(); }, () => {}),
    biblioteca: () => { montarBiblioteca(); $('#dlgBiblioteca').showModal(); },
    nova: async () => { await abrirCarta(novaCarta()); trocarAba('info'); toast('Nova carta: escolha o tipo, o elemento e a região.'); },
    desfazer, refazer,
    salvar: () => { salvar.forcar = true; return salvar().then(() => toast('Carta salva na biblioteca.')); },
    zoomMenos: () => zoomPor(1 / 1.15), zoomMais: () => zoomPor(1.15), zoomAjustar: () => { E.ajustado = true; aplicarZoom(); },
    telaCheia: () => { palco.classList.toggle('cheio'); document.documentElement.classList.toggle('travado', palco.classList.contains('cheio') || !!document.querySelector('dialog[open]')); E.ajustado = true; setTimeout(aplicarZoom, 30); },
    /* a carta impressa em 3D: frente desenhada com cantos arredondados, verso real; campeões trocam entre base e evoluída */
    ver3d: async () => {
      if (ACOES.ver3d.ocupado) return; ACOES.ver3d.ocupado = true;
      try {
      const c = E.carta; await prontoParaExportar(c);
      const abre = async k => {
        const b = await imagemDa(c, k, 0.6, 'image/png', 1, true);
        const formas = c.dados.tipo === 'campeao' && c.formas.evoluida ? [['base', 'Base', k === 'base'], ['evoluida', 'Evoluída', k === 'evoluida']] : [];
        root.ForjaVisao.abrir(URL.createObjectURL(b), formas);
      };
      root.ForjaVisao.formas = abre;
      await abre(fk());
      } finally { setTimeout(() => { ACOES.ver3d.ocupado = false; }, 400); }
    },
    comparar: async () => {
      const c = E.carta; if (!c.formas.evoluida) { toast('Crie a forma evoluída primeiro.'); return; }
      await prontoParaExportar(c);
      for (const [id, k] of [['#cmpA', 'base'], ['#cmpB', 'evoluida']]) { const cv = $(id); cv.width = 750; cv.height = 1050; R.desenhar(cv.getContext('2d'), c, k, { escala: .5 }); }
      $('#dlgComparar').showModal();
    },
    criarEvoluida: () => { R.criarEvoluida(E.carta); E.carta.forma = 'evoluida'; mudou({ imediato: true }); aposTrocar(); toast('Forma evoluída criada: edite o que muda.'); },
    semEvoluida: async () => { if (await aviso('Remover forma evoluída', '<p>Apagar a forma evoluída desta carta?</p>', [['Cancelar', false], ['Remover', true, 'ouro']])) { E.carta.formas.evoluida = null; E.carta.forma = 'base'; mudou({ imediato: true }); aposTrocar(); } },
    irForma: (b) => { E.carta.forma = b.dataset.v; aposTrocar(); },
    criarMagia: async () => {
      const c = E.carta;
      const m = novaCarta({ dados: { tipo: 'magia', elemento: c.dados.elemento, regiao: c.dados.regiao, velocidade: 'Rápida', magiaCampeao: true } });
      m.campeao = c.id; m.formas.base.nome = 'Magia de ' + (c.formas.base.nome || 'campeão');
      c.magia = m.id; await salvar(); await A.salvar(m); await abrirCarta(m); toast('Magia do campeão criada e vinculada.');
    },
    abrirVinculo: async () => { const id = E.carta.dados.tipo === 'campeao' ? E.carta.magia : E.carta.campeao; if (!id) { toast('Nenhuma carta vinculada.'); return; } const o = await A.obter(id); if (o) abrirCarta(o); },
    exportarPNG: () => exportarImagem('image/png'), exportarWebP: () => exportarImagem('image/webp'),
    exportarJSON, exportarDados: () => exportarDados([E.carta]), ccCamadas: () => exportarCC('camadas'), ccImagem: () => exportarCC('imagem'),
    importar: () => escolherArquivo('.json,.cct,application/json,image/*', importarArquivos, true),
    duplicar: () => duplicar(E.carta, true), lote: exportarLote,
    restaurarTexto: () => { const L = camada(E.sel || E.camadaTexto); if (!L) return; L.auto = true; delete L.box; if (E.aba === 'textos') L.estilo = {}; mudou({ imediato: true, painel: true }); },
    novaTexto: () => { const f = forma(); const n = { id: 'c' + R.uid(), nome: 'Texto', tipo: 'texto', texto: 'Novo texto', visivel: true, bloqueada: false, auto: false, box: { x: 400, y: 700, w: 700, h: 120 }, estilo: { fonte: 'Marcellus', tam: 64, cor: '#fbe9c0', alinh: 'center', contorno: { cor: '#2a0406', larg: 6 } } }; f.camadas.push(n); E.sel = n.id; E.camadaTexto = n.id; mudou({ imediato: true, painel: true }); },
    novaImagem: () => escolherArquivo('image/*', async fl => { const a = fl[0]; if (!a) return; const chave = await guardarImagem(a); const im = R.img(R.urlArte(chave)); const w = Math.min(600, im ? im.naturalWidth : 400), h = im ? w * im.naturalHeight / im.naturalWidth : 400; const n = { id: 'c' + R.uid(), nome: a.name.replace(/\.[^.]+$/, ''), tipo: 'imagem', chave, visivel: true, bloqueada: false, auto: false, box: { x: Math.round((R.W - w) / 2), y: 600, w: Math.round(w), h: Math.round(h) }, estilo: {} }; forma().camadas.push(n); E.sel = n.id; mudou({ imediato: true, painel: true }); }),
    camadasPadrao: async () => { if (await aviso('Restaurar camadas', '<p>Voltar às camadas e posições padrão desta forma? Textos e arte continuam.</p>', [['Cancelar', false], ['Restaurar', true, 'ouro']])) { forma().camadas = R.camadasPadrao(); E.sel = null; mudou({ imediato: true, painel: true }); } }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-acao]'); if (b && ACOES[b.dataset.acao] && !b.disabled) { ACOES[b.dataset.acao](b); return; }
    const m = e.target.closest('[data-modo]'); if (m && E.carta) { E.carta.modo = m.dataset.modo; if (E.carta.modo !== 'avancado') E.sel = null; mudou({ imediato: true }); aposTrocar(); toast(E.carta.modo === 'avancado' ? 'Modo avançado: camadas, posições e estilos liberados.' : 'Modo simples: escolha, preencha e exporte.'); return; }
    const fb = e.target.closest('[data-forma]'); if (fb && !fb.disabled) { E.carta.forma = fb.dataset.forma; E.sel = null; aposTrocar(); return; }
    const t = e.target.closest('[data-aba]'); if (t) { trocarAba(t.dataset.aba); return; }
    const fe = e.target.closest('[data-fechar]'); if (fe) fe.closest('dialog').close();
  });
  ['#busca', '#fTipo', '#fElemento', '#fRegiao'].forEach(s => $(s).addEventListener('input', montarBiblioteca));
  $('#fTipo').innerHTML = '<option value="">Todos os tipos</option>' + Object.entries(D.TIPOS).map(([k, n]) => '<option value="' + k + '">' + n + '</option>').join('');
  $('#fElemento').innerHTML = '<option value="">Todos os elementos</option>' + D.ELEMENTOS.map(e => '<option>' + e + '</option>').join('');
  $('#fRegiao').innerHTML = '<option value="">Todas as regiões</option>' + D.REGIOES.map(r => '<option>' + r + '</option>').join('');
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    const editando = /^(input|textarea|select)$/i.test(document.activeElement.tagName);
    if (mod && k === 's') { e.preventDefault(); ACOES.salvar(); }
    else if (mod && k === 'o') { e.preventDefault(); ACOES.biblioteca(); }
    else if (mod && !editando && k === 'z' && !e.shiftKey) { e.preventDefault(); desfazer(); }
    else if (mod && !editando && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); refazer(); }
    else if (k === 'escape' && palco.classList.contains('cheio')) ACOES.telaCheia();
  });
  /* arrastar arquivos para qualquer lugar da página */
  let contaArrasto = 0;
  addEventListener('dragenter', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { contaArrasto++; $('#soltar').hidden = false; } });
  addEventListener('dragleave', () => { if (--contaArrasto <= 0) { contaArrasto = 0; $('#soltar').hidden = true; } });
  addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); contaArrasto = 0; $('#soltar').hidden = true; importarArquivos([...e.dataTransfer.files]); });
  addEventListener('beforeunload', () => { if (sujo) salvar(); });

  /* ---------- início ---------- */
  (async function iniciar() {
    pintarIcones();
    R.aoCarregar = agendarRender;
    await R.carregarManifesto();
    try { await Promise.all([document.fonts.load('84px Marcellus'), document.fonts.load('500 58px Montserrat'), document.fonts.load('italic 400 58px Montserrat'), document.fonts.load('600 58px Montserrat')]); } catch (e) { /* segue com a fonte de reserva */ }
    let c = null;
    const ult = localStorage.getItem('criador:ultima');
    if (ult) c = await A.obter(ult);
    if (!c) { const todas = await A.listar(); c = todas[0] || novaCarta(); }
    await abrirCarta(c);
    trocarAba('info');
    if (A.volatil) toast('Este navegador não deixou usar o armazenamento local: as cartas ficam só nesta aba. Exporte o JSON para guardar.', 6000);
    if (root.AINuvem) root.AINuvem.configurar({ armazem: A, aoMudar: st => { contaMudou(st); if (!st.trabalhando && st.quando && !st.erro) aposSincronizar(); } });
    root.__forja = { E, ACOES, render, salvar, abrirCarta, importarArquivos, R, A, D, imagemDa, prontoParaExportar, toast, aviso, baixar, montarBiblioteca, novaCarta, nomeArq, esc, pintarIcones };
    document.dispatchEvent(new Event('forja:pronta'));
  })();
})(window);
