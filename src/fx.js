/* Almas Impuras - música, efeitos sonoros e animações de subida de nível e de fusão.
   Compara o estado anterior com o atual, então vale igual no mesmo aparelho e online. */
(function (root) {
  'use strict';
  /* campeão -> carta de nível 2 */
  const LEVEL = { baldric: 'baldric_up', timur: 'timur_up' };

  const snapshot = (s, actor) => ({
    names: s.players.map(p => p.name).join('|'), log: s.logCount, round: s.round, winner: s.winner,
    phase: s.phase, actor: actor === undefined ? null : actor, prompt: s.prompt ? s.prompt.player : null,
    combat: !!s.combat,
    players: s.players.map(p => ({
      alma: p.alma, leveled: p.leveled.slice(), grave: p.graveyard.slice(), hand: p.hand.length,
      units: p.board.map(u => ({ uid: u.uid, id: u.id, damage: u.damage, barrier: u.barrier, equip: u.equip.length }))
    }))
  });

  /* o que aconteceu entre duas fotos: lista de [evento, detalhe] */
  function diff(a, b, cards) {
    const out = [];
    if (!a || a.names !== b.names || b.log < a.log || b.round < a.round) return out;
    b.players.forEach((p, i) => {
      const o = a.players[i];
      for (const id of p.leveled) if (!o.leveled.includes(id)) out.push(['level', i, id]);
      const before = new Map(o.units.map(u => [u.uid, u]));
      const now = new Set(p.units.map(u => u.uid));
      for (const u of p.units) {
        const old = before.get(u.uid);
        if (!old) out.push(u.id === 'fusao' ? ['fusion', i] : ['play', u.id]);
        else if (u.equip > old.equip) out.push(['play', u.id]);
        else if (u.damage > old.damage) out.push(['hit', u.id]);
        else if (u.barrier < old.barrier) out.push(['barrier', u.id]);
        else if (u.barrier > old.barrier || u.damage < old.damage) out.push(['heal', u.id]);
      }
      const fused = p.units.some(u => u.id === 'fusao' && !before.has(u.uid));
      if (!fused && o.units.some(u => !now.has(u.uid))) out.push(['death', i]);
      for (const id of p.grave.slice(o.grave.length)) {
        if (cards[id].type === 'magia' || cards[id].type === 'equipamento') out.push(['spell', id]);
      }
      if (p.hand > o.hand) out.push(['draw', i]);
      if (p.alma < o.alma) out.push(['soul', i]);
      else if (p.alma > o.alma) out.push(['heal', i]);
    });
    if (b.combat && !a.combat) out.push(['attack', null]);
    if (a.phase === 'mulligan' && b.phase === 'play') out.push(['begin', null]);
    else if (b.round > a.round) out.push(['round', null]);
    if (b.prompt !== null && a.prompt === null) out.push(['prompt', b.prompt]);
    if (!out.length && b.phase === 'play' && a.actor !== null && b.actor !== a.actor) out.push(['pass', b.actor]);
    if (b.winner !== null && b.winner !== undefined && (a.winner === null || a.winner === undefined)) out.push(['end', b.winner]);
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { diff, snapshot }; return; }

  /* ---------- sons ---------- */

  const stored = key => { try { return localStorage.getItem(key) === '1'; } catch (e) { return false; } };
  const store = (key, on) => { try { localStorage.setItem(key, on ? '1' : '0'); } catch (e) { /* sem armazenamento */ } };
  let ctx = null, noise = null, last = null, muted = stored('almas:muted'), noMusic = stored('almas:nomusic');
  const files = {};

  /* o navegador só libera áudio depois de um toque */
  function unlock() {
    startMusic();
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      for (const name of Object.keys(SFX_DATA)) {
        const bytes = Uint8Array.from(atob(SFX_DATA[name]), c => c.charCodeAt(0));
        ctx.decodeAudioData(bytes.buffer, buffer => { files[name] = buffer; }, () => {});
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  /* arquivo de assets/sfx */
  function file(t, name, vol) {
    if (!files[name]) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = files[name];
    g.gain.value = vol || 0.8;
    src.connect(g); g.connect(ctx.destination);
    src.start(ctx.currentTime + t);
  }

  /* sons gerados na hora, para o que não tem arquivo (dano, abate, nível, fusão, fim) */
  function envelope(at, dur, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(ctx.destination);
    return g;
  }
  /* nota que vai de f até to */
  function tone(t, f, dur, opt) {
    const { to = f, type = 'sine', vol = 0.14 } = opt || {};
    const at = ctx.currentTime + t, o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(envelope(at, dur, vol));
    o.start(at); o.stop(at + dur + 0.02);
  }
  /* chiado filtrado */
  function hiss(t, dur, f, opt) {
    const { to = f, type = 'bandpass', vol = 0.2 } = opt || {};
    const at = ctx.currentTime + t, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    src.buffer = noise; src.loop = true;
    filter.type = type;
    filter.frequency.setValueAtTime(f, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + dur);
    src.connect(filter);
    filter.connect(envelope(at, dur, vol));
    src.start(at); src.stop(at + dur + 0.02);
  }
  const chord = (t, notes, step, dur, opt) => notes.forEach((f, i) => tone(t + i * step, f, dur, opt));

  const SOUND = {
    begin: t => file(t, 'rolldie'),
    shuffle: t => file(t, 'shuffle'),
    play: t => file(t, 'playcard'),
    spell: t => file(t, 'playcard'),
    draw: t => file(t, 'draw'),
    attack: t => file(t, 'tap'),
    round: t => file(t, 'untap'),
    pass: t => file(t, 'passturn'),
    turn: t => file(t, 'suavez'),
    prompt: t => file(t, 'cuckoo'),
    error: t => file(t, 'error'),
    fusion: t => { hiss(t, 1.6, 200, { to: 5000, vol: 0.1 }); chord(t + 1.5, [523, 659, 784, 1047], 0.09, 0.9, { vol: 0.13 }); tone(t + 1.5, 120, 0.7, { to: 40, vol: 0.35 }); },
    hit: t => { tone(t, 160, 0.16, { to: 60, type: 'square', vol: 0.1 }); hiss(t, 0.1, 1200, { vol: 0.18 }); },
    barrier: t => chord(t, [1900, 2550], 0.02, 0.2, { type: 'triangle', vol: 0.09 }),
    death: t => { tone(t, 300, 0.55, { to: 55, type: 'sawtooth', vol: 0.09 }); hiss(t, 0.4, 700, { to: 120, type: 'lowpass', vol: 0.2 }); },
    soul: t => { tone(t, 90, 0.45, { to: 40, vol: 0.4 }); tone(t, 620, 0.25, { to: 310, type: 'triangle', vol: 0.08 }); },
    heal: t => chord(t, [660, 880], 0.09, 0.25, { vol: 0.08 }),
    level: t => { chord(t, [523, 659, 784, 1047, 1319], 0.12, 0.5, { type: 'triangle', vol: 0.14 }); chord(t + 0.7, [523, 784, 1047], 0, 1.1, { vol: 0.09 }); hiss(t, 1, 300, { to: 6000, vol: 0.07 }); },
    win: t => chord(t, [523, 659, 784, 1047], 0.15, 0.6, { type: 'triangle', vol: 0.14 }),
    lose: t => chord(t, [392, 330, 262, 196], 0.2, 0.6, { type: 'triangle', vol: 0.12 })
  };

  function play(name, delay) {
    if (muted || !ctx || ctx.state !== 'running') return;
    SOUND[name](delay || 0);
  }

  /* ---------- música ---------- */

  let player = null, track = 'menu';
  function startMusic() {
    if (!MUSIC || noMusic || document.hidden) return;
    if (!player) { player = new Audio(); player.loop = true; }
    if (player.dataset.track !== track) { player.dataset.track = track; player.src = MUSIC[track]; }
    /* chamar de novo com a música já tocando não faz nada */
    const p = player.play();
    if (p) p.catch(() => {});
  }
  function music(name) {
    if (name === track) return;
    track = name;
    if (player) startMusic();
  }
  document.addEventListener('visibilitychange', () => {
    if (!player) return;
    if (document.hidden) player.pause(); else startMusic();
  });

  /* ---------- animações ---------- */

  const waiting = [];
  let showing = null;

  function nextScene() {
    if (showing) { clearTimeout(showing.timer); showing.el.remove(); showing = null; }
    const scene = waiting.shift();
    if (!scene) return;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = scene.kind;
    el.setAttribute('aria-label', scene.label + '. Toque para fechar.');
    el.innerHTML = scene.html;
    el.addEventListener('click', nextScene);
    document.body.appendChild(el);
    showing = { el, timer: setTimeout(nextScene, scene.time) };
    play(scene.kind === 'levelup' ? 'level' : 'fusion', 0.15);
  }

  function scene(item) {
    waiting.push(item);
    if (!showing) nextScene();
  }

  const picture = (cls, id) => '<img class="' + cls + '" alt="" src="' + IMG_FULL[id] + '">';
  const escape = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');

  function levelUp(id, playerName, cards) {
    scene({
      kind: 'levelup', time: 4200, label: cards[id].short + ' subiu de nível',
      html: '<span class="lv-title">Subiu de nível!</span><span class="lv-stage"><span class="lv-card">' + picture('lv-front', id) + picture('lv-back', LEVEL[id]) +
        '</span></span><span class="lv-who">' + escape(cards[id].short + ' de ' + playerName) + '</span>'
    });
  }

  function fuse(playerName) {
    scene({
      kind: 'fusion', time: 5200, label: 'Isabel e Amanda se uniram',
      html: '<span class="lv-title fu-title">Unidas!</span><span class="fu-stage">' + picture('fu-a', 'isabel') + picture('fu-b', 'amanda') +
        '<span class="fu-flash"></span>' + picture('fu-new', 'fusao') + '</span><span class="lv-who">' + escape('Isabel e Amanda de ' + playerName) + '</span>'
    });
  }

  /* chamada a cada redesenho da partida; viewer é null quando os dois dividem o aparelho */
  function update(state, viewer) {
    const E = root.Engine;
    const next = snapshot(state, E.whoActs(state)), events = diff(last, next, E.CARDS);
    if (state.phase === 'mulligan' && (!last || last.phase !== 'mulligan')) events.push(['shuffle', null]);
    last = next;
    const done = new Set();
    let delay = 0;
    for (const [name, detail, extra] of events) {
      if (name === 'level') { levelUp(extra, state.players[detail].name, E.CARDS); continue; }
      if (name === 'fusion') { fuse(state.players[detail].name); continue; }
      if (name === 'prompt' && viewer !== null && detail !== viewer) continue;
      let sound = name === 'end' ? (viewer !== null && detail !== viewer ? 'lose' : 'win') : name;
      /* online, avisa quando a vez chega em você */
      if (name === 'pass' && viewer !== null && detail === viewer) sound = 'turn';
      if (done.has(sound)) continue;
      done.add(sound);
      play(sound, delay);
      delay += 0.16;
    }
  }

  function reset() {
    last = null;
    waiting.length = 0;
    nextScene();
  }

  function toggle(kind) {
    if (kind === 'music') {
      noMusic = !noMusic;
      store('almas:nomusic', noMusic);
      if (noMusic) { if (player) player.pause(); } else startMusic();
      return;
    }
    muted = !muted;
    store('almas:muted', muted);
    if (!muted) { unlock(); play('play', 0.05); }
  }

  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, unlock, true);

  /* alguns navegadores deixam tocar sem toque (site já visitado, atalho na tela inicial) */
  startMusic();

  root.Fx = { update, reset, toggle, music, error: () => play('error'), muted: () => muted, musicOff: () => noMusic, hasMusic: () => !!MUSIC };
})(typeof window !== 'undefined' ? window : globalThis);
