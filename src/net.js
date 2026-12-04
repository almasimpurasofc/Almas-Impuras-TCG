/* Almas Impuras - conexão entre dois aparelhos (PeerJS/WebRTC).
   O anfitrião guarda a partida; o convidado envia jogadas e recebe só o que pode ver. */
(function (root) {
  'use strict';
  const PREFIX = 'almas-impuras-';
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const code = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

  /* on: status(texto), hello(msg) -> erro ou null, welcome(), helloMsg(), message(msg), refused(texto) */
  function session(role, room, on) {
    let peer = null, conn = null, dead = false, last = 0, again = null;
    const status = s => { if (!dead) on.status(s); };
    const later = (fn, ms) => { clearTimeout(again); again = setTimeout(() => { if (!dead) fn(); }, ms); };
    const raw = (c, m) => { try { c.send(m); } catch (e) { /* conexão caiu: o pulso percebe */ } };

    function drop() {
      const old = conn;
      conn = null;
      if (old) old.close();
      status('lost');
      if (role === 'guest') later(connect, 2000);
    }

    function listen(c) {
      c.on('data', m => {
        if (dead || !m || typeof m !== 'object') return;
        if (role === 'host' && m.t === 'hello') {
          const error = on.hello(m);
          if (error) { raw(c, { t: 'refuse', msg: error }); return; }
          const old = conn;
          conn = c;
          if (old && old !== c) old.close();
          last = Date.now();
          status('on');
          on.welcome();
          return;
        }
        if (c !== conn) return;
        last = Date.now();
        if (m.t === 'ping') return;
        if (m.t === 'refuse') { on.refused(String(m.msg)); return; }
        on.message(m);
      });
      c.on('close', () => { if (!dead && c === conn) drop(); });
    }

    function connect() {
      if (!peer || peer.destroyed) return open();
      if (peer.disconnected) { peer.reconnect(); return later(connect, 2000); }
      const c = peer.connect(PREFIX + room, { reliable: true });
      listen(c);
      c.on('open', () => { if (dead) return; conn = c; last = Date.now(); status('on'); raw(c, on.helloMsg()); });
      later(() => { if (!conn) connect(); }, 8000);
    }

    function open() {
      status('connecting');
      peer = role === 'host' ? new root.Peer(PREFIX + room) : new root.Peer();
      peer.on('open', () => { if (dead) return; if (role === 'guest') connect(); else if (!conn) status('waiting'); });
      if (role === 'host') peer.on('connection', listen);
      peer.on('disconnected', () => { if (!dead && !peer.destroyed) setTimeout(() => { if (!dead && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
      peer.on('error', e => {
        if (dead) return;
        if (e.type === 'peer-unavailable') { status('noroom'); later(connect, 3000); }
        else if (!conn) {
          status(e.type === 'unavailable-id' ? 'busy' : 'error');
          later(() => { peer.destroy(); open(); }, 4000);
        }
      });
    }

    const beat = setInterval(() => {
      if (!conn) return;
      if (Date.now() - last > 20000) drop();
      else raw(conn, { t: 'ping' });
    }, 4000);

    open();
    return {
      send: m => { if (conn) raw(conn, m); },
      close() { dead = true; clearInterval(beat); clearTimeout(again); if (peer) peer.destroy(); }
    };
  }

  root.Net = { code, session, available: () => typeof root.Peer === 'function' };
})(window);
