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

  /* ---------- lista de salas ----------
     Não há servidor: o primeiro aparelho que abre uma sala vira o "quadro de avisos" (um ponto com nome fixo)
     e guarda as salas que os outros anunciam. Se ele sair, o próximo anfitrião assume em poucos segundos. */
  const clean = r => ({ code: String(r.code || '').slice(0, 5), name: String(r.name || 'Sala').slice(0, 24), host: String(r.host || 'Jogador').slice(0, 18), lock: !!r.lock });

  function publish(build, getInfo) {
    const ID = PREFIX + 'quadro-' + build, rooms = new Map();
    let dead = false, board = null, claiming = false;
    const sweep = () => { const now = Date.now(); for (const [k, v] of rooms) if (now - v.t > 25000) rooms.delete(k); };
    function claim() {
      if (claiming || board) return;
      claiming = true;
      const p = new root.Peer(ID);
      p.on('open', () => { claiming = false; if (dead) { p.destroy(); return; } board = p; tick(); });
      p.on('connection', c => c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'put' && m.room && m.room.code) rooms.set(String(m.room.code), { room: clean(m.room), t: Date.now() });
        else if (m.t === 'del') rooms.delete(String(m.code));
        else if (m.t === 'list') { sweep(); try { c.send({ t: 'rooms', rooms: [...rooms.values()].map(v => v.room) }); } catch (e) { /* o pedido some */ } }
      }));
      p.on('error', () => { claiming = false; if (board === p) board = null; try { p.destroy(); } catch (e) { /* já fechou */ } });
      p.on('close', () => { if (board === p) board = null; });
    }
    function tick() {
      if (dead) return;
      const info = getInfo();
      if (board) { if (info) rooms.set(info.code, { room: clean(info), t: Date.now() }); else rooms.clear(); return; }
      if (!info) return;
      const p = new root.Peer();
      const done = () => { try { p.destroy(); } catch (e) { /* já fechou */ } };
      p.on('open', () => { const c = p.connect(ID, { reliable: true }); c.on('open', () => { c.send({ t: 'put', room: info }); setTimeout(done, 700); }); });
      p.on('error', e => { done(); if (e.type === 'peer-unavailable') claim(); });
      setTimeout(done, 6000);
    }
    const timer = setInterval(tick, 8000);
    tick();
    return { stop() { dead = true; clearInterval(timer); if (board) { try { board.destroy(); } catch (e) { /* já fechou */ } board = null; } } };
  }

  function list(build, cb) {
    const ID = PREFIX + 'quadro-' + build;
    let over = false, p = null;
    const end = rooms => { if (over) return; over = true; try { p && p.destroy(); } catch (e) { /* já fechou */ } cb(rooms); };
    p = new root.Peer();
    p.on('open', () => { const c = p.connect(ID, { reliable: true }); c.on('open', () => c.send({ t: 'list' })); c.on('data', m => { if (m && m.t === 'rooms' && Array.isArray(m.rooms)) end(m.rooms.map(clean)); }); });
    p.on('error', () => end([]));
    setTimeout(() => end([]), 7000);
  }

  root.Net = { code, session, publish, list, available: () => typeof root.Peer === 'function' };
})(window);
