/* Forja: a carta "impressa" em 3D. Frente = a carta desenhada (cantos arredondados), verso = o verso real das cartas do TCG (verso.webp),
   borda com espessura de papelão (camadas), brilho de impressão que acompanha o ângulo e sombra no chão.
   Arraste para girar (com inércia); parada, ela balança devagar. Só transform/opacity, e o requestAnimationFrame só roda com a janela aberta. */
(function (root) {
  'use strict';
  const $ = s => document.querySelector(s);
  let abertaEm = 0, rx = -8, ry = -18, vx = 0, vy = 0, arrasto = null, raf = 0, sozinha = true, t0 = 0, alvoRy = null, urlAtual = '';
  const CAMADAS = 9; // espessura: camadas entre a frente e o verso

  function montar() {
    if ($('#dlg3d')) return;
    const d = document.createElement('dialog');
    d.className = 'janela moldurado v3d-janela'; d.id = 'dlg3d';
    d.innerHTML = `<div class="v3d-topo"><h2>Carta impressa</h2><small>Arraste para girar · toque duas vezes para virar</small></div>
      <div class="v3d-palco" id="v3dPalco"><div class="v3d-sombra" id="v3dSombra"></div>
        <div class="v3d-carta" id="v3dCarta">
          ${Array.from({ length: CAMADAS }, (_, i) => `<i class="v3d-borda" style="--z:${(i - (CAMADAS - 1) / 2).toFixed(1)}"></i>`).join('')}
          <div class="v3d-face v3d-frente"><img id="v3dFrente" alt="Frente da carta"><i class="v3d-brilho"></i></div>
          <div class="v3d-face v3d-verso"><img src="verso.webp" alt="Verso da carta"><i class="v3d-brilho"></i></div>
        </div></div>
      <div class="v3d-acoes"><span class="v3d-formas" id="v3dFormas"></span><button class="bt" data-v3d="virar">Virar</button><button class="bt" data-v3d="girar" id="v3dGirar">Parar</button><button class="bt ouro" data-v3d="fechar">Fechar</button></div>`;
    document.body.appendChild(d);
    const palco = d.querySelector('#v3dPalco');
    palco.addEventListener('pointerdown', e => { arrasto = { x: e.clientX, y: e.clientY, rx, ry, t: performance.now() }; vx = vy = 0; alvoRy = null; palco.setPointerCapture(e.pointerId); palco.classList.add('arrastando'); });
    palco.addEventListener('pointermove', e => {
      if (!arrasto) return;
      const nry = arrasto.ry + (e.clientX - arrasto.x) * 0.45, nrx = Math.max(-35, Math.min(35, arrasto.rx - (e.clientY - arrasto.y) * 0.3));
      vy = nry - ry; vx = nrx - rx; ry = nry; rx = nrx;
    });
    const solta = () => { if (!arrasto) return; arrasto = null; palco.classList.remove('arrastando'); t0 = performance.now(); };
    palco.addEventListener('pointerup', solta); palco.addEventListener('pointercancel', solta);
    palco.addEventListener('dblclick', () => { if (performance.now() - abertaEm > 600) virar(); });
    /* o botão 3D da prévia fica embaixo do "Fechar": o segundo toque (ou o clique atrasado do celular) logo depois de abrir não pode fechar a janela */
    d.addEventListener('click', e => {
      if (performance.now() - abertaEm < 600) { e.preventDefault(); e.stopPropagation(); return; }
      const b = e.target.closest('[data-v3d]'); if (b) { const a = b.dataset.v3d;
        if (a === 'fechar') d.close(); if (a === 'virar') virar();
        if (a === 'girar') { sozinha = !sozinha; b.textContent = sozinha ? 'Parar' : 'Balançar'; t0 = performance.now(); }
        if (a === 'forma' && root.ForjaVisao.formas) root.ForjaVisao.formas(b.dataset.k);
        return; }
      if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }
    });
    d.addEventListener('close', () => { cancelAnimationFrame(raf); raf = 0; if (urlAtual) { URL.revokeObjectURL(urlAtual); urlAtual = ''; } });
  }
  function virar() { const base = Math.round((ry - 180) / 360) * 360 + 180; alvoRy = Math.abs(ry - base) < 90 ? base + 180 : base; vy = 0; }

  function quadro(t) {
    raf = requestAnimationFrame(quadro);
    if (!arrasto) {
      if (alvoRy !== null) { ry += (alvoRy - ry) * 0.12; if (Math.abs(alvoRy - ry) < 0.2) { ry = alvoRy; alvoRy = null; t0 = t; } }
      else if (Math.abs(vy) > 0.05 || Math.abs(vx) > 0.05) { ry += vy; rx = Math.max(-35, Math.min(35, rx + vx)); vy *= 0.94; vx *= 0.9; t0 = t; }
      else if (sozinha) { const k = Math.min(1, (t - t0) / 1500); ry += (Math.sin(t / 1900) * 0.18) * k; rx += ((-6 + Math.sin(t / 2600) * 7) - rx) * 0.02 * k; }
    }
    const carta = $('#v3dCarta'), sombra = $('#v3dSombra'); if (!carta) return;
    carta.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    /* brilho: a faixa de luz corre pela carta conforme o ângulo */
    const a = ((ry % 360) + 360) % 360, lado = Math.sin(a * Math.PI / 180);
    carta.style.setProperty('--luz', (50 - lado * 60).toFixed(1) + '%');
    carta.style.setProperty('--luzy', (50 + rx * 1.2).toFixed(1) + '%');
    sombra.style.transform = `translateX(${(-lado * 18).toFixed(1)}px) scaleX(${(0.55 + 0.45 * Math.abs(Math.cos(a * Math.PI / 180))).toFixed(3)})`;
  }

  /* abre com a imagem da frente (blob URL); formas = [[chave, rótulo, ativo]] para campeões com forma evoluída */
  function abrir(url, formas) {
    montar();
    if (urlAtual && urlAtual !== url) URL.revokeObjectURL(urlAtual);
    urlAtual = url; $('#v3dFrente').src = url;
    $('#v3dFormas').innerHTML = (formas || []).length > 1 ? formas.map(([k, l, on]) => `<button class="bt${on ? ' ouro' : ''}" data-v3d="forma" data-k="${k}">${l}</button>`).join('') : '';
    const d = $('#dlg3d'); if (!d.open) { rx = -8; ry = -200; vy = 0; alvoRy = -18; sozinha = true; $('#v3dGirar').textContent = 'Parar'; d.showModal(); t0 = abertaEm = performance.now(); }
    if (!raf) raf = requestAnimationFrame(quadro);
  }
  root.ForjaVisao = { abrir, formas: null };
})(window);
