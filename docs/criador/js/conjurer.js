/* Almas Impuras · Card Creator — compatibilidade com o Card Conjurer.
   Importa cartas salvas pelo Card Conjurer (.json: árvore de camadas {type:'group'|'image'|'text', name, x, y, width, height, ...})
   e lê templates .cct (contêiner "FORM" com um bloco JSON). Exporta de volta no mesmo formato (template Angular, o das cartas atuais):
   - "camadas": textos e arte editáveis no Card Conjurer, com as molduras do Angular;
   - "imagem pronta": a carta inteira, como desenhada aqui, numa camada de imagem (abre igual no Card Conjurer). */
(function (root) {
  'use strict';
  const D = root.AIDados, R = root.AIRender;
  const VEL = { rapido: 'Rápida', rapida: 'Rápida', lento: 'Lenta', lenta: 'Lenta', foco: 'Foco', reacao: 'Reação' };
  const sem = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  function percorrer(no, fn) { if (!no) return; fn(no); (no.children || []).forEach(c => percorrer(c, fn)); }
  function camadasPorNome(json) {
    const m = {};
    percorrer(json.data || json, n => { if (n.name && !m[sem(n.name)]) m[sem(n.name)] = n; });
    return m;
  }
  /* .cct: "FORM" + tamanho, "VERS" + versão, "JSON" + tamanho + JSON; devolve o objeto do template */
  function lerCCT(buf) {
    const b = new Uint8Array(buf), txt = new TextDecoder('utf-8', { fatal: false }).decode(b);
    const i = txt.indexOf('{'), fim = txt.lastIndexOf('}');
    if (i < 0) throw new Error('Template sem JSON');
    return JSON.parse(txt.slice(i, fim + 1));
  }
  const ehCC = j => j && j.data && j.data.type === 'group' && Array.isArray(j.data.children) && j.width && j.height;

  function dimensoes(src) {
    return new Promise(ok => { const im = new Image(); im.onload = () => ok({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => ok(null); im.src = src; });
  }
  async function dataUrlParaBlob(u) { return (await fetch(u)).blob(); }

  /* separa o texto de regras do Card Conjurer nos campos daqui */
  function separarRegras(txt, dados) {
    const linhas = String(txt || '').replace(/\r/g, '').split('\n');
    const nomes = D.PALAVRAS.map(p => sem(p.nome));
    const palavras = [], hab = [], frase = [];
    let evolucao = '', autor = '';
    for (const l0 of linhas) {
      const l = l0.trim();
      if (!l) { if (hab.length && hab[hab.length - 1] !== '') hab.push(''); continue; }
      const so = l.match(/^\{bold\}(.+?)\{\/bold\}$/i);
      if (so && !hab.filter(Boolean).length && !evolucao) {
        const nomeLimpo = so[1].replace(/\{(\d+)\}/g, ' $1').replace(/\s+/g, ' ').trim();
        const kws = nomeLimpo.split(/\s*,\s*/);
        const base = k => sem(k.replace(/\s+\d+$/, ''));
        if (kws.every(k => nomes.includes(base(k)) || VEL[base(k)])) {
          for (const k of kws) {
            if (VEL[base(k)] && (dados.tipo === 'magia' || !nomes.includes(base(k)))) { dados.velocidade = VEL[base(k)]; continue; }
            const p = D.PALAVRAS.find(x => sem(x.nome) === base(k)), n = k.match(/\s+(\d+)$/);
            palavras.push(p.nome + (n ? ' ' + n[1] : ''));
          }
          continue;
        }
      }
      const ev = l.match(/^\{bold\}\s*Subir de N[ií]vel:?\s*\{\/bold\}\s*(.*)$/i);
      if (ev) { evolucao = ev[1]; continue; }
      if (/^\{i(talic)?\}/i.test(l)) {
        const t = l.replace(/\{\/?i(talic)?\}/gi, '').trim();
        const a = t.match(/^[—–-]\s*(.+)$/);
        if (a && frase.length) autor = a[1]; else frase.push(t);
        continue;
      }
      hab.push(l);
    }
    while (hab.length && hab[hab.length - 1] === '') hab.pop();
    return { palavras, habilidades: hab.join('\n'), evolucao, frase: frase.join(' '), autor };
  }
  const TIPO_DE = t => { const s = sem(t); return s.startsWith('campe') ? 'campeao' : s.startsWith('magia') || s.startsWith('feiti') ? 'magia' : s.startsWith('equip') ? 'equipamento' : 'criatura'; };
  const ELEMENTO_DE = t => D.ELEMENTOS.find(e => sem(e) === sem(t)) || '';
  const REGIAO_DE = t => D.REGIOES.find(r => sem(r) === sem(t)) || '';
  const COR_MOLDURA = { red: 'Fogo', blue: 'Água', green: 'Terra', white: 'Ar', yellow: 'Luz', purple: 'Trevas', black: 'Trevas', gray: 'Neutro' };

  /* importa: devolve { carta, artes: [{chave, blob}], avisos } */
  async function importar(json) {
    if (!ehCC(json)) throw new Error('Não parece uma carta do Card Conjurer.');
    const L = camadasPorNome(json), avisos = [];
    const txt = n => (L[n] && L[n].text) || '';
    const carta = R.novaCarta();
    const d = carta.dados, f = carta.formas.base;
    f.nome = txt('title');
    const simb = txt('symbols') || txt('cost') || txt('mana');
    const mc = simb.match(/\{(\d+)\}/) || simb.match(/(\d+)/);
    f.custo = mc ? mc[1] : '';
    const tipoTxt = txt('type');
    d.tipo = TIPO_DE(tipoTxt);
    const vel = tipoTxt.split(/[·•-]/)[1];
    if (vel && D.VELOCIDADES.find(v => sem(v) === sem(vel))) d.velocidade = D.VELOCIDADES.find(v => sem(v) === sem(vel));
    const ataque = txt('stats (left)') || txt('left stat'), vida = txt('stats (right)') || txt('right stat');
    f.ataque = ataque; f.vida = vida;
    if (d.tipo === 'magia' && !ataque && !vida) f.numeros = null;
    else if (d.tipo === 'magia') f.numeros = true;
    d.elemento = ELEMENTO_DE(txt('left sidebar')) || '';
    d.regiao = REGIAO_DE(txt('right sidebar'));
    const sep = separarRegras(txt('rules'), d);
    Object.assign(f, { palavras: sep.palavras, habilidades: sep.habilidades, evolucao: sep.evolucao, frase: sep.frase, autor: sep.autor });
    const col = txt('collector info');
    if (col) f.creditos = col.replace(/\{year\}/gi, '© {ano}').replace(/\{line\}/gi, ' · ').replace(/\{artist\}/gi, '').replace(/\s+·\s+/g, ' · ').replace(/\s{2,}/g, ' ').trim();
    /* moldura: o elemento decide a moldura daqui; a cor da moldura do Card Conjurer só serve se faltar o elemento */
    let molduraCC = '';
    percorrer(json.data, n => { if (n.type === 'image' && /frame/i.test(n.name || '') && !molduraCC) molduraCC = n.name; });
    if (!d.elemento) { const cor = sem(molduraCC.split(' ')[0]); d.elemento = COR_MOLDURA[cor] || 'Neutro'; avisos.push('Elemento não encontrado na carta: escolhido pela cor da moldura (' + (molduraCC || 'nenhuma') + ').'); }
    if (molduraCC) avisos.push('A moldura "' + molduraCC + '" do Card Conjurer foi trocada pela moldura de ' + d.elemento + ' do Almas Impuras (a original fica guardada para exportar de volta).');
    const fontes = new Set();
    percorrer(json.data, n => { if (n.type === 'text' && n.font) fontes.add(n.font); });
    const faltam = [...fontes].filter(x => !/montserrat|marcellus/i.test(x));
    if (faltam.length) avisos.push('Fontes do Card Conjurer sem equivalente aqui (' + faltam.join(', ') + '): os textos usam as fontes das cartas do Almas Impuras (Marcellus e Montserrat).');
    const conhecidas = ['art', 'title', 'symbols', 'type', 'rules', 'stats (right)', 'stats (left)', 'collector info', 'left sidebar', 'right sidebar', 'set icon', 'watermark', 'margin', 'cardconjurer', 'card conjurer group', 'images', 'text', 'card', 'left stat box', 'right stat box'];
    const outras = [];
    percorrer(json.data, n => { if (n.name && !conhecidas.includes(sem(n.name)) && !/frame/i.test(n.name)) outras.push(n.name); });
    if (outras.length) avisos.push('Camadas sem correspondente aqui, guardadas só para exportar de volta: ' + outras.join(', ') + '.');
    /* arte: mantém o enquadramento relativo à área da arte */
    const artes = [];
    const art = L.art;
    if (art && art.src) {
      if (/^data:/.test(art.src)) {
        const dim = await dimensoes(art.src);
        const blob = await dataUrlParaBlob(art.src);
        const chave = 'arte-' + R.uid();
        artes.push({ chave, blob });
        const B = art.bounds || { x: art.x, y: art.y, width: art.width, height: art.height };
        let a = { chave, x: 0, y: 0, escala: 1, rot: art.rotation || 0 };
        if (dim) {
          const coverB = Math.max(B.width / dim.w, B.height / dim.h), sA = art.width / dim.w;
          const cxR = art.x + art.width / 2, cyR = art.y + art.height / 2, cxB = B.x + B.width / 2, cyB = B.y + B.height / 2;
          a.escala = Math.max(.05, sA / coverB);
          a.x = (cxR - cxB) / B.width * D.ARTE.w; a.y = (cyR - cyB) / B.height * D.ARTE.h;
        }
        f.arte = a;
      } else avisos.push('A arte aponta para um endereço externo (' + art.src.slice(0, 60) + '…): importe a imagem pela aba Arte.');
    }
    /* guarda o original (sem a arte, que já está na biblioteca) para exportar de volta sem perder nada */
    const original = JSON.parse(JSON.stringify(json));
    percorrer(original.data, n => { if (n === undefined) return; if (sem(n.name) === 'art' && n.src && /^data:/.test(n.src)) n.src = '{arte}'; });
    carta.cc = { original, moldura: molduraCC };
    carta.modo = 'simples';
    return { carta, artes, avisos };
  }

  /* moldura do Angular para exportar (sem original): campeões e magias de campeão em ouro, o resto em cinza */
  const MOLDURA_ANGULAR = { Fogo: 'Red', 'Água': 'Blue', Terra: 'Green', Ar: 'White', Eletricidade: 'Yellow', Luz: 'Yellow', Trevas: 'Purple', 'Criação': 'Green', Neutro: 'Gray' };
  function molduraAngular(carta) {
    if (carta.cc && carta.cc.moldura) return carta.cc.moldura;
    return (carta.dados.tipo === 'campeao' || carta.campeao ? 'Yellow' : MOLDURA_ANGULAR[carta.dados.elemento] || 'Gray') + ' Frame';
  }
  function regrasCC(f, d) {
    const l = [];
    const kws = (f.palavras || []).filter(Boolean);
    if (d.tipo === 'magia' && d.velocidade) kws.unshift(d.velocidade === 'Rápida' ? 'Rápido' : d.velocidade === 'Lenta' ? 'Lento' : d.velocidade);
    if (kws.length) l.push('{bold}' + kws.join(', ') + '{/bold}');
    if (f.habilidades) l.push(f.habilidades);
    if (f.evolucao) l.push('{bold}' + D.SUBIR + '{/bold} ' + f.evolucao);
    if (f.frase) { l.push(''); l.push('{i}' + f.frase); if (f.autor) l.push('{i}— ' + f.autor); }
    return l.join('\n') + (f.frase ? '\n' : '');
  }
  const TXT = (name, text, extra) => ({ type: 'text', name, tags: ['editable'], text, font: 'quango', color: '#ffffff', oneLine: true, verticalAlign: 'center', ...extra });
  /* exporta em camadas (template Angular) */
  function exportarCamadas(carta, fk, arteDataUrl) {
    const f = carta.formas[fk] || carta.formas.base, d = carta.dados, nums = D.mostraNumeros(d, f);
    const tipo = D.TIPOS[d.tipo] || 'Criatura';
    const moldura = molduraAngular(carta), cor = moldura.split(' ')[0].toLowerCase();
    const creditos = (f.creditos || D.CREDITOS).replace('© {ano}', '{year}').replace('{ano}', '{year}').replace(' · ', ' {line}{artist} ');
    if (carta.cc && carta.cc.original) {
      /* veio do Card Conjurer: atualiza os textos e a arte no próprio original */
      const o = JSON.parse(JSON.stringify(carta.cc.original));
      const set = (nome, v) => percorrer(o.data, n => { if (sem(n.name) === nome && n.type === 'text') n.text = v; });
      set('title', f.nome); set('symbols', f.custo !== '' ? '{' + f.custo + '}' : ''); set('type', tipo);
      set('rules', regrasCC(f, d)); set('stats (left)', nums ? String(f.ataque ?? '') : ''); set('stats (right)', nums ? String(f.vida ?? '') : '');
      set('left sidebar', d.elemento); set('right sidebar', d.regiao || '');
      percorrer(o.data, n => { if (sem(n.name) === 'art' && n.type === 'image') { n.src = arteDataUrl || (n.src === '{arte}' ? '' : n.src); if (arteDataUrl && n.bounds) { Object.assign(n, { x: n.bounds.x, y: n.bounds.y, width: n.bounds.width, height: n.bounds.height }); if ('rotation' in n) n.rotation = 0; } } });
      return o;
    }
    const imagens = [
      { type: 'image', tags: ['editable', 'draggable'], name: 'Art', src: arteDataUrl || '', z: -100, bounds: { x: 40, y: 203, width: 1420, height: 1048, type: 'fill', horizontal: 'center', vertical: 'center' }, x: 40, y: 203, width: 1420, height: 1048 },
      { type: 'image', name: moldura, src: 'custom/11-20-22/' + cor + '.png', thumb: 'custom/11-20-22/thumb-' + cor + '.png', x: 0, y: 0, width: 1500, height: 2100 }
    ];
    if (nums) imagens.push(
      { type: 'image', y: 1870, width: 246, height: 101, z: 100, name: 'Left Stat Box', src: 'custom/11-20-22/statBoxLeft.png', thumb: 'custom/11-20-22/thumb-statBoxLeft.png', x: 88 },
      { type: 'image', y: 1870, width: 246, height: 101, z: 100, name: 'Right Stat Box', src: 'custom/11-20-22/statBoxRight.png', thumb: 'custom/11-20-22/thumb-statBoxRight.png', x: 1166 });
    imagens.push({ type: 'image', tags: ['editable'], name: 'Set Icon', z: 300, src: '', bounds: { x: 725, y: 1825, width: 50, height: 50, type: 'fit', horizontal: 'center', vertical: 'center' }, x: 0, y: 0, width: 1500, height: 2100 });
    const textos = [
      TXT('Title', f.nome || '', { tags: ['name', 'editable'], size: 80, x: 125, y: 90, width: 1250, height: 80 }),
      { type: 'text', name: 'Symbols', tags: ['editable'], text: f.custo !== '' && f.custo != null ? '{' + f.custo + '}' : '', oneLine: true, verticalAlign: 'center', size: 80, x: 125, y: 90, width: 1250, height: 80, align: 'right', textCodesOnly: true },
      TXT('Type', tipo, { size: 70, x: 125, y: 1885, width: 1250, height: 70, align: 'center' }),
      { type: 'text', name: 'Rules', tags: ['editable'], text: regrasCC(f, d), font: 'montserrat', color: '#ffffff', size: 60, x: 160, y: 1300, width: 1180, height: 500, verticalAlign: 'center', filters: [{ type: 'shadow', x: 2, y: 4 }], fontStyle: 'normal', align: 'center' },
      TXT('Stats (Right)', nums ? String(f.vida ?? '') : '', { size: 70, x: 1220, y: 1885, width: 165, height: 70, align: 'center' }),
      TXT('Stats (Left)', nums ? String(f.ataque ?? '') : '', { size: 70, x: 115, y: 1885, width: 165, height: 70, align: 'center' }),
      { type: 'text', name: 'Collector Info', tags: ['editable'], text: creditos, font: 'montserrat', color: '#ffffff', size: 32, lineHeightScale: 1.1, x: 110, y: 2010, width: 640, height: 80 },
      TXT('Left Sidebar', d.elemento || '', { size: 60, x: -220, y: 1530, width: 570, height: 70, rotation: -90, align: 'center' }),
      TXT('Right Sidebar', d.regiao || '', { size: 60, x: 1152, y: 1530, width: 570, height: 70, rotation: 90, align: 'center' })
    ];
    return esqueleto(f.nome, [
      { type: 'group', name: 'Images', tags: ['new-image-group'], children: imagens, x: 0, y: 0, width: 1500, height: 2100 },
      { type: 'group', name: 'Text', tags: ['new-text-group'], children: textos, x: 0, y: 0, width: 1500, height: 2100 },
      { type: 'group', name: 'Card Conjurer Group', children: [{ type: 'text', name: 'cardconjurer', text: 'cardconjurer.com', font: 'montserrat', color: '#ffffff', align: 'right', size: 32, x: 750, y: 2010, width: 640, height: 35 }], x: 0, y: 0, width: 1500, height: 2100 },
      { type: 'image', name: 'Margin', src: 'custom/11-20-22/margin.png', x: -66, y: -60, width: 1632, height: 2220 }
    ]);
  }
  /* exporta a carta pronta (PNG) como uma camada de imagem: abre no Card Conjurer exatamente como aqui */
  function exportarImagem(nome, pngDataUrl) {
    return esqueleto(nome, [
      { type: 'group', name: 'Images', tags: ['new-image-group'], children: [
        { type: 'image', tags: ['editable', 'draggable'], name: 'Art', src: pngDataUrl, z: -100, bounds: { x: 0, y: 0, width: 1500, height: 2100, type: 'fill', horizontal: 'center', vertical: 'center' }, x: 0, y: 0, width: 1500, height: 2100 }
      ], x: 0, y: 0, width: 1500, height: 2100 },
      { type: 'group', name: 'Text', tags: ['new-text-group'], children: [], x: 0, y: 0, width: 1500, height: 2100 }
    ]);
  }
  function esqueleto(nome, filhos) {
    return { name: nome || '', width: 1500, height: 2100, corners: 60, marginX: 66, marginY: 60,
      dependencies: { extensions: ['symbol', 'coreTextCode'], template: { type: 'url', value: 'custom/11-20-22/angular.cct' } },
      data: { type: 'group', name: 'Card', children: filhos, x: 0, y: 0, width: 1500, height: 2100 } };
  }

  /* área da arte no Card Conjurer (a do original, ou a do Angular) */
  function areaArte(carta) {
    let B = null;
    if (carta.cc && carta.cc.original) percorrer(carta.cc.original.data, n => { if (!B && sem(n.name) === 'art' && n.bounds) B = n.bounds; });
    return B || { x: 40, y: 203, width: 1420, height: 1048 };
  }
  root.AIConjurer = { areaArte, importar, exportarCamadas, exportarImagem, lerCCT, ehCC, separarRegras, camadasPorNome };
})(window);
