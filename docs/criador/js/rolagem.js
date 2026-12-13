/* Forja: barra de rolagem própria no celular. A nativa fica escondida (css: pointer:coarse; no aplicativo Android também a do
   sistema). Enquanto alguma área rola, um fio de ouro fino aparece na borda direita dela e some logo depois de parar.
   Só transform/opacity: o fio é uma camada pequena que não redesenha nada. */
(function () {
  'use strict';
  if (!window.matchMedia || !matchMedia('(pointer:coarse)').matches) return;
  const fio = document.createElement('div');
  fio.id = 'rolagem'; fio.setAttribute('aria-hidden', 'true');
  document.body.appendChild(fio);
  let alvo = null, raf = 0, some = 0, alturaAntes = -1;
  function desenha() {
    raf = 0;
    const el = alvo;
    if (!el) return;
    const doc = el === document.scrollingElement || el === document.documentElement || el === document.body;
    const vis = doc ? window.innerHeight : el.clientHeight, tot = el.scrollHeight;
    if (tot <= vis + 2) { fio.classList.remove('on'); return; }
    const r = doc ? { top: 0, right: window.innerWidth } : el.getBoundingClientRect();
    const h = Math.max(28, Math.round(vis * vis / tot)), y = r.top + 3 + (vis - h - 6) * Math.min(1, Math.max(0, el.scrollTop / (tot - vis)));
    if (h !== alturaAntes) { fio.style.height = h + 'px'; alturaAntes = h; }
    fio.style.transform = `translate3d(${Math.round(r.right - 7)}px,${y.toFixed(1)}px,0)`;
    fio.classList.add('on');
    clearTimeout(some); some = setTimeout(() => fio.classList.remove('on'), 700);
  }
  window.addEventListener('scroll', e => {
    const t = e.target;
    alvo = t === document || t === window ? document.scrollingElement : t;
    if (!alvo || !alvo.scrollHeight || (alvo !== document.scrollingElement && alvo.scrollHeight <= alvo.clientHeight + 2)) return;
    if (!raf) raf = requestAnimationFrame(desenha);
  }, { capture: true, passive: true });
})();
