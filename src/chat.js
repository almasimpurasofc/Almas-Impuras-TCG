/* Conversa entre os dois jogadores (só online). Fica fora de #app para o que está
   sendo digitado não se perder quando a mesa é redesenhada. Nada é guardado. */
(function (root) {
  'use strict';
  const QUICK = ['Boa jogada!', 'Sua vez!', 'Ops…', 'Agora vai!', 'GG'];
  const MAX = 140;
  let send = null, panel = null, toastEl = null, toastTimer = 0, unread = 0, messages = [], lastSent = 0;

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function badge() {
    const el = document.querySelector('.chatbtn .badge');
    if (!el) return;
    el.textContent = unread;
    el.hidden = !unread;
  }

  function line(m) {
    const p = make('p', m.mine ? 'minha' : '');
    p.append(make('b', '', m.who), ' ' + m.text);
    return p;
  }

  function add(m) {
    messages.push(m);
    if (messages.length > 60) messages.shift();
    if (!panel) return;
    const list = panel.querySelector('.chat-lista');
    list.querySelector('.muted')?.remove();
    list.append(line(m));
    list.scrollTop = list.scrollHeight;
  }

  function say(text) {
    const t = String(text).trim().slice(0, MAX);
    /* um toque a mais não vira duas mensagens */
    if (!t || !send || Date.now() - lastSent < 600) return false;
    if (!send(t)) return false;
    lastSent = Date.now();
    add({ who: 'Você:', text: t, mine: true });
    return true;
  }

  function open() {
    unread = 0;
    badge();
    toastEl?.remove();
    panel = make('div', 'chat');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Conversa');
    const head = make('div', 'chat-topo');
    const close = make('button', '', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar conversa');
    close.onclick = shut;
    head.append(make('b', '', 'Conversa'), close);
    const list = make('div', 'chat-lista');
    list.setAttribute('aria-live', 'polite');
    if (messages.length) list.append(...messages.map(line));
    else list.append(make('p', 'muted', 'Nenhuma mensagem ainda.'));
    const quick = make('div', 'chat-rapidas');
    for (const q of QUICK) {
      const b = make('button', '', q);
      b.type = 'button';
      b.onclick = () => say(q);
      quick.append(b);
    }
    const form = make('form', 'chat-form');
    const input = make('input');
    input.type = 'text';
    input.maxLength = MAX;
    input.placeholder = 'Escreva aqui';
    input.setAttribute('aria-label', 'Mensagem');
    input.autocomplete = 'off';
    const go = make('button', 'main', 'Enviar');
    go.type = 'submit';
    form.append(input, go);
    form.onsubmit = ev => { ev.preventDefault(); if (say(input.value)) input.value = ''; };
    panel.append(head, list, quick, form);
    document.body.append(panel);
    list.scrollTop = list.scrollHeight;
  }

  function shut() { panel?.remove(); panel = null; }

  /* com a conversa fechada, a mensagem aparece num balão e conta no botão */
  function toast(who, text) {
    toastEl?.remove();
    clearTimeout(toastTimer);
    toastEl = make('button', 'chat-balao');
    toastEl.type = 'button';
    toastEl.append(make('b', '', who + ':'), ' ' + text);
    toastEl.onclick = open;
    document.body.append(toastEl);
    toastTimer = setTimeout(() => toastEl.remove(), 4500);
  }

  function receive(text, who) {
    if (typeof text !== 'string') return;
    const t = text.trim().slice(0, MAX);
    if (!t) return;
    const name = String(who || 'Amigo').slice(0, 18);
    add({ who: name + ':', text: t });
    if (panel) return;
    unread++;
    badge();
    toast(name, t);
  }

  function reset() {
    shut();
    toastEl?.remove();
    messages = [];
    unread = 0;
  }

  root.Chat = { init: fn => { send = fn; }, toggle: () => (panel ? shut() : open()), receive, reset, unread: () => unread };
})(window);
