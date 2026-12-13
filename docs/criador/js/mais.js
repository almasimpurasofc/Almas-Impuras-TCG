/* Forja 1.2: comparar com as cartas oficiais do jogo e compartilhar a carta por link. */
(function (root) {
  'use strict';
  let F = null, OF = null;
  const $ = s => document.querySelector(s);
  const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SITE = 'https://almasimpurasofc.github.io/Almas-Impuras-TCG/';
  const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(x) ? null : x; };

  /* ---------- cartas oficiais ---------- */
  async function oficiais() {
    if (OF) return OF;
    for (const u of ['../cartas/oficiais.json', SITE + 'cartas/oficiais.json']) { try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) { OF = { lista: await r.json(), base: u.replace('oficiais.json', '') }; return OF; } } catch (e) { /* tenta o próximo */ } }
    return null;
  }
  const TIPO_N = { campeao: 'Campeão', criatura: 'Criatura', magia: 'Magia', equipamento: 'Equipamento' };
  async function comparar() {
    const box = $('#cmpOficiais'); if (!box || !F.E.carta) return;
    const o = await oficiais(); if (!document.body.contains(box)) return;
    if (!o) { box.innerHTML = '<p class="dica">Sem as cartas oficiais agora (precisa de internet na primeira vez).</p>'; return; }
    const c = F.E.carta, f = c.formas[c.forma] || c.formas.base, tipo = c.dados.tipo, custo = n(f.custo), at = n(f.ataque), vi = n(f.vida), unidade = tipo === 'campeao' || tipo === 'criatura';
    const L = Object.entries(o.lista).map(([id, x]) => ({ id, ...x })).filter(x => x.t === tipo || (unidade && (x.t === 'campeao' || x.t === 'criatura')));
    if (custo === null) { box.innerHTML = '<p class="dica">Preencha o custo de mana para comparar.</p>'; return; }
    const perto = L.map(x => ({ x, d: Math.abs(x.c - custo) * 3 + (unidade && at !== null ? Math.abs((x.a || 0) - at) + Math.abs((x.v || 0) - (vi || 0)) : 0) + (x.t === tipo ? 0 : .5) })).sort((a, b) => a.d - b.d).slice(0, 6).map(y => y.x);
    let veredito = '';
    if (unidade && at !== null && vi !== null) {
      let mesmo = L.filter(x => x.c === custo && x.a != null); if (mesmo.length < 2) mesmo = L.filter(x => Math.abs(x.c - custo) <= 1 && x.a != null);
      if (mesmo.length) {
        const ma = mesmo.reduce((s, x) => s + x.a, 0) / mesmo.length, mv = mesmo.reduce((s, x) => s + x.v + (x.b || 0), 0) / mesmo.length, kw = mesmo.reduce((s, x) => s + x.k.length, 0) / mesmo.length;
        const bar = (f.palavras || []).find(p => /^Barreira/.test(p)), b = bar ? (n(bar.replace(/\D+/g, '')) || 1) : 0;
        const dif = (at + vi + b) - (ma + mv), nk = (f.palavras || []).filter(p => !/^(Rápida|Lenta|Foco|Reação)/.test(p)).length;
        const tom = dif > 1.5 ? ['forte', 'acima da média para o custo: considere subir o custo ou tirar algo'] : dif < -1.5 ? ['fraca', 'abaixo da média: pode ganhar +1 em algo ou uma habilidade'] : ['ok', 'dentro da média do jogo'];
        veredito = `<div class="cmp-ver ${tom[0]}"><b>${at}/${vi}${b ? ' + Barreira ' + b : ''}</b> · média das oficiais de custo ${mesmo.every(x => x.c === custo) ? custo : custo + ' (±1)'}: <b>${ma.toFixed(1).replace('.', ',')}/${mv.toFixed(1).replace('.', ',')}</b>, ${kw.toFixed(1).replace('.', ',')} palavra(s)-chave (a sua: ${nk}).<br>${tom[1]}.</div>`;
      }
    }
    box.innerHTML = veredito + `<div class="cmp-lista">${perto.map(x => `<figure class="cmp-c" title="${escH(x.n)}"><img src="${o.base}${x.id}.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'"><figcaption><b>${escH(x.n.split(',')[0])}</b><small>${TIPO_N[x.t] || x.t} · ${x.c} mana${x.a != null ? ' · ' + x.a + '/' + x.v : ''}${x.k.length ? ' · ' + x.k.join(', ').replace(/_/g, ' ') : ''}</small></figcaption></figure>`).join('')}</div>`;
  }

  /* ---------- link da carta ---------- */
  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const de64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  const comprime = async txt => new Uint8Array(await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const descomprime = async u8 => await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  async function arteReduzida(chave) {
    const b = await F.A.obterImagem(chave); if (!b) return null;
    const im = await createImageBitmap(b), k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/webp', .78);
  }
  async function linkCarta() {
    const c = F.E.carta; if (!c) return;
    await F.salvar();
    const carta = JSON.parse(JSON.stringify(c)); delete carta.miniatura; delete carta.hist; delete carta.tcg; delete carta.colecoes;
    const artes = {};
    for (const fo of Object.values(carta.formas)) { if (!fo) continue; const ks = [fo.arte && fo.arte.chave, ...(fo.camadas || []).map(l => l.chave)].filter(Boolean); for (const k of ks) if (!artes[k]) { const u = await arteReduzida(k); if (u) artes[k] = u; } }
    const cod = 'FC1.' + b64u(await comprime(JSON.stringify({ formato: 'almas-impuras-projeto', carta, artes })));
    const base = /^https?:/.test(location.href) && !/localhost|127\.0\.0\.1/.test(location.host) ? location.href.split('#')[0] : SITE + 'criador/';
    const url = base + '#carta=' + cod, kb = Math.round(url.length / 1024);
    const d = F.aviso('Link da carta', `<p>Quem abrir o link recebe uma cópia desta carta na Forja (${kb} KB${kb > 60 ? '; link grande por causa da arte: alguns apps de mensagem cortam links longos — se der problema, mande o JSON do projeto' : ''}).</p><textarea readonly rows="3" style="width:100%">${escH(url)}</textarea>`, [['Copiar', 'c', 'ouro'], ['Compartilhar', 's'], ['Fechar', false]]);
    const r = await d;
    if (r === 'c') { try { await navigator.clipboard.writeText(url); F.toast('Link copiado.'); } catch (e) { F.toast('Não consegui copiar; selecione o texto.'); } }
    if (r === 's') { const P = root.Capacitor && root.Capacitor.Plugins; try { if (P && P.Share) await P.Share.share({ title: 'Carta da Forja', url }); else if (navigator.share) await navigator.share({ title: 'Carta da Forja', url }); else { await navigator.clipboard.writeText(url); F.toast('Link copiado.'); } } catch (e) { /* cancelado */ } }
  }
  async function abrirLink() {
    const m = location.hash.match(/#carta=(FC1\.[\w-]+)/); if (!m) return;
    history.replaceState(null, '', location.href.split('#')[0]);
    try {
      const j = await descomprime(de64u(m[1].slice(4)));
      const ok = await F.aviso('Carta recebida', '<p>Abrir esta carta na sua Forja? Ela entra como cópia na biblioteca.</p>', [['Cancelar', false], ['Abrir', true, 'ouro']]);
      if (!ok) return;
      await F.importarArquivos([new File([j], 'carta.json', { type: 'application/json' })]);
    } catch (e) { console.error(e); F.toast('Não consegui abrir o link da carta.'); }
  }

  /* ---------- validação antes de forjar (salvar à mão ou exportar a imagem) ---------- */
  async function faltas(c) {
    const out = [], d = c.dados || {}, tipo = d.tipo || 'criatura', unidade = tipo === 'campeao' || tipo === 'criatura';
    for (const [k, rot] of [['base', ''], ['evoluida', ' (forma evoluída)']]) {
      const f = c.formas[k]; if (!f) continue;
      if (!(f.nome || '').trim()) out.push('Nome da carta' + rot);
      if (!(f.arte && f.arte.chave) && !(f.camadas || []).some(l => l.chave)) out.push('Arte' + rot);
      if (String(f.custo ?? '').trim() === '') out.push('Custo de mana' + rot);
      if (unidade && (String(f.ataque ?? '').trim() === '' || String(f.vida ?? '').trim() === '')) out.push('Ataque e vida' + rot);
      if (!unidade && !(f.habilidades || '').trim()) out.push('Texto da habilidade' + rot + ' (magias e equipamentos precisam dizer o que fazem)');
    }
    if (!d.elemento) out.push('Elemento');
    if (!d.regiao) out.push('Região');
    if (tipo === 'campeao') { if (!c.formas.evoluida) out.push('Forma evoluída do campeão'); if (!(c.formas.base.evolucao || '').trim()) out.push('Requisito para subir de nível'); }
    try { const nome = (c.formas.base.nome || '').trim().toLowerCase(); if (nome) { const outra = (await F.A.listar()).find(x => x.id !== c.id && (x.formas.base.nome || '').trim().toLowerCase() === nome); if (outra) out.push('Já existe outra carta com o nome "' + c.formas.base.nome.trim() + '" na biblioteca'); } } catch (e) { /* sem biblioteca */ }
    return out;
  }
  async function confirmaForjar(acao) {
    const c = F.E.carta; if (!c) return false;
    const L = await faltas(c); if (!L.length) return true;
    const r = await F.aviso('Forjar a carta?', `<p>Tem certeza que quer forjar <b>${escH(c.formas.base.nome || 'esta carta')}</b> assim? Ainda falta:</p><ul class="val-lista">${L.map(x => '<li>' + escH(x) + '</li>').join('')}</ul><p class="dica">Dá para ${acao} mesmo assim e completar depois.</p>`, [['Voltar e completar', false], ['Forjar assim mesmo', true, 'ouro']]);
    return !!r;
  }
  function protege(nome, acao) { const orig = F.ACOES[nome]; if (!orig) return; F.ACOES[nome] = async (...a) => { if (await confirmaForjar(acao)) return orig(...a); }; }

  function inicia() {
    F = root.__forja; if (!F) return;
    Object.assign(F.ACOES, { linkCarta });
    protege('salvar', 'salvar'); protege('exportarPNG', 'exportar'); protege('exportarWebP', 'exportar');
    const painel = $('#painel');
    let t = null; const agenda = () => { clearTimeout(t); t = setTimeout(comparar, 250); };
    new MutationObserver(() => { if ($('#cmpOficiais') && !$('#cmpOficiais').dataset.ok) { $('#cmpOficiais').dataset.ok = 1; agenda(); } }).observe(painel, { childList: true });
    painel.addEventListener('input', e => { if (e.target.matches('[data-f="custo"],[data-f="ataque"],[data-f="vida"]')) agenda(); });
    painel.addEventListener('click', e => { if (e.target.closest('[data-kwadd],[data-kwdel],.escolha.tipo')) setTimeout(agenda, 300); });
    if ($('#cmpOficiais')) agenda();
    abrirLink();
    root.addEventListener('hashchange', abrirLink);
  }
  if (root.__forja) inicia(); else document.addEventListener('forja:pronta', inicia, { once: true });
})(window);
