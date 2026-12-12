/* Almas Impuras - ícones de região (brasão) e de elemento (gema), em SVG.
   Usados nos filtros da montagem e nas capas dos decks. `node icones.js` gera os PNGs em assets/icones/. */
(function (root) {
  'use strict';
  const OURO = '<linearGradient id="ouro-@" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".45" stop-color="#d9a94e"/><stop offset="1" stop-color="#7a5220"/></linearGradient>';

  /* brasão: escudo de couro na cor da região, borda dourada e o emblema claro */
  const REGIOES = {
    Valandur: { cor: '#2f5bb8', claro: '#e6eeff', emblema: '<path d="M19 37h26l2.5-15-8 5.5L32 17l-7.5 10.5-8-5.5z"/><path d="M19 39.5h26v4.5H19z"/><circle cx="32" cy="15.5" r="2.2"/><circle cx="16.5" cy="21" r="1.8"/><circle cx="47.5" cy="21" r="1.8"/><circle cx="32" cy="41.7" r="1.2" fill="#2f5bb8"/><circle cx="25" cy="41.7" r="1" fill="#2f5bb8"/><circle cx="39" cy="41.7" r="1" fill="#2f5bb8"/>' },
    Crimson: { cor: '#a3122a', claro: '#ffe3e6', emblema: '<path d="M32 15c6.5 0 11 4.3 11 9.8 0 6.4-5.2 10.6-11 10.6S21 31.2 21 24.8C21 19.3 25.5 15 32 15z"/><path d="M32 19.5c3 0 5.2 2 5.2 4.6 0 2.7-2.3 4.4-5 4.4-2.4 0-4.2-1.6-4.2-3.7 0-1.8 1.4-3.1 3.3-3.1 1.6 0 2.6 1 2.6 2.2" fill="none" stroke="#a3122a" stroke-width="1.6" stroke-linecap="round"/><path d="M31 35h2v13h-2z"/><path d="M31.5 44c-4.6-.4-7.6-3.5-8.2-7.4 4.2.2 7.4 3 8.2 7.4zM32.5 41.5c4.4-.6 7.2-3.4 7.8-7 -4 .2-7 2.8-7.8 7z"/>' },
    Panko: { cor: '#a9620f', claro: '#fff0d6', emblema: '<path d="M18 14l8.5 10h11L46 14l1.5 15-4.5 9.5L32 47l-11-8.5L16.5 29z"/><path d="M24.5 30.5l5 1.6-1 2.2zM39.5 30.5l-5 1.6 1 2.2z" fill="#a9620f"/><path d="M28.5 39.5h7L32 43.5z" fill="#a9620f"/><path d="M21 19.5l3.5 4M43 19.5l-3.5 4" stroke="#a9620f" stroke-width="1.4" stroke-linecap="round"/>' },
    Fordoho: { cor: '#11819c', claro: '#e0fbff', emblema: '<path d="M19.5 31a6.5 6.5 0 01-.6-13 9.5 9.5 0 0118-2.6 7.4 7.4 0 017.6 8.2A5.4 5.4 0 0143.6 31z"/><path d="M34.5 29.5 27 41h5.5l-3 10.5L40 37.5h-5.6l4.4-8z" stroke="#11819c" stroke-width="1.2" stroke-linejoin="round"/>' },
    'Artemísia': { cor: '#6a52b8', claro: '#f1ecff', emblema: '<circle cx="29" cy="30" r="14"/><circle cx="35.5" cy="25.5" r="11.5" fill="#4a3890"/><path d="M44 17l1.8 4.2 4.2 1.8-4.2 1.8L44 29l-1.8-4.2-4.2-1.8 4.2-1.8zM37.5 33.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>' },
    Garia: { cor: '#b8431c', claro: '#ffe9dc', emblema: '<path d="M32 15.5a14.5 14.5 0 110 29 14.5 14.5 0 010-29zm0 3.3a11.2 11.2 0 100 22.4 11.2 11.2 0 000-22.4z"/><path d="M23 21.5h18v6.5H23z"/><path d="M30.4 28h3.2v19h-3.2z"/><path d="M29 46h6v3.5h-6z"/>' },
    Kurogane: { cor: '#9c7a1e', claro: '#fff4d6', emblema: '<path d="M32 13.5c8.6 0 15 5.6 15 12.6 0 5.4-4 9.6-9.4 11.2l-1.4-2.9c3.9-1.3 6.8-4.4 6.8-8.3 0-5.1-4.9-9.4-11-9.4s-11 4.3-11 9.4c0 3.9 2.9 7 6.8 8.3l-1.4 2.9C21 35.7 17 31.5 17 26.1c0-7 6.4-12.6 15-12.6z"/><path d="M30.2 23h3.6v11.4l4.6-4.2 2.2 2.4-6.8 6.2v10.7h4.7v3.3H25.5v-3.3h4.7V38.8l-6.8-6.2 2.2-2.4 4.6 4.2z"/><circle cx="32" cy="20" r="2.2"/><circle cx="24.5" cy="24.5" r="1.8"/><circle cx="39.5" cy="24.5" r="1.8"/>' }
  };
  /* gema: círculo com aro de ouro e o símbolo do elemento */
  const ELEMENTOS = {
    Fogo: { cor: '#d8461f', claro: '#fff1d6', simbolo: '<path d="M32 11c1 4.8 5.6 7 7.4 11.2 2.1 5-.3 11.4-5.6 14 1.2-2.4 1-5.2-.8-7.2-.3 2.1-1.5 3.5-2.9 4-.1-3.2-2-4.5-3.4-6.4-1.5 2.6-2.1 5.6-.5 9-4.2-2.5-5.3-8.9-2.1-13.6.5 1.8 1.6 2.9 2.9 3.2C26.2 20.2 29.4 16.4 32 11z"/><path d="M32 30c1.6 2.4 2.6 4.4 2.6 6.4a2.6 2.6 0 01-5.2 0c0-2 1-4 2.6-6.4z" fill="#d8461f"/><path d="M22 50h20" stroke-width="2.4" stroke-linecap="round"/>' },
    'Água': { cor: '#1f63c4', claro: '#e3f0ff', simbolo: '<path d="M32 11C26 21 20.5 27 20.5 35a11.5 11.5 0 0023 0C43.5 27 38 21 32 11z"/><path d="M26.5 35.5a5.5 5.5 0 004.5 5.4" fill="none" stroke="#1f63c4" stroke-width="2" stroke-linecap="round"/>' },
    Terra: { cor: '#5b7f2c', claro: '#f0f6dc', simbolo: '<path d="M11 46 25.5 22l6.5 9.5 7.5-13L53 46z"/><path d="M39.5 18.5l-4 7 2.4-1.5 1.6 2.3 1.7-2.4 2.3 1.2z" fill="#5b7f2c"/><path d="M25.5 22l-3.6 6 2-1 1.6 2 1.7-2 1.8.7z" fill="#5b7f2c"/>' },
    Ar: { cor: '#3c9c94', claro: '#e6fffb', simbolo: '<path d="M13 26h21a5.5 5.5 0 10-5.5-5.5M13 33.5h28a5.5 5.5 0 11-5.5 5.5M13 41h13" fill="none" stroke-width="3.2" stroke-linecap="round"/>' },
    Eletricidade: { cor: '#1597b8', claro: '#fffbd0', simbolo: '<path d="M36.5 9 19.5 35h10.5l-4 20L44 29H33.5z"/>' },
    Luz: { cor: '#c89a2a', claro: '#fffbea', simbolo: '<circle cx="32" cy="32" r="7.5"/><path d="M32 10l2.2 8.5h-4.4zM32 54l-2.2-8.5h4.4zM10 32l8.5-2.2v4.4zM54 32l-8.5 2.2v-4.4zM16.4 16.4l7.6 4.5-3.1 3.1zM47.6 47.6 40 43.1l3.1-3.1zM47.6 16.4 43.1 24 40 20.9zM16.4 47.6 20.9 40l3.1 3.1z"/>' },
    Trevas: { cor: '#4a2378', claro: '#e9dcff', simbolo: '<circle cx="32" cy="32" r="14.5" fill="none" stroke-width="2.4"/><circle cx="35.5" cy="29" r="11.5" fill="#1a0a2a"/><path d="M14 32h4M46 32h4M32 14v4M32 46v4" stroke-width="2" stroke-linecap="round"/>' },
    'Criação': { cor: '#3f8a3a', claro: '#effff0', simbolo: '<path d="M31 50V30h2v20z"/><path d="M32 35c-8.5.3-13-5.3-13.2-12.4 8.3-.2 13 4.8 13.2 12.4zM32.6 30.5c.2-8.3 5.2-13.4 13.4-13.6.1 8.3-5 13.3-13.4 13.6z"/><path d="M22 52h20" stroke-width="2.4" stroke-linecap="round"/><path d="M47 39l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z"/>' },
    Neutro: { cor: '#6d6672', claro: '#f2eef4', simbolo: '<path d="M32 14 47 32 32 50 17 32z" fill="none" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 23 40.5 32 32 41 23.5 32z"/>' }
  };

  const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  function regiao(nome) {
    const r = REGIOES[nome]; if (!r) return '';
    const k = 'r' + slug(nome);
    return '<svg class="ico-regiao" viewBox="0 0 64 64" role="img" aria-label="' + nome + '"><defs>' + OURO.replace('@', k)
      + '<linearGradient id="f-' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + r.cor + '"/><stop offset="1" stop-color="#14040a"/></linearGradient></defs>'
      + '<path d="M32 3.5 57 11.5v18.5c0 15.5-10.5 26-25 31C17.5 56 7 45.5 7 30V11.5z" fill="url(#f-' + k + ')" stroke="url(#ouro-' + k + ')" stroke-width="3"/>'
      + '<path d="M32 8.5 52.5 15v15c0 12.6-8.6 21.4-20.5 25.8C20.1 51.4 11.5 42.6 11.5 30V15z" fill="none" stroke="#f0d08a" stroke-opacity=".45" stroke-width="1"/>'
      + '<g fill="' + r.claro + '" stroke="none">' + r.emblema + '</g></svg>';
  }
  function elemento(nome) {
    const e = ELEMENTOS[nome]; if (!e) return '';
    const k = 'e' + slug(nome);
    /* a runa da ficha do RPG, quando o elemento tem uma (Neutro não tem) */
    const R = root.RUNAS || (typeof require === 'function' ? (() => { try { return require('./runas.js'); } catch (x) { return {}; } })() : {}), runa = R[slug(nome)];
    return '<svg class="ico-elemento" viewBox="0 0 64 64" role="img" aria-label="' + nome + '"><defs>' + OURO.replace('@', k)
      + '<radialGradient id="f-' + k + '" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="' + e.cor + '" stop-opacity=".95"/><stop offset=".7" stop-color="' + e.cor + '" stop-opacity=".55"/><stop offset="1" stop-color="#14040a"/></radialGradient></defs>'
      + '<circle cx="32" cy="32" r="29" fill="#14040a" stroke="url(#ouro-' + k + ')" stroke-width="3.2"/><circle cx="32" cy="32" r="25.5" fill="url(#f-' + k + ')"/>'
      + '<circle cx="32" cy="32" r="25.5" fill="none" stroke="#f0d08a" stroke-opacity=".35" stroke-width="1"/>'
      + (runa ? '<mask id="m-' + k + '"><image href="' + runa + '" x="9" y="9" width="46" height="46"/></mask><rect x="9" y="9" width="46" height="46" fill="' + e.claro + '" mask="url(#m-' + k + ')"/>'
        : '<g fill="' + e.claro + '" stroke="' + e.claro + '" stroke-width="0">' + e.simbolo + '</g>') + '</svg>';
  }
  const Icones = { regiao, elemento, REGIOES: Object.keys(REGIOES), ELEMENTOS: Object.keys(ELEMENTOS) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Icones;
  else root.Icones = Icones;
})(typeof window !== 'undefined' ? window : globalThis);
