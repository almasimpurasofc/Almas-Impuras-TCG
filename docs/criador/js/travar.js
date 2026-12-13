/* Forja: com uma janela (<dialog>) aberta, a página de trás não rola (deslizar sem querer no 3D ou no comparar).
   Também: Esc sai da tela cheia da prévia. */
(function () {
  'use strict';
  const D = window.HTMLDialogElement && HTMLDialogElement.prototype;
  const atualiza = () => document.documentElement.classList.toggle('travado', !!document.querySelector('dialog[open]') || !!document.querySelector('.palco.cheio'));
  if (D && D.showModal) {
    const abre = D.showModal;
    D.showModal = function () { abre.apply(this, arguments); atualiza(); this.addEventListener('close', () => setTimeout(atualiza, 0), { once: true }); };
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { const c = document.querySelector('.palco.cheio .sair-cheio'); if (c) c.click(); } });
})();
