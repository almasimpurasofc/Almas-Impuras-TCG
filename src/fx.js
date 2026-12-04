/* Almas Impuras - sons (gerados na hora, sem arquivos de áudio) e animação de subida de nível.
   Compara o estado anterior com o atual, então vale igual no mesmo aparelho e online. */
(function (root) {
  'use strict';
  /* campeão -> carta de nível 2 */
  const LEVEL = { baldric: 'baldric_up' };

  const snapshot = s => ({
    names: s.players.map(p => p.name).join('|'), log: s.logCount, round: s.round, winner: s.winner,
    combat: !!s.combat,
    players: s.players.map(p => ({
      alma: p.alma, leveled: p.leveled, grave: p.graveyard.slice(),
      units: p.board.map(u => ({ uid: u.uid, id: u.id, damage: u.damage, barrier: u.barrier }))
    }))
  });

  /* o que aconteceu entre duas fotos: lista de [evento, detalhe] */
  function diff(a, b, cards) {
    const out = [];
    if (!a || a.names !== b.names || b.log < a.log || b.round < a.round) return out;
    b.players.forEach((p, i) => {
      const o = a.players[i];
      if (p.leveled && !o.leveled) out.push(['level', i]);
      const before = new Map(o.units.map(u => [u.uid, u]));
      const now = new Set(p.units.map(u => u.uid));
      for (const u of p.units) {
        const old = before.get(u.uid);
        if (!old) out.push([u.id === 'fusao' ? 'fusion' : cards[u.id].type === 'campeao' ? 'champion' : 'summon', u.id]);
        else if (u.damage > old.damage) out.push(['hit', u.id]);
        else if (u.barrier < old.barrier) out.push(['barrier', u.id]);
        else if (u.barrier > old.barrier || u.damage < old.damage) out.push(['heal', u.id]);
      }
      const fused = p.units.some(u => u.id === 'fusao' && !before.has(u.uid));
      if (!fused && o.units.some(u => !now.has(u.uid))) out.push(['death', i]);
      for (const id of p.grave.slice(o.grave.length)) {
        if (cards[id].type === 'magia' || cards[id].type === 'equipamento') out.push(['spell', id]);
      }
      if (p.alma < o.alma) out.push(['soul', i]);
      else if (p.alma > o.alma) out.push(['heal', i]);
    });
    if (b.combat && !a.combat) out.push(['attack', null]);
    if (b.winner !== null && b.winner !== undefined && (a.winner === null || a.winner === undefined)) out.push(['end', b.winner]);
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { diff, snapshot }; return; }

  /* ---------- sons ---------- */

  let ctx = null, noise = null, muted = false, last = null;
  try { muted = localStorage.getItem('almas:muted') === '1'; } catch (e) { /* sem armazenamento */ }

  /* o navegador só libera áudio depois de um toque */
  function unlock() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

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
  /* chiado filtrado: golpes, fogo, vento */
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

  const ELEMENT = {
    Fogo: t => hiss(t, 0.45, 500, { to: 2400, vol: 0.14 }),
    'Água': t => chord(t, [520, 700, 930], 0.07, 0.16, { vol: 0.1 }),
    Terra: t => { tone(t, 130, 0.3, { to: 55, type: 'triangle', vol: 0.3 }); hiss(t, 0.18, 220, { type: 'lowpass' }); },
    Trevas: t => chord(t, [220, 208, 165], 0.09, 0.35, { type: 'sawtooth', vol: 0.06 }),
    Luz: t => chord(t, [880, 1320, 1760], 0.06, 0.4, { vol: 0.07 }),
    Neutro: t => { tone(t, 180, 0.14, { to: 90, type: 'square', vol: 0.07 }); hiss(t, 0.12, 900, { vol: 0.12 }); }
  };
  const SPELL = {
    mun_fogo: t => { hiss(t, 0.5, 2600, { to: 220, type: 'lowpass', vol: 0.35 }); tone(t, 110, 0.4, { to: 40, type: 'sawtooth', vol: 0.15 }); },
    mun_incap: t => chord(t, [1500, 900, 1200, 600], 0.05, 0.12, { type: 'square', vol: 0.05 }),
    mun_veneno: t => chord(t, [300, 240, 330, 200], 0.08, 0.14, { type: 'triangle', vol: 0.13 }),
    pocao: t => chord(t, [420, 560, 750, 1000], 0.07, 0.2, { vol: 0.1 }),
    troca: t => { hiss(t, 0.3, 300, { to: 3500 }); tone(t, 400, 0.3, { to: 1200, vol: 0.08 }); },
    resiliencia: t => chord(t, [392, 494, 587], 0.04, 0.45, { type: 'triangle', vol: 0.11 }),
    criar_mun: t => chord(t, [660, 990, 1485], 0.05, 0.18, { type: 'triangle', vol: 0.09 })
  };
  const SOUND = {
    summon: (t, id, cards) => (ELEMENT[cards[id].elements[0]] || ELEMENT.Neutro)(t),
    champion: t => { chord(t, [392, 523, 659], 0.1, 0.35, { type: 'triangle', vol: 0.14 }); tone(t, 98, 0.5, { to: 65, vol: 0.2 }); },
    fusion: t => { hiss(t, 0.8, 200, { to: 5000, vol: 0.1 }); chord(t + 0.3, [523, 659, 784, 1047], 0.09, 0.6, { vol: 0.12 }); },
    spell: (t, id) => (SPELL[id] || SPELL.criar_mun)(t),
    attack: t => { hiss(t, 0.22, 800, { to: 4000, vol: 0.22 }); hiss(t + 0.14, 0.18, 1000, { to: 4500, vol: 0.16 }); },
    hit: t => { tone(t, 160, 0.16, { to: 60, type: 'square', vol: 0.1 }); hiss(t, 0.1, 1200, { vol: 0.18 }); },
    barrier: t => chord(t, [1900, 2550], 0.02, 0.2, { type: 'triangle', vol: 0.09 }),
    death: t => { tone(t, 300, 0.55, { to: 55, type: 'sawtooth', vol: 0.09 }); hiss(t, 0.4, 700, { to: 120, type: 'lowpass', vol: 0.2 }); },
    soul: t => { tone(t, 90, 0.45, { to: 40, vol: 0.4 }); tone(t, 620, 0.25, { to: 310, type: 'triangle', vol: 0.08 }); },
    heal: t => chord(t, [660, 880], 0.09, 0.25, { vol: 0.08 }),
    level: t => { chord(t, [523, 659, 784, 1047, 1319], 0.12, 0.5, { type: 'triangle', vol: 0.14 }); chord(t + 0.7, [523, 784, 1047], 0, 1.1, { vol: 0.09 }); hiss(t, 1, 300, { to: 6000, vol: 0.07 }); },
    win: t => chord(t, [523, 659, 784, 1047], 0.15, 0.6, { type: 'triangle', vol: 0.14 }),
    lose: t => chord(t, [392, 330, 262, 196], 0.2, 0.6, { type: 'triangle', vol: 0.12 })
  };

  function play(name, delay, detail, cards) {
    if (muted || !ctx || ctx.state !== 'running') return;
    SOUND[name](delay || 0, detail, cards);
  }

  /* ---------- subida de nível ---------- */

  function levelUp(id, playerName, cards) {
    const old = document.querySelector('.levelup');
    if (old) old.remove();
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'levelup';
    el.setAttribute('aria-label', cards[id].short + ' subiu de nível. Toque para fechar.');
    el.innerHTML = '<span class="lv-title">Subiu de nível!</span><span class="lv-stage"><span class="lv-card"><img class="lv-front" alt=""><img class="lv-back" alt=""></span></span><span class="lv-who"></span>';
    el.querySelector('.lv-front').src = IMG_FULL[id];
    el.querySelector('.lv-back').src = IMG_FULL[LEVEL[id]] || IMG_FULL[id];
    el.querySelector('.lv-who').textContent = cards[id].short + ' de ' + playerName;
    const close = () => el.remove();
    el.addEventListener('click', close);
    document.body.appendChild(el);
    setTimeout(close, 4200);
  }

  /* chamada a cada redesenho da partida; viewer é null quando os dois dividem o aparelho */
  function update(state, viewer) {
    const next = snapshot(state), events = diff(last, next, root.Engine.CARDS);
    last = next;
    const done = new Set();
    let delay = 0;
    for (const [name, detail] of events) {
      if (name === 'level') {
        levelUp(Object.keys(LEVEL)[0], state.players[detail].name, root.Engine.CARDS);
        play('level', 0.15);
        continue;
      }
      const sound = name === 'end' ? (viewer !== null && detail !== viewer ? 'lose' : 'win') : name;
      if (done.has(sound)) continue;
      done.add(sound);
      play(sound, delay, detail, root.Engine.CARDS);
      delay += 0.16;
    }
  }

  function reset() {
    last = null;
    const el = document.querySelector('.levelup');
    if (el) el.remove();
  }

  function toggle() {
    muted = !muted;
    try { localStorage.setItem('almas:muted', muted ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
    if (!muted) { unlock(); play('heal', 0.05); }
  }

  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);

  root.Fx = { update, reset, toggle, muted: () => muted };
})(typeof window !== 'undefined' ? window : globalThis);
