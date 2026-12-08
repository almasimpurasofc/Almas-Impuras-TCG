/* Almas Impuras - conexão entre dois aparelhos (PeerJS/WebRTC).
   O anfitrião guarda a partida; o convidado envia jogadas e recebe só o que pode ver. */
(function (root) {
  'use strict';
  const PREFIX = 'almas-impuras-';
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const code = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

  /* on: status(texto), hello(msg) -> erro ou null, welcome(), helloMsg(), message(msg), refused(texto)
     Espectadores (só no anfitrião): hello com watch; on.watch(msg) -> erro ou null, on.watched(conexão), on.unwatched() */
  function session(role, room, on) {
    let peer = null, conn = null, dead = false, last = 0, again = null;
    const watchers = new Set();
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
        if (role === 'host' && m.t === 'hello' && m.watch) {
          const error = on.watch ? on.watch(m) : 'Esta sala não aceita espectadores.';
          if (error) { raw(c, { t: 'refuse', msg: error }); setTimeout(() => c.close(), 1500); return; }
          c.watch = m; c.last = Date.now(); watchers.add(c);
          if (on.watched) on.watched(c);
          return;
        }
        if (watchers.has(c)) { c.last = Date.now(); return; }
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
      c.on('close', () => { if (watchers.delete(c) && on.unwatched) on.unwatched(); if (!dead && c === conn) drop(); });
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
      for (const w of watchers) {
        if (Date.now() - w.last > 20000) { watchers.delete(w); try { w.close(); } catch (e) { /* já fechou */ } if (on.unwatched) on.unwatched(); }
        else raw(w, { t: 'ping' });
      }
      if (!conn) return;
      if (Date.now() - last > 20000) drop();
      else raw(conn, { t: 'ping' });
    }, 4000);

    open();
    return {
      send: m => { if (conn) raw(conn, m); },
      watchers: () => [...watchers],
      sendTo: (c, m) => raw(c, m),
      close() { dead = true; clearInterval(beat); clearTimeout(again); if (peer) peer.destroy(); }
    };
  }

  /* ---------- lista de salas ----------
     Não há servidor: o primeiro aparelho que abre uma sala vira o "quadro de avisos" (um ponto com nome fixo)
     e guarda as salas que os outros anunciam. Se ele sair, o próximo anfitrião assume em poucos segundos. */
  const clean = r => ({ code: String(r.code || '').slice(0, 5), name: String(r.name || 'Sala').slice(0, 24), host: String(r.host || 'Jogador').slice(0, 18), lock: !!r.lock, jogo: !!r.jogo });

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

  /* ---------- amigos ----------
     Cada jogador tem um código de amigo fixo (6 letras) e, enquanto o jogo está aberto, escuta num ponto com
     esse nome. Ver se um amigo está online é tentar falar com o ponto dele. Toda conversa é curta:
     conecta, manda uma mensagem, recebe a resposta e fecha.
     on: mensagem(m) -> resposta (objeto) ou null; estado(texto) */
  const amigoId = c => PREFIX + 'amigo-' + c;
  const codAmigo = () => Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  function amigos(meu, on) {
    let peer = null, dead = false, ouvindo = false, again = null, alias = null, aliasCod = null;
    const atende = p => p.on('connection', c => {
        c.on('data', m => {
          if (dead || !m || typeof m !== 'object') return;
          let r = null;
          try { r = on.mensagem(m); } catch (e) { r = null; }
          try { c.send(r || { t: 'ok' }); } catch (e) { /* caiu */ }
          setTimeout(() => { try { c.close(); } catch (e) { /* já fechou */ } }, 1500);
        });
      });
    function abrir() {
      if (dead) return;
      ouvindo = false;
      const p = peer = new root.Peer(amigoId(meu));
      p.on('open', () => { if (dead || p !== peer) return; ouvindo = true; on.estado('on'); });
      atende(p);
      p.on('disconnected', () => { if (!dead && p === peer && !p.destroyed) setTimeout(() => { if (!dead && p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 2500); });
      p.on('error', e => {
        if (dead || p !== peer) return;
        if (e.type === 'peer-unavailable') return; /* resposta a um envio: tratada pelo prazo do envio */
        if (e.type === 'unavailable-id') on.estado('outra'); /* o mesmo jogo aberto em outra aba */
        else if (!ouvindo) on.estado('erro');
        else return;
        clearTimeout(again);
        again = setTimeout(() => { try { p.destroy(); } catch (x) { /* já fechou */ } abrir(); }, e.type === 'unavailable-id' ? 15000 : 6000);
      });
    }
    /* manda uma mensagem ao amigo; cb(resposta) ou cb(null) se ele não está online */
    function enviar(cod, msg, cb) {
      let fim = false;
      const acabar = r => { if (fim) return; fim = true; clearTimeout(prazo); try { c && c.close(); } catch (e) { /* já fechou */ } if (avulso) setTimeout(() => { try { avulso.destroy(); } catch (e) { /* já fechou */ } }, 300); cb && cb(r); };
      /* sem o ponto próprio aberto (outra aba), usa um ponto avulso só para esta conversa */
      const avulso = ouvindo && peer && !peer.disconnected ? null : new root.Peer();
      const usa = avulso || peer;
      let c = null;
      const prazo = setTimeout(() => acabar(null), 7000);
      const ir = () => {
        if (fim) return;
        c = usa.connect(amigoId(cod), { reliable: true });
        c.on('open', () => { try { c.send(Object.assign({ de: meu }, msg)); } catch (e) { acabar(null); } });
        c.on('data', r => acabar(r && typeof r === 'object' ? r : {}));
        c.on('error', () => acabar(null));
      };
      if (avulso) {
        avulso.on('open', ir);
        avulso.on('error', () => acabar(null));
      } else {
        /* o erro "peer-unavailable" chega no ponto, não na conexão: olha o nome no texto do erro */
        const nao = e => { if (e && e.type === 'peer-unavailable' && String(e.message || '').includes(amigoId(cod))) { usa.off('error', nao); acabar(null); } };
        usa.on('error', nao);
        setTimeout(() => usa.off('error', nao), 7500);
        ir();
      }
    }
    /* um segundo endereço, feito do e-mail (só o resumo do e-mail, nunca o e-mail): quem sabe o e-mail acha o código */
    function apelido(cod) {
      if (alias) { try { alias.destroy(); } catch (e) { /* já fechou */ } alias = null; }
      aliasCod = cod;
      if (!cod || dead) return;
      const p = alias = new root.Peer(amigoId(cod));
      atende(p);
      p.on('disconnected', () => { if (!dead && p === alias && !p.destroyed) setTimeout(() => { if (p === alias && p.disconnected && !p.destroyed) p.reconnect(); }, 2500); });
      p.on('error', e => {
        if (dead || p !== alias || e.type === 'peer-unavailable') return;
        setTimeout(() => { if (p === alias && !dead) { try { p.destroy(); } catch (x) { /* já fechou */ } alias = null; apelido(aliasCod); } }, e.type === 'unavailable-id' ? 20000 : 6000);
      });
    }
    abrir();
    return {
      enviar,
      apelido,
      ouvindo: () => ouvindo,
      fechar() { dead = true; clearTimeout(again); for (const x of [peer, alias]) if (x) try { x.destroy(); } catch (e) { /* já fechou */ } }
    };
  }

  root.Net = { code, session, publish, list, amigos, codAmigo, available: () => typeof root.Peer === 'function' };
})(window);
