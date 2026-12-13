/* Forja 1.1: coleções, folha para imprimir (tamanho Magic, com verso), importar planilha e histórico de versões da carta.
   Usa a API exposta pelo editor (window.__forja, evento 'forja:pronta').
   - Coleções: cada carta guarda c.colecoes = ['Deck da Maya', ...] (vai com a carta para a nuvem). Na biblioteca: filtro por coleção,
     "Marcar todas" e "Coleção…" (pôr/tirar as marcadas numa coleção nova ou existente).
   - Imprimir: PDF A4 ou Carta com as cartas marcadas em 63 × 88 mm (Magic), 3 × 3 por folha, marcas de corte, cópias por carta, forma
     evoluída dos campeões e páginas de verso (verso.webp) espelhadas para impressão frente e verso (virar pela borda longa).
   - Planilha: CSV (vírgula ou ponto e vírgula) com cabeçalho; cria uma carta por linha. Modelo para baixar.
   - Histórico: o editor guarda uma versão a cada 3 min de edição (e ao salvar à mão), até 15; aqui dá para ver e restaurar. */
(function (root) {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let F = null;
  const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function janela(id, titulo, corpo) {
    let d = document.getElementById(id);
    if (!d) { d = document.createElement('dialog'); d.className = 'janela moldurado ex-janela'; d.id = id; document.body.appendChild(d);
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fechar]')) d.close(); }); }
    d.innerHTML = `<div class="janela-topo"><h2>${escH(titulo)}</h2><button class="bt ico" data-fechar title="Fechar"><i data-ic="x"></i></button></div><div class="ex-corpo">${corpo}</div>`;
    if (F.pintarIcones) F.pintarIcones(d);
    if (!d.open) d.showModal();
    return d;
  }

  /* ================= coleções ================= */
  let todas = [];
  const colecoesDe = c => Array.isArray(c.colecoes) ? c.colecoes : [];
  async function atualizaLista() { todas = await F.A.listar(); return todas; }
  function nomesColecoes() { const s = new Set(); todas.forEach(c => colecoesDe(c).forEach(n => s.add(n))); return [...s].sort((a, b) => a.localeCompare(b, 'pt')); }
  function barraBiblioteca() {
    const bar = $('.biblio-barra'); if (!bar || $('#fColecao')) return;
    const sel = document.createElement('select'); sel.id = 'fColecao'; sel.setAttribute('aria-label', 'Coleção');
    const lote = $('#btLote');
    lote.insertAdjacentHTML('beforebegin', '');
    bar.insertBefore(sel, lote);
    lote.insertAdjacentHTML('afterend', `<button class="bt" id="btMarcar" title="Marcar todas as cartas visíveis"><i data-ic="mais"></i><span>Marcar todas</span></button>
      <button class="bt" id="btColecao" title="Pôr ou tirar as marcadas de uma coleção"><i data-ic="camadas"></i><span>Coleção…</span></button>
      <button class="bt ouro" id="btImprimir" title="Folha para imprimir as marcadas (tamanho Magic, com verso)"><i data-ic="baixar"></i><span>Imprimir</span></button>
      <button class="bt" id="btPlanilha" title="Criar cartas a partir de uma planilha (CSV)"><i data-ic="subir"></i><span>Planilha</span></button>`);
    if (F.pintarIcones) F.pintarIcones(bar);
    sel.onchange = filtra;
    $('#btMarcar').onclick = () => { const vis = $$('#grade .cartao:not([hidden]) .marcar'); const todosMarcados = vis.every(i => i.checked); vis.forEach(i => { i.checked = !todosMarcados; i.onchange && i.onchange(); }); syncBotoes(); };
    $('#btColecao').onclick = janelaColecao;
    $('#btImprimir').onclick = janelaImprimir;
    $('#btPlanilha').onclick = janelaPlanilha;
    $('#grade').addEventListener('change', e => { if (e.target.classList.contains('marcar')) syncBotoes(); });
  }
  const marcadas = () => $$('#grade .cartao .marcar:checked').map(i => i.closest('.cartao').dataset.id);
  function syncBotoes() { const n = marcadas().length; ['#btLote', '#btImprimir'].forEach(s => { const b = $(s); if (b) b.disabled = !n; }); const bc = $('#btColecao'); if (bc) bc.disabled = !n && !nomesColecoes().length; }
  async function filtra() {
    await atualizaLista();
    const sel = $('#fColecao'); if (!sel) return;
    const atual = sel.value, ns = nomesColecoes();
    sel.innerHTML = `<option value="">Todas as coleções</option>${ns.map(n => `<option${n === atual ? ' selected' : ''}>${escH(n)}</option>`).join('')}<option value="__sem"${atual === '__sem' ? ' selected' : ''}>Sem coleção</option>`;
    const porId = new Map(todas.map(c => [c.id, c]));
    $$('#grade .cartao').forEach(el => {
      const c = porId.get(el.dataset.id), cs = c ? colecoesDe(c) : [];
      el.hidden = !!atual && (atual === '__sem' ? cs.length > 0 : !cs.includes(atual));
      let tag = el.querySelector('.ex-tags'); if (!tag) { tag = document.createElement('div'); tag.className = 'ex-tags'; el.querySelector('.meta').after(tag); }
      tag.innerHTML = cs.map(n => `<span>${escH(n)}</span>`).join('');
    });
    syncBotoes();
  }
  function janelaColecao() {
    const ids = marcadas();
    const ns = nomesColecoes();
    const d = janela('dlgColecao', 'Coleção', `<p class="dica">${ids.length ? ids.length + ' carta(s) marcada(s). ' : 'Marque cartas para pôr ou tirar. '}Uma carta pode estar em várias coleções (ex.: "Deck da Maya" e "Kurogane"). "Verso" escolhe o verso impresso da coleção; "Imprimir" monta a folha da coleção inteira.</p>
      ${ns.length ? `<div class="ex-lista">${ns.map(n => `<div class="ex-col"><b>${escH(n)}</b><button class="bt mini" data-por="${escH(n)}">Pôr</button><button class="bt mini" data-tirar="${escH(n)}">Tirar</button><button class="bt mini" data-verso="${escH(n)}" title="Verso próprio desta coleção (impressão)">Verso</button><button class="bt mini" data-impcol="${escH(n)}" title="Imprimir a coleção inteira">Imprimir</button></div>`).join('')}</div>` : ''}
      <label class="campo"><span>Nova coleção</span><input type="text" id="exNovaCol" placeholder="Ex.: Deck da Maya"></label>
      <div class="botoes"><button class="bt ouro" id="exCriaCol">Criar e pôr as marcadas</button></div>`);
    const aplica = async (nome, por) => {
      if (!ids.length) { F.toast('Marque as cartas primeiro.'); return; }
      for (const id of ids) { const c = await F.A.obter(id); if (!c) continue; const s = new Set(colecoesDe(c)); por ? s.add(nome) : s.delete(nome); c.colecoes = [...s]; c.atualizada = Date.now(); await F.A.salvar(c); if (root.AINuvem) root.AINuvem.salvar(c); if (F.E.carta && F.E.carta.id === id) F.E.carta.colecoes = c.colecoes; }
      d.close(); F.toast((por ? 'Na coleção ' : 'Fora da coleção ') + nome + ': ' + ids.length + ' carta(s).'); await filtra();
    };
    d.querySelectorAll('[data-por]').forEach(b => b.onclick = () => aplica(b.dataset.por, true));
    d.querySelectorAll('[data-tirar]').forEach(b => b.onclick = () => aplica(b.dataset.tirar, false));
    d.querySelectorAll('[data-verso]').forEach(b => b.onclick = () => janelaVerso(b.dataset.verso));
    d.querySelectorAll('[data-impcol]').forEach(b => b.onclick = () => { d.close(); janelaImprimir(null, b.dataset.impcol); });
    d.querySelector('#exCriaCol').onclick = () => { const n = d.querySelector('#exNovaCol').value.trim(); if (n) aplica(n, true); else F.toast('Dê um nome à coleção.'); };
  }

  /* verso próprio de uma coleção (fica no aparelho, junto das artes): imagem recortada em 63×88 */
  const chaveVerso = n => 'verso:' + n;
  async function versoDaColecao(n) { const b = await F.A.obterImagem(chaveVerso(n)); return b ? new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }) : null; }
  function janelaVerso(nome) {
    const d = janela('dlgVerso', 'Verso: ' + nome, `<p class="dica">Imagem do verso das cartas desta coleção na folha de impressão (cortada no formato da carta). Sem imagem, usa o verso do jogo.</p>
      <div class="ex-verso"><img id="exVersoImg" alt="Verso"></div>
      <div class="botoes"><label class="bt ouro"><i data-ic="subir"></i><span>Escolher imagem</span><input type="file" accept="image/*" id="exVersoArq" hidden></label><button class="bt" id="exVersoPadrao">Usar o do jogo</button></div>`);
    const mostra = async () => { d.querySelector('#exVersoImg').src = (await versoDaColecao(nome)) || 'verso.webp'; };
    mostra();
    d.querySelector('#exVersoArq').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
      const W = 744, H = 1039, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
      cv.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
      await F.A.salvarImagem(chaveVerso(nome), await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .9))); mostra(); F.toast('Verso da coleção ' + nome + ' salvo.');
    };
    d.querySelector('#exVersoPadrao').onclick = async () => { await F.A.salvarImagem(chaveVerso(nome), new Blob([], { type: 'image/jpeg' })); mostra(); F.toast('Volta a usar o verso do jogo.'); };
  }

  /* ================= imprimir ================= */
  let jspdf = null;
  const carregaScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  async function janelaImprimir(_, colecao) {
    await atualizaLista();
    const ids = colecao ? todas.filter(c => colecoesDe(c).includes(colecao)).map(c => c.id) : marcadas(); if (!ids.length) { F.toast('Nenhuma carta para imprimir.'); return; }
    const porId = new Map(todas.map(c => [c.id, c]));
    const d = janela('dlgImprimir', colecao ? 'Imprimir: ' + colecao : 'Folha para imprimir', `<p class="dica">${ids.length} carta(s). Tamanho Magic (63 × 88 mm), 9 por folha. Imprima em 100% (tamanho real, sem "ajustar à página").</p>
      <div class="ex-copias">${ids.map(id => { const c = porId.get(id); return c ? `<label><span>${escH(c.formas.base.nome || '(sem nome)')}</span><input type="number" min="0" max="9" data-cop="${id}" value="${c.copias ?? ''}" placeholder="="></label>` : ''; }).join('')}</div>
      <p class="dica">Cópias por carta: vazio = o número de baixo. Fica guardado na carta (ex.: 3 cópias da Guardiã no Deck da Maya).</p>
      <div class="linha"><label class="campo"><span>Papel</span><select id="exPapel"><option value="a4">A4</option><option value="letter">Carta (Letter)</option></select></label>
      <label class="campo"><span>Cópias de cada carta</span><input type="number" id="exCopias" min="1" max="9" value="1"></label></div>
      <label class="ex-tg"><input type="checkbox" id="exVerso" checked> Páginas de verso (frente e verso: vire pela borda longa)</label>
      <label class="ex-tg"><input type="checkbox" id="exEvol" checked> Campeões: incluir a forma evoluída</label>
      <label class="ex-tg"><input type="checkbox" id="exMarcas" checked> Marcas de corte</label>
      <label class="ex-tg"><input type="checkbox" id="exEspaco"> 2 mm entre as cartas (mais fácil de cortar com tesoura)</label>
      <div class="botoes"><button class="bt ouro" id="exGerar"><i data-ic="baixar"></i><span>Gerar PDF</span></button></div><p class="dica" id="exProg"></p>`);
    d.querySelector('#exGerar').onclick = async () => {
      const b = d.querySelector('#exGerar'); b.disabled = true;
      const copias = {}; for (const i of d.querySelectorAll('[data-cop]')) { const v = i.value.trim(); const c = porId.get(i.dataset.cop); if (c && String(c.copias ?? '') !== v) { c.copias = v === '' ? undefined : Math.max(0, Math.min(9, +v)); if (c.copias === undefined) delete c.copias; c.atualizada = Date.now(); await F.A.salvar(c); if (root.AINuvem) root.AINuvem.salvar(c); } if (v !== '') copias[i.dataset.cop] = Math.max(0, Math.min(9, +v)); }
      try { await gerarPDF(ids, { colecao, copiasDe: copias, papel: $('#exPapel').value, copias: Math.max(1, Math.min(9, +$('#exCopias').value || 1)), verso: $('#exVerso').checked, evol: $('#exEvol').checked, marcas: $('#exMarcas').checked, gap: $('#exEspaco').checked ? 2 : 0 }, t => { $('#exProg').textContent = t; }); d.close(); }
      catch (e) { console.error(e); $('#exProg').textContent = 'Não consegui gerar o PDF.'; }
      b.disabled = false;
    };
  }
  async function gerarPDF(ids, o, prog) {
    if (!jspdf) { if (!root.jspdf) await carregaScript('js/jspdf.umd.min.js'); jspdf = root.jspdf.jsPDF; }
    const faces = [];
    for (const id of ids) {
      const c = await F.A.obter(id); if (!c) continue;
      prog('Preparando ' + (c.formas.base.nome || 'carta') + '…');
      await F.prontoParaExportar(c);
      const formas = ['base']; if (o.evol && c.dados.tipo === 'campeao' && c.formas.evoluida) formas.push('evoluida');
      const n = o.copiasDe && o.copiasDe[id] != null ? o.copiasDe[id] : o.copias;
      let vc = null; for (const nome of (o.colecao ? [o.colecao] : colecoesDe(c))) { vc = await versoDaColecao(nome).catch(() => null); if (vc && vc.length > 40) break; vc = null; }
      for (const k of formas) { const b = await F.imagemDa(c, k, 744 / F.R.W, 'image/jpeg', .92, false); const u = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); for (let i = 0; i < n; i++) faces.push({ u, v: vc }); }
    }
    const doc = new jspdf({ unit: 'mm', format: o.papel, compress: true }), PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
    const CW = 63, CH = 88, G = o.gap, cols = 3, rows = 3, gw = cols * CW + (cols - 1) * G, gh = rows * CH + (rows - 1) * G, x0 = (PW - gw) / 2, y0 = (PH - gh) / 2;
    let verso = null;
    if (o.verso) verso = await new Promise(ok => { const i = new Image(); i.onload = () => { const cv = document.createElement('canvas'); cv.width = 744; cv.height = 1039; cv.getContext('2d').drawImage(i, 0, 0, 744, 1039); ok(cv.toDataURL('image/jpeg', .92)); }; i.onerror = () => ok(null); i.src = 'verso.webp'; });
    const marcas = () => {
      if (!o.marcas) return;
      doc.setDrawColor(120); doc.setLineWidth(.2);
      const xs = new Set(), ys = new Set();
      for (let c = 0; c < cols; c++) { xs.add(x0 + c * (CW + G)); xs.add(x0 + c * (CW + G) + CW); }
      for (let r = 0; r < rows; r++) { ys.add(y0 + r * (CH + G)); ys.add(y0 + r * (CH + G) + CH); }
      xs.forEach(x => { doc.line(x, y0 - 8, x, y0 - 2); doc.line(x, y0 + gh + 2, x, y0 + gh + 8); });
      ys.forEach(y => { doc.line(x0 - 8, y, x0 - 2, y); doc.line(x0 + gw + 2, y, x0 + gw + 8, y); });
    };
    const porFolha = cols * rows;
    for (let p = 0; p * porFolha < faces.length; p++) {
      if (p) doc.addPage();
      const pg = faces.slice(p * porFolha, (p + 1) * porFolha);
      prog('Montando a folha ' + (p + 1) + '…');
      pg.forEach((f, i) => { const c = i % cols, r = Math.floor(i / cols); doc.addImage(f.u, 'JPEG', x0 + c * (CW + G), y0 + r * (CH + G), CW, CH, undefined, 'FAST'); });
      marcas();
      if (verso) { // verso espelhado na horizontal: a coluna da esquerda cai atrás da da direita ao virar pela borda longa
        doc.addPage();
        pg.forEach((f, i) => { const c = cols - 1 - (i % cols), r = Math.floor(i / cols); doc.addImage(f.v || verso, 'JPEG', x0 + c * (CW + G), y0 + r * (CH + G), CW, CH, undefined, 'FAST'); });
        marcas();
      }
    }
    doc.setProperties({ title: 'Cartas para imprimir — Forja de Cartas' });
    F.baixar(doc.output('blob'), 'cartas-para-imprimir.pdf');
    F.toast('PDF pronto: ' + faces.length + ' carta(s) em ' + Math.ceil(faces.length / porFolha) + ' folha(s)' + (verso ? ' + verso.' : '.'), 5000);
  }

  /* ================= planilha (CSV) ================= */
  const COLUNAS = ['nome', 'tipo', 'elemento', 'regiao', 'custo', 'ataque', 'vida', 'palavras', 'habilidades', 'frase', 'velocidade', 'colecao'];
  const semAc = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  function lerCSV(txt) {
    txt = txt.replace(/^﻿/, '');
    const sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const linhas = []; let campo = '', linha = [], aspas = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (aspas) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; }
      else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; linha.push(campo); campo = ''; if (linha.some(x => x.trim())) linhas.push(linha); linha = []; }
      else campo += ch;
    }
    linha.push(campo); if (linha.some(x => x.trim())) linhas.push(linha);
    return linhas;
  }
  function modeloCSV() {
    const ex = [COLUNAS, ['Guardiã de Kurogane', 'Criatura', 'Terra', 'Kurogane', '3', '2', '4', 'Barreira;Desafiador', 'Ao entrar, ganha {bold}Barreira 1{/bold}.', 'O aço lembra quem o forjou.', 'Rápida', 'Deck da Maya'],
      ['Lâmina de Brasa', 'Magia', 'Fogo', '', '2', '', '', '', 'Cause 3 de dano a uma criatura.', '', 'Rápida', '']];
    return '﻿' + ex.map(l => l.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\r\n');
  }
  function janelaPlanilha() {
    const d = janela('dlgPlanilha', 'Criar cartas por planilha', `<p class="dica">Uma carta por linha, com uma linha de cabeçalho. Colunas (em qualquer ordem): <b>${COLUNAS.join(', ')}</b>.
      Tipo: Campeão, Criatura, Magia ou Equipamento. Palavras-chave separadas por ponto e vírgula. As artes você coloca depois em cada carta.
      Salve a planilha como CSV (no Excel/Google Planilhas: Arquivo › Baixar › .csv).</p>
      <div class="botoes"><button class="bt" id="exModelo"><i data-ic="baixar"></i><span>Baixar modelo</span></button><label class="bt ouro"><i data-ic="subir"></i><span>Escolher CSV</span><input type="file" id="exCsv" accept=".csv,text/csv,text/plain" hidden></label></div>
      <p class="dica" id="exCsvRes"></p>`);
    d.querySelector('#exModelo').onclick = () => F.baixar(new Blob([modeloCSV()], { type: 'text/csv' }), 'modelo-cartas.csv');
    d.querySelector('#exCsv').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      const L = lerCSV(await f.text()); if (L.length < 2) { $('#exCsvRes').textContent = 'A planilha precisa do cabeçalho e de pelo menos uma linha.'; return; }
      const cab = L[0].map(semAc), idx = k => cab.indexOf(k), D = F.D;
      const tipoDe = t => { t = semAc(t); return t.startsWith('camp') ? 'campeao' : t.startsWith('mag') ? 'magia' : t.startsWith('equip') ? 'equipamento' : 'criatura'; };
      const achaEl = e2 => D.ELEMENTOS.find(x => semAc(x) === semAc(e2)) || 'Neutro', achaReg = r => D.REGIOES.find(x => semAc(x) === semAc(r)) || '';
      const achaPal = p => (D.PALAVRAS.find(x => semAc(x.nome) === semAc(p)) || {}).nome;
      let n = 0;
      for (const l of L.slice(1)) {
        const v = k => idx(k) >= 0 ? String(l[idx(k)] || '').trim() : '';
        if (!v('nome')) continue;
        const c = F.novaCarta();
        c.dados.tipo = tipoDe(v('tipo')); c.dados.elemento = achaEl(v('elemento')); c.dados.regiao = achaReg(v('regiao'));
        if (v('velocidade')) c.dados.velocidade = /lent/i.test(v('velocidade')) ? 'Lenta' : 'Rápida';
        Object.assign(c.formas.base, { nome: v('nome'), custo: v('custo'), ataque: v('ataque'), vida: v('vida'), habilidades: v('habilidades'), frase: v('frase'),
          palavras: v('palavras').split(/[;|]/).map(achaPal).filter(Boolean) });
        if (v('colecao')) c.colecoes = v('colecao').split('|').map(s => s.trim()).filter(Boolean);
        if (c.dados.tipo === 'campeao') F.R.criarEvoluida(c);
        const cv = document.createElement('canvas'); cv.width = 300; cv.height = 420; try { await F.prontoParaExportar(c); F.R.desenhar(cv.getContext('2d'), c, 'base', { escala: 300 / F.R.W }); c.miniatura = cv.toDataURL('image/webp', .82); c.minV = 2; } catch (er) { /* sem miniatura */ }
        await F.A.salvar(c); if (root.AINuvem) root.AINuvem.salvar(c); n++;
      }
      $('#exCsvRes').textContent = n ? n + ' carta(s) criada(s). Elas já estão na biblioteca.' : 'Nenhuma linha com nome.';
      if (n) { F.toast(n + ' carta(s) criada(s) pela planilha.'); if ($('#dlgBiblioteca').open) { await F.montarBiblioteca(); filtra(); } }
    };
  }

  /* ================= histórico ================= */
  function botaoHistorico() {
    const sv = document.querySelector('[data-acao="salvar"]'); if (!sv || $('#btHist')) return;
    sv.insertAdjacentHTML('afterend', '<button class="bt" id="btHist" title="Versões anteriores desta carta"><i data-ic="girar"></i><span>Histórico</span></button>');
    if (F.pintarIcones) F.pintarIcones(sv.parentNode);
    $('#btHist').onclick = janelaHistorico;
  }
  function janelaHistorico() {
    const c = F.E.carta, h = (c && c.hist) || [];
    const quando = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const d = janela('dlgHist', 'Histórico da carta', h.length ? `<p class="dica">Uma versão é guardada a cada 3 minutos de edição e sempre que você salva à mão (até 15). Restaurar volta a carta para aquela versão; a atual também fica no histórico.</p>
      <div class="ex-hist">${h.map((v, i) => ({ v, i })).reverse().map(({ v, i }) => `<div class="ex-ver"><canvas width="150" height="210" data-hv="${i}"></canvas><b>${quando(v.t)}</b><button class="bt mini ouro" data-rest="${i}">Restaurar</button></div>`).join('')}</div>`
      : '<p class="dica">Ainda não há versões guardadas desta carta. Elas aparecem conforme você edita (a cada 3 minutos) ou ao tocar em Salvar.</p>');
    d.querySelectorAll('canvas[data-hv]').forEach(cv => { try { const v = JSON.parse(h[+cv.dataset.hv].json); F.R.desenhar(cv.getContext('2d'), v, v.formas[v.forma] ? v.forma : 'base', { escala: 150 / F.R.W }); } catch (e) { /* versão antiga */ } });
    d.querySelectorAll('[data-rest]').forEach(b => b.onclick = async () => {
      const v = JSON.parse(h[+b.dataset.rest].json), atual = F.E.carta;
      const fotoAtual = JSON.stringify(Object.assign({}, atual, { miniatura: undefined, hist: undefined }));
      const hist = (atual.hist || []).slice(); if (!hist.length || hist[hist.length - 1].json !== fotoAtual) hist.push({ t: Date.now(), json: fotoAtual });
      v.hist = hist.slice(-15); v.id = atual.id; v.atualizada = Date.now();
      d.close(); await F.abrirCarta(v); await F.salvar(); F.toast('Versão restaurada.');
    });
  }

  function inicia() {
    F = root.__forja; if (!F) return;
    barraBiblioteca(); botaoHistorico();
    const dlg = $('#dlgBiblioteca');
    if (dlg) new MutationObserver(() => { if (dlg.open) filtra(); }).observe($('#grade'), { childList: true });
  }
  if (root.__forja) inicia(); else document.addEventListener('forja:pronta', inicia, { once: true });
})(window);
