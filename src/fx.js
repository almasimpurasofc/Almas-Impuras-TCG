/* Almas Impuras - música, efeitos sonoros e animações de subida de nível e de fusão.
   Compara o estado anterior com o atual, então vale igual no mesmo aparelho e online. */
(function (root) {
  'use strict';
  /* campeão -> carta de nível 2 */
  const LEVEL = { baldric: 'baldric_up', timur: 'timur_up', amalia: 'amalia_up', marko: 'marko_up', rudiguer: 'rudiguer_up', cleiton: 'cleiton_up', maya: 'maya_up' };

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
        else if (u.equip > old.equip) out.push(['equip', u.id]);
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
      try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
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
  /* sorteia uma das versões e muda levemente o tom, para não repetir igual */
  function vary(t, names, vol) {
    file(t, names[Math.floor(Math.random() * names.length)], vol || 0.85, 0.93 + Math.random() * 0.14);
  }
  function file(t, name, vol, rate) {
    if (!files[name]) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = files[name];
    if (rate) src.playbackRate.value = rate;
    g.gain.value = vol || 0.8;
    src.connect(g); g.connect(master());
    src.start(ctx.currentTime + t);
  }

  /* sons gerados na hora, para o que não tem arquivo (dano, abate, nível, fusão, fim) */
  function envelope(at, dur, vol) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(master());
    return g;
  }
  /* instrumentos japoneses sintetizados (evolução da Maya) */
  /* koto: corda beliscada — harmônicos que somem depressa, leve "puxada" de afinação no ataque e o estalo da unha */
  function koto(t, f, vol) {
    const at = ctx.currentTime + t;
    [[1, 1], [2, 0.5], [3, 0.28], [4, 0.12]].forEach(([h, g], i) => {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.type = i ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f * h * 1.012, at); o.frequency.exponentialRampToValueAtTime(f * h, at + 0.06);
      const dur = 1.6 / (1 + i * 0.8);
      e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(vol * g, at + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(e); e.connect(master()); o.start(at); o.stop(at + dur + 0.02);
    });
    hiss(t, 0.03, 4000, { type: 'highpass', vol: vol * 0.8 });
  }
  /* shō: o acorde suspenso da corte (gagaku), que cresce devagar e respira */
  function sho(t, notas, dur, vol) {
    const at = ctx.currentTime + t;
    notas.forEach((f, i) => [0, 3].forEach(cents => {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * Math.pow(2, cents / 1200);
      e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(vol, at + dur * 0.4); e.gain.setValueAtTime(vol, at + dur * 0.7); e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(e); e.connect(master()); o.start(at + i * 0.04); o.stop(at + dur + 0.05);
    }));
  }
  /* shakuhachi: flauta de bambu — sopro com vibrato que entra devagar e o ar soprado por baixo */
  function shaku(t, frases, vol) {
    const at = ctx.currentTime + t, o = ctx.createOscillator(), e = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, at); lfo.connect(lg); lg.connect(o.frequency);
    let tt = at;
    e.gain.setValueAtTime(0.0001, at);
    frases.forEach(([f, d, deslize], i) => {
      if (i === 0) o.frequency.setValueAtTime(f, tt); else o.frequency.setTargetAtTime(f, tt, deslize || 0.04);
      e.gain.exponentialRampToValueAtTime(vol, tt + 0.12); lg.gain.setValueAtTime(0, tt); lg.gain.linearRampToValueAtTime(f * 0.012, tt + d * 0.8);
      tt += d;
    });
    e.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3);
    o.connect(e); e.connect(master()); o.start(at); lfo.start(at); o.stop(tt + 0.35); lfo.stop(tt + 0.35);
    hiss(t, tt - at + 0.2, 1800, { to: 1400, vol: vol * 0.5 });
  }
  /* rin: tigela de templo — parciais inarmônicas que soam longe */
  function rin(t, f, vol) { [[1, 1, 3.2], [2.76, 0.45, 2.2], [5.4, 0.2, 1.2], [8.9, 0.08, 0.7]].forEach(([h, g, d]) => tone(t, f * h, d, { vol: vol * g })); }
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
    /* tinido de metal (escolher modalidade): parciais inarmônicas de sino curto + raspão */
    metal: t => { [[1, 1, .5], [2.41, .5, .35], [3.93, .28, .25], [5.67, .14, .18]].forEach(([h, g, d]) => tone(t, 620 * h, d, { vol: 0.07 * g, type: h === 1 ? 'triangle' : 'sine' })); hiss(t, 0.06, 5200, { type: 'highpass', vol: 0.05 }); },
    metalpasso: t => { tone(t, 1480, 0.12, { vol: 0.025 }); tone(t, 2210, 0.08, { vol: 0.015 }); },
    begin: t => file(t, 'n_dado', 0.9),
    shuffle: t => file(t, 'n_embaralha', 0.85),
    play: t => vary(t, ['n_play', 'n_play2']),
    spell: t => file(t, 'n_spell', 0.85),
    draw: t => vary(t, ['n_draw1', 'n_draw2', 'n_draw3']),
    attack: t => vary(t, ['n_attack1', 'n_attack2', 'n_attack3']),
    round: t => file(t, 'n_rodada', 0.7),
    pass: t => file(t, 'passturn'),
    turn: t => file(t, 'suavez'),
    prompt: t => file(t, 'n_aviso', 0.8),
    error: t => file(t, 'n_erro', 0.75),
    fusion: t => { if (files.n_fusao) { file(t, 'n_fusao', 0.85); return; } hiss(t, 1.6, 200, { to: 5000, vol: 0.1 }); chord(t + 1.5, [523, 659, 784, 1047], 0.09, 0.9, { vol: 0.13 }); tone(t + 1.5, 120, 0.7, { to: 40, vol: 0.35 }); },
    hit: t => vary(t, ['n_hit1', 'n_hit2', 'n_hit3']),
    barrier: t => chord(t, [1900, 2550], 0.02, 0.2, { type: 'triangle', vol: 0.09 }),
    death: t => { tone(t, 300, 0.55, { to: 55, type: 'sawtooth', vol: 0.09 }); hiss(t, 0.4, 700, { to: 120, type: 'lowpass', vol: 0.2 }); },
    /* Alma ferida: o baque de sempre + cristal que trinca (tinidos desafinados e estalo agudo) + o espírito que escapa (sopro que desce) */
    soul: t => {
      if (files.n_alma) file(t, 'n_alma', 0.6); else tone(t, 90, 0.45, { to: 40, vol: 0.35 });
      hiss(t + 0.02, 0.09, 5200, { to: 2600, type: 'highpass', vol: 0.16 });
      [2637, 3951, 3322].forEach((f, i) => tone(t + 0.03 + i * 0.035, f, 0.5 - i * 0.1, { to: f * 0.985, vol: 0.035 }));
      hiss(t + 0.12, 0.6, 1800, { to: 380, vol: 0.07 });
      tone(t + 0.12, 880, 0.6, { to: 330, vol: 0.03 });
    },
    /* a última Alma: trincas crescendo, o estilhaço e o espírito que se desfaz em sopro longo e brilho agudo */
    almaFinal: t => {
      for (let i = 0; i < 6; i++) hiss(t + i * 0.09, 0.05, 4200 + i * 500, { to: 2400, type: 'highpass', vol: 0.05 + i * 0.02 });
      tone(t, 70, 0.7, { to: 45, vol: 0.25 });
      const q = t + 0.62;
      if (files.n_quebra) file(q, 'n_quebra', 0.55); else hiss(q, 0.25, 6000, { to: 1500, type: 'highpass', vol: 0.3 });
      if (files.n_alma) file(q, 'n_alma', 0.55);
      [2093, 3136, 2637, 4186, 3520, 2794].forEach((f, i) => tone(q + 0.02 + i * 0.05, f, 0.9 - i * 0.09, { to: f * 0.98, vol: 0.04 }));
      hiss(q + 0.1, 1.5, 2400, { to: 300, vol: 0.09 });
      tone(q + 0.1, 1320, 1.4, { to: 440, vol: 0.035 });
      tone(q + 0.25, 660, 1.3, { to: 220, type: 'triangle', vol: 0.03 });
    },
    heal: t => files.n_cura ? file(t, 'n_cura', 0.75) : chord(t, [660, 880], 0.09, 0.25, { vol: 0.08 }),
    slash: t => vary(t, ['n_slash1', 'n_slash2']),
    thunder: t => { if (files.n_trovao) { file(t, 'n_trovao', 0.8); return; } hiss(t, 1, 700, { to: 70, type: 'lowpass', vol: 0.32 }); tone(t, 80, 0.9, { to: 32, vol: 0.32 }); },
    zap: t => { if (files.n_choque) { vary(t, ['n_choque'], 0.7); return; } hiss(t, 0.16, 5200, { to: 1400, vol: 0.16 }); tone(t, 1900, 0.11, { to: 260, type: 'sawtooth', vol: 0.05 }); },
    quake: t => { if (files.n_terremoto) { file(t, 'n_terremoto', 0.8); return; } tone(t, 110, 0.5, { to: 40, type: 'triangle', vol: 0.3 }); hiss(t, 0.35, 500, { to: 120, type: 'lowpass', vol: 0.25 }); },
    /* grasnado de corvo: voz áspera que cai de tom, três vezes */
    /* gralhas grasnando (gravação real, CC0); sem o arquivo, um grasnado gerado */
    crow: t => { if (files.n_corvos) { file(t, 'n_corvos', 0.75); return; } for (const k of [0, 0.27, 0.5]) { const f = 560 + Math.random() * 120; tone(t + k, f, 0.2, { to: f * 0.55, type: 'sawtooth', vol: 0.07 }); hiss(t + k, 0.19, 1500, { to: 800, vol: 0.13 }); } },
    /* eletricidade que estala: zumbido grave e fagulhas curtas */
    crackle: t => { tone(t, 60, 1.3, { type: 'sawtooth', vol: 0.05 }); for (let i = 0; i < 14; i++) hiss(t + i * 0.085 + Math.random() * 0.05, 0.05 + Math.random() * 0.05, 3000 + Math.random() * 3500, { to: 900, vol: 0.1 }); },
    /* uivo: sobe, sustenta com vibrato e desce */
    /* uivo de lobo de verdade (gravação real, CC0); sem o arquivo, o uivo gerado */
    howl: t => { if (files.n_uivo) { file(t, 'n_uivo', 0.8); return; } const at = ctx.currentTime + t, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(260, at); o.frequency.exponentialRampToValueAtTime(560, at + 0.55); o.frequency.setValueAtTime(560, at + 1.0); o.frequency.exponentialRampToValueAtTime(330, at + 1.7); lfo.frequency.value = 6; lg.gain.value = 12; lfo.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.3); g.gain.setValueAtTime(0.16, at + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8); o.connect(g); g.connect(master()); o.start(at); lfo.start(at); o.stop(at + 1.85); lfo.stop(at + 1.85); hiss(t, 1.6, 900, { to: 600, vol: 0.03 }); },
    /* flecha: assobio rápido e batida seca */
    arrow: t => { if (files.n_flecha) { file(t, 'n_flecha', 0.85); return; } hiss(t, 0.3, 2400, { to: 6000, vol: 0.09 }); tone(t + 0.36, 220, 0.09, { to: 90, type: 'square', vol: 0.1 }); },
    rise: t => chord(t, [330, 440, 554, 740, 988], 0.1, 0.7, { type: 'triangle', vol: 0.11 }),
    level: t => { if (files.n_nivel) { file(t, 'n_nivel', 0.8); return; } chord(t, [523, 659, 784, 1047, 1319], 0.12, 0.5, { type: 'triangle', vol: 0.14 }); chord(t + 0.7, [523, 784, 1047], 0, 1.1, { vol: 0.09 }); hiss(t, 1, 300, { to: 6000, vol: 0.07 }); },
    equip: t => files.n_equipar ? file(t, 'n_equipar', 0.85) : SOUND.play(t),
    /* correntes do Marko: chacoalham ao enrolar e estalam ao quebrar; chamas que queimam a mana */
    chain: t => { if (files.n_corrente) { file(t, 'n_corrente', 0.85); return; } for (let i = 0; i < 9; i++) tone(t + i * 0.07, 2400 + Math.random() * 1600, 0.05, { to: 1500, type: 'square', vol: 0.03 }); },
    snap: t => { if (files.n_quebra) { file(t, 'n_quebra', 0.9); return; } tone(t, 1800, 0.18, { to: 400, type: 'square', vol: 0.08 }); hiss(t, 0.3, 3000, { to: 800, vol: 0.15 }); },
    burn: t => { if (files.n_queima) { file(t, 'n_queima', 0.8); return; } hiss(t, 0.6, 600, { to: 2400, vol: 0.18 }); },
    /* Rüdiguer e Temporal (tempo voltando), Cleiton e magias novas */
    rewind: t => { if (files.n_tempo) { file(t, 'n_tempo', 0.8); return; } tone(t, 1400, 1.4, { to: 200, type: 'triangle', vol: 0.06 }); },
    rewindsoft: t => { if (files.n_tempo2) { file(t, 'n_tempo2', 0.7); return; } tone(t, 1200, 0.7, { to: 300, type: 'triangle', vol: 0.05 }); },
    tick: t => { if (files.n_tique) { file(t, 'n_tique', 0.7); return; } for (let i = 0; i < 6; i++) tone(t + i * 0.25, 2200, 0.03, { type: 'square', vol: 0.04 }); },
    vanish: t => { tone(t, 700, 0.9, { to: 1900, type: 'sine', vol: 0.035 }); tone(t + 0.12, 1050, 0.8, { to: 2600, type: 'triangle', vol: 0.02 }); if (files.n_vento) file(t, 'n_vento', 0.22, 1.6); },
    wind: t => { if (files.n_vento) { file(t, 'n_vento', 0.85); return; } hiss(t, 0.5, 800, { to: 4000, vol: 0.12 }); },
    /* Maya: sino suave, cordas orientais (escala pentatônica, como um koto) e o fio dourado */
    /* evolução da Maya: escala miyako-bushi (Ré, Mi♭, Sol, Lá, Si♭) — elegância de corte, um pouco melancólica */
    imperatriz: t => { rin(t, 523, 0.05); sho(t + 0.1, [587, 659, 880, 988, 1319], 3.4, 0.012); },
    kotoArpejo: t => { [294, 311, 392, 440, 466, 587, 622, 784].forEach((f, i) => koto(t + i * 0.16 + (i > 4 ? 0.12 : 0), f, 0.07)); },
    kotoQueda: t => { [932, 784, 622, 587, 466, 392].forEach((f, i) => koto(t + i * 0.11, f, 0.06)); },
    shakuhachi: t => shaku(t, [[880, 0.7], [784, 0.5, 0.08], [932, 0.35, 0.05], [880, 0.4, 0.06], [587, 1.3, 0.12]], 0.05),
    folhas: t => { hiss(t, 1.1, 900, { to: 3800, vol: 0.13 }); hiss(t + 0.2, 0.9, 5000, { to: 2500, type: 'highpass', vol: 0.05 }); },
    revela: t => { rin(t, 784, 0.06); [587, 784, 880, 1175].forEach((f, i) => koto(t + 0.05 + i * 0.06, f, 0.06)); sho(t + 0.2, [440, 587, 659, 880, 1175], 2.6, 0.012); },
    sino: t => { tone(t, 1568, 1.8, { vol: 0.05 }); tone(t, 2352, 1.3, { vol: 0.022 }); tone(t + 0.01, 3920, 0.7, { vol: 0.012 }); },
    cordas: t => { [587, 659, 784, 880, 1175].forEach((f, i) => { tone(t + i * 0.13, f, 0.55, { type: 'triangle', vol: 0.05 }); tone(t + i * 0.13, f * 2, 0.25, { vol: 0.012 }); }); },
    fio: t => { tone(t, 1400, 0.45, { to: 2600, vol: 0.025 }); hiss(t, 0.35, 3200, { to: 7000, vol: 0.03 }); },
    fiorompe: t => { tone(t, 2200, 0.14, { to: 700, type: 'triangle', vol: 0.05 }); hiss(t, 0.12, 5000, { vol: 0.04 }); },
    boom: t => { if (files.n_explosao) { file(t, 'n_explosao', 0.9); return; } hiss(t, 1.2, 300, { to: 2000, vol: 0.25 }); tone(t, 80, 0.9, { to: 30, vol: 0.3 }); },
    fireball: t => { if (files.n_magma) { file(t, 'n_magma', 0.8); return; } hiss(t, 0.6, 500, { to: 2500, vol: 0.15 }); },
    magmahit: t => { if (files.n_magma_hit) { file(t, 'n_magma_hit', 0.85); return; } hiss(t, 0.7, 400, { to: 2000, vol: 0.2 }); },
    spike: t => { if (files.n_lanca) { file(t, 'n_lanca', 0.85); return; } tone(t, 140, 0.3, { to: 50, vol: 0.25 }); },
    burnbig: t => { if (files.n_queima2) { file(t, 'n_queima2', 0.85); return; } hiss(t, 1.1, 400, { to: 3000, vol: 0.22 }); tone(t, 90, 0.8, { to: 40, vol: 0.25 }); },
    win: t => files.n_vitoria ? file(t, 'n_vitoria', 0.85) : chord(t, [523, 659, 784, 1047], 0.15, 0.6, { type: 'triangle', vol: 0.14 }),
    lose: t => files.n_derrota ? file(t, 'n_derrota', 0.85) : chord(t, [392, 330, 262, 196], 0.2, 0.6, { type: 'triangle', vol: 0.12 })
  };

  /* volumes 0..1 escolhidos nas Opções */
  let volSfx = +(localStorage.getItem('almas:volsfx') ?? 0.8), volMusic = +(localStorage.getItem('almas:volmusic') ?? 0.7), mg = null;
  if (!isFinite(volSfx)) volSfx = 0.8;
  if (!isFinite(volMusic)) volMusic = 0.7;
  function master() { if (!mg) { mg = ctx.createGain(); mg.gain.value = volSfx; mg.connect(ctx.destination); } return mg; }
  function setVolume(kind, v) {
    v = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('almas:vol' + kind, String(v)); localStorage.setItem('almas:prefsAt', String(Date.now())); if (root.Conta && root.Conta.touch) root.Conta.touch(); } catch (e) { /* sem armazenamento */ }
    if (kind === 'sfx') { volSfx = v; if (mg) mg.gain.value = v; muted = v === 0; store('almas:muted', muted); }
    else { volMusic = v; if (player) player.volume = v; noMusic = v === 0; store('almas:nomusic', noMusic); if (v > 0) startMusic(); else if (player) player.pause(); }
  }
  const volume = kind => kind === 'sfx' ? (muted ? 0 : volSfx) : (noMusic ? 0 : volMusic);
  function play(name, delay) {
    if (muted || !ctx || ctx.state !== 'running') return;
    if (SOUND[name]) SOUND[name](delay || 0);
  }

  /* ---------- música ---------- */

  let player = null, track = 'menu';
  /* cada tela tem a sua lista (menu e partida): começa numa faixa sorteada, passa para a seguinte e o jogador
     pode trocar pelo tocador, que mostra a lista de onde ele está */
  const LISTS = {};
  for (const k of ['menu', 'game']) LISTS[k] = !MUSIC ? [] : Array.isArray(MUSIC[k]) ? MUSIC[k] : MUSIC[k] ? [{ name: 'Tema', src: MUSIC[k] }] : [];
  const GI = { menu: Math.floor(Math.random() * LISTS.menu.length), game: Math.floor(Math.random() * LISTS.game.length) };
  let onTrack = null, musicToast = null;
  const LIST_ = () => LISTS[track] || [];
  const trackKey = () => track + GI[track];
  const trackSrc = () => LIST_()[GI[track]].src;
  /* ondas da música: lê o som de verdade quando dá (mesma origem e áudio liberado); senão, simula */
  let analyser = null, tapped = false;
  function tap() {
    /* a música não passa mais pelo processador de áudio da página: no celular ela engasgava sempre que a tela pesava.
       As ondas do aviso são simuladas. */
    return null;
    if (tapped || !ctx || !player || ctx.state !== 'running' || /^file:/.test(root.location.protocol)) return analyser;
    tapped = true;
    try {
      const src = ctx.createMediaElementSource(player);
      analyser = ctx.createAnalyser(); analyser.fftSize = 64; analyser.smoothingTimeConstant = 0.7;
      src.connect(analyser); analyser.connect(ctx.destination);
    } catch (e) { analyser = null; }
    return analyser;
  }
  /* aviso da faixa: uma placa desce da borda de cima com o nome e as ondas sonoras */
  function announce() {
    if (onTrack) onTrack();
    if (!LIST_().length || !document.body) return;
    if (musicToast) musicToast.remove();
    const N = 28;
    musicToast = document.createElement('div');
    musicToast.className = 'musicatoast';
    musicToast.setAttribute('role', 'status');
    musicToast.innerHTML = '<span class="mt-corrente e"></span><span class="mt-corrente d"></span><span class="mt-rotulo">Tocando agora</span><b></b><span class="mt-ondas">' + '<i></i>'.repeat(N) + '</span>';
    musicToast.querySelector('b').textContent = LIST_()[GI[track]].name;
    document.body.appendChild(musicToast);
    const mine = musicToast, bars = [...mine.querySelectorAll('.mt-ondas i')], an = tap(), data = an ? new Uint8Array(an.frequencyBinCount) : null;
    const t0 = performance.now();
    const step = now => {
      if (musicToast !== mine || !mine.isConnected) return;
      const t = (now - t0) / 1000, quiet = !player || player.paused;
      if (data) an.getByteFrequencyData(data);
      bars.forEach((b, i) => {
        const mid = 1 - Math.abs(i - (N - 1) / 2) / (N / 2);
        let v = data ? data[Math.min(data.length - 1, Math.floor(Math.abs(i - (N - 1) / 2) * 1.2) + 1)] / 255
          : 0.25 + 0.45 * mid * (0.6 + 0.4 * Math.sin(t * 7.3 + i * 0.9)) * (0.6 + 0.4 * Math.sin(t * 3.1 - i * 0.45)) + 0.15 * Math.random();
        if (quiet) v = 0.08;
        b.style.transform = 'scaleY(' + Math.max(0.12, Math.min(1, v)).toFixed(3) + ')';
      });
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { if (musicToast === mine) mine.classList.add('sai'); }, 4200);
    setTimeout(() => { if (musicToast === mine) { mine.remove(); musicToast = null; } }, 4800);
  }
  /* tocador: repetir a faixa, pausar e escolher o ponto */
  let repeatOne = false, userPause = false;
  const clock = () => ({ t: player && isFinite(player.currentTime) ? player.currentTime : 0, d: player && isFinite(player.duration) ? player.duration : 0, paused: !player || player.paused, repeat: repeatOne });
  function seek(frac) { if (player && isFinite(player.duration)) player.currentTime = Math.max(0, Math.min(1, frac)) * player.duration; }
  function pauseMusic() {
    if (!player) { userPause = false; startMusic(); return; }
    if (player.paused) { userPause = false; startMusic(); } else { userPause = true; player.pause(); }
  }
  function toggleRepeat() { repeatOne = !repeatOne; if (player) player.loop = repeatOne || LIST_().length < 2; return repeatOne; }
  function pickTrack(i) {
    const L = LIST_();
    if (!L.length) return;
    GI[track] = (i % L.length + L.length) % L.length;
    userPause = false;
    if (noMusic) { announce(); return; }
    if (player) player.dataset.track = '';
    startMusic();
  }
  function startMusic() {
    if (!MUSIC || noMusic || document.hidden || userPause || !LIST_().length) return;
    if (!player) { player = new Audio(); player.volume = volMusic; player.addEventListener('ended', () => pickTrack(GI[track] + 1)); }
    player.loop = LIST_().length < 2 || repeatOne;
    if (player.dataset.track !== trackKey()) { player.dataset.track = trackKey(); player.src = trackSrc(); announce(); }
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

  /* cena "fixa" (evolução de campeão): toca inteira, sem fechar ao tocar e sem ser pulada pelo "Pular animação" */
  function nextScene() {
    if (showing) { const done = showing.done; clearTimeout(showing.timer); showing.el.remove(); showing = null; if (done) done(); }
    const scene = waiting.shift();
    if (!scene) return;
    const el = document.createElement(scene.fixa ? 'div' : 'button');
    if (scene.fixa) { el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-label', scene.label); el.classList.add('cena-fixa'); }
    else { el.type = 'button'; el.setAttribute('aria-label', scene.label + '. Toque para fechar.'); el.addEventListener('click', nextScene); }
    el.classList.add(...scene.kind.split(' ').filter(Boolean));
    el.innerHTML = scene.html;
    document.body.appendChild(el);
    if (scene.start) scene.start(el);
    showing = { el, done: scene.done, fixa: !!scene.fixa, timer: setTimeout(nextScene, scene.time) };
    if (scene.sound) play(scene.sound, 0.15);
    for (const [n, d] of scene.sounds || []) play(n, d);
  }

  function scene(item) {
    waiting.push(item);
    if (!showing) nextScene();
  }

  const picture = (cls, id) => '<img class="' + cls + '" alt="" src="' + IMG_FULL[id] + '">';
  const escape = t => String(t).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');

  /* Progresso e subida de nível de um campeão fora da mão e do campo (no baralho, no cemitério...):
     a carta aparece no canto, a barra enche e, ao completar, vira a carta de nível 2. */
  function corner(id, name, who, from, to, max) {
    return new Promise(done => {
      const up = LEVEL[id] && to >= max;
      scene({
        kind: 'cornerlv', label: name + (up ? ' subiu de nível' : ' avança'), time: up ? 4200 : 2600, done, fixa: up,
        html: '<span class="cn-card">' + picture('cn-front', id) + (up ? picture('cn-back', LEVEL[id]) : '') + '</span><span class="cn-info"><b>' + escape(name) + (up ? ' NÍVEL 2' : ' NÍVEL 1') + '</b><i class="cn-bar"><u style="--from:' + (from / max) + ';--to:' + Math.min(1, to / max) + '"></u></i><small>' + escape(who) + ' · ' + Math.min(to, max) + '/' + max + '</small></span>',
        sounds: up ? [['level', 1.6]] : [['soul', 0.1]],
        start: el => { if (up) setTimeout(() => el.classList.add('sobe'), 1700); }
      });
    });
  }

  /* Subida de nível: cada herói tem a sua cena. Baldric cai e renasce; Amalia golpeia e ergue a Barreira; Timur chama raios. */
  const rnd = (a, b) => a + Math.random() * (b - a);
  const HERO = {
    baldric: { time: 6400, sounds: [['slash', 0.5], ['death', 0.95], ['soul', 2.4], ['level', 3.5], ['crow', 3.9]], start: heroBaldric },
    amalia: { time: 6600, sounds: [['slash', 0.5], ['quake', 0.55], ['slash', 0.85], ['quake', 0.9], ['slash', 1.2], ['quake', 1.25], ['slash', 1.55], ['barrier', 2], ['barrier', 2.15], ['level', 2.7]], start: heroAmalia },
    marko: { time: 7200, sounds: [['chain', 0.25], ['chain', 1.15], ['quake', 2.1], ['snap', 2.75], ['quake', 3.5], ['snap', 4.05], ['burnbig', 4.1], ['level', 4.5]], start: heroMarko },
    rudiguer: { time: 6600, sounds: [['tick', 0.1], ['rewind', 0.9], ['tick', 2.2], ['rewind', 2.6], ['level', 3.75]], start: heroRudiguer },
    cleiton: { time: 6400, sounds: [['burn', 0.2], ['fireball', 1.1], ['burn', 1.5], ['boom', 2.15], ['level', 3.1]], start: heroCleiton },
    maya: { time: 7400, sounds: [['imperatriz', 0.2], ['kotoArpejo', 0.8], ['shakuhachi', 2.0], ['fio', 2.3], ['kotoQueda', 3.4], ['folhas', 3.7], ['revela', 4.55]], start: heroMaya },
    timur: { time: 6400, sounds: [['thunder', 0.2], ['zap', 0.5], ['zap', 0.9], ['thunder', 1.5], ['level', 2.5], ['zap', 3.2], ['zap', 4], ['crackle', 3.5], ['crackle', 4.6]], start: heroTimur }
  };

  /* ajudantes das cenas: tudo some junto com a cena */
  function toolkit(el) {
    const stage = el.querySelector('.lv-stage'), card = el.querySelector('.lv-card'), fx = el.querySelector('.lv-fx'), title = el.querySelector('.lv-title');
    const live = () => el.isConnected;
    const at = (ms, fn) => setTimeout(() => { if (live()) fn(); }, ms);
    const piece = (cls, css, parent) => { const d = make(cls); Object.assign(d.style, css || {}); (parent || fx).appendChild(d); return d; };
    const go = (d, frames, opt) => d.animate(frames, Object.assign({ fill: 'both', easing: 'ease-out' }, opt));
    const flip = (ms, dur) => at(ms, () => go(card, [{ transform: 'rotateY(0) scale(.9)' }, { transform: 'rotateY(90deg) scale(1.18)', offset: .5 }, { transform: 'rotateY(180deg) scale(1)' }], { duration: dur || 1000, easing: 'cubic-bezier(.45,.05,.25,1)' }));
    const pop = ms => at(ms, () => go(title, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.12)', offset: .7 }, { opacity: 1, transform: 'scale(1)' }], { duration: 600 }));
    const shake = (px, dur) => go(stage, [{ transform: 'translate(0,0)' }, { transform: 'translate(' + rnd(-px, px) + 'px,' + rnd(-px, px) + 'px)' }, { transform: 'translate(' + rnd(-px, px) + 'px,' + rnd(-px, px) + 'px)' }, { transform: 'translate(0,0)' }], { duration: dur || 260 });
    const flash = (color, peak, dur) => { const f = piece('lv-flash', { background: color }, el); go(f, [{ opacity: 0 }, { opacity: peak, offset: .15 }, { opacity: 0 }], { duration: dur || 600 }).onfinish = () => f.remove(); };
    const rect = () => stage.getBoundingClientRect();
    /* brilho na imagem, não na carta: filtro na carta achata o giro 3D e mostra a frente espelhada */
    const tint = (frames, opt) => card.querySelectorAll('img').forEach(i => go(i, frames, Object.assign({ fill: 'none' }, opt)));
    return { stage, card, fx, title, live, at, piece, go, flip, pop, shake, flash, rect, tint };
  }
  function calmEnd(k) { k.card.style.transform = 'rotateY(180deg)'; k.title.style.opacity = 1; }

  const CROW = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M20 11C14 3 6 2 0 5c8 1 12 5 14 9l6 5 6-5c2-4 6-8 14-9-6-3-14-2-20 6z"/></svg>';

  function heroBaldric(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    const COLS = 4, ROWS = 5;
    const shards = id => Array.from({ length: COLS * ROWS }, (_, i) => {
      const c = i % COLS, r = Math.floor(i / COLS);
      const d = k.piece('lv-shard', { left: c * 100 / COLS + '%', top: r * 100 / ROWS + '%', width: 100 / COLS + '%', height: 100 / ROWS + '%',
        backgroundImage: 'url(' + IMG_FULL[id] + ')', backgroundSize: COLS * 100 + '% ' + ROWS * 100 + '%', backgroundPosition: c * 100 / (COLS - 1) + '% ' + r * 100 / (ROWS - 1) + '%' });
      d.hidden = true; d.dataset.c = c; d.dataset.r = r;
      return d;
    });
    const dark = k.piece('bd-dark', {}, el);
    k.go(dark, [{ opacity: 0 }, { opacity: .8, offset: .22 }, { opacity: .8, offset: .62 }, { opacity: 0 }], { duration: 3600, delay: 850, easing: 'linear' });
    /* golpe vermelho */
    k.at(450, () => {
      const sl = k.piece('bd-slash');
      k.go(sl, [{ transform: 'rotate(-34deg) scaleX(0)', opacity: 1 }, { transform: 'rotate(-34deg) scaleX(1)', opacity: 1, offset: .35 }, { transform: 'rotate(-34deg) scaleX(1)', opacity: 0 }], { duration: 480 });
      k.tint([{ filter: 'none' }, { filter: 'brightness(2.4) saturate(0) sepia(1) hue-rotate(-30deg)', offset: .3 }, { filter: 'none' }], { duration: 420, delay: 120 });
      k.shake(7, 300);
    });
    /* a carta cai em pedaços */
    k.at(900, () => {
      k.card.style.visibility = 'hidden';
      shards('baldric').forEach(d => {
        d.hidden = false;
        const c = +d.dataset.c, r = +d.dataset.r;
        k.go(d, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (c - 1.5) * rnd(50, 110) + 'px,' + ((r - 2) * rnd(20, 60) + rnd(120, 300)) + 'px) rotate(' + rnd(-160, 160) + 'deg) scale(' + rnd(.6, 1) + ')', opacity: 0 }],
          { duration: rnd(1100, 1500), easing: 'cubic-bezier(.4,0,.9,.6)' }).onfinish = () => d.remove();
      });
      for (let i = 0; i < 16; i++) {
        const e = k.piece('bd-ember', { left: rnd(15, 85) + '%', top: rnd(35, 80) + '%' });
        k.go(e, [{ transform: 'translate(0,0) scale(1)', opacity: 0 }, { opacity: .9, offset: .2 }, { transform: 'translate(' + rnd(-40, 40) + 'px,' + -rnd(90, 220) + 'px) scale(.2)', opacity: 0 }], { duration: rnd(1200, 2000), delay: rnd(0, 700), easing: 'ease-out' }).onfinish = () => e.remove();
      }
    });
    /* batimento: ele se recusa a cair */
    for (const ms of [2300, 2750]) k.at(ms, () => {
      const h = k.piece('bd-heart');
      k.go(h, [{ transform: 'scale(.5)', opacity: .85 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 700 }).onfinish = () => h.remove();
    });
    /* os pedaços do novo Baldric voltam de longe */
    k.at(2600, () => {
      const back = shards('baldric_up');
      back.forEach((d, i) => {
        d.hidden = false;
        k.go(d, [{ transform: 'translate(' + rnd(-340, 340) + 'px,' + rnd(-380, 300) + 'px) rotate(' + rnd(-200, 200) + 'deg) scale(.35)', opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }],
          { duration: 900, delay: i * 22, easing: 'cubic-bezier(.2,.8,.3,1)' });
      });
      k.at(1000, () => {
        k.flash('radial-gradient(circle,#fff7d0,#ff9a3c88 55%,transparent 75%)', .95, 800);
        k.card.style.visibility = 'visible';
        k.card.style.transform = 'rotateY(180deg)';
        k.tint([{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 900 });
        /* aura negra em volta e corvos saindo dele */
        const aura = k.piece('bd-aura');
        k.go(aura, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1.02)', offset: .25 }, { opacity: .75, transform: 'scale(1)', offset: .7 }, { opacity: .85, transform: 'scale(1.03)' }], { duration: 2700, easing: 'ease-in-out' });
        for (let i = 0; i < 13; i++) {
          const bird = k.piece('bd-crow', { left: rnd(35, 65) + '%', top: rnd(35, 65) + '%' });
          bird.innerHTML = CROW;
          const dx = rnd(-380, 380), dy = -rnd(150, 430), tilt = Math.atan2(dx, -dy) * 180 / Math.PI;
          const wing = bird.firstChild;
          k.go(wing, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.35)' }], { duration: rnd(130, 190), iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
          k.go(bird, [{ transform: 'translate(-50%,-50%) rotate(' + tilt + 'deg) scale(.5)', opacity: 0 }, { opacity: 1, offset: .1 }, { transform: 'translate(calc(-50% + ' + dx * .5 + 'px),calc(-50% + ' + dy * .45 + 'px)) rotate(' + tilt + 'deg) scale(1)', offset: .55 }, { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) rotate(' + tilt + 'deg) scale(1.5)', opacity: 0 }], { duration: rnd(1500, 2300), delay: i * 110 + rnd(0, 200), easing: 'ease-in' }).onfinish = () => bird.remove();
        }
        back.forEach(d => d.remove());
        k.shake(9, 360);
        for (let i = 0; i < 30; i++) {
          const petal = k.piece('bd-petal', { left: rnd(-10, 100) + '%', top: rnd(60, 110) + '%', '--r': rnd(-40, 40) + 'deg' });
          k.go(petal, [{ transform: 'translate(0,0) rotate(0)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translate(' + rnd(-70, 70) + 'px,' + -rnd(260, 520) + 'px) rotate(' + rnd(-260, 260) + 'deg)', opacity: 0 }], { duration: rnd(1800, 2800), delay: rnd(0, 900), easing: 'ease-out' }).onfinish = () => petal.remove();
        }
      });
    });
    k.pop(3700);
  }

  /* Rüdiguer: um relógio rúnico surge atrás da carta e gira para trás; a neve sobe em vez de cair, ecos da carta
     voltam pelo caminho e, no auge, o tempo "estala" e ele volta como o Guardião do Tempo */
  const CLOCK = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96" class="rg-aro"/><circle cx="100" cy="100" r="80" class="rg-aro fino"/>' +
    Array.from({ length: 12 }, (_, i) => '<path class="rg-marca" d="M100 8 L104 22 L100 26 L96 22Z" transform="rotate(' + i * 30 + ' 100 100)"/>').join('') +
    Array.from({ length: 60 }, (_, i) => i % 5 ? '<rect class="rg-min" x="99.4" y="21" width="1.2" height="5" transform="rotate(' + i * 6 + ' 100 100)"/>' : '').join('') +
    '<g class="rg-hora"><path d="M97 100 L100 52 L103 100Z"/></g><g class="rg-minuto"><path d="M98.5 100 L100 30 L101.5 100Z"/></g><circle cx="100" cy="100" r="6" class="rg-eixo"/></svg>';
  /* ---------- Maya Lazaya: fios dourados da percepção ----------
     fio(a, b): curva dourada entre dois pontos, desenhada do início ao fim; .rompe() a parte ao meio. */
  const NS = 'http://www.w3.org/2000/svg';
  function fio(a, b, opt) {
    opt = opt || {};
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'fx-fio'); svg.setAttribute('width', root.innerWidth); svg.setAttribute('height', root.innerHeight);
    const arc = opt.arc == null ? -60 : opt.arc, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + arc;
    path.setAttribute('d', 'M' + a.x + ' ' + a.y + ' Q' + mx + ' ' + my + ' ' + b.x + ' ' + b.y);
    svg.appendChild(path);
    put(svg, null, opt.life || 1600);
    const len = Math.max(1, path.getTotalLength ? path.getTotalLength() : Math.hypot(b.x - a.x, b.y - a.y));
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    path.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: opt.ms || 420, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' });
    return {
      svg, path,
      some: ms => svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms || 400, fill: 'forwards' }),
      /* rompe: o fio se divide em duas metades que caem e somem */
      rompe: () => {
        play('fiorompe');
        const meio = { x: (a.x + 2 * mx + b.x) / 4, y: (a.y + 2 * my + b.y) / 4 };
        puff(meio, SPARK.luz, 8, 30, 'down', 4);
        path.style.strokeDasharray = (len / 2 - 6) + ' 12';
        svg.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(14px)' }], { duration: 520, easing: 'ease-in', fill: 'forwards' });
      }
    };
  }
  const OURO_MAYA = ['#fff6d8', '#f0c766', '#c8902a'];
  /* fio vivo: redesenhado a cada quadro entre dois pontos que se movem (de()/ate() devolvem {x,y}).
     Ele se estende da origem até o alvo e acompanha o alvo enquanto voa; .alvo(fn) troca o ponto de chegada;
     .rompe() parte o fio onde ele está: as duas metades continuam presas às pontas e as pontas soltas caem e balançam. */
  function fioVivo(de, ate, opt) {
    opt = opt || {};
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'fx-fio'); svg.setAttribute('width', root.innerWidth); svg.setAttribute('height', root.innerHeight);
    svg.appendChild(path);
    put(svg, null, opt.life || 9000);
    const arc = opt.arc == null ? -50 : opt.arc, t0 = performance.now(), cresce = opt.ms || 300;
    let on = true, quebra = null, ultimo = null;
    const ctrl = (a, b, k) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + arc * k });
    const f = n => n.toFixed(1);
    function quadro(now) {
      if (!on || !svg.isConnected) return;
      const a = de(), b = ate();
      if (a && b) {
        if (!quebra) {
          const k = Math.min(1, (now - t0) / cresce), e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
          const p = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }, c = ctrl(a, p, 1);
          path.setAttribute('d', 'M' + f(a.x) + ' ' + f(a.y) + ' Q' + f(c.x) + ' ' + f(c.y) + ' ' + f(p.x) + ' ' + f(p.y));
          ultimo = { a, b, c: ctrl(a, b, 1) };
        } else {
          const dt = Math.min(0.05, (now - quebra.t) / 1000); quebra.t = now;
          for (const q of quebra.pontas) { q.vy += 900 * dt; q.vx *= 0.97; q.x += q.vx * dt; q.y += q.vy * dt; }
          const [p1, p2] = quebra.pontas, c1 = { x: (a.x + p1.x) / 2, y: Math.max(a.y, p1.y) + 18 }, c2 = { x: (b.x + p2.x) / 2, y: Math.max(b.y, p2.y) + 18 };
          path.setAttribute('d', 'M' + f(a.x) + ' ' + f(a.y) + ' Q' + f(c1.x) + ' ' + f(c1.y) + ' ' + f(p1.x) + ' ' + f(p1.y) + ' M' + f(b.x) + ' ' + f(b.y) + ' Q' + f(c2.x) + ' ' + f(c2.y) + ' ' + f(p2.x) + ' ' + f(p2.y));
        }
      }
      root.requestAnimationFrame(quadro);
    }
    root.requestAnimationFrame(quadro);
    const para = ms => setTimeout(() => { on = false; svg.remove(); }, ms);
    return {
      alvo: fn => { ate = fn; },
      some: ms => { svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms || 400, fill: 'forwards' }); para(ms || 400); },
      rompe: () => {
        if (!ultimo || quebra) return;
        play('fiorompe');
        const { a, b, c } = ultimo, meio = { x: (a.x + 2 * c.x + b.x) / 4, y: (a.y + 2 * c.y + b.y) / 4 };
        puff(meio, SPARK.luz, 10, 34, 'down', 4);
        quebra = { t: performance.now(), pontas: [{ x: meio.x - 4, y: meio.y, vx: -120, vy: -140 }, { x: meio.x + 4, y: meio.y, vx: 120, vy: -140 }] };
        svg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
        para(900);
      }
    };
  }
  /* carta (verso ou face) que voa de um ponto a outro; pos() dá o centro dela a cada momento, para o fio seguir */
  function cartaVoa(a, b, w, opt) {
    opt = opt || {};
    const h = w * 1.4, c = make('fx-my-voo');
    c.style.backgroundImage = 'url(' + (opt.img || IMG_BACK) + ')';
    put(c, { left: a.x - w / 2, top: a.y - h / 2, width: w, height: h }, (opt.ms || 560) + 1500);
    const dx = b.x - a.x, dy = b.y - a.y, rot = opt.rot || 0;
    const fr = [{ transform: 'translate(0,0) rotate(0) scale(' + (opt.s0 || 1) + ')', opacity: opt.o0 == null ? 1 : opt.o0 },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 + (opt.salto || -30)) + 'px) rotate(' + rot * 0.6 + 'deg) scale(' + ((opt.s0 || 1) + (opt.s1 || 1)) / 2 * 1.08 + ')', opacity: 1, offset: 0.5 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg) scale(' + (opt.s1 || 1) + ')', opacity: opt.o1 == null ? 1 : opt.o1 }];
    const anim = c.animate(fr, { duration: opt.ms || 560, easing: opt.ease || 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    const pos = () => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    return { el: c, pos, done: anim.finished.catch(() => {}), some: ms => c.animate([{ opacity: 1 }, { opacity: 0, transform: getComputedStyle(c).transform + ' scale(.8)' }], { duration: ms || 200, fill: 'forwards' }) };
  }
  /* o baralho embaralha no canto: as cartas se dividem em dois montes, trocam de lado e se juntam (duas vezes) */
  async function embaralhaCanto(pile) {
    if (!pile) return;
    const r = pile.getBoundingClientRect(), w = r.width;
    play('shuffle');
    pile.animate([{ opacity: 1 }, { opacity: 0.35, offset: 0.1 }, { opacity: 0.35, offset: 0.9 }, { opacity: 1 }], { duration: 1150 });
    for (let i = 0; i < 8; i++) {
      const c = make('fx-my-voo'), lado = i % 2 ? 1 : -1, y = -i * 1.3;
      c.style.backgroundImage = 'url(' + IMG_BACK + ')';
      put(c, { left: r.left, top: r.top, width: r.width, height: r.height }, 1300);
      c.animate([
        { transform: 'translate(0,' + y + 'px)' },
        { transform: 'translate(' + lado * w * 0.55 + 'px,' + y + 'px) rotate(' + lado * 9 + 'deg)', offset: 0.22 },
        { transform: 'translate(' + -lado * w * 0.1 + 'px,' + (y - 3) + 'px) rotate(0)', offset: 0.45 },
        { transform: 'translate(' + -lado * w * 0.5 + 'px,' + y + 'px) rotate(' + -lado * 8 + 'deg)', offset: 0.68 },
        { transform: 'translate(0,' + y + 'px) rotate(0)' }], { duration: 1100, delay: i * 18, easing: 'ease-in-out', fill: 'both' });
    }
    await pause(1150);
  }
  const FOLHA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1C15 5 17 11 10 19 3 11 5 5 10 1zM10 3v15"/></svg>';
  /* evolução: o tabuleiro escurece, folhas e partículas douradas giram em volta dela, 10 cartas (as 10 compras) orbitam
     ligadas por fios; os fios se fecham na carta, as folhas viram de outono e a Imperatriz se revela. Melancolia, não força. */
  function heroMaya(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    el.style.animationDuration = '7.2s';
    const escuro = k.piece('my-escuro', {}, el);
    k.go(escuro, [{ opacity: 0 }, { opacity: .82, offset: .15 }, { opacity: .82, offset: .85 }, { opacity: 0 }], { duration: 6800, easing: 'linear' });
    /* folhas e partículas girando em volta da carta */
    const giro = k.piece('my-giro', {}, k.stage);
    for (let i = 0; i < 16; i++) {
      const f = make('my-folha', FOLHA), a = i / 16 * 360, r = 34 + (i % 3) * 7;
      f.style.setProperty('--a', a + 'deg'); f.style.setProperty('--r', r + '%'); f.style.animationDelay = -(i * .37) + 's';
      giro.appendChild(f);
    }
    for (let i = 0; i < 18; i++) { const d = make('my-brilho'); d.style.setProperty('--a', (i * 20) + 'deg'); d.style.setProperty('--r', (40 + (i % 4) * 6) + '%'); giro.appendChild(d); }
    k.go(giro, [{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: 'translate(-50%,-50%) rotate(300deg)', opacity: 1, offset: .9 }, { transform: 'translate(-50%,-50%) rotate(340deg)', opacity: 0 }], { duration: 6800, easing: 'cubic-bezier(.35,.1,.35,1)' });
    /* 10 cartas em órbita, surgindo uma a uma, ligadas pelos fios (um decágono dourado que se desenha) */
    const orbita = k.piece('my-orbita', {}, k.stage);
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-100 -100 200 200'); svg.setAttribute('class', 'my-fios');
    const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i / 10 * Math.PI * 2; return [Math.cos(a) * 92, Math.sin(a) * 92]; });
    const poly = document.createElementNS(NS, 'polygon'); poly.setAttribute('points', pts.map(p => p.join(',')).join(' ')); svg.appendChild(poly);
    pts.forEach(([x, y]) => { const l = document.createElementNS(NS, 'line'); l.setAttribute('x1', 0); l.setAttribute('y1', 0); l.setAttribute('x2', x); l.setAttribute('y2', y); svg.appendChild(l); });
    orbita.appendChild(svg);
    const cartas = pts.map(([x, y], i) => {
      const c = make('my-carta'); c.style.backgroundImage = 'url(' + IMG_BACK + ')';
      c.style.left = (50 + x / 2) + '%'; c.style.top = (50 + y / 2) + '%'; orbita.appendChild(c);
      k.go(c, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.3) rotate(-30deg)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(0)' }], { duration: 420, delay: 700 + i * 200, easing: 'cubic-bezier(.2,1.3,.4,1)' });
      return c;
    });
    k.go(poly, [{ strokeDashoffset: 1200 }, { strokeDashoffset: 0 }], { duration: 2200, delay: 900, easing: 'ease-in-out' });
    k.go(orbita, [{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(-140deg)' }], { duration: 4300, easing: 'ease-in-out' });
    /* os fios se fecham na carta: as cartas são puxadas para o centro e somem num brilho */
    k.at(3500, () => {
      cartas.forEach((c, i) => k.go(c, [{ opacity: 1 }, { left: '50%', top: '50%', opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' }], { duration: 700, delay: i * 30, easing: 'ease-in', fill: 'forwards' }));
      k.go(svg, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.15)' }], { duration: 800, easing: 'ease-in', fill: 'forwards' });
    });
    /* outono: as folhas mudam de cor e uma rajada de folhas atravessa a carta; quando ela passa, a carta já é a Imperatriz */
    k.at(3700, () => {
      giro.classList.add('outono');
      const rajada = k.piece('my-rajada', {}, k.stage), W = rajada.getBoundingClientRect().width;
      for (let i = 0; i < 110; i++) {
        const f = make('my-folha-voa', FOLHA), y = rnd(-12, 112), sz = rnd(18, 40);
        f.style.cssText = 'top:' + y + '%;width:' + sz + 'px;height:' + sz + 'px';
        if (i % 3 === 0) f.classList.add('verm'); else if (i % 3 === 1) f.classList.add('ouro');
        rajada.appendChild(f);
        const dy = rnd(-70, 70), d = rnd(1000, 1300), del = rnd(0, 480);
        k.go(f, [{ transform: 'translate(0,0) rotate(0)', opacity: 0 }, { opacity: 1, offset: .1 },
          { transform: 'translate(' + W * 0.5 + 'px,' + dy * 0.5 + 'px) rotate(' + rnd(200, 420) + 'deg)', opacity: 1, offset: .5 },
          { transform: 'translate(' + W + 'px,' + dy + 'px) rotate(' + rnd(500, 900) + 'deg)', opacity: 0 }], { duration: d, delay: del, easing: 'linear' });
      }
    });
    k.at(4100, () => k.tint([{ filter: 'none' }, { filter: 'brightness(.45) blur(2px)', offset: .5 }, { filter: 'brightness(.45) blur(2px)', offset: .75 }, { filter: 'none' }], { duration: 650 }));
    /* no auge da rajada a carta já mostra a Imperatriz (sem girar): as folhas a escondem e, ao passarem, ela está lá */
    k.at(4400, () => { k.card.style.transition = 'none'; k.card.style.transform = 'rotateY(180deg)'; k.card.getAnimations().forEach(a => a.cancel()); });
    k.at(4550, () => {
      k.flash('radial-gradient(circle,#fff6d8cc,#f0c76655 40%,transparent 72%)', .6, 900);
      k.go(k.card, [{ transform: 'rotateY(180deg) scale(.94)' }, { transform: 'rotateY(180deg) scale(1.06)', offset: .45 }, { transform: 'rotateY(180deg) scale(1)' }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' });
      k.tint([{ filter: 'brightness(1.3) sepia(.2)' }, { filter: 'none' }], { duration: 1400 });
    });
    k.pop(4900);
  }

  function heroRudiguer(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    el.style.animationDuration = '6.6s';
    const clock = k.piece('rg-relogio', {}, k.stage);
    clock.innerHTML = CLOCK;
    const hora = clock.querySelector('.rg-hora'), minuto = clock.querySelector('.rg-minuto');
    k.go(clock, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.6) rotate(20deg)' }, { opacity: .95, transform: 'translate(-50%,-50%) scale(1) rotate(0)' }], { duration: 800, easing: 'cubic-bezier(.2,.8,.3,1)' });
    /* os ponteiros giram para trás, cada vez mais rápido, e param de repente */
    k.go(minuto, [{ transform: 'rotate(0)' }, { transform: 'rotate(-360deg)', offset: .3 }, { transform: 'rotate(-1440deg)', offset: .8 }, { transform: 'rotate(-2520deg)' }], { duration: 3000, delay: 500, easing: 'ease-in' });
    k.go(hora, [{ transform: 'rotate(0)' }, { transform: 'rotate(-210deg)' }], { duration: 3000, delay: 500, easing: 'ease-in' });
    k.go(clock.querySelector('svg'), [{ transform: 'rotate(0)' }, { transform: 'rotate(-40deg)' }], { duration: 3000, delay: 500, easing: 'ease-in' });
    /* a carta perde a cor como um retrato antigo */
    k.tint([{ filter: 'none' }, { filter: 'sepia(.85) saturate(.6) brightness(1.05)', offset: .25 }, { filter: 'sepia(.85) saturate(.6) brightness(1.05)', offset: .85 }, { filter: 'none' }], { duration: 3300, delay: 400 });
    /* neve subindo: o tempo correndo ao contrário */
    for (let i = 0; i < 34; i++) {
      const f = k.piece('rg-neve', { left: rnd(-25, 125) + '%', top: rnd(-20, 40) + '%', '--s': rnd(3, 7) + 'px' });
      k.go(f, [{ transform: 'translate(0,0)', opacity: 0 }, { opacity: .9, offset: .15 }, { opacity: .9, offset: .8 }, { transform: 'translate(' + rnd(-30, 30) + 'px,' + rnd(220, 420) + 'px)', opacity: 0 }], { duration: rnd(1500, 2600), delay: rnd(300, 2800), easing: 'ease-in', direction: 'reverse' }).onfinish = () => f.remove();
    }
    /* ecos da carta voltando pelo caminho (rastro de imagens que encolhem até ela) */
    const echo = (ms, dx, dy, rot) => k.at(ms, () => {
      const e = k.piece('rg-eco', { backgroundImage: 'url(' + IMG_FULL.rudiguer + ')' });
      k.go(e, [{ transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + rot + 'deg) scale(1.08)', opacity: 0 }, { opacity: .5, offset: .3 }, { transform: 'none', opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.3,.6,.4,1)' }).onfinish = () => e.remove();
    });
    for (let i = 0; i < 9; i++) echo(1000 + i * 230, rnd(-160, 160), rnd(-90, 90), rnd(-14, 14));
    /* ondas do tempo se fechando em direção à carta */
    for (let i = 0; i < 4; i++) k.at(1200 + i * 520, () => {
      const r = k.piece('rg-onda');
      k.go(r, [{ transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }, { opacity: .8, offset: .4 }, { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }], { duration: 900, easing: 'ease-in' }).onfinish = () => r.remove();
    });
    /* o tempo estala: o relógio se parte, flash azul-gelo e a carta vira */
    k.at(3500, () => {
      k.go(clock, [{ opacity: .95, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.8)' }], { duration: 700, easing: 'ease-out' });
      k.flash('radial-gradient(circle,#ffffff,#bfe4ff99 45%,transparent 75%)', 1, 800);
      k.shake(8, 320);
      for (let i = 0; i < 20; i++) {
        const sp = k.piece('rg-faisca', { left: '50%', top: '50%' }), a = rnd(0, Math.PI * 2), d = rnd(90, 260);
        k.go(sp, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + Math.sin(a) * d + 'px)) scale(.2)', opacity: 0 }], { duration: rnd(600, 1000), easing: 'ease-out' }).onfinish = () => sp.remove();
      }
    });
    k.flip(3450, 900);
    /* aura do Guardião: anel rúnico calmo girando devagar atrás dele */
    k.at(4000, () => {
      const halo = k.piece('rg-halo', {}, k.stage);
      halo.innerHTML = CLOCK;
      k.go(halo, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }, { opacity: .5, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 900 });
      k.go(halo.querySelector('svg'), [{ transform: 'rotate(0)' }, { transform: 'rotate(30deg)' }], { duration: 2600, easing: 'linear' });
    });
    k.pop(3950);
  }

  /* Cleiton: o calor cresce dentro da carta, ela treme, e tudo explode numa bola de fogo; ele sai das chamas no nível 2 */
  function heroCleiton(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    el.style.animationDuration = '6.4s';
    const core = k.piece('cl-nucleo', {}, k.stage);
    k.go(core, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' }, { opacity: .9, transform: 'translate(-50%,-50%) scale(1)', offset: .85 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.25)' }], { duration: 1900, delay: 200, easing: 'ease-in' });
    k.tint([{ filter: 'none' }, { filter: 'brightness(1.3) saturate(1.4) sepia(.3) hue-rotate(-15deg)', offset: .8 }, { filter: 'brightness(2.6) saturate(.4)' }], { duration: 2000, delay: 150 });
    /* brasas subindo e tremor crescente */
    for (let i = 0; i < 24; i++) {
      const b = k.piece('mk-brasa', { left: rnd(0, 100) + '%', top: rnd(60, 105) + '%' });
      k.go(b, [{ transform: 'translateY(0) scale(1)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(' + -rnd(80, 200) + 'px) translateX(' + rnd(-25, 25) + 'px) scale(.3)', opacity: 0 }], { duration: rnd(900, 1500), delay: rnd(0, 1600), easing: 'ease-out' }).onfinish = () => b.remove();
    }
    for (let i = 0; i < 12; i++) k.at(900 + i * 100, () => k.shake(2 + i * .7, 100));
    /* um anel de chamas é sugado para dentro antes de explodir */
    k.at(1400, () => {
      const r = k.piece('cl-anel');
      k.go(r, [{ transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 }, { opacity: .9, offset: .5 }, { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }], { duration: 700, easing: 'ease-in' }).onfinish = () => r.remove();
    });
    /* a explosão */
    k.at(2150, () => {
      core.getAnimations().forEach(x => x.cancel()); core.remove();
      const ball = k.piece('cl-bola', {}, el);
      k.go(ball, [{ transform: 'translate(-50%,-50%) scale(.1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => ball.remove();
      const wave = k.piece('cl-onda', {}, el);
      k.go(wave, [{ transform: 'translate(-50%,-50%) scale(.1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(4)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).onfinish = () => wave.remove();
      k.flash('radial-gradient(circle,#fff6d0,#ff8a1fcc 35%,#c4150a66 60%,transparent 80%)', 1, 1000);
      k.shake(16, 500);
      for (let i = 0; i < 40; i++) {
        const f = k.piece('cl-chama', { left: '50%', top: '50%', '--s': rnd(10, 26) + 'px' }, el), a = rnd(0, Math.PI * 2), d = rnd(120, Math.max(innerWidth, innerHeight) * .55);
        k.go(f, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + Math.sin(a) * d + 'px)) scale(.15)', opacity: 0 }], { duration: rnd(700, 1300), easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => f.remove();
      }
      for (let i = 0; i < 14; i++) {
        const sm = k.piece('cl-fumaca', { left: rnd(20, 80) + '%', top: rnd(30, 80) + '%' });
        k.go(sm, [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { opacity: .55, offset: .2 }, { transform: 'translate(calc(-50% + ' + rnd(-80, 80) + 'px),calc(-50% - ' + rnd(80, 200) + 'px)) scale(1.8)', opacity: 0 }], { duration: rnd(1600, 2400), delay: rnd(100, 500) }).onfinish = () => sm.remove();
      }
    });
    k.flip(2200, 800);
    /* ele sai das chamas: labaredas na base da carta */
    k.at(2900, () => {
      const fogo = k.piece('cl-labareda');
      k.go(fogo, [{ opacity: 0, transform: 'scaleY(.3)' }, { opacity: 1, transform: 'scaleY(1)', offset: .3 }, { opacity: .8, transform: 'scaleY(.9)', offset: .7 }, { opacity: 0, transform: 'scaleY(.5)' }], { duration: 2600 });
    });
    k.pop(3200);
  }

  /* Marko: duas correntes vêm enrolando a carta, ele força, quebra uma e depois a outra e sobe em chamas */
  function heroMarko(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    el.style.animationDuration = '7.2s';
    const NS = 'http://www.w3.org/2000/svg';
    /* cada corrente dá duas voltas: as passadas da frente aparecem; a volta por trás fica escondida pela carta.
       Uma corrente por <svg>: o recorte (clip-path) e a opacidade animam no elemento HTML, sem máscara */
    const PASSES = [[[-26, 16, 126, 52], [-26, 78, 126, 114]], [[126, 28, -26, 64], [126, 90, -26, 126]]];
    const node = (name, attrs, parent) => { const n = document.createElementNS(NS, name); for (const a in attrs) n.setAttribute(a, attrs[a]); parent.appendChild(n); return n; };
    const chains = PASSES.map((passes, i) => {
      const svg = node('svg', { class: 'mk-chains ' + (i ? 'da-direita' : 'da-esquerda'), viewBox: '0 0 100 140', preserveAspectRatio: 'none' }, k.fx);
      const d = passes.map(p => 'M' + p[0] + ' ' + p[1] + ' L' + p[2] + ' ' + p[3]).join(' ');
      node('path', { d, class: 'mk-elo-sombra' }, svg);
      node('path', { d, class: 'mk-elo-a' }, svg);
      node('path', { d, class: 'mk-elo-b' }, svg);
      return { g: svg, passes, from: i ? 'inset(-30% -30% -30% 100%)' : 'inset(-30% 100% -30% -30%)' };
    });
    const glow = k.piece('mk-furia');
    /* a corrente chega enrolando: o desenho corre de uma ponta à outra, e ela aperta a carta */
    const wrap = (c, ms) => k.at(ms, () => {
      k.go(c.g, [{ clipPath: c.from, opacity: 1 }, { clipPath: 'inset(-30% -30% -30% -30%)', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.45,.05,.3,1)' });
      k.at(760, () => { k.shake(4, 200); k.go(c.g, [{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 260, fill: 'none', composite: 'add' }); });
    });
    wrap(chains[0], 250); wrap(chains[1], 1150);
    /* ele força as correntes: brasa por trás da carta e tremor crescente */
    const strain = (ms, px, n) => { for (let i = 0; i < n; i++) k.at(ms + i * 110, () => k.shake(px + i * .6, 110)); };
    k.at(2050, () => k.go(glow, [{ opacity: 0 }, { opacity: .55, offset: .5 }, { opacity: .3 }], { duration: 700 }));
    strain(2100, 3, 6);
    /* a corrente quebra: os elos se soltam e voam, com faíscas */
    const pt = (x, y) => ({ left: x + '%', top: (y / 140 * 100) + '%' });
    const snap = (c, big) => {
      c.g.getAnimations().forEach(x => x.cancel()); c.g.style.opacity = 0;
      c.passes.forEach(p => {
        for (let j = 0; j <= 7; j++) {
          const t = j / 7, x = p[0] + (p[2] - p[0]) * t, y = p[1] + (p[3] - p[1]) * t;
          const elo = k.piece('mk-elo', Object.assign({ '--r': rnd(0, 180) + 'deg' }, pt(x, y)));
          const dx = (x - 50) * rnd(2.2, 4) + rnd(-40, 40), dy = rnd(-120, -30);
          k.go(elo, [{ transform: 'translate(-50%,-50%) rotate(var(--r))', opacity: 1 },
            { transform: 'translate(calc(-50% + ' + dx * .6 + 'px),calc(-50% + ' + dy + 'px)) rotate(' + rnd(-360, 360) + 'deg)', opacity: 1, offset: .45 },
            { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + (dy + rnd(220, 320)) + 'px)) rotate(' + rnd(-720, 720) + 'deg)', opacity: 0 }],
          { duration: rnd(900, 1300), easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => elo.remove();
        }
      });
      for (let i = 0; i < (big ? 22 : 12); i++) {
        const sp = k.piece('mk-faisca', pt(rnd(10, 90), rnd(20, 120))), a = rnd(0, Math.PI * 2), d = rnd(40, big ? 200 : 120);
        k.go(sp, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * d + 'px),calc(-50% + ' + Math.sin(a) * d + 'px)) scale(.2)', opacity: 0 }], { duration: rnd(400, 800) }).onfinish = () => sp.remove();
      }
      k.shake(big ? 12 : 9, big ? 420 : 320);
      k.flash('radial-gradient(circle,#ffd7a8cc,#ff6a2a55 45%,transparent 72%)', big ? 1 : .75, big ? 700 : 450);
    };
    k.at(2750, () => snap(chains[0]));
    strain(3200, 4, 7);
    k.at(3300, () => k.go(glow, [{ opacity: .3 }, { opacity: .85 }], { duration: 700 }));
    k.at(4050, () => {
      snap(chains[1], true);
      k.go(glow, [{ opacity: .85 }, { opacity: 1, transform: 'scale(1.25)', offset: .3 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 1400 });
      for (let i = 0; i < 26; i++) {
        const b = k.piece('mk-brasa', { left: rnd(-10, 110) + '%', top: rnd(70, 110) + '%' });
        k.go(b, [{ transform: 'translateY(0) scale(1)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: 'translateY(' + -rnd(120, 280) + 'px) translateX(' + rnd(-30, 30) + 'px) scale(.3)', opacity: 0 }],
          { duration: rnd(1300, 2200), delay: rnd(0, 900), easing: 'ease-out' }).onfinish = () => b.remove();
      }
    });
    k.flip(4250, 1000);
    k.at(4700, () => k.flash('radial-gradient(circle,#fff,#ff9a4a66 50%,transparent 75%)', .9, 700));
    k.pop(4800);
  }

  function heroAmalia(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    const slash = ms => k.at(ms, () => {
      const ang = rnd(-70, 70), x = rnd(5, 95), y = rnd(15, 85);
      const sl = k.piece('am-slash', { left: x + '%', top: y + '%', '--a': ang + 'deg' });
      k.go(sl, [{ transform: 'translate(-50%,-50%) rotate(' + ang + 'deg) scaleX(0)', opacity: 1 }, { transform: 'translate(-50%,-50%) rotate(' + ang + 'deg) scaleX(1)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) rotate(' + ang + 'deg) scaleX(1)', opacity: 0 }], { duration: 420 }).onfinish = () => sl.remove();
      const ring = k.piece('am-ring', { left: x + '%', top: y + '%' });
      k.go(ring, [{ transform: 'translate(-50%,-50%) scale(.1)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 700 }).onfinish = () => ring.remove();
      for (let i = 0; i < 7; i++) {
        const rock = k.piece('am-rock', { left: x + '%', top: y + '%', '--s': rnd(7, 16) + 'px' });
        const a = rnd(0, Math.PI * 2), d = rnd(60, 190);
        k.go(rock, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d * .6 + 70) + 'px) rotate(' + rnd(-300, 300) + 'deg)', opacity: 0 }], { duration: rnd(700, 1100), easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => rock.remove();
      }
      k.shake(8, 240);
      k.go(k.card, [{ transform: 'scale(1)' }, { transform: 'scale(1.07) rotate(' + rnd(-3, 3) + 'deg)', offset: .35 }, { transform: 'scale(1)' }], { duration: 320 });
      k.flash('radial-gradient(circle at ' + x + '% ' + y + '%,#ffd9d980,transparent 60%)', .8, 420);
    });
    [500, 820, 1130, 1420, 1680].forEach(slash);
    /* a Barreira aparece em volta */
    k.at(1950, () => {
      const dome = k.piece('am-barrier');
      k.go(dome, [{ transform: 'scale(.25)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 800, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      const wave = k.piece('am-ring big');
      k.go(wave, [{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(3.2)', opacity: 0 }], { duration: 900 }).onfinish = () => wave.remove();
      k.flash('radial-gradient(circle,#fff6c8aa,transparent 65%)', .9, 700);
      for (let i = 0; i < 18; i++) {
        const sp = k.piece('am-spark', { left: rnd(-8, 108) + '%', top: rnd(-6, 106) + '%' });
        k.go(sp, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .4 }, { transform: 'scale(0) translateY(-20px)', opacity: 0 }], { duration: rnd(900, 1500), delay: rnd(0, 800), iterations: 3 });
      }
    });
    k.flip(2600, 1000);
    k.at(3000, () => { k.flash('radial-gradient(circle,#fff,#ffcf7a66 50%,transparent 75%)', .9, 700); k.shake(6, 300); });
    k.pop(3200);
  }

  function heroTimur(el) {
    const k = toolkit(el);
    if (calm()) return calmEnd(k);
    const NS = 'http://www.w3.org/2000/svg';
    const sky = document.createElementNS(NS, 'svg');
    sky.setAttribute('class', 'tm-sky');
    sky.setAttribute('viewBox', '0 0 ' + root.innerWidth + ' ' + root.innerHeight);
    el.appendChild(sky);
    const storm = k.piece('tm-storm', {}, el);
    k.go(storm, [{ opacity: .25 }, { opacity: .55, offset: .5 }, { opacity: .25 }], { duration: 1700, iterations: 4, easing: 'ease-in-out' });
    const jag = (a, b, heavy) => {
      const n = Math.round(rnd(7, 12)), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const pts = [[a.x, a.y]];
      for (let i = 1; i < n; i++) { const off = rnd(-1, 1) * len * .07; pts.push([a.x + dx * i / n + nx * off, a.y + dy * i / n + ny * off]); }
      pts.push([b.x, b.y]);
      return pts;
    };
    const bolt = (a, b, heavy) => {
      const g = document.createElementNS(NS, 'g'), pts = jag(a, b, heavy);
      const d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
      const mk = (cls, w) => { const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('class', cls); path.setAttribute('stroke-width', w); g.appendChild(path); };
      mk('tm-glow', heavy ? 14 : 8); mk('tm-core', heavy ? 4 : 2.2);
      if (heavy || Math.random() < .5) {
        const s = pts[Math.floor(pts.length / 2)], e = { x: s[0] + rnd(-90, 90), y: s[1] + rnd(20, 110) };
        const br = jag({ x: s[0], y: s[1] }, e), bd = 'M' + br.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
        const path = document.createElementNS(NS, 'path'); path.setAttribute('d', bd); path.setAttribute('class', 'tm-core'); path.setAttribute('stroke-width', 1.6); g.appendChild(path);
      }
      sky.appendChild(g);
      const f = g.animate([{ opacity: 1 }, { opacity: .2, offset: .25 }, { opacity: 1, offset: .4 }, { opacity: 0 }], { duration: heavy ? 420 : 260 });
      f.onfinish = () => g.remove();
      const spark = k.piece('tm-spark', { left: b.x + 'px', top: b.y + 'px' }, el);
      k.go(spark, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 380 }).onfinish = () => spark.remove();
    };
    const around = () => {
      const r = k.rect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const a = rnd(0, Math.PI * 2), m = rnd(.62, 1.05);
      return { x: cx + Math.cos(a) * r.width * m, y: cy + Math.sin(a) * r.height * m * .72 };
    };
    /* raios que saltam em volta da carta, de ponto em ponto */
    const chain = () => {
      let prev = { x: rnd(0, root.innerWidth), y: -10 };
      const hops = Math.round(rnd(3, 5));
      for (let i = 0; i < hops; i++) {
        const next = around(), from = prev;
        k.at(i * 70, () => bolt(from, next, false));
        prev = next;
      }
      k.shake(4, 200);
    };
    [250, 650, 1000, 1300].forEach(ms => k.at(ms, chain));
    /* o grande raio acerta a carta */
    k.at(1550, () => {
      const r = k.rect(), top = { x: r.left + r.width * .55, y: -10 };
      bolt(top, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, true);
      k.flash('#e8f6ff', 1, 700);
      k.shake(12, 420);
      k.tint([{ filter: 'none' }, { filter: 'brightness(2.6) saturate(.4)', offset: .2 }, { filter: 'none' }], { duration: 700 });
    });
    k.flip(1750, 1000);
    k.at(2300, () => k.card.parentNode.classList.add('tm-aura'));
    for (let ms = 2600; ms < 5600; ms += 380) k.at(ms, chain);
    k.pop(2800);
  }

  function levelUp(id, playerName, cards, done) {
    const hero = HERO[id];
    const stage = '<span class="lv-stage"><span class="lv-card">' + picture('lv-front', id) + picture('lv-back', LEVEL[id]) + '</span>' + (hero ? '<span class="lv-fx"></span>' : '') + '</span>';
    scene({
      done, fixa: true,
      kind: 'levelup' + (hero ? ' hero hero-' + id : ''), sound: hero ? '' : 'level', sounds: hero && hero.sounds, start: hero && hero.start,
      time: hero ? hero.time : 4200, label: cards[id].short + ' subiu de nível',
      html: '<span class="lv-title">Subiu de nível!</span>' + stage + '<span class="lv-who">' + escape(cards[id].short + ' de ' + playerName) + '</span>'
    });
  }

  function fuse(playerName) {
    scene({
      kind: 'fusion', fixa: true, sounds: [['zap', 0.6], ['hit', 1.1], ['zap', 1.8], ['hit', 2.4], ['quake', 3.3], ['fusion', 2.4]], time: 6600, label: 'Isabel e Amanda se uniram',
      start: fusionStart,
      html: '<span class="lv-title fu-title">Unidas!</span><span class="fu-stage">' + picture('fu-a', 'isabel') + picture('fu-b', 'amanda') +
        '<span class="fu-wall"></span><span class="fu-flash"></span>' + picture('fu-new', 'fusao') + '</span><span class="lv-who">' + escape('Isabel e Amanda de ' + playerName) + '</span>'
    });
  }

  /* Isabel (luz) e Amanda (trevas) se repelem, tentam de novo e, por fim, rompem a barreira e se unem */
  function fusionStart(el) {
    const a = el.querySelector('.fu-a'), b = el.querySelector('.fu-b'), flash = el.querySelector('.fu-flash'), nova = el.querySelector('.fu-new'), wall = el.querySelector('.fu-wall'), title = el.querySelector('.fu-title');
    const live = () => el.isConnected, at = (ms, fn) => setTimeout(() => { if (live()) fn(); }, ms);
    el.style.animationDuration = '6.6s';
    a.style.animation = b.style.animation = flash.style.animation = 'none';
    nova.style.animation = 'fu-born .9s 3.9s cubic-bezier(.2,1.4,.4,1) both, lv-glow 1.4s 4.9s ease-in-out 2';
    title.style.animationDelay = '4.6s';
    nova.style.opacity = 0;
    flash.style.opacity = 0;
    a.style.filter = 'drop-shadow(0 0 16px #ffe99b) brightness(1.08)';
    b.style.filter = 'drop-shadow(0 0 16px #7a2cff) brightness(.82) saturate(1.1)';
    if (calm()) { a.style.display = b.style.display = wall.style.display = flash.style.display = 'none'; nova.style.opacity = 1; nova.style.animation = 'none'; title.style.animation = 'none'; title.style.opacity = 1; return; }
    const side = (dir, x, rot) => 'translateX(' + dir * x + '%) rotate(' + (dir * rot) + 'deg)';
    /* [tempo ms, distância ao centro em %] */
    const path = [[0, 95], [700, 34], [1000, 22], [1250, 26], [1500, 52], [2000, 46], [2300, 20], [2700, 10], [2950, 12], [3200, 44], [3600, 36], [3800, 14], [4100, 0]];
    const total = 4100;
    for (const [el2, dir] of [[a, -1], [b, 1]]) {
      el2.animate(path.map(([ms, x], i) => ({ offset: ms / total, transform: side(dir, x, x > 30 ? 0 : (i % 2 ? 3 : -3)) })), { duration: total, easing: 'ease-in-out', fill: 'both' });
    }
    /* parede entre elas: aparece quando se aproximam, treme, trinca e rompe */
    wall.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .8, offset: .6 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 3700, delay: 400, fill: 'both' });
    const sparks = () => { const w = wall.getBoundingClientRect(); for (let i = 0; i < 7; i++) { const s = document.createElement('i'); s.className = 'fu-spark ' + (i % 2 ? 'l' : 'd'); s.style.left = w.left + w.width / 2 + 'px'; s.style.top = w.top + rnd(0, w.height) + 'px'; el.appendChild(s); const dx = (i % 2 ? -1 : 1) * rnd(20, 90); s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + rnd(-40, 40) + 'px) scale(.2)', opacity: 0 }], { duration: 600 }).onfinish = () => s.remove(); } };
    for (const ms of [800, 1050, 2200, 2450, 2800, 3050]) at(ms, sparks);
    for (const ms of [1050, 2350, 3100]) at(ms, () => { const r = document.createElement('i'); r.className = 'fu-ring'; wall.parentNode.appendChild(r); r.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 700 }).onfinish = () => r.remove(); });
    at(3500, () => wall.classList.add('trinca'));
    at(3850, () => flash.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(9)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }));
  }

  function shuffleScene() {
    const backs = Array.from({ length: 8 }, (_, i) =>
      '<img class="sh-card ' + (i % 2 ? 'sh-r' : 'sh-l') + '" alt="" style="--i:' + i + '" src="' + IMG_BACK + '">').join('');
    scene({ kind: 'shuffling', sound: 'shuffle', time: 1800, label: 'Embaralhando', html: '<span class="sh-stage">' + backs + '</span><span class="lv-who">Embaralhando…</span>' });
  }

  /* d20 de cada lado: giram, param no resultado; empate rola de novo */
  const D20 = '<svg viewBox="0 0 100 112" aria-hidden="true"><path class="face" d="M50 3 96 30V82L50 109 4 82V30Z"/><path d="M50 3 22 70H78ZM4 30 22 70 4 82M96 30 78 70 96 82M22 70 50 109 78 70M4 30 50 3 96 30"/></svg>';
  /* d20 em 3D: icosaedro de 20 triângulos posicionados com matrix3d; a face 0 fica de frente quando para */
  const ICO = (() => {
    const f = (1 + Math.sqrt(5)) / 2, V = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) { V.push([0, a, b * f], [a, b * f, 0], [b * f, 0, a]); }
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), F = [];
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
      if ([d(V[i], V[j]), d(V[j], V[k]), d(V[i], V[k])].every(x => Math.abs(x - 2) < 1e-6)) F.push([i, j, k]);
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cen = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);
    /* gira tudo para a face 0 olhar para a câmera (+z) com um vértice para cima */
    const n0 = norm(cen(F[0].map(i => V[i])));
    const axis = cross(n0, [0, 0, 1]), s = Math.hypot(...axis), c = n0[2];
    const rot = (v, ax, cs, sn) => { const k = norm(ax), kv = cross(k, v), kd = dot(k, v); return [0, 1, 2].map(i => v[i] * cs + kv[i] * sn + k[i] * kd * (1 - cs)); };
    let W = s > 1e-9 ? V.map(v => rot(v, axis, c, s)) : V.slice();
    const top = W[F[0][0]], c0 = cen(F[0].map(i => W[i])), ang = Math.atan2(top[0] - c0[0], -(top[1] - c0[1]));
    W = W.map(v => rot(v, [0, 0, 1], Math.cos(ang), -Math.sin(ang)));
    return F.map(tri => {
      let [A, B, C] = tri.map(i => W[i]);
      const cc = cen([A, B, C]);
      if (dot(cross(sub(B, A), sub(C, A)), cc) < 0) [A, B] = [B, A];
      /* C fica "para cima" na face 0 */
      if (tri === F[0]) { const pts = [A, B, C].sort((p, q) => p[1] - q[1]); C = pts[0]; [A, B] = pts[1][0] < pts[2][0] ? [pts[1], pts[2]] : [pts[2], pts[1]]; }
      return { A, B, C, n: norm(cc) };
    });
  })();
  function d20html(light) {
    const S = 34, Wd = 2 * S, H = Wd * Math.sqrt(3) / 2, L = [-0.4, -0.6, 0.7];
    const faces = ICO.map((fc, i) => {
      const sc = v => v.map(x => x * S), A = sc(fc.A), B = sc(fc.B), C = sc(fc.C);
      const ex = [0, 1, 2].map(k => (B[k] - A[k]) / Wd), mid = [0, 1, 2].map(k => C[k] - (A[k] + B[k]) / 2), ey = mid.map(x => -x / H);
      const o = [0, 1, 2].map(k => A[k] - H * ey[k]);
      const m = [ex[0], ex[1], ex[2], 0, ey[0], ey[1], ey[2], 0, fc.n[0], fc.n[1], fc.n[2], 0, o[0], o[1], o[2], 1].map(x => +x.toFixed(4)).join(',');
      const lit = Math.max(0, fc.n[0] * L[0] + fc.n[1] * L[1] + fc.n[2] * L[2]);
      return '<i class="fc" style="width:' + Wd + 'px;height:' + H.toFixed(2) + 'px;transform:matrix3d(' + m + ');--l:' + (0.45 + 0.55 * lit).toFixed(2) + '">' + (i === 0 ? '<b>?</b>' : '<em>' + (i + 1) + '</em>') + '</i>';
    }).join('');
    return '<span class="ico ' + (light ? 'luz' : 'trevas') + '">' + faces + '</span>';
  }
  /* arremesso de um d20 com física simples: parábolas com gravidade, quiques que perdem energia,
     giro que freia a cada batida, achatamento no impacto e uma balançada antes de parar na face 0.
     Devolve a duração (ms) e os instantes das batidas. */
  function throwDie(lado, mine, dust) {
    const die = lado.querySelector('.d20'), ico = die.querySelector('.ico'), shadow = lado.querySelector('.sombra');
    const vw = root.innerWidth / 100, vh = root.innerHeight / 100, sx = mine ? -1 : 1, r = (a, b) => a + Math.random() * (b - a);
    const start = { x: sx * r(34, 42) * vw, y: -sx * r(18, 26) * vh }, H0 = r(15, 20) * vh, E = r(.28, .36);
    /* arcos: o 1º começa no ar (lançado da mão), os outros são quiques cada vez mais baixos */
    const full0 = r(.62, .7), arcs = [{ H: H0, d: full0 * .75, u0: .25 }];
    for (let k = 1; k < 4; k++) arcs.push({ H: H0 * Math.pow(E, k), d: full0 * Math.sqrt(Math.pow(E, k)), u0: 0 });
    let t = 0;
    arcs.forEach(a => { a.t0 = t; t += a.d; a.t1 = t; });
    const land = arcs.map(a => a.t1), rollEnd = t + r(.22, .3), T = rollEnd + .32;
    const spin = { x: r(620, 820) * (Math.random() < .5 ? -1 : 1), y: r(900, 1200) * sx, z: r(120, 260) * (Math.random() < .5 ? -1 : 1) };
    /* quanto do giro já foi gasto: cada trecho gasta uma parte, rápido no começo de cada um (a batida freia) */
    const W = [.46, .24, .12, .06, .12], segs = arcs.map(a => [a.t0, a.t1]).concat([[t, rollEnd]]);
    const used = tt => { let p = 0; segs.forEach(([a, b], i) => { if (tt >= b) p += W[i]; else if (tt > a) { const u = (tt - a) / (b - a); p += W[i] * (1 - Math.pow(1 - u, 1.6)); } }); return Math.min(1, p); };
    const height = tt => { for (const a of arcs) if (tt >= a.t0 && tt <= a.t1) { const u = a.u0 + (1 - a.u0) * (tt - a.t0) / a.d; return 4 * a.H * u * (1 - u); } return 0; };
    const ground = tt => { const q = 1 - Math.pow(1 - Math.min(1, tt / rollEnd), 2.4); return { x: start.x * (1 - q), y: start.y * (1 - q) }; };
    const squash = tt => land.reduce((m, tl, i) => m + (.12 / (i + 1)) * Math.exp(-Math.pow((tt - tl) / .035, 2)), 0);
    const times = [];
    for (let i = 0; i <= 90; i++) times.push(T * i / 90);
    land.forEach(tl => times.push(tl - .02, tl, tl + .02));
    times.sort((a, b) => a - b);
    const kd = [], ki = [], ks = [];
    for (const tt of times) {
      const g = ground(tt), h = height(tt), sq = squash(tt), near = 1 + h / (70 * vh), far = tt < .3 ? .75 + .25 * tt / .3 : 1;
      const off = Math.min(1, tt / T);
      kd.push({ offset: off, transform: 'translate(' + g.x.toFixed(1) + 'px,' + (g.y - h).toFixed(1) + 'px) scale(' + (near * far * (1 - sq * .35)).toFixed(3) + ')' });
      const left = 1 - used(tt), rock = tt > rollEnd ? Math.sin((tt - rollEnd) / .32 * Math.PI * 2.5) * 7 * (1 - (tt - rollEnd) / .32) : 0;
      ki.push({ offset: off, transform: 'scale(var(--z)) rotateX(' + (spin.x * left + rock).toFixed(1) + 'deg) rotateY(' + (spin.y * left).toFixed(1) + 'deg) rotateZ(' + (spin.z * left + rock * .4).toFixed(1) + 'deg)' });
      const k = h / H0;
      ks.push({ offset: off, transform: 'translate(' + g.x.toFixed(1) + 'px,' + g.y.toFixed(1) + 'px) scale(' + (1 - k * .55).toFixed(3) + ')', opacity: (1 - k * .75).toFixed(3) });
    }
    const ms = T * 1000;
    die.animate(kd, { duration: ms, fill: 'both' });
    ico.animate(ki, { duration: ms, fill: 'both' });
    shadow.animate(ks, { duration: ms, fill: 'both' });
    if (dust) land.slice(0, 2).forEach((tl, i) => setTimeout(() => {
      if (!lado.isConnected) return;
      const g = ground(tl), p = document.createElement('i');
      p.className = 'poeira'; p.style.transform = 'translate(' + g.x + 'px,' + g.y + 'px)';
      lado.appendChild(p);
      p.animate([{ scale: '.3', opacity: .8 - i * .3 }, { scale: String(1.6 - i * .4), opacity: 0 }], { duration: 500, easing: 'ease-out' }).onfinish = () => p.remove();
    }, tl * 1000));
    return { ms, land: land.map(x => x * 1000) };
  }
  function diceScene(rolls, names, winner, viewer) {
    const quiet = calm(), me = viewer === null || viewer === undefined ? 0 : viewer;
    const die = i => '<span class="dado-lado ' + (i === me ? 'meu' : 'dele') + '"><span class="sombra"></span><span class="d20 d3">' + d20html(i === me) + '</span><span class="dado-nome">' + escape(names[i]) + '</span></span>';
    scene({
      kind: 'dado', sound: quiet ? 'begin' : '', time: quiet ? 2600 : rolls.length * 2500 + 1000, label: names[winner] + ' começa com a ficha de ataque',
      html: '<span class="lv-title">Quem começa?</span><span class="dados mesa-rpg">' + die(0) + die(1) + '</span><span class="lv-who" role="status">Rolando os dados…</span>',
      start(el) {
        const dice = el.querySelectorAll('.d20'), text = el.querySelector('.lv-who');
        const roll = n => {
          if (!el.isConnected) return;
          const values = rolls[n], last = n === rolls.length - 1;
          const settle = () => {
            if (!el.isConnected) return;
            clearInterval(spin);
            dice.forEach((d, i) => {
              d.classList.remove('rolando'); d.querySelector('b').textContent = values[i];
              d.classList.toggle('venceu', last && i === winner); d.classList.toggle('perdeu', last && i !== winner);
              d.classList.remove('revela'); void d.offsetWidth; d.classList.add('revela');
            });
            text.textContent = last ? names[winner] + ' começa com a ficha de ataque!' : 'Empate! Rolando de novo…';
            if (last) play('heal'); else setTimeout(() => roll(n + 1), 1000);
          };
          let spin = 0;
          if (quiet) { rolls.length - 1 > n ? roll(n + 1) : settle(); return; }
          text.textContent = n ? 'Empate! Rolando de novo…' : 'Rolando os dados…';
          dice.forEach(d => { d.classList.remove('venceu', 'perdeu', 'revela'); d.classList.add('rolando'); });
          const runs = [...dice].map((d, i) => throwDie(d.parentNode, i === me, true));
          /* o som do dado começa na primeira batida na mesa */
          setTimeout(() => play('begin'), Math.min(...runs.map(r => r.land[0])) - 30);
          spin = setInterval(() => dice.forEach(d => { d.querySelector('b').textContent = 1 + Math.floor(Math.random() * 20); }), 70);
          setTimeout(settle, Math.max(...runs.map(r => r.ms)) + 40);
        };
        setTimeout(() => roll(0), 0);
      }
    });
  }

  /* a ficha de ataque voa de um jogador para o outro */
  /* A ficha de ataque: espada e machado cruzados. O machado sozinho é a ficha extra (Luxan). */
  const BLADE = '<g transform="rotate(45 16 16)"><path d="M16 2l3 4v14h-6V6z"/><rect x="9.5" y="20" width="13" height="2.6" rx="1"/><rect x="14.6" y="22.6" width="2.8" height="6" rx="1"/><circle cx="16" cy="30" r="1.6"/></g>';
  const AXE = r => '<g transform="rotate(' + r + ' 16 16)"><rect x="14.8" y="3" width="2.4" height="26" rx="1.2"/><path d="M17.2 5C24 4 28 8 27 14c-3-2-6-2.6-9.8-2.6z"/><path d="M14.8 7.5L10.5 8.5v4l4.3 1z"/></g>';
  /* ficha de ataque (dark fantasy): medalhão de ferro enegrecido com espinhos e filigrana de ouro velho, esmalte carmesim
     e duas espadas serrilhadas cruzadas, guarda em chifres e rubi. Ataque extra (Luxan): esmalte azul e uma espada só. */
  const TK_ESPADA = k => '<g>'
    + '<path d="M32 8.5 33.7 12.4 32.9 14.4 34.3 17.2 33.3 19.4 34.7 22.2 33.7 24.4 35 27.4 34.6 36.4H29.4L29 27.4 30.3 24.4 29.3 22.2 30.7 19.4 29.7 17.2 31.1 14.4 30.3 12.4Z" fill="url(#tk-l' + k + ')" stroke="#120306" stroke-width=".7" stroke-linejoin="round"/>'
    + '<path d="M32 12.5V35.2" stroke="#2a2c34" stroke-width="1" stroke-linecap="round"/><path d="M31.1 13.6 30.4 33" stroke="#ffffff" stroke-opacity=".35" stroke-width=".5"/>'
    + '<path d="M19.5 31.6 24.6 36.6 32 37.8 39.4 36.6 44.5 31.6 43 37.9 35 40.6H29L21 37.9Z" fill="url(#tk-g' + k + ')" stroke="#120306" stroke-width=".7" stroke-linejoin="round"/>'
    + '<path d="M19.5 31.6 17.6 29.2 21.4 31.4M44.5 31.6 46.4 29.2 42.6 31.4" fill="none" stroke="url(#tk-g' + k + ')" stroke-width="1.2" stroke-linecap="round"/>'
    + '<rect x="30.7" y="40.4" width="2.6" height="7.6" rx=".8" fill="#2a120a" stroke="#120306" stroke-width=".6"/><path d="M30.7 42.2 33.3 41.4M30.7 44.2 33.3 43.4M30.7 46.2 33.3 45.4" stroke="url(#tk-g' + k + ')" stroke-width=".7"/>'
    + '<path d="M32 47.6 34.6 50.4 32 55.4 29.4 50.4Z" fill="url(#tk-g' + k + ')" stroke="#120306" stroke-width=".7"/>'
    + '<circle cx="32" cy="39" r="1.9" fill="url(#tk-r' + k + ')" stroke="#120306" stroke-width=".5"/><circle cx="31.4" cy="38.4" r=".55" fill="#fff" fill-opacity=".8"/></g>';
  const tokenIcon = kind => {
    const k = kind === 'axe' ? 'a' : 'b', azul = k === 'a';
    return '<svg viewBox="0 0 64 64" aria-hidden="true"><defs>'
    + '<linearGradient id="tk-g' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7ad"/><stop offset=".45" stop-color="#b8863a"/><stop offset="1" stop-color="#4a2a0e"/></linearGradient>'
    + '<linearGradient id="tk-l' + k + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a5c66"/><stop offset=".42" stop-color="#eceae4"/><stop offset=".55" stop-color="#9a9ca6"/><stop offset="1" stop-color="#2e3038"/></linearGradient>'
    + '<radialGradient id="tk-e' + k + '" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="' + (azul ? '#3a6ad0' : '#b3182e') + '"/><stop offset=".55" stop-color="' + (azul ? '#13265e' : '#5a0714') + '"/><stop offset="1" stop-color="' + (azul ? '#050a1c' : '#160206') + '"/></radialGradient>'
    + '<radialGradient id="tk-f' + k + '" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="#4a3c30"/><stop offset=".6" stop-color="#1c130e"/><stop offset="1" stop-color="#080404"/></radialGradient>'
    + '<radialGradient id="tk-r' + k + '" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="' + (azul ? '#9fd0ff' : '#ff7a7a') + '"/><stop offset="1" stop-color="' + (azul ? '#0a2a7a' : '#5a0010') + '"/></radialGradient></defs>'
    /* espinhos */
    + Array.from({ length: 12 }, (_, i) => '<path d="M32 .6 34.3 6 29.7 6Z" fill="url(#tk-g' + k + ')" stroke="#120306" stroke-width=".5" transform="rotate(' + (i * 30 + 15) + ' 32 32)"/>').join('')
    /* aro de ferro com filigrana e cravos */
    + '<circle cx="32" cy="32" r="27.4" fill="url(#tk-f' + k + ')" stroke="url(#tk-g' + k + ')" stroke-width="1.6"/>'
    + Array.from({ length: 8 }, (_, i) => '<g transform="rotate(' + i * 45 + ' 32 32)"><path d="M32 5.6 33.6 7.2 32 8.8 30.4 7.2Z" fill="url(#tk-g' + k + ')"/><path d="M34.6 6.9C37.5 6.8 39.4 7.6 40.9 9.3M29.4 6.9C26.5 6.8 24.6 7.6 23.1 9.3" fill="none" stroke="#b8863a" stroke-width=".55" stroke-linecap="round"/></g>').join('')
    + '<circle cx="32" cy="32" r="22.6" fill="url(#tk-e' + k + ')" stroke="url(#tk-g' + k + ')" stroke-width="1.3"/>'
    + '<circle cx="32" cy="32" r="20.6" fill="none" stroke="#f0d08a" stroke-opacity=".28" stroke-width=".5" stroke-dasharray="1.2 1.6"/>'
    + (azul ? '<g transform="translate(32 32) scale(.92) translate(-32 -32)">' + TK_ESPADA(k) + '</g>'
      : '<g transform="translate(0 4.5)"><g transform="rotate(-36 32 23) translate(32 23) scale(.9) translate(-32 -23)">' + TK_ESPADA(k) + '</g><g transform="rotate(36 32 23) translate(32 23) scale(.9) translate(-32 -23)">' + TK_ESPADA(k) + '</g></g>')
    + '<ellipse cx="25" cy="20" rx="9" ry="4.5" fill="#fff" fill-opacity=".08" transform="rotate(-30 25 20)"/></svg>';
  };
  const SWORD = tokenIcon('both');
  /* moeda 3D: duas faces e a borda em camadas (espessura de verdade quando gira) */
  function moeda(rally, tam) {
    const ic = rally ? tokenIcon('axe') : SWORD, el = make('fx-token');
    el.style.setProperty('--tam', tam + 'px');
    el.innerHTML = '<i class="tk-sombra"></i><div class="tk3">' + [-3, -2, -1, 0, 1, 2, 3].map(z => '<i class="tk-borda" style="transform:translateZ(' + z * 0.9 + 'px)"></i>').join('')
      + '<div class="tk-face">' + ic + '</div><div class="tk-face tk-verso">' + ic + '</div></div>';
    return el;
  }
  /* a ficha vira de lado como uma moeda: fica parada no lugar antigo enquanto espera a vez (não some), sobe girando em 3D,
     passa por cima do botão e cai no outro lado, quica e acende */
  function flyToken(a, b, wait, rally, target, tries, el) {
    const tam = (() => { const t = document.querySelector('.tokenslot .token svg, .token svg'); const r = t && t.getBoundingClientRect(); return r && r.width > 10 ? r.width : 40; })();
    const at = p => 'translate(' + p.x + 'px,' + p.y + 'px)';
    if (!el) { el = moeda(rally, tam); put(el, null, 60000); el.style.transform = at(a); }
    if (target !== undefined && target !== null) document.body.classList.add('ficha-voa-' + target);
    /* espera as cenas do centro (magias, subida de nível) acabarem para a moeda não passar por baixo delas */
    if ((showing || waiting.length) && (tries || 0) < 60) { setTimeout(() => flyToken(a, b, Math.min(wait, 150), rally, target, (tries || 0) + 1, el), 200); return; }
    const mid = { x: (a.x + b.x) / 2 + Math.max(30, tam), y: (a.y + b.y) / 2 }, T = calm() ? 500 : 1500;
    setTimeout(() => el.remove(), wait + T + 700);
    if (target !== undefined && target !== null) setTimeout(() => document.body.classList.remove('ficha-voa-' + target), wait + T - 20);
    const tk = el.querySelector('.tk3'), sb = el.querySelector('.tk-sombra'), ez = { duration: T, delay: wait, easing: 'cubic-bezier(.33,.08,.3,1)', fill: 'both' };
    el.animate([
      { transform: at(a) }, { transform: at(a), offset: 0.06 }, { transform: at(mid), offset: 0.5 }, { transform: at(b), offset: 0.86 }, { transform: at(b) }
    ], ez);
    tk.animate([
      { transform: 'perspective(500px) translateZ(0) rotateX(0) rotateY(0) rotateZ(0)' },
      { transform: 'perspective(500px) translateZ(14px) rotateX(-25deg) rotateY(10deg) rotateZ(-8deg)', offset: 0.06 },
      { transform: 'perspective(500px) translateZ(120px) rotateX(720deg) rotateY(200deg) rotateZ(12deg)', offset: 0.5 },
      { transform: 'perspective(500px) translateZ(6px) rotateX(1440deg) rotateY(352deg) rotateZ(0)', offset: 0.86 },
      { transform: 'perspective(500px) translateZ(10px) rotateX(1452deg) rotateY(360deg)', offset: 0.93 },
      { transform: 'perspective(500px) translateZ(0) rotateX(1440deg) rotateY(360deg) rotateZ(0)' }
    ], ez);
    sb.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 0.7 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0.18, offset: 0.5 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.7, offset: 0.86 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], ez);
    /* brilho ao pousar */
    const anel = make('fx-token-anel'); anel.style.setProperty('--tam', tam + 'px'); anel.style.transform = at(b);
    setTimeout(() => { put(anel, null, 800); anel.animate([{ transform: at(b) + ' scale(.6)', opacity: 0.9 }, { transform: at(b) + ' scale(2.2)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'both' }); }, wait + T * 0.86);
    setTimeout(() => play('turn'), wait);
  }

  /* ---------- animações da mesa: compra, entrada, dano, abate, magia ---------- */

  const calm = () => root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flying = new Set();
  let mem = null, layer = null;

  function put(el, rect, life) {
    if (!layer || !layer.isConnected) { layer = document.createElement('div'); layer.className = 'fxlayer'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer); }
    if (rect) Object.assign(el.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
    layer.appendChild(el);
    setTimeout(() => el.remove(), life);
    return el;
  }
  /* cores por cima de um pedaço de carta, só com opacidade (antes: filtros animados, pesados no celular). passos: [cor, [quadros de opacidade]] */
  function tinge(el, passos, dur, ease) {
    for (const [cor, ops, blend] of passos) {
      const t = document.createElement('div'); t.className = 'fx-tinta'; t.style.background = cor; if (blend) t.style.mixBlendMode = blend;
      el.appendChild(t); t.animate(ops, { duration: dur, easing: ease || 'ease-in-out', fill: 'forwards' });
    }
  }
  const make = (cls, html) => { const el = document.createElement('div'); el.className = cls; if (html) el.innerHTML = html; return el; };
  const inView = r => ({ left: Math.max(0, Math.min(r.left, root.innerWidth - r.width)), top: Math.max(0, Math.min(r.top, root.innerHeight - r.height)), width: r.width, height: r.height });
  /* deslocamento e escala que levam o retângulo "to" a parecer o "from" */
  const from = (a, b) => 'translate(' + (a.left + a.width / 2 - b.left - b.width / 2) + 'px,' + (a.top + a.height / 2 - b.top - b.height / 2) + 'px) scale(' + Math.max(0.05, a.width / (b.width || 1)) + ')';

  /* carta fugaz que some da mão no fim da rodada: brilha em violeta e se desfaz em fragmentos que sobem.
     c = {x, y, w, h, ang} (centro, tamanho e giro da carta no leque) */
  function fugaz(c, id) {
    if (!c || !c.w || !IMG_FULL[id]) return;
    /* fora da camada de efeitos, acima das cenas do início da rodada (Temporal, subida de nível) */
    const life = 1900, box = make('fx-fugaz');
    Object.assign(box.style, { left: c.x - c.w / 2 + 'px', top: c.y - c.h / 2 + 'px', width: c.w + 'px', height: c.h + 'px' });
    box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), life);
    box.style.transform = 'rotate(' + (c.ang || 0) + 'deg)';
    play('vanish');
    if (calm()) {
      box.innerHTML = '<img alt="" src="' + IMG_FULL[id] + '">';
      box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' });
      return;
    }
    const COLS = 5, ROWS = 7, rnd = Math.random;
    /* a carta inteira por baixo esconde as emendas dos cacos até eles se soltarem */
    const inteira = make('fx-fugaz-inteira'); inteira.style.backgroundImage = 'url(' + IMG_FULL[id] + ')';
    box.appendChild(inteira);
    inteira.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 520, fill: 'forwards' });
    for (let i = 0; i < COLS * ROWS; i++) {
      const col = i % COLS, r = Math.floor(i / COLS), d = make('fx-fugaz-caco');
      Object.assign(d.style, { left: col * 100 / COLS + '%', top: r * 100 / ROWS + '%', width: 100 / COLS + 0.4 + '%', height: 100 / ROWS + 0.4 + '%',
        backgroundImage: 'url(' + IMG_FULL[id] + ')', backgroundSize: COLS * 100 + '% ' + ROWS * 100 + '%', backgroundPosition: col * 100 / (COLS - 1) + '% ' + r * 100 / (ROWS - 1) + '%' });
      box.appendChild(d);
      /* desfaz de cima para baixo, com um pouco de acaso */
      const delay = 380 + r / (ROWS - 1) * 520 + rnd() * 180, dx = (rnd() - 0.5) * c.w * 0.7, dy = -c.h * (0.25 + rnd() * 0.45);
      d.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx * 0.3 + 'px,' + dy * 0.2 + 'px) rotate(' + (rnd() - 0.5) * 60 + 'deg) scale(.85)', opacity: 1, offset: 0.25 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (rnd() - 0.5) * 240 + 'deg) scale(.15)', opacity: 0 }],
        { duration: 650 + rnd() * 350, delay, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'both' });
    }
    /* o brilho violeta que acende antes de desfazer */
    const luz = make('fx-fugaz-luz');
    box.appendChild(luz);
    luz.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.8, offset: 0.55 }, { opacity: 0 }], { duration: 1300, fill: 'both' });
    /* faíscas violeta subindo */
    for (let i = 0; i < 12; i++) {
      const m = make('fx-fugaz-faisca');
      m.style.left = 10 + rnd() * 80 + '%'; m.style.top = 20 + rnd() * 70 + '%';
      box.appendChild(m);
      m.animate([{ transform: 'translateY(0) scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'translate(' + (rnd() - 0.5) * 30 + 'px,' + -(40 + rnd() * c.h * 0.6) + 'px) scale(1)', opacity: 0 }],
        { duration: 900 + rnd() * 500, delay: 300 + rnd() * 700, easing: 'ease-out', fill: 'both' });
    }
  }

  function floater(target, text, kind) {
    const r = target.getBoundingClientRect(), el = make('fx-num ' + kind);
    el.textContent = text;
    el.style.left = (r.left + r.width / 2) + 'px';
    el.style.top = (r.top + r.height * 0.4) + 'px';
    put(el, null, 1200);
  }
  /* tremer a tela inteira empurrava #app 6 px para fora e o navegador mostrava barras de rolagem (PC):
     enquanto treme, a página não rola */
  let tremendo = 0;
  const shake = el => {
    const tela = el.id === 'app' || !!el.querySelector?.('.mesa');
    /* na mesa a página já não rola (body.jogo) e #app já tem camada própria: tremer não recalcula nem repinta nada */
    if (tela && !document.body.classList.contains('jogo')) { tremendo++; document.documentElement.classList.add('tremendo'); }
    const a = el.animate([0, -6, 5, -4, 3, 0].map(x => ({ transform: 'translateX(' + x + 'px)' })), { duration: 380 });
    if (tela && !document.body.classList.contains('jogo')) { const fim = () => { if (--tremendo <= 0) { tremendo = 0; document.documentElement.classList.remove('tremendo'); } }; a.onfinish = fim; a.oncancel = fim; }
    return a;
  };

  /* início de rodada: texto grande no meio, some em 1,5 s */
  function bigBanner(text) {
    const el = make('fx-rodada'); el.textContent = text; put(el, null, 1550);
  }
  function banner(text) {
    if (!layer || !layer.querySelector('.fx-banner')) { const el = make('fx-banner'); el.textContent = text; put(el, null, 1300); }
  }

  /* a carta sai do baralho virada, aparece grande no centro e desce para a mão.
     show: mostrar no centro (a mão inicial vai direto, para não demorar) */
  function drawCard(app, uid, id, deck, target, wait, sound, show) {
    if (!target.width || !target.height) {
      const hc = app.querySelector('.hcard [data-uid="' + uid + '"]'), box = hc && hc.parentNode.getBoundingClientRect();
      const w = box && box.width ? box.width : 90, h = w * 7 / 5, b = box && box.width ? box.bottom : root.innerHeight;
      target = { left: box ? box.left : root.innerWidth - w - 20, top: (box && box.height > 10 ? box.top : b - h * 0.6), width: w, height: h };
    }
    const to = inView(target), el = make('fx-draw', '<div class="fx-flip"><img alt="" src="' + IMG_BACK + '"><img alt="" class="face" src="' + IMG_FULL[id] + '"></div>');
    const time = show ? 1700 : 650;
    flying.add(uid);
    put(el, to, wait + time + 60);
    const opt = { duration: time, delay: wait, easing: show ? 'ease-in-out' : 'cubic-bezier(.3,.7,.3,1)', fill: 'both' };
    const w = Math.min(root.innerWidth * 0.62, root.innerHeight * 0.6 * 5 / 7, 300), h = w * 7 / 5;
    const mid = from({ left: (root.innerWidth - w) / 2, top: (root.innerHeight - h) / 2, width: w, height: h }, to);
    el.animate(show
      ? [{ transform: from(deck, to) + ' rotate(-14deg)', opacity: 0 }, { opacity: 1, offset: 0.05 }, { transform: mid + ' rotate(3deg)', offset: 0.32 }, { transform: mid + ' scale(1.04)', offset: 0.46 }, { transform: mid, offset: 0.78 }, { transform: 'none', opacity: 1 }]
      : [{ transform: from(deck, to), opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: 'translateY(-40px) scale(1.25)', opacity: 1, offset: 0.65 }, { transform: 'none', opacity: 1 }], opt);
    const turn = show ? [0.22, 0.44] : [0.2, 0.65];
    el.firstChild.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(0)', offset: turn[0] }, { transform: 'perspective(900px) rotateY(195deg) scale(1.05)', offset: turn[1] }, { transform: 'perspective(900px) rotateY(180deg)', offset: turn[1] + 0.06 }, { transform: 'perspective(900px) rotateY(180deg)' }], opt);
    if (show && !calm()) el.animate([{ filter: 'none' }, { filter: 'none', offset: turn[1] - 0.03 }, { filter: 'drop-shadow(0 0 18px #ffe7a8) drop-shadow(0 0 40px #d3a85c)', offset: turn[1] + 0.05 }, { filter: 'drop-shadow(0 0 6px #d3a85c88)', offset: 0.75 }, { filter: 'none' }], { duration: time, delay: wait, fill: 'both' });
    if (sound) play('draw', wait / 1000);
    setTimeout(() => {
      flying.delete(uid);
      const real = app.querySelector('.hcard [data-uid="' + uid + '"]');
      if (real) real.parentNode.style.visibility = '';
    }, wait + time + 10);
  }

  /* ---------- troca inicial como no LoR: as cartas saem do baralho uma a uma, viradas, e giram no lugar;
     as devolvidas giram de costas e voltam para o baralho ---------- */
  function flipCard(id, rect) {
    const el = document.createElement('div');
    el.className = 'fx-deal';
    el.innerHTML = '<div class="fx-flip"><img alt="" src="' + IMG_BACK + '"><img alt="" class="face" src="' + IMG_FULL[id] + '"></div>';
    el.style.cssText = 'left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px';
    document.body.appendChild(el);
    return el;
  }
  const deckRect = app => { const d = app.querySelector('.hud.mine .deckpile .back') || app.querySelector('.hud.mine .deckpile'); return d && d.getBoundingClientRect(); };
  /* imgs: [{ el: <img real>, id }] */
  /* uids: cartas da troca inicial ainda escondidas (classe .chegando); espera as cenas (dado) acabarem */
  function dealIn(app, uids, ids, done, ready) {
    if (!ready) { setTimeout(() => dealIn(app, uids, ids, done, true), 80); return; }
    if (showing || waiting.length) { setTimeout(() => dealIn(app, uids, ids, done, true), 200); return; }
    const deck = deckRect(app);
    if (!deck || calm()) { done(); return; }
    let last = 0;
    uids.forEach((uid, i) => {
      const el = app.querySelector('.mcard [data-uid="' + uid + '"]');
      if (!el) return;
      const to = el.getBoundingClientRect();
      const fx = flipCard(ids[i], to), wait = 120 + i * 260, time = 720;
      last = wait + time;
      const opt = { duration: time, delay: wait, easing: 'cubic-bezier(.25,.75,.3,1)', fill: 'both' };
      fx.animate([{ transform: from(deck, to) + ' rotate(-12deg)', opacity: 0 }, { opacity: 1, offset: 0.08 }, { transform: 'translateY(-14px) scale(1.06) rotate(2deg)', offset: 0.72 }, { transform: 'none', opacity: 1 }], opt);
      fx.firstChild.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(0)', offset: 0.35 }, { transform: 'perspective(900px) rotateY(190deg)', offset: 0.85 }, { transform: 'perspective(900px) rotateY(180deg)' }], opt);
      play('draw', wait / 1000);
      setTimeout(() => { done(uid); fx.remove(); }, wait + time + 20);
    });
    if (!last) done();
  }
  function dealOut(app, items) {
    const deck = deckRect(app);
    if (!deck || calm()) return 0;
    items.forEach(({ el, id }, i) => {
      const to = el.getBoundingClientRect();
      el.style.visibility = 'hidden';
      const fx = flipCard(id, to), wait = i * 180, time = 620;
      const opt = { duration: time, delay: wait, easing: 'cubic-bezier(.5,0,.7,.4)', fill: 'both' };
      fx.firstChild.animate([{ transform: 'perspective(900px) rotateY(180deg)' }, { transform: 'perspective(900px) rotateY(0)', offset: 0.45 }, { transform: 'perspective(900px) rotateY(0)' }], opt);
      fx.animate([{ transform: 'none' }, { transform: 'translateY(-16px) scale(1.04)', offset: 0.35 }, { transform: from(deck, to) + ' rotate(10deg)', opacity: 1, offset: 0.92 }, { transform: from(deck, to), opacity: 0 }], opt);
      play('draw', wait / 1000);
      setTimeout(() => fx.remove(), wait + time + 40);
    });
    return items.length * 180 + 640;
  }

  /* carta criada do nada: brilho e partículas no lugar dela na mão */
  function conjure(app, uid, id, target, wait) {
    const real = target.closest('.hcard') || target;
    const hr = real.getBoundingClientRect(), w = hr.width || 100, h = w * 7 / 5;
    /* aparece acima da mão, inteira na tela, e desce para o lugar dela */
    const to = { left: Math.min(hr.left, root.innerWidth - w - 8), top: Math.min(hr.top, root.innerHeight - h - 24), width: w, height: h };
    const down = (hr.top - to.top) + 'px';
    flying.add(uid);
    real.style.visibility = 'hidden';
    const el = make('fx-conjura', '<img alt="" src="' + IMG_FULL[id] + '">');
    put(el, to, wait + 1200);
    el.animate([{ opacity: 0, transform: 'translateY(-30px) scale(.4) rotate(-8deg)', filter: 'brightness(4) blur(6px)' }, { opacity: 1, transform: 'translateY(-46px) scale(1.15)', filter: 'brightness(2.2) blur(1px)', offset: 0.45 }, { opacity: 1, transform: 'none', filter: 'none', offset: 0.75 }, { opacity: 0.6, transform: 'translateY(' + down + ')', filter: 'none' }], { duration: 1100, delay: wait, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    const c = center(to);
    setTimeout(() => { play('rise'); for (let i = 0; i < 10; i++) { const s = make('fx-faisca'); s.style.cssText = 'left:' + c.x + 'px;top:' + (c.y - 40) + 'px'; put(s, null, 800); const a = i / 10 * Math.PI * 2; s.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(calc(-50% + ' + Math.cos(a) * 60 + 'px),calc(-50% + ' + Math.sin(a) * 60 + 'px)) scale(.2)', opacity: 0 }], { duration: 700, easing: 'ease-out' }); } }, wait + 200);
    setTimeout(() => { flying.delete(uid); const r = app.querySelector('.hcard [data-uid="' + uid + '"]'); if (r) r.parentNode.style.visibility = ''; real.style.visibility = ''; }, wait + 950);
  }

  /* cartas vão para o baralho de quem as recebeu e embaralham lá */
  function intoDeck(app, list, viewer) {
    if (showing || waiting.length) { setTimeout(() => intoDeck(app, list, viewer), 250); return; }
    const w = Math.min(root.innerHeight * 0.34 * 5 / 7, 170), h = w * 7 / 5, gap = 14;
    const total = list.length * w + (list.length - 1) * gap;
    list.forEach((x, i) => {
      const hud = app.querySelectorAll('.hud')[viewer === null || x.p === viewer ? 1 : 0], d = hud && (hud.querySelector('.deckpile .back') || hud.querySelector('.deckpile'));
      if (!d) return;
      const deck = d.getBoundingClientRect();
      const box = { left: (root.innerWidth - total) / 2 + i * (w + gap), top: (root.innerHeight - h) / 2, width: w, height: h };
      const el = make('fx-draw', '<div class="fx-flip"><img alt="" src="' + IMG_BACK + '"><img alt="" class="face" src="' + IMG_FULL[x.id] + '"></div>');
      put(el, box, 2700);
      const opt = { duration: 2500, delay: i * 120, easing: 'ease-in-out', fill: 'both' };
      el.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.12 }, { transform: 'none', offset: 0.2 }, { transform: 'none', offset: 0.55 }, { transform: from(deck, box) + ' rotate(12deg)', opacity: 1, offset: 0.85 }, { transform: from(deck, box), opacity: 0 }], opt);
      el.firstChild.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.6 }, { transform: 'rotateY(0)', offset: 0.75 }, { transform: 'rotateY(0)' }], opt);
      if (i === 0) { play('rise'); setTimeout(() => play('draw'), 1500); }
      /* o baralho tremido, como embaralhando */
      setTimeout(() => d.closest('.deckpile').animate([0, -5, 5, -4, 4, -2, 0].map((x, k) => ({ transform: 'translateX(' + x + 'px) rotate(' + (k % 2 ? 4 : -4) * (x ? 1 : 0) + 'deg)' })), { duration: 500 }), 2200 + i * 120);
    });
  }

  function spellFlash(id, who) {
    const el = make('fx-spell', '<img alt="" src="' + IMG_FULL[id] + '"><span></span>');
    el.lastChild.textContent = who;
    put(el, null, 1500);
  }

  /* ---------- combate golpe a golpe ---------- */

  const pause = ms => new Promise(done => setTimeout(done, ms));
  const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  /* a carta da magia no centro sai antes de a mesa se mexer */
  async function settled() { while (document.querySelector('.fx-spell')) await pause(80); }

  function burst(at) {
    const el = make('fx-burst');
    el.style.left = at.x + 'px';
    el.style.top = at.y + 'px';
    put(el, null, 420);
  }

  const KW_NAMES = { ataque_rapido: 'Ataque Rápido', ataque_duplo: 'Ataque Duplo', atropelar: 'Atropelar', oculto: 'Oculto', barreira: 'Barreira', furia: 'Fúria', roubo_de_vida: 'Roubo de Vida', elusivo: 'Elusivo', temporal: 'Temporal', desafiador: 'Desafiador', escudo_feitico: 'Escudo de Feitiço', esquiva: 'Esquiva' };
  const kwsOf = el => (el.dataset.kws || '').split(' ').filter(Boolean);

  /* nome da palavra-chave saltando sobre a carta */
  function keywordPop(rect, k, wait, low) {
    const el = make('fx-kw ' + k);
    el.textContent = KW_NAMES[k];
    el.style.left = Math.max(60, Math.min(root.innerWidth - 60, rect.left + rect.width / 2)) + 'px';
    el.style.top = (rect.top + rect.height * (low ? 0.72 : 0.2)) + 'px';
    el.style.animationDelay = (wait || 0) + 'ms';
    put(el, null, 1100 + (wait || 0));
  }

  /* risco de luz de um ponto a outro */
  function streak(a, b, kind) {
    const el = make('fx-streak ' + kind), dx = b.x - a.x, dy = b.y - a.y;
    el.style.left = a.x + 'px';
    el.style.top = a.y + 'px';
    el.style.width = Math.hypot(dx, dy) + 'px';
    el.style.rotate = Math.atan2(dy, dx) + 'rad';
    put(el, null, 480);
  }

  function slashes(at) {
    for (const [turn, wait] of [[-38, 0], [38, 110]]) {
      const el = make('fx-slash');
      el.style.left = at.x + 'px';
      el.style.top = at.y + 'px';
      el.style.rotate = turn + 'deg';
      el.style.animationDelay = wait + 'ms';
      put(el, null, 600);
    }
  }

  /* gotas que voltam do alvo para a Alma de quem bateu */
  function drain(a, b) {
    for (let i = 0; i < 6; i++) {
      const orb = make('fx-orb');
      orb.style.left = a.x + 'px';
      orb.style.top = a.y + 'px';
      put(orb, null, 900);
      const bend = (i - 2.5) * 22;
      orb.animate([{ transform: 'none', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'translate(' + ((b.x - a.x) / 2 + bend) + 'px,' + ((b.y - a.y) / 2) + 'px) scale(1.2)' }, { transform: 'translate(' + (b.x - a.x) + 'px,' + (b.y - a.y) + 'px) scale(.4)', opacity: 0.8 }], { duration: 620, delay: i * 40, easing: 'ease-in', fill: 'both' });
    }
  }

  /* estilhaços da Barreira que se rompe */
  function glass(rect) {
    const c = center(rect);
    for (let i = 0; i < 10; i++) {
      const bit = make('fx-glass');
      bit.style.left = c.x + 'px';
      bit.style.top = c.y + 'px';
      put(bit, null, 800);
      const turn = i * Math.PI / 5, far = 38 + (i % 3) * 14;
      bit.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(turn) * far + 'px,' + (Math.sin(turn) * far + 22) + 'px) rotate(' + (i * 70) + 'deg)', opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'both' });
    }
  }

  /* Cópias dos atacantes avançam sobre os alvos. hooks.impact redesenha no primeiro choque
     e hooks.through no choque do que sobra na Alma (Atropelar). hidden: quem está "no ar". */
  /* Amalia: entra no campo de ataque e puxa o alvo com correntes; os dois ficam parados no centro até o golpe */
  const held = new Map();
  /* posição do duelo: cada um no meio da arena, do seu lado da linha central (Amalia embaixo, se for sua; o alvo em cima) */
  const duelGoal = (arena, r) => {
    const q = arena.getBoundingClientRect(), mid = center(q), below = r.top + r.height / 2 > mid.y;
    return { x: mid.x, y: mid.y + (below ? 1 : -1) * (r.height * 0.5 + Math.max(8, q.height * 0.05)) };
  };
  async function chains(app, f, hidden, land) {
    await settled();
    const a = app.querySelector('.unit[data-uid="' + f.src + '"]'), b = app.querySelector('.unit[data-uid="' + f.tgt + '"]'), arena = app.querySelector('.arena');
    if (!a || !b || !arena) return;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), mid = center(arena.getBoundingClientRect());
    const goalA = duelGoal(arena, ra), goalB = duelGoal(arena, rb);
    if ((goalA.y > mid.y) === (goalB.y > mid.y)) goalB.y = 2 * mid.y - goalA.y;
    const ghost = (el, r) => { const g = make('fx-lunge'); g.appendChild(el.cloneNode(true)); put(g, { left: r.left, top: r.top, width: r.width, height: r.height }, 9000); el.style.visibility = 'hidden'; return g; };
    hidden.add(f.src); hidden.add(f.tgt);
    const ga = ghost(a, ra), gb = ghost(b, rb);
    const ca = center(ra), cb = center(rb);
    const da = { x: goalA.x - ca.x, y: goalA.y - ca.y }, db = { x: goalB.x - cb.x, y: goalB.y - cb.y };
    play('quake');
    ga.animate([{ transform: 'none' }, { transform: 'translate(' + da.x + 'px,' + da.y + 'px) scale(1.12)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    await pause(460);
    /* a corrente: uma faixa de elos que sai de Amalia, agarra o alvo e o traz */
    /* desempenho: a corrente é desenhada uma vez no comprimento máximo e só desliza dentro de uma caixa que recorta
       (antes a largura mudava a cada quadro e o celular redesenhava os elos com dois filtros de brilho em todo quadro) */
    const chain = make('fx-chain'), elos = document.createElement('i');
    chain.appendChild(elos);
    const L = Math.ceil(Math.hypot(cb.x - goalA.x, cb.y - goalA.y)) + 8;
    put(chain, null, 2200);
    chain.style.cssText = 'left:' + goalA.x + 'px;top:' + goalA.y + 'px;width:' + L + 'px';
    const line = (p, q, grow) => {
      const len = Math.min(L, Math.hypot(q.x - p.x, q.y - p.y) * grow), ang = Math.atan2(q.y - p.y, q.x - p.x);
      chain.style.transform = 'translateY(-50%) rotate(' + ang + 'rad)';
      elos.style.transform = 'translateX(' + (len - L) + 'px)';
    };
    const t0 = performance.now();
    play('slash');
    await new Promise(done => {
      const step = now => {
        const k = Math.min(1, (now - t0) / 260);
        line(goalA, cb, k);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    play('barrier');
    const t1 = performance.now(), D = 520;
    gb.animate([{ transform: 'none' }, { transform: 'translate(' + db.x + 'px,' + db.y + 'px) scale(1.12)' }], { duration: D, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
    await new Promise(done => {
      const step = now => {
        const k = Math.min(1, (now - t1) / D), e = k * k;
        line(goalA, { x: cb.x + db.x * e, y: cb.y + db.y * e }, 1);
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    burst(mid);
    chain.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
    await pause(240);
    /* a mesa passa a mostrar o ataque: os dois assentam nas faixas de combate (Amalia atacando, o alvo bloqueando) */
    if (land) land();
    const pairs = [[f.src, ga, ca, da], [f.tgt, gb, cb, db]].map(([id, g, c0, d0]) => {
      const el = app.querySelector('.unit[data-uid="' + id + '"]');
      if (!el) return { id, g };
      const r = el.getBoundingClientRect(), c1 = center(r), sc = r.width / (id === f.src ? ra.width : rb.width);
      g.animate([{ transform: 'translate(' + d0.x + 'px,' + d0.y + 'px) scale(1.12)' }, { transform: 'translate(' + (c1.x - c0.x) + 'px,' + (c1.y - c0.y) + 'px) scale(' + sc + ')' }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      return { id, g, el };
    });
    await pause(280);
    for (const x of pairs) { x.g.remove(); hidden.delete(x.id); if (x.el) x.el.style.visibility = ''; }
  }

  async function strike(app, hits, viewer, hidden, hooks) {
    await settled();
    const unit = uid => app.querySelector('.unit[data-uid="' + uid + '"]');
    const alma = side => { const h = app.querySelectorAll('.hud')[side === viewer ? 1 : 0]; return h && h.querySelector('.alma'); };
    const movers = [];
    for (const h of hits) {
      const el = unit(h.src), target = h.tgt === 'alma' ? alma(h.side) : unit(h.tgt);
      if (!el || !target) continue;
      const r = el.getBoundingClientRect(), a = center(r), b = center(target.getBoundingClientRect());
      /* quem bate ao mesmo tempo se encontra no meio do caminho */
      const k = hits.some(o => o.src === h.tgt && o.tgt === h.src) ? 0.42 : 0.8;
      /* na Alma: avança em linha reta, para a frente (rumo às cartas do oponente), até bater na borda do campo de batalha */
      let straight = null;
      if (h.tgt === 'alma') {
        const ar = app.querySelector('.arena');
        if (ar) {
          const q = ar.getBoundingClientRect(), mid = (q.top + q.bottom) / 2;
          straight = { x: 0, y: a.y > mid ? q.top - r.top : q.bottom - r.bottom };
          if (Math.abs(straight.y) > 0 && (straight.y > 0) === (a.y > mid)) straight = { x: 0, y: 0 };
        }
      }
      const kept = held.get(h.src);
      if (kept) { kept.ghost.remove(); held.delete(h.src); }
      const ghost = make('fx-lunge'), copy = el.cloneNode(true);
      copy.style.visibility = '';
      ghost.appendChild(copy);
      put(ghost, r, 2500);
      hidden.add(h.src);
      el.style.visibility = 'hidden';
      const kws = kwsOf(el), leads = el.classList.contains('atacante');
      if (leads) {
        if (kws.includes('ataque_rapido')) { keywordPop(r, 'ataque_rapido'); streak(a, b, 'rapido'); }
        if (kws.includes('ataque_duplo')) keywordPop(r, 'ataque_duplo', kws.includes('ataque_rapido') ? 130 : 0);
      }
      if (kws.includes('elusivo')) for (const wait of [70, 140]) {
        const echo = make('fx-lunge eco');
        echo.appendChild(el.cloneNode(true));
        put(echo, r, 700);
        echo.animate([{ transform: 'none', opacity: 0.5 }, { transform: 'translate(' + (b.x - a.x) * k + 'px,' + (b.y - a.y) * k + 'px)', opacity: 0 }], { duration: 330, delay: wait, fill: 'both' });
      }
      let at = straight || { x: (b.x - a.x) * k, y: (b.y - a.y) * k }, point = { x: a.x + (b.x - a.x) * (k < 0.5 ? 0.5 : 1), y: a.y + (b.y - a.y) * (k < 0.5 ? 0.5 : 1) };
      /* duelo por efeito (Amalia): os dois vão ao centro do campo de ataque, lado a lado, e se golpeiam */
      if (straight) point = { x: a.x + straight.x + (Math.abs(straight.x) > 0 ? Math.sign(straight.x) * r.width / 2 : 0), y: a.y + straight.y + (Math.abs(straight.y) > 0 ? Math.sign(straight.y) * r.height / 2 : 0) };
      let bump = null;
      const pair = h.effect && hits.findIndex(o => o.src === h.tgt && o.tgt === h.src && o.effect);
      const arena = app.querySelector('.arena');
      if (pair >= 0 && pair !== false && arena) {
        const mid = center(arena.getBoundingClientRect()), goal = duelGoal(arena, r);
        at = { x: goal.x - a.x, y: goal.y - a.y };
        point = mid;
        const dy = mid.y - goal.y;
        bump = { x: at.x, y: at.y + dy - Math.sign(dy) * r.height * 0.5 };
      }
      movers.push({ bump, kept: !!kept, kws, leads, rect: { left: r.left, top: r.top, width: r.width, height: r.height }, h, ghost, a, at, point });
    }
    const move = (m, frames, duration, easing) => m.ghost.animate(frames, { duration, easing, fill: 'forwards' });
    const to = (p, scale) => 'translate(' + p.x + 'px,' + p.y + 'px) scale(' + scale + ')';
    for (const m of movers) if (m.bump) move(m, [{ transform: to(m.at, 1.12) }, { transform: to({ x: m.at.x, y: m.at.y - (m.bump.y - m.at.y) * 0.25 }, 1.12), offset: 0.45 }, { transform: to(m.bump, 1.16) }], 330, 'cubic-bezier(.5,0,.9,.5)');
    else if (m.kept) move(m, [{ transform: to(m.at, 1.12) }, { transform: to({ x: m.at.x * 1.05, y: m.at.y }, 1.2), offset: 0.5 }, { transform: to(m.at, 1.12) }], 330, 'ease-out');
    else move(m, [{ transform: 'none' }, { transform: to({ x: -m.at.x * 0.14, y: -m.at.y * 0.14 }, 1.1), offset: 0.45 }, { transform: to(m.at, 1.12) }], 330, 'cubic-bezier(.5,0,.9,.5)');
    play('attack');
    await pause(320);
    if (movers.length) play(movers.every(m => m.h.tgt === 'alma') ? 'soul' : 'hit');
    if (movers.some(m => m.h.tgt === 'alma')) app.animate([0, -2, 2, -1, 1, 0].map(x => ({ transform: 'translate(' + x + 'px,' + (x / 2) + 'px)' })), { duration: 260 });
    for (const m of movers) {
      burst(m.point);
      if (m.leads && m.kws.includes('ataque_duplo')) slashes(m.point);
      if (m.kws.includes('roubo_de_vida') && alma(1 - m.h.side)) {
        keywordPop(m.rect, 'roubo_de_vida', 120, true);
        drain(m.point, center(alma(1 - m.h.side).getBoundingClientRect()));
      }
    }
    hooks.impact();
    await pause(150);
    const over = movers.filter(m => m.h.through > 0 && alma(m.h.side));
    if (over.length) {
      for (const m of over) {
        const b = center(alma(m.h.side).getBoundingClientRect());
        m.far = { x: (b.x - m.a.x) * 0.85, y: (b.y - m.a.y) * 0.85 };
        keywordPop(m.rect, 'atropelar');
        streak(m.point, b, 'atropelar');
        m.point = b;
        move(m, [{ transform: to(m.at, 1.12) }, { transform: to(m.far, 1.2) }], 240, 'ease-in');
      }
      await pause(240);
      play('soul');
      for (const m of over) burst(m.point);
      hooks.through();
      await pause(140);
    }
    for (const m of movers) move(m, [{ transform: to(m.far || m.bump || m.at, 1.12) }, { transform: 'none' }], 220, 'ease-out');
    await pause(230);
    for (const m of movers) {
      m.ghost.remove();
      hidden.delete(m.h.src);
      const el = unit(m.h.src);
      if (el) el.style.visibility = '';
    }
  }

  /* ---------- magias e munições ---------- */
  const SPARK = { fogo: ['#fff1b0', '#ff9a2e', '#ff4d1f'], veneno: ['#e4ffb0', '#8ee04a', '#3c9a2a'], raio: ['#f4ffff', '#78d6ff', '#7a5cff'], luz: ['#ffffff', '#ffe99b', '#f0b94a'], terra: ['#e0c9a0', '#a7794a', '#6b4a2a'], cura: ['#f4fff0', '#8cf0a0', '#3ccf7a'], arcano: ['#ffffff', '#c9a8ff', '#7a4fd0'], ar: ['#ffffff', '#d8eef5', '#8fb6c4'] };
  const dot = (c, size, color, extra) => {
    const d = make('fx-dot');
    d.style.cssText = 'left:' + (c.x - size / 2) + 'px;top:' + (c.y - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px;background:radial-gradient(circle,' + color[0] + ' 0,' + color[1] + ' 45%,' + color[2] + '00 75%);box-shadow:0 0 ' + size * .8 + 'px ' + color[1] + (extra || '');
    return d;
  };
  /* faíscas que saem de um ponto; up: sobem, down: caem */
  function puff(c, color, n, spread, dir, size) {
    for (let i = 0; i < n; i++) {
      const d = dot({ x: c.x + rnd(-spread / 3, spread / 3), y: c.y }, size || rnd(5, 11), color);
      put(d, null, 1300);
      const a = rnd(0, Math.PI * 2), r = rnd(spread * .3, spread), lift = dir === 'up' ? -rnd(30, 90) : dir === 'down' ? rnd(30, 80) : 0;
      d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * r + 'px,' + (Math.sin(a) * r * .7 + lift) + 'px) scale(.2)', opacity: 0 }], { duration: rnd(600, 1100), delay: rnd(0, 200), easing: 'ease-out', fill: 'both' });
    }
  }
  /* raio em zigue-zague entre dois pontos */
  function bolt(a, b, color, ms) {
    const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    const pts = []; const n = Math.max(4, Math.round(len / 28));
    for (let i = 0; i <= n; i++) pts.push((len * i / n).toFixed(1) + ',' + (i === 0 || i === n ? 0 : rnd(-12, 12)).toFixed(1));
    const el = make('fx-bolt', '<svg width="' + len + '" height="40" viewBox="0 -20 ' + len + ' 40" overflow="visible"><polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color[0] + '" stroke-width="3" stroke-linejoin="round"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="' + color[1] + '" stroke-width="8" opacity=".35" stroke-linejoin="round"/></svg>');
    el.style.cssText = 'left:' + a.x + 'px;top:' + a.y + 'px;transform-origin:0 50%;transform:translateY(-20px) rotate(' + ang + 'rad)';
    put(el, null, ms + 100);
    el.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: .3, offset: .4 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: ms });
  }
  const tint = (rect, color, ms) => {
    const g = make('fx-tint');
    g.style.cssText = 'background:' + color + ';border-radius:7px';
    put(g, rect, ms + 100);
    g.animate([{ opacity: 0 }, { opacity: .75, offset: .3 }, { opacity: 0 }], { duration: ms });
  };

  /* cometa: bolinha que vai de a até b numa curva, deixando um rastro de faíscas */
  function comet(a, b, color, ms, size, arc) {
    size = size || 22;
    const d = dot(a, size, color);
    put(d, null, ms + 200);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - (arc || 0) };
    const at = u => ({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mid.x + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * mid.y + u * u * b.y });
    const N = 16, kf = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, e = u * u * (3 - 2 * u) * .35 + u * .65, q = at(e);
      kf.push({ offset: u, transform: 'translate(' + (q.x - a.x).toFixed(1) + 'px,' + (q.y - a.y).toFixed(1) + 'px) scale(' + (i === 0 ? .5 : 1 + .25 * Math.sin(u * Math.PI)).toFixed(2) + ')', opacity: i === 0 ? 0 : 1 });
    }
    d.animate(kf, { duration: ms, fill: 'both' });
    const trail = Math.max(6, Math.round(ms / 28));
    for (let i = 1; i < trail; i++) {
      const u = i / trail, e = u * u * (3 - 2 * u) * .35 + u * .65, q = at(e);
      setTimeout(() => {
        const t = dot({ x: q.x + rnd(-3, 3), y: q.y + rnd(-3, 3) }, size * rnd(.35, .6), color);
        put(t, null, 520);
        t.animate([{ transform: 'scale(1)', opacity: .85 }, { transform: 'translateY(' + rnd(-6, 6) + 'px) scale(.15)', opacity: 0 }], { duration: rnd(320, 480), easing: 'ease-out', fill: 'both' });
      }, u * ms);
    }
    return pause(ms);
  }
  /* Marko queima a mana do inimigo: uma chama sai dele até a runa (nível 1: 1 runa nesta rodada)
     ou até a reserva inteira, que fica queimada para sempre (nível 2) */
  const calmo = () => !!(showing || waiting.length || document.querySelector('.fx-spell, .levelup'));
  async function burnMana(app, state, p, viewer, kind, wait) {
    if (wait) await pause(wait);
    while (calmo()) await pause(120);
    const foe = state.players[1 - p], marko = foe.board.find(u => /^marko/.test(u.id));
    const side = p === viewer || (viewer === null && p === 0) ? 'meus' : 'deles';
    const row = app.querySelector('.recursos.' + side + ' .rec-linha.' + (kind === 'reserve' ? 'reserva' : 'mana'));
    if (!row || !row.isConnected) return;
    const from = marko && app.querySelector('.unit[data-uid="' + marko.uid + '"]');
    const gemsEl = [...row.querySelectorAll('.gems i')];
    const alvo = kind === 'reserve' ? gemsEl : [gemsEl[state.players[p].mana] || gemsEl[gemsEl.length - 1]].filter(Boolean);
    if (!alvo.length) return;
    if (kind === 'reserve') row.classList.add('queimando');
    const rowC = center(row.getBoundingClientRect());
    if (from) {
      from.animate([{ transform: 'none' }, { transform: 'scale(1.08)', offset: .4 }, { transform: 'none' }], { duration: 520 });
      puff(center(from.getBoundingClientRect()), SPARK.fogo, 10, 50, 'up');
      play('burn');
      await comet(center(from.getBoundingClientRect()), rowC, SPARK.fogo, 620, kind === 'reserve' ? 30 : 22, 70);
    }
    if (!row.isConnected) return;
    play(kind === 'reserve' ? 'burnbig' : 'burn');
    alvo.forEach((g, i) => setTimeout(() => {
      const r = g.getBoundingClientRect(), c = center(r);
      /* a runa ainda acesa por um instante, engolida pela chama e virando cinza */
      const ghost = make('fx-runa-queima');
      ghost.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
      put(ghost, null, 1100);
      ghost.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.35)', offset: .25 }, { opacity: 0, transform: 'scale(.4) translateY(-10px)' }], { duration: 900, easing: 'ease-out' });
      const fl = make('fx-chama');
      fl.style.cssText = 'left:' + c.x + 'px;top:' + (c.y + r.height * .3) + 'px;--s:' + Math.max(26, r.width * 2.4) + 'px';
      put(fl, null, 1000);
      fl.animate([{ opacity: 0, transform: 'translate(-50%,-80%) scale(.3,.2)' }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1,1.15)', offset: .3 }, { opacity: 0, transform: 'translate(-50%,-110%) scale(.6,1.4)' }], { duration: 950, easing: 'ease-out' });
      puff(c, SPARK.fogo, kind === 'reserve' ? 6 : 12, 40, 'up', 5);
      if (kind === 'reserve' && i === alvo.length - 1) floater(row, 'Reserva destruída', 'bad');
      if (kind !== 'reserve') floater(g, '−1', 'bad');
    }, i * 140));
    row.animate([0, -4, 4, -3, 2, 0].map(x => ({ transform: 'translateX(' + x + 'px)' })), { duration: 420, delay: alvo.length * 140 });
    await pause(alvo.length * 140 + 900);
    row.classList.remove('queimando');
  }

  /* o círculo da magia (a mesma arte da pilha) surge no centro da arena com um círculo de runas girando */
  const RUNE_RING = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 4"/><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="1"/>'
    + [0, 60, 120, 180, 240, 300].map(a => '<path d="M50 6 53 12 50 18 47 12Z" fill="currentColor" transform="rotate(' + a + ' 50 50)"/>').join('') + '</svg>';
  function orb(c, id, color, size) {
    const el = make('fx-orbe', '<span class="fx-runas" style="color:' + color[1] + '">' + RUNE_RING + '</span><img alt="" src="' + ((typeof IMG_ART !== 'undefined' && IMG_ART[id]) || IMG_FULL[id] || '') + '">');
    el.style.cssText = 'left:' + (c.x - size / 2) + 'px;top:' + (c.y - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px;--brilho:' + color[1];
    put(el, null, 4000);
    el.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.18)', opacity: 1, offset: .6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'both' });
    el.querySelector('.fx-runas').animate([{ transform: 'rotate(0) scale(.8)' }, { transform: 'rotate(240deg) scale(1.35)' }], { duration: 1100, easing: 'ease-out', fill: 'both' });
    puff(c, color, 10, size * .9);
    /* solta: um clarão e o círculo some enquanto o efeito parte */
    el.solta = () => { el.animate([{ transform: 'scale(1)', opacity: 1, filter: 'brightness(1)' }, { transform: 'scale(1.3)', opacity: .9, filter: 'brightness(2)', offset: .3 }, { transform: 'scale(.4)', opacity: 0, filter: 'brightness(2)' }], { duration: 420, easing: 'ease-in', fill: 'both' }); setTimeout(() => el.remove(), 440); };
    return el;
  }
  const COR = { percepcao: 'luz', mun_fogo: 'fogo', mun_veneno: 'veneno', mun_incap: 'arcano', criar_mun: 'fogo', escudo_roch: 'terra', escudo_petreo: 'terra', pocao: 'cura', pocao_mana: 'raio', ritmo: 'raio', corrente: 'raio', comprar_equip: 'luz', espada_escudo: 'luz', resiliencia: 'luz', troca: 'arcano', transfiguracao: 'luz', magma: 'fogo', magma_campeao: 'fogo', lancas: 'terra', fissura: 'ar', remanejo: 'luz' };
  const MUNICAO = ['mun_fogo', 'mun_veneno', 'mun_incap'];

  const SPEAR = '<svg viewBox="0 0 120 30" aria-hidden="true"><defs><linearGradient id="lt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a06a"/><stop offset=".5" stop-color="#7a5230"/><stop offset="1" stop-color="#3d2615"/></linearGradient></defs><path d="M0 13 10 9 22 12 34 8 48 11 60 6 72 9 84 3 120 15 84 27 72 21 60 24 48 19 34 22 22 18 10 21 0 17Z" fill="url(#lt)" stroke="#2a180c" stroke-width="1.2"/><path d="M84 6 114 15 84 12 74 10Z" fill="#e6cfa2" opacity=".75"/><path d="M14 12 30 11M40 13 56 10M62 12 78 8" stroke="#e6cfa2" stroke-width="1.2" opacity=".55"/></svg>';
  const WIND_BLADE = '<svg viewBox="0 0 60 100" aria-hidden="true"><path d="M8 2C46 18 58 50 46 98 50 58 36 26 8 2Z" fill="#ffffffee" stroke="#d8eef5" stroke-width="2"/><path d="M14 10C40 26 50 52 44 84" fill="none" stroke="#8fb6c4" stroke-width="2" opacity=".7"/></svg>';
  /* projétil em linha reta (acelerando) com rastro; aim gira o desenho na direção do voo */
  function shot(cls, a, b, ms, color, trailSize, opt) {
    opt = opt || {};
    const el = make('fx-tiro ' + cls, opt.svg || '');
    el.style.left = a.x + 'px'; el.style.top = a.y + 'px';
    put(el, null, ms + 120);
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, dx = b.x - a.x, dy = b.y - a.y;
    const rot = opt.aim ? 'rotate(' + ang + 'deg)' : '';
    el.animate([{ transform: 'translate(-50%,-50%) translate(0,0) ' + rot + ' scale(.5)', opacity: 0 }, { opacity: 1, offset: .12 },
      { transform: 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) ' + rot + ' scale(1)' + (opt.spin ? ' rotate(' + opt.spin + 'deg)' : ''), opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' });
    const n = Math.max(5, Math.round(ms / 30));
    for (let i = 1; i < n; i++) {
      const u = i / n, e = u * u * .6 + u * .4;
      setTimeout(() => {
        const q = { x: a.x + dx * e, y: a.y + dy * e };
        if (opt.streaks) {
          const st = make('fx-risco'); st.style.cssText = 'left:' + q.x + 'px;top:' + q.y + 'px;transform:translate(-50%,-50%) rotate(' + ang + 'deg)';
          put(st, null, 420);
          st.animate([{ opacity: .8, transform: 'translate(-50%,-50%) rotate(' + ang + 'deg) scaleX(1)' }, { opacity: 0, transform: 'translate(-50%,-50%) rotate(' + ang + 'deg) scaleX(.2)' }], { duration: 380, fill: 'both' });
        } else {
          const t = dot({ x: q.x + rnd(-4, 4), y: q.y + rnd(-4, 4) }, trailSize * rnd(.5, 1), color);
          put(t, null, 600);
          t.animate([{ transform: 'scale(1)', opacity: .9 }, { transform: 'translateY(' + rnd(4, 14) + 'px) scale(.15)', opacity: 0 }], { duration: rnd(350, 550), fill: 'both' });
        }
      }, u * ms);
    }
    return new Promise(done => setTimeout(done, ms));
  }
  /* explosão de fogo: clarão, onda de choque e chamas para os lados */
  function explode(c, size) {
    burst(c);
    const ball = make('fx-explosao'); ball.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + size * 1.8 + 'px;height:' + size * 1.8 + 'px';
    put(ball, null, 800);
    ball.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: .95, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 0 }], { duration: 750, easing: 'ease-out', fill: 'both' });
    const ring = make('fx-onda-fogo'); ring.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + size + 'px;height:' + size + 'px';
    put(ring, null, 700);
    ring.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'both' });
    for (let i = 0; i < 16; i++) {
      const f = dot(c, rnd(8, 18), SPARK.fogo), a = rnd(0, Math.PI * 2), d = rnd(40, size * 1.1);
      put(f, null, 900);
      f.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d - 20) + 'px) scale(.2)', opacity: 0 }], { duration: rnd(450, 800), easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' });
    }
    puff(c, SPARK.fogo, 16, 70, 'up', 8);
  }

  async function cast(app, f, viewer, hidden) {
    await settled();
    const id = f.id, color = SPARK[COR[id] || 'arcano'];
    const hudEl = side => app.querySelectorAll('.hud')[side === viewer ? 1 : 0];
    const almaEl = side => { const h = hudEl(side); return h && h.querySelector('.alma'); };
    const arena = app.querySelector('.arena'), ar = arena && arena.getBoundingClientRect();
    const mid = ar ? center(ar) : { x: root.innerWidth / 2, y: root.innerHeight / 2 };
    const els = f.tgts.map(uid => app.querySelector('.unit[data-uid="' + uid + '"]')).filter(Boolean);
    const soulEl = f.soul ? almaEl(f.soul === 'alma' ? f.owner : 1 - f.owner) : null;
    const first = els[0] || soulEl;
    const rect = el => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
    const at = first ? center(first.getBoundingClientRect()) : mid;
    /* para onde vai o que é criado: a mão de quem conjurou */
    const handOf = () => { const h = app.querySelector(f.owner === viewer ? '.mesa>.hand' : '.mesa>.foehand'); if (!h) return null; const r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: f.owner === viewer ? r.bottom - 30 : r.top + 30 }; };
    /* munições: com Baldric em campo, saem dele; senão, do círculo da magia no centro */
    /* Disparo de Magma sai do Cleiton */
    const dono = MUNICAO.includes(id) ? /^baldric/ : /^magma/.test(id) ? /^cleiton/ : null;
    const baldric = dono && [...app.querySelectorAll('.unit[data-uid]')].find(u => { const x = (f.before && f.before.units ? f.before.units[f.owner] : []).find(v => String(v.uid) === u.dataset.uid); return x && dono.test(x.id); });
    let src = mid, o = null;
    if (baldric) {
      src = center(baldric.getBoundingClientRect());
      baldric.animate([{ filter: 'brightness(1)', transform: 'scale(1)' }, { filter: 'brightness(1.8) drop-shadow(0 0 12px ' + color[1] + ')', transform: 'scale(1.08)', offset: .5 }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 520, easing: 'ease-out' });
      puff(src, color, 10, 40, 'up', 7);
      await pause(380);
    } else {
      const size = Math.max(56, Math.min(110, (ar ? ar.height : 300) * .26));
      o = orb(mid, id, color, size);
      await pause(520);
    }
    const go = () => { if (o) o.solta(); };
    const dist = Math.hypot(at.x - src.x, at.y - src.y), fly = Math.round(Math.max(380, Math.min(620, 300 + dist * .6)));
    if (id === 'percepcao') {
      /* onda dourada atravessa a mesa e tira a cor do ambiente; a mão inimiga aparece, ligada por fios ao círculo */
      go(); play('sino'); play('wind', 0.1);
      const onda = make('fx-onda-maya'); put(onda, { left: mid.x - 20, top: mid.y - 20, width: 40, height: 40 }, 1500);
      onda.animate([{ transform: 'scale(.2)', opacity: .9 }, { transform: 'scale(' + Math.max(root.innerWidth, root.innerHeight) / 18 + ')', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      { const veu = make('fx-veu-cinza'); put(veu, { left: 0, top: 0, width: root.innerWidth, height: root.innerHeight }, 2500); veu.animate([{ opacity: 0 }, { opacity: .65, offset: .25 }, { opacity: .65, offset: .8 }, { opacity: 0 }], { duration: 2400, easing: 'ease-in-out', fill: 'both' }); }
      const ids = f.revela || [];
      if (ids.length) {
        play('cordas', 0.35);
        const w = Math.min(86, root.innerWidth / (ids.length + 2)), top = mid.y - w * 1.4 - 24;
        ids.forEach((cid, i) => {
          const x = mid.x + (i - (ids.length - 1) / 2) * (w + 10);
          const c = make('fx-revelada'); c.style.backgroundImage = 'url(' + IMG_FULL[cid] + ')';
          put(c, { left: x - w / 2, top, width: w, height: w * 1.4 }, 2200);
          c.animate([{ opacity: 0, transform: 'translateY(-30px) rotateY(90deg)' }, { opacity: 1, transform: 'none', offset: .3 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 2100, delay: i * 90, easing: 'ease-out', fill: 'both' });
          setTimeout(() => fio({ x: mid.x, y: mid.y }, { x, y: top + w * 1.4 }, { arc: 20, life: 1500, ms: 380 }).some(500), 300 + i * 90);
        });
      }
      await pause(2200);
    } else if (id === 'magma' || id === 'magma_campeao') {
      /* tiro de magma: sai do Cleiton (ou do círculo), pinga brasas pelo caminho e explode no alvo */
      go(); play('fireball');
      await shot('fx-magma', src, at, Math.round(fly * 1.05), SPARK.fogo, 26, { spin: 540 });
      play('magmahit'); explode(at, Math.max(130, first ? first.getBoundingClientRect().width * 1.5 : 130));
      if (els[0]) tint(rect(els[0]), 'radial-gradient(circle,#ff5a1ecc,transparent 72%)', 900); shake(first);
      await pause(750);
    } else if (id === 'lancas') {
      /* uma lança de terra para cada alvo escolhido, uma depois da outra */
      go();
      for (const e of els) {
        const c = center(e.getBoundingClientRect());
        play('wind');
        await shot('fx-lanca', src, c, 460, SPARK.terra, 14, { svg: SPEAR, aim: true });
        play('spike'); shake(e);
        puff(c, SPARK.terra, 14, 60);
        for (let i = 0; i < 9; i++) {
          const r = dot(c, rnd(5, 10), SPARK.terra); r.style.borderRadius = '2px'; put(r, null, 900);
          const a = rnd(0, Math.PI * 2), d = rnd(30, 80);
          r.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 40) + 'px) rotate(' + rnd(-300, 300) + 'deg)', opacity: 0 }], { duration: rnd(500, 850), easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' });
        }
        await pause(140);
      }
      await pause(450);
    } else if (id === 'fissura') {
      /* lâmina de vento: sai do aliado escolhido e corta o inimigo */
      go();
      const ally = els[0], foe = els[1] || els[0];
      const a = ally ? center(ally.getBoundingClientRect()) : src, b = foe ? center(foe.getBoundingClientRect()) : at;
      if (ally) { ally.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1) rotate(-4deg)', offset: .4 }, { transform: 'scale(1)' }], { duration: 480 }); puff(a, SPARK.ar, 16, 54, 'up', 6); }
      await pause(260);
      play('wind');
      await shot('fx-lamina', a, b, 520, SPARK.ar, 8, { svg: WIND_BLADE, aim: true, streaks: true });
      play('slash');
      if (foe) {
        const r = rect(foe), cut = make('fx-corte');
        put(cut, { left: r.left - r.width * .2, top: r.top + r.height / 2 - 3, width: r.width * 1.4, height: 6 }, 700);
        cut.animate([{ transform: 'rotate(-28deg) scaleX(0)', opacity: 1 }, { transform: 'rotate(-28deg) scaleX(1)', opacity: 1, offset: .4 }, { transform: 'rotate(-28deg) scaleX(1)', opacity: 0 }], { duration: 600, fill: 'both' });
        shake(foe);
      }
      puff(b, SPARK.ar, 22, 80);
      await pause(600);
    } else if (id === 'mun_fogo') {
      play('attack'); go(); await comet(src, at, SPARK.fogo, fly, 30, 70);
      play('hit'); burst(at); puff(at, SPARK.fogo, 18, 80); if (els[0]) tint(rect(els[0]), 'radial-gradient(circle,#ff7a2e99,transparent 70%)', 600); shake(first);
      await pause(520);
    } else if (id === 'mun_veneno') {
      play('attack'); go(); await comet(src, at, SPARK.veneno, fly + 60, 24, 110);
      play('hit'); puff(at, SPARK.veneno, 18, 60, 'up'); if (els[0]) { tint(rect(els[0]), 'linear-gradient(#4fcf3a99,#1f7a1599)', 1100); puff({ x: at.x, y: els[0].getBoundingClientRect().top + 10 }, SPARK.veneno, 8, 36, 'down', 6); }
      await pause(900);
    } else if (id === 'mun_incap') {
      play('attack'); go(); await comet(src, at, SPARK.arcano, fly, 22, 40);
      play('zap'); if (els[0]) { tint(rect(els[0]), 'repeating-linear-gradient(45deg,#c9a8ff88 0 4px,transparent 4px 9px)', 900); const q = rect(els[0]); for (const k of [0.3, 0.7]) bolt({ x: q.left, y: q.top + q.height * k }, { x: q.left + q.width, y: q.top + q.height * (1 - k) }, SPARK.arcano, 500); }
      puff(at, SPARK.arcano, 10, 50);
      await pause(800);
    } else if (id === 'criar_mun' || id === 'comprar_equip' || id === 'espada_escudo') {
      /* o que é criado sai do círculo e voa para a mão de quem conjurou */
      play('rise'); go();
      const isFlask = id === 'criar_mun', w = isFlask ? 36 : 48, h = isFlask ? 48 : 48;
      const ic = isFlask ? make('fx-flask', '<svg viewBox="0 0 24 32"><path d="M9 2h6v2h-1v7l6 14a3 3 0 0 1-3 5H7a3 3 0 0 1-3-5l6-14V4H9z" fill="#ffd9a0aa" stroke="#fff3d6" stroke-width="1.4"/><path d="M7 21h10l3 5a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3z" fill="#ff9a2e"/></svg>') : make('fx-gear', tokenIcon('both'));
      ic.style.cssText = 'left:' + (src.x - w / 2) + 'px;top:' + (src.y - h / 2) + 'px';
      put(ic, null, 1700);
      const end = handOf() || { x: src.x, y: src.y - 80 }, dx = end.x - src.x, dy = end.y - src.y;
      ic.animate([{ transform: 'translate(0,0) scale(.3) rotate(-20deg)', opacity: 0 }, { transform: 'translate(0,-34px) scale(1.25) rotate(8deg)', opacity: 1, offset: .35 }, { transform: 'translate(' + dx * .5 + 'px,' + (dy * .5 - 60) + 'px) scale(1) rotate(0)', opacity: 1, offset: .7 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.45)', opacity: 0 }], { duration: 1300, easing: 'ease-in-out', fill: 'both' });
      puff(src, isFlask ? SPARK.fogo : SPARK.luz, 14, 56, 'up', 6);
      await pause(1250);
    } else if (id === 'escudo_roch' || id === 'escudo_petreo') {
      go(); play('attack'); await comet(src, at, SPARK.terra, fly, 26, 50);
      play('quake'); const r = els[0] && rect(els[0]);
      if (r) {
        const sh = make('fx-earth', '<svg viewBox="0 0 100 120" preserveAspectRatio="none"><path d="M50 4 94 22V62C94 92 70 110 50 116 30 110 6 92 6 62V22Z" fill="#9a6b3e" stroke="#e0c9a0" stroke-width="4"/><path d="M50 4V116M6 40H94M16 80H84" stroke="#5e3f22" stroke-width="3" opacity=".6"/></svg>');
        put(sh, { left: r.left - r.width * .08, top: r.top, width: r.width * 1.16, height: r.height }, 1500);
        sh.animate([{ transform: 'translateY(40%) scaleY(.2)', opacity: 0 }, { transform: 'translateY(0) scaleY(1.06)', opacity: 1, offset: .35 }, { transform: 'scaleY(1)', opacity: 1, offset: .75 }, { transform: 'scaleY(1)', opacity: 0 }], { duration: 1350, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
        for (let i = 0; i < 18; i++) {
          const d = dot({ x: r.left + rnd(0, r.width), y: r.top + r.height }, rnd(5, 10), SPARK.terra);
          d.style.borderRadius = '2px'; d.style.clipPath = 'polygon(50% 0,100% 100%,0 100%)';
          put(d, null, 1600);
          d.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: 'translateY(' + -rnd(40, r.height * 1.1) + 'px) rotate(' + rnd(-200, 200) + 'deg)', opacity: 1, offset: .5 }, { transform: 'translateY(' + rnd(0, 14) + 'px) rotate(' + rnd(-300, 300) + 'deg)', opacity: 0 }], { duration: rnd(900, 1400), delay: rnd(0, 350), easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'both' });
        }
      }
      setTimeout(() => play('barrier'), 350);
      await pause(1250);
    } else if (id === 'pocao' || id === 'pocao_mana') {
      const mana = id === 'pocao_mana';
      let end = at;
      if (mana) { const g = app.querySelector('.recursos.' + (f.owner === viewer ? 'meus' : 'deles') + ' .gems'); if (g) end = center(g.getBoundingClientRect()); }
      go(); await comet(src, end, mana ? SPARK.raio : SPARK.cura, fly, 24, 60);
      play('heal'); puff({ x: end.x, y: end.y + 10 }, mana ? SPARK.raio : SPARK.cura, 18, 40, 'up', 8);
      if (!mana) {
        const plus = make('fx-plus', '+'); plus.style.cssText = 'left:' + (end.x - 16) + 'px;top:' + (end.y - 24) + 'px'; put(plus, null, 1100);
        plus.animate([{ transform: 'translateY(10px) scale(.4)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.2)', opacity: 1, offset: .4 }, { transform: 'translateY(-44px) scale(1)', opacity: 0 }], { duration: 1000, fill: 'both' });
        if (els[0]) tint(rect(els[0]), 'radial-gradient(circle,#8cf0a0aa,transparent 70%)', 800);
      }
      await pause(900);
    } else if (id === 'transfiguracao' || id === 'resiliencia') {
      go(); await comet(src, at, SPARK.luz, fly, 26, 40);
      play(id === 'resiliencia' ? 'barrier' : 'rise'); const r = els[0] && rect(els[0]);
      if (r && id !== 'resiliencia') {
        const beam = make('fx-beam'); put(beam, { left: r.left - r.width * .15, top: r.top - 200, width: r.width * 1.3, height: r.height + 220 }, 1500);
        beam.animate([{ opacity: 0, transform: 'scaleX(.2)' }, { opacity: 1, transform: 'scaleX(1)', offset: .3 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: 'scaleX(.6)' }], { duration: 1300, fill: 'both' });
      }
      if (r && id === 'resiliencia') {
        const b = make('fx-bolha'); put(b, { left: r.left - r.width * .1, top: r.top - r.height * .05, width: r.width * 1.2, height: r.height * 1.1 }, 1300);
        b.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: .4 }, { transform: 'scale(1)', opacity: .9, offset: .75 }, { transform: 'scale(1.1)', opacity: 0 }], { duration: 1200, easing: 'ease-out', fill: 'both' });
      }
      puff({ x: at.x, y: at.y + 30 }, SPARK.luz, 22, 46, 'up', 7);
      await pause(1200);
    } else if (id === 'ritmo') {
      go(); await comet(src, at, SPARK.raio, fly - 80, 22, 20);
      play('slash'); const r = els[0];
      if (r) for (let i = 1; i <= 3; i++) {
        const ghost = make('fx-lunge eco'); ghost.appendChild(r.cloneNode(true)); put(ghost, rect(r), 900);
        ghost.animate([{ transform: 'translateX(0)', opacity: .65, filter: 'hue-rotate(160deg) saturate(2)' }, { transform: 'translateX(' + (-i * 26) + 'px)', opacity: 0, filter: 'hue-rotate(160deg) saturate(2)' }], { duration: 560, delay: i * 70, fill: 'both' });
        bolt({ x: at.x - 10, y: at.y + (i - 2) * 20 }, { x: at.x - 90, y: at.y + (i - 2) * 20 }, SPARK.raio, 400);
      }
      puff(at, SPARK.raio, 10, 50);
      await pause(800);
    } else if (id === 'corrente') {
      /* o primeiro raio sai do círculo da magia e depois salta de inimigo em inimigo */
      play('thunder'); go(); let prev = src;
      for (const e of els) {
        const c = center(e.getBoundingClientRect());
        bolt(prev, c, SPARK.raio, 520); puff(c, SPARK.raio, 8, 40); tint(rect(e), 'radial-gradient(circle,#78d6ffaa,transparent 70%)', 520);
        prev = c; play('zap'); await pause(260);
      }
      await pause(500);
    } else {
      go();
      if (first) { await comet(src, at, color, fly, 24, 50); play('hit'); puff(at, color, 14, 56); }
      else { play('rise'); puff(src, color, 14, 56, 'up'); }
      await pause(600);
    }
  }

  /* Temporal: a carta volta no tempo (fica sépia, um relógio gira para trás sobre ela, ecos voltam para o lugar e o dano some) */
  async function temporal(app, uids, heal) {
    await settled();
    const els = uids.map(uid => app.querySelector('.unit[data-uid="' + uid + '"]')).filter(Boolean);
    if (!els.length) { if (heal) heal(); return; }
    play('rewindsoft');
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const box = { left: r.left, top: r.top, width: r.width, height: r.height };
      const sep = make('fx-sepia'); put(sep, box, 1300);
      sep.animate([{ opacity: 0 }, { opacity: .75, offset: .2 }, { opacity: .75, offset: .7 }, { opacity: 0 }], { duration: 1250, fill: 'both' });
      const c = make('fx-relogio', CLOCK); const s = Math.min(r.width, r.height) * 1.15;
      put(c, { left: r.left + r.width / 2 - s / 2, top: r.top + r.height / 2 - s / 2, width: s, height: s }, 1300);
      c.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)', offset: .2 }, { opacity: 1, offset: .75 }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 1250, fill: 'both' });
      c.querySelector('.rg-minuto').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-1080deg)' }], { duration: 1100, easing: 'ease-in-out', fill: 'both' });
      c.querySelector('.rg-hora').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-90deg)' }], { duration: 1100, easing: 'ease-in-out', fill: 'both' });
      for (let i = 0; i < 4; i++) {
        const g = make('fx-eco'); g.appendChild(el.cloneNode(true)); put(g, box, 1000);
        const dx = rnd(-40, 40), dy = rnd(-30, 30);
        g.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.06)', opacity: 0 }, { opacity: .45, offset: .3 }, { transform: 'none', opacity: 0 }], { duration: 650, delay: 150 + i * 120, easing: 'ease-in', fill: 'both' });
      }
    }
    await pause(700);
    if (heal) heal();
    const again = uids.map(uid => app.querySelector('.unit[data-uid="' + uid + '"]')).filter(Boolean);
    for (const el of again) { el.animate([{ filter: 'brightness(1.8) sepia(.4)' }, { filter: 'none' }], { duration: 600 }); puff(center(el.getBoundingClientRect()), SPARK.cura, 10, 40, 'up', 6); }
    await pause(650);
  }

  /* Lobo Atroz: surge da névoa, com um uivo */
  async function howl(app, f, hidden) {
    await settled();
    const el = app.querySelector('.unit[data-uid="' + f.uid + '"]');
    if (!el) return;
    const r = el.getBoundingClientRect(), c = center(r);
    el.style.visibility = 'hidden'; hidden.add(f.uid);
    play('howl');
    for (let i = 0; i < 3; i++) {
      const ring = make('fx-howl'); ring.style.cssText = 'left:' + c.x + 'px;top:' + (c.y - 10) + 'px'; put(ring, null, 1400);
      ring.animate([{ transform: 'translate(-50%,-50%) scale(.2,.1)', opacity: .8 }, { transform: 'translate(-50%,-110%) scale(2.2,1.3)', opacity: 0 }], { duration: 1000, delay: i * 260, easing: 'ease-out', fill: 'both' });
    }
    puff({ x: c.x, y: c.y + r.height * .3 }, ['#d8d8e8', '#8b8ba0', '#4a4a60'], 16, r.width, 'up', 16);
    await pause(520);
    el.style.visibility = '';
    hidden.delete(f.uid);
    el.animate([{ transform: 'scale(.55)', opacity: 0, filter: 'brightness(2.4)' }, { transform: 'scale(1.1)', opacity: 1, filter: 'brightness(1.6)', offset: .6 }, { transform: 'scale(1)', opacity: 1, filter: 'none' }], { duration: 560, easing: 'cubic-bezier(.2,1.2,.4,1)' });
    await pause(700);
  }

  /* flecha de Filipe */
  async function arrow(app, f) {
    await settled();
    const a = app.querySelector('.unit[data-uid="' + f.src + '"]'), b = app.querySelector('.unit[data-uid="' + f.tgt + '"]');
    if (!a || !b) return;
    const s = center(a.getBoundingClientRect()), e = center(b.getBoundingClientRect());
    const ang = Math.atan2(e.y - s.y, e.x - s.x), len = Math.hypot(e.x - s.x, e.y - s.y);
    const sh = make('fx-arrow', '<svg viewBox="0 0 70 12"><path d="M2 6H62" stroke="#e8d9b0" stroke-width="2.4"/><path d="M62 1 70 6 62 11Z" fill="#d6d6e0"/><path d="M2 6 10 1M2 6 10 11M10 6 16 1M10 6 16 11" stroke="#c94a3a" stroke-width="2" fill="none"/></svg>');
    sh.style.cssText = 'left:' + (s.x - 35) + 'px;top:' + (s.y - 6) + 'px';
    put(sh, null, 800);
    play('arrow');
    const arcY = -Math.min(40, len * .12);
    sh.animate([{ transform: 'translate(0,0) rotate(' + ang + 'rad) scale(.6)', opacity: 0 }, { opacity: 1, offset: .1 }, { transform: 'translate(' + (e.x - s.x) / 2 + 'px,' + ((e.y - s.y) / 2 + arcY) + 'px) rotate(' + ang + 'rad)', offset: .5 }, { transform: 'translate(' + (e.x - s.x) + 'px,' + (e.y - s.y) + 'px) rotate(' + ang + 'rad)', opacity: 1 }], { duration: 420, easing: 'ease-in', fill: 'both' });
    await pause(400);
    play('hit'); burst(e); puff(e, SPARK.fogo, 8, 40);
    await pause(260);
  }

  /* Dante, Templário de Lúmen: a cruz de Lúmen se ergue sobre ele, um raio de luz vai até o alvo,
     uma coluna de luz desce sobre o alvo com a cruz gravada, faíscas sobem e o "+2" flutua */
  const CRUZ_LUMEN = '<svg viewBox="0 0 60 90" aria-hidden="true"><defs><linearGradient id="cl-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe8"/><stop offset=".55" stop-color="#ffd76a"/><stop offset="1" stop-color="#c9902a"/></linearGradient></defs>'
    + '<path d="M26 2h8v16h14v-5h6v16h-6v-5H34v12h20v-5h6v16h-6v-5H34v42h-8V44H6v5H0V33h6v5h20V26H12v5H6V15h6v5h14z" fill="url(#cl-g)" stroke="#fff6d0" stroke-width="1.2"/>'
    + '<path d="M30 6v80" stroke="#c0392b" stroke-width="2.2" opacity=".55"/></svg>';
  async function heal(app, f, mine, after) {
    await settled();
    const srcEl = f.src != null && app.querySelector('.unit[data-uid="' + f.src + '"]');
    const tgtEl = f.tgt === 'alma' ? app.querySelector(mine ? '.hud.mine .alma' : '.hud:not(.mine) .alma') : app.querySelector('.unit[data-uid="' + f.tgt + '"]');
    if (!tgtEl) { after(); return; }
    const tr = tgtEl.getBoundingClientRect(), e = center(tr);
    if (srcEl) {
      const sr = srcEl.getBoundingClientRect(), s0 = center(sr);
      play('rise');
      tint({ left: sr.left, top: sr.top, width: sr.width, height: sr.height }, 'radial-gradient(circle,#fff3c066,transparent 65%)', 900);
      const cruz = make('fx-cruz', CRUZ_LUMEN), w = Math.max(34, sr.width * .6);
      put(cruz, { left: s0.x - w / 2, top: sr.top - w * 1.1, width: w, height: w * 1.5 }, 1300);
      cruz.animate([{ transform: 'translateY(30%) scale(.3)', opacity: 0 }, { transform: 'translateY(0) scale(1.1)', opacity: 1, offset: .35 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'translateY(-20%) scale(.8)', opacity: 0 }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
      puff({ x: s0.x, y: sr.top + sr.height * .3 }, SPARK.luz, 10, sr.width * .6, 'up', 6);
      await pause(650);
      if (f.src !== f.tgt) await comet({ x: s0.x, y: sr.top }, e, SPARK.luz, 520, 22, 70);
    }
    /* feixe de luz curto, só sobre o alvo (antes descia do alto da tela e clareava a mesa inteira) */
    play('heal');
    const colW = Math.max(28, tr.width * .7), colH = tr.height * 1.5;
    const col = make('fx-coluna');
    put(col, { left: e.x - colW / 2, top: tr.bottom + 4 - colH, width: colW, height: colH }, 1400);
    col.animate([{ transform: 'scaleX(.1)', opacity: 0 }, { transform: 'scaleX(1)', opacity: .7, offset: .25 }, { transform: 'scaleX(.9)', opacity: .55, offset: .65 }, { transform: 'scaleX(.2)', opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'both' });
    const g = make('fx-cruz grande', CRUZ_LUMEN), gw = Math.max(30, tr.width * .55);
    put(g, { left: e.x - gw / 2, top: e.y - gw * .8, width: gw, height: gw * 1.5 }, 1300);
    g.animate([{ transform: 'scale(1.8)', opacity: 0 }, { transform: 'scale(1)', opacity: .95, offset: .3 }, { transform: 'scale(1)', opacity: .8, offset: .65 }, { transform: 'scale(.9) translateY(-12%)', opacity: 0 }], { duration: 1250, easing: 'ease-out', fill: 'both' });
    tint({ left: tr.left, top: tr.top, width: tr.width, height: tr.height }, 'radial-gradient(circle,#8cf0a066,#ffe99b22 50%,transparent 70%)', 1000);
    await pause(380);
    after();
    puff({ x: e.x, y: tr.bottom - 6 }, SPARK.cura, 10, tr.width * .55, 'up', 6);
    puff({ x: e.x, y: tr.bottom - 6 }, SPARK.luz, 5, tr.width * .45, 'up', 4);
    const plus = make('fx-plus', '+' + (f.amt || 2));
    plus.style.cssText = 'left:' + (e.x - 30) + 'px;top:' + (e.y - 24) + 'px;width:60px';
    put(plus, null, 1300);
    plus.animate([{ transform: 'translateY(10px) scale(.4)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.2)', opacity: 1, offset: .35 }, { transform: 'translateY(-50px) scale(1)', opacity: 0 }], { duration: 1200, fill: 'both' });
    await pause(900);
  }

  /* dano na Alma: impacto (o cristal encolhe e brilha), a racha nova acende, lascas saltam e fios de espírito sobem.
     Sem tremer a tela: o golpe fica no cristal. */
  function almaFere(alma, perda) {
    const orb = alma.querySelector('.orb');
    if (!orb) return;
    const r = orb.getBoundingClientRect(), c = center(r), w = r.width, tom = alma.classList.contains('trevas') ? ' trevas' : '';
    orb.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.86)', filter: 'brightness(1.8)', offset: 0.16 }, { transform: 'scale(1.08)', filter: 'brightness(1.25)', offset: 0.42 }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 560, easing: 'ease-out' });
    orb.classList.remove('ferida'); void orb.offsetWidth; orb.classList.add('ferida');
    setTimeout(() => orb.classList.remove('ferida'), 800);
    if (calm()) return;
    const onda = make('fx-alma-onda' + tom);
    onda.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + w + 'px;height:' + w + 'px';
    put(onda, null, 600);
    onda.animate([{ transform: 'translate(-50%,-50%) scale(.9)', opacity: 0.9 }, { transform: 'translate(-50%,-50%) scale(2.3)', opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' });
    const n = Math.min(10, 4 + perda * 2);
    for (let i = 0; i < n; i++) {
      const bit = make('fx-alma-lasca' + tom), sz = rnd(3, 7) * Math.max(0.8, w / 34), a = rnd(0, Math.PI * 2), far = rnd(w * 0.7, w * 1.6);
      bit.style.cssText = 'left:' + (c.x - sz / 2) + 'px;top:' + (c.y - sz / 2) + 'px;width:' + sz + 'px;height:' + sz + 'px';
      put(bit, null, 800);
      bit.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * far + 'px,' + (Math.sin(a) * far + w * 0.5) + 'px) rotate(' + rnd(-260, 260) + 'deg) scale(.4)', opacity: 0 }], { duration: rnd(450, 700), easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    }
    for (let i = 0; i < 4 + perda; i++) {
      const fio = make('fx-alma-fio' + tom), x = c.x + rnd(-w * 0.3, w * 0.3), dx = rnd(-w * 0.4, w * 0.4), up = rnd(w * 0.9, w * 1.8);
      fio.style.cssText = 'left:' + (x - 3) + 'px;top:' + (c.y - 8) + 'px';
      put(fio, null, 1200);
      fio.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: 'translate(' + dx * 0.4 + 'px,' + -up * 0.35 + 'px) scale(1)', opacity: 0.95, offset: 0.25 }, { transform: 'translate(' + -dx * 0.3 + 'px,' + -up * 0.7 + 'px) scale(.9)', opacity: 0.6, offset: 0.6 }, { transform: 'translate(' + dx + 'px,' + -up + 'px) scale(.4)', opacity: 0 }], { duration: rnd(800, 1100), delay: 120 + i * 40, easing: 'ease-out', fill: 'both' });
    }
  }

  /* pedaço irregular do cristal: uma cunha do círculo com bordas quebradas */
  function cunha(a0, a1) {
    const pts = [[50 + rnd(-8, 8), 50 + rnd(-8, 8)]], passos = 3;
    for (let k = 0; k <= passos; k++) {
      const a = a0 + (a1 - a0) * k / passos, rr = k === 0 || k === passos ? 52 : rnd(46, 54);
      pts.push([50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr]);
    }
    pts.splice(1, 0, [50 + Math.cos(a0) * rnd(20, 32), 50 + Math.sin(a0) * rnd(20, 32)]);
    pts.push([50 + Math.cos(a1) * rnd(20, 32), 50 + Math.sin(a1) * rnd(20, 32)]);
    return 'polygon(' + pts.map(p => p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%').join(',') + ')';
  }
  /* rachaduras da fratura final: raios tortos do centro até a borda, com galhos */
  function fraturaSVG() {
    let d = '';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + rnd(-0.25, 0.25);
      let x = 50 + rnd(-4, 4), y = 50 + rnd(-4, 4);
      d += '<path pathLength="1" style="--i:' + i + '" d="M' + x.toFixed(1) + ' ' + y.toFixed(1);
      for (let k = 1; k <= 3; k++) {
        const rr = k * 16 + rnd(-3, 3), b = a + rnd(-0.3, 0.3);
        x = 50 + Math.cos(b) * rr; y = 50 + Math.sin(b) * rr;
        d += ' L' + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      d += '"/>';
      if (i % 2 === 0) {
        const b = a + rnd(0.4, 0.7), x0 = 50 + Math.cos(a) * 28, y0 = 50 + Math.sin(a) * 28;
        d += '<path pathLength="1" d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' L' + (50 + Math.cos(b) * 42).toFixed(1) + ' ' + (50 + Math.sin(b) * 42).toFixed(1) + '"/>';
      }
    }
    return '<svg viewBox="0 0 100 100" width="100%" height="100%">' + d + '</svg>';
  }

  /* fim da partida: a última Alma se rompe em 4 tempos — impacto (pulso), fratura luminosa (rachaduras correndo,
     o cristal vibra de leve), ruptura (pedaços irregulares voam e o espírito escapa) e dissipação (poeira de luz
     e rastros que sobem e somem). Brilho colorido e suave, sem clarão branco nem tremor da tela. Depois, o estandarte. */
  async function victory(app, text, loser, viewer, mood) {
    const hud = app.querySelectorAll('.hud')[loser === viewer ? 1 : 0], orb = hud && hud.querySelector('.orb');
    if (orb) {
      const r = orb.getBoundingClientRect(), c = center(r), w = Math.max(28, r.width), tom = hud.querySelector('.alma.trevas') ? ' trevas' : '';
      const fundo = getComputedStyle(orb).backgroundImage;
      play('almaFinal');
      if (calm()) {
        orb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
        await pause(700);
      } else {
        /* 1. impacto */
        orb.animate([{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.8)', filter: 'brightness(1.9)', offset: 0.3 }, { transform: 'scale(1.12)', filter: 'brightness(1.4)' }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
        const onda = make('fx-alma-onda' + tom);
        onda.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + w + 'px;height:' + w + 'px';
        put(onda, null, 700);
        onda.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(3)', opacity: 0 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
        await pause(260);
        /* 2. fratura luminosa: as rachaduras correm do centro à borda enquanto o cristal vibra e a luz vaza */
        const fr = make('fx-alma-fratura' + tom, fraturaSVG());
        fr.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + w * 1.12 + 'px;height:' + w * 1.12 + 'px';
        put(fr, null, 900);
        fr.querySelectorAll('path').forEach((p, i) => {
          p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1';
          p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 320, delay: i * 28, easing: 'ease-in', fill: 'forwards' });
        });
        orb.animate([0, 1, -1.2, 1.4, -1, 1.2, -1.4, 0.8, 0].map((x, i) => ({ transform: 'translate(' + x + 'px,' + (i % 2 ? -x : x) * 0.6 + 'px) scale(1.12)', filter: 'brightness(' + (1.4 + i * 0.08) + ')' })), { duration: 380, fill: 'forwards' });
        const bloom = make('fx-alma-bloom' + tom);
        bloom.style.cssText = 'left:' + c.x + 'px;top:' + c.y + 'px;width:' + w * 3 + 'px;height:' + w * 3 + 'px';
        put(bloom, null, 1500);
        bloom.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0.8, offset: 0.35 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 1400, easing: 'ease-out', fill: 'forwards' });
        await pause(380);
        /* 3. ruptura: o cristal some e vira pedaços irregulares que voam com giro e caem; o espírito escapa para cima */
        orb.style.visibility = 'hidden';
        fr.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
        const N = 11, base = rnd(0, Math.PI * 2);
        for (let i = 0; i < N; i++) {
          const a0 = base + i / N * Math.PI * 2, a1 = base + (i + 1) / N * Math.PI * 2, am = (a0 + a1) / 2, far = rnd(w * 1.4, w * 3);
          const pc = make('fx-alma-pedaco' + tom, '<i></i>');
          pc.style.cssText = 'left:' + (c.x - w / 2) + 'px;top:' + (c.y - w / 2) + 'px;width:' + w + 'px;height:' + w + 'px';
          const inner = pc.firstChild;
          inner.style.background = fundo;
          inner.style.clipPath = cunha(a0, a1);
          put(pc, null, 1500);
          pc.animate([{ transform: 'translate(0,0) rotate(0) scale(1.1)', opacity: 1 },
            { transform: 'translate(' + Math.cos(am) * far * 0.6 + 'px,' + Math.sin(am) * far * 0.6 + 'px) rotate(' + rnd(-160, 160) + 'deg) scale(.9)', opacity: 1, offset: 0.4 },
            { transform: 'translate(' + Math.cos(am) * far + 'px,' + (Math.sin(am) * far + w * 1.2) + 'px) rotate(' + rnd(-360, 360) + 'deg) scale(.35)', opacity: 0 }],
          { duration: rnd(1000, 1350), easing: 'cubic-bezier(.15,.75,.45,1)', fill: 'forwards' });
        }
        for (let i = 0; i < 9; i++) {
          const es = make('fx-alma-espirito' + tom), dx = rnd(-w, w), up = rnd(w * 2.2, w * 4);
          es.style.cssText = 'left:' + (c.x - 7) + 'px;top:' + (c.y - 17) + 'px';
          put(es, null, 2200);
          es.animate([{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: 'translate(' + dx * 0.3 + 'px,' + -up * 0.3 + 'px) scale(1) rotate(' + dx * 0.2 + 'deg)', opacity: 0.9, offset: 0.2 },
            { transform: 'translate(' + -dx * 0.4 + 'px,' + -up * 0.65 + 'px) scale(1.15) rotate(' + -dx * 0.2 + 'deg)', opacity: 0.55, offset: 0.6 }, { transform: 'translate(' + dx + 'px,' + -up + 'px) scale(1.4)', opacity: 0 }],
          { duration: rnd(1500, 2000), delay: i * 45, easing: 'ease-out', fill: 'both' });
        }
        /* 4. dissipação: poeira de luz com rastro, que se espalha, sobe e some */
        for (let i = 0; i < 26; i++) {
          const po = make('fx-alma-poeira' + tom), a = rnd(0, Math.PI * 2), far = rnd(w * 0.8, w * 2.6), x1 = Math.cos(a) * far, y1 = Math.sin(a) * far - w * 0.6, ang = Math.atan2(y1, x1) * 180 / Math.PI;
          po.style.cssText = 'left:' + (c.x - 6) + 'px;top:' + (c.y - 1) + 'px';
          put(po, null, 2300);
          po.animate([{ transform: 'translate(0,0) rotate(' + ang + 'deg) scaleX(.3)', opacity: 0 }, { transform: 'translate(' + x1 * 0.5 + 'px,' + y1 * 0.5 + 'px) rotate(' + ang + 'deg) scaleX(1.4)', opacity: 1, offset: 0.25 },
            { transform: 'translate(' + x1 + 'px,' + (y1 - w * 0.8) + 'px) rotate(' + (ang - 50) + 'deg) scaleX(.4)', opacity: 0 }],
          { duration: rnd(1200, 1900), delay: rnd(120, 520), easing: 'ease-out', fill: 'both' });
        }
        await pause(950);
      }
    }
    const scene = make('fx-fim', endHTML(mood || 'vitoria', text, '', true));
    scene.querySelector('.titulo').textContent = text;
    put(scene, null, 6500);
    await pause(4200);
    scene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 200, fill: 'forwards' });
  }

  /* o estandarte do fim (como nos jogos de cartas): coroa com a gema, haste com pontas de lança,
     pano de couro com bordas de ouro e franjas, chamas atrás. Vitória: carmesim e ouro, chamas douradas;
     derrota: pano de trevas, ferro, coroa rachada e chamas violeta; empate: carmesim e ouro, gema de prata. */
  function estandarte(mood) {
    const m = mood === 'derrota' ? 'd' : mood === 'empate' ? 'e' : 'v', id = k => k + '-' + m;
    const C = {
      v: { m1: '#fff3c4', m2: '#d9a94e', m3: '#6e4618', p1: '#9a1428', p2: '#3e0612', g1: '#fffbe8', g2: '#ffd36a', g3: '#a8641a', f1: '#fff1b0', f2: '#ffb030', f3: '#c2410c' },
      e: { m1: '#fff3c4', m2: '#d9a94e', m3: '#6e4618', p1: '#7a1424', p2: '#2e060e', g1: '#ffffff', g2: '#c9d3e0', g3: '#56627a', f1: '#fff1b0', f2: '#e0a040', f3: '#8a3a0c' },
      d: { m1: '#e6dcf2', m2: '#8a7a9c', m3: '#2e2238', p1: '#3a1450', p2: '#0c0414', g1: '#e8c8ff', g2: '#8a4cff', g3: '#2a0a4a', f1: '#d9b8ff', f2: '#7a3ad0', f3: '#2a0a40' }
    }[m];
    const met = 'url(#' + id('met') + ')';
    const B = 215, chama = (x, h, w, d, l) => { l = l || 0; return '<path class="chama" style="--d:' + d + 's" d="M' + x + ' ' + B + ' C' + (x - w) + ' ' + (B - h * 0.35) + ' ' + (x - w * 0.3 + l * 0.5) + ' ' + (B - h * 0.6) + ' ' + (x + l) + ' ' + (B - h) + ' C' + (x + w * 0.1 + l * 0.6) + ' ' + (B - h * 0.7) + ' ' + (x + w) + ' ' + (B - h * 0.45) + ' ' + (x + w * 0.6) + ' ' + (B - h * 0.15) + ' C' + (x + w * 0.45) + ' ' + (B - h * 0.05) + ' ' + (x + w * 0.2) + ' ' + B + ' ' + x + ' ' + B + 'Z"/>'; };
    const borla = x => '<g class="borla"><path d="M' + x + ' 136 V176" stroke="' + C.m3 + '" stroke-width="2"/><circle cx="' + x + '" cy="180" r="6" fill="' + met + '" stroke="#1a0408"/><path d="M' + (x - 7) + ' 184 L' + (x - 10) + ' 222 Q' + x + ' 230 ' + (x + 10) + ' 222 L' + (x + 7) + ' 184Z" fill="' + met + '" stroke="#1a0408" stroke-width="1"/><path d="M' + (x - 4) + ' 190 V222M' + x + ' 190 V225M' + (x + 4) + ' 190 V222" stroke="' + C.m3 + '" stroke-width="1" opacity=".7"/></g>';
    return '<svg class="est-svg" viewBox="0 0 600 420" aria-hidden="true"><defs>'
      + '<linearGradient id="' + id('met') + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + C.m1 + '"/><stop offset=".5" stop-color="' + C.m2 + '"/><stop offset="1" stop-color="' + C.m3 + '"/></linearGradient>'
      + '<linearGradient id="' + id('pano') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.p1 + '"/><stop offset="1" stop-color="' + C.p2 + '"/></linearGradient>'
      + '<radialGradient id="' + id('brilho') + '" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
      + '<linearGradient id="' + id('gema') + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + C.g1 + '"/><stop offset=".45" stop-color="' + C.g2 + '"/><stop offset="1" stop-color="' + C.g3 + '"/></linearGradient>'
      + '<linearGradient id="' + id('fogo') + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + C.f3 + '"/><stop offset=".55" stop-color="' + C.f2 + '"/><stop offset=".85" stop-color="' + C.f1 + '" stop-opacity=".55"/><stop offset="1" stop-color="' + C.f1 + '" stop-opacity="0"/></linearGradient>'
      + '<linearGradient id="' + id('nucleo') + '" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="' + C.f2 + '" stop-opacity="0"/><stop offset=".5" stop-color="' + C.f1 + '" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
      + '<linearGradient id="' + id('ponta') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f8"/><stop offset=".5" stop-color="#b8bcc8"/><stop offset="1" stop-color="#5a5e6a"/></linearGradient>'
      + '</defs>'
      /* chamas atrás de tudo */
      + '<g class="est-chamas"><g fill="url(#' + id('fogo') + ')">' + [[150, 140, 40, .9, -22], [192, 195, 48, 0, 16], [232, 240, 52, .6, -26], [266, 270, 50, .3, 20], [300, 310, 58, .5, -12], [336, 265, 50, .8, 24], [370, 240, 52, .1, -20], [410, 195, 48, .45, 18], [452, 140, 40, .7, 22]].map(f => chama(...f)).join('') + '</g>'
      + '<g fill="url(#' + id('nucleo') + ')">' + [[240, 160, 30, .4, 12], [300, 215, 36, .1, -10], [360, 160, 30, .8, -14]].map(f => chama(...f)).join('') + '</g></g>'
      + '<g class="est-cai">'
      /* fitas laterais (atrás do pano) */
      + '<g class="est-fitas" fill="url(#' + id('pano') + ')" stroke="' + met + '" stroke-width="2.5" stroke-linejoin="round"><path d="M146 150 L52 162 L78 200 L44 242 L146 226Z"/><path d="M454 150 L548 162 L522 200 L556 242 L454 226Z"/></g>'
      /* o pano */
      + '<g class="est-pano"><path d="M130 136 H470 V292 Q470 314 446 324 L300 380 L154 324 Q130 314 130 292Z" fill="url(#' + id('pano') + ')" stroke="#1a0408" stroke-width="7" stroke-linejoin="round"/>'
      + '<path d="M130 136 H470 V292 Q470 314 446 324 L300 380 L154 324 Q130 314 130 292Z" fill="url(#' + id('brilho') + ')" stroke="' + met + '" stroke-width="4" stroke-linejoin="round"/>'
      + '<path d="M144 152 H456 V288 Q456 304 436 312 L300 364 L164 312 Q144 304 144 288Z" fill="none" stroke="' + met + '" stroke-width="1.4" opacity=".75"/>'
      + '<g fill="none" stroke="' + met + '" stroke-width="1.6" opacity=".9"><path d="M176 166 H284M316 166 H424M190 296 H284M316 296 H410"/></g>'
      + '<g fill="' + met + '" stroke="#1a0408" stroke-width=".8"><path d="M300 159 307 166 300 173 293 166Z"/><path d="M300 289 307 296 300 303 293 296Z"/><path d="M300 322 310 334 300 346 290 334Z"/></g>'
      + '<path d="M300 326 306 334 300 342 294 334Z" fill="url(#' + id('gema') + ')"/></g>'
      /* a haste com pontas de lança e anéis */
      + '<g class="est-haste"><rect x="56" y="127" width="488" height="11" rx="5.5" fill="' + met + '" stroke="#1a0408" stroke-width="2"/>'
      + '<path d="M58 132.5 L26 124 L6 132.5 L26 141Z" fill="url(#' + id('ponta') + ')" stroke="#1a0408" stroke-width="1.5"/><path d="M542 132.5 L574 124 L594 132.5 L574 141Z" fill="url(#' + id('ponta') + ')" stroke="#1a0408" stroke-width="1.5"/>'
      + '<g fill="' + met + '" stroke="#1a0408" stroke-width="1.5"><rect x="122" y="122" width="16" height="21" rx="3"/><rect x="462" y="122" width="16" height="21" rx="3"/><rect x="50" y="124" width="10" height="17" rx="2"/><rect x="540" y="124" width="10" height="17" rx="2"/></g></g>'
      + borla(112) + borla(488)
      /* a coroa com a gema */
      + '<g class="est-coroa" stroke="#1a0408" stroke-width="2" stroke-linejoin="round">'
      + '<path d="M232 122 Q200 118 190 100 Q206 110 226 104Z M368 122 Q400 118 410 100 Q394 110 374 104Z" fill="' + met + '"/>'
      + '<path d="M222 126 L232 96 H368 L378 126Z" fill="' + met + '"/>'
      + '<path d="M236 98 L226 46 L262 78Z M364 98 L374 46 L338 78Z" fill="' + met + '"/>'
      + '<path d="M300 8 L336 62 L300 104 L264 62Z" fill="' + met + '"/>'
      + '<path d="M300 26 L322 62 L300 90 L278 62Z" fill="url(#' + id('gema') + ')" stroke-width="1.5"/>'
      + '<path d="M300 26 L322 62 L300 62Z" fill="#fff" opacity=".28" stroke="none"/>'
      + '<path d="M240 108 H360M244 116 H356" stroke="' + C.m3 + '" stroke-width="1.5" fill="none"/>'
      + (m === 'd' ? '<path class="racha-coroa" d="M300 8 L306 34 L294 52 L304 70 L296 90 L302 104 M306 34 L318 40 M294 52 L282 58" fill="none" stroke="#0a020e" stroke-width="2.6" stroke-linecap="round"/>' : '')
      + '</g></g></svg>';
  }

  /* tela de fim de partida (também usada parada, depois da animação), sobre a mesa */
  function endHTML(mood, title, body, anim) {
    const bits = Array.from({ length: 22 }, () => '<i style="--x:' + rnd(20, 80).toFixed(1) + '%;--d:' + rnd(0, 4).toFixed(2) + 's;--t:' + rnd(3, 6).toFixed(2) + 's;--s:' + rnd(3, 7).toFixed(1) + 'px"></i>').join('');
    const sub = mood === 'derrota' ? 'As trevas tomaram a sua Alma.' : mood === 'empate' ? 'Nenhuma Alma prevaleceu.' : 'A luz prevalece sobre as trevas.';
    return '<div class="fim ' + mood + (anim ? ' anim' : '') + (body ? ' com-info' : '') + (body && body.includes('ganho-maestria') ? ' com-ganho' : '') + '"><div class="fim-veu"></div>'
      + '<div class="fim-centro"><div class="estandarte"><div class="fim-part">' + bits + '</div>' + estandarte(mood) + '<div class="est-texto"><b class="titulo"></b><small>' + sub + '</small></div></div>' + (body || '') + '</div></div>';
  }

  const GEM = '<svg viewBox="0 0 100 100" aria-hidden="true">';
  const DOME = GEM + '<path d="M50 4 90 27V73L50 96 10 73V27Z"/><path d="M50 4V96M10 27 90 73M90 27 10 73" opacity=".45"/></svg>';
  const SHIELD = ['M50 8 22 18V50C24 66 34 80 46 88L40 62 52 46 42 30Z', 'M50 8 78 18V50C76 70 62 86 50 92L46 88 40 62 52 46 42 30Z'];

  /* Efeitos que seguram uma unidade em campo. swap redesenha a mesa já com o resultado. */
  /* efeitos de habilidades sem cena própria: da fonte sai um cometa até o alvo, que ganha o símbolo do efeito e o nome */
  const SVG_MARCA = {
    paralisa: '<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="36" cy="50" rx="24" ry="14"/><ellipse cx="64" cy="50" rx="24" ry="14"/><path class="raio" d="M54 8 40 46h14L44 92 64 44H50z"/></svg>',
    obriga: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="16"/><path d="M50 4v22M50 74v22M4 50h22M74 50h22"/><circle class="cheio" cx="50" cy="50" r="5"/></svg>',
    empresta: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 8h44M28 92h44M32 8c0 22 36 24 36 42S32 70 32 92M68 8c0 22-36 24-36 42s36 20 36 42"/><path class="cheio" d="M40 84c4-8 16-8 20 0z"/></svg>',
    forca: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 58 60H42z"/><path d="M30 62h40M50 62v20M42 90h16"/><path class="raio" d="M36 30c-8 10-6 22 2 28M64 30c8 10 6 22-2 28"/></svg>',
    bencao: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 84 20v26c0 24-16 40-34 48-18-8-34-24-34-48V20z"/><path class="cheio" d="M46 30h8v14h14v8H54v18h-8V52H32v-8h14z"/></svg>'
  };
  SVG_MARCA.desafio = SVG_MARCA.obriga;
  const MARCAS = {
    paralisa: { cor: SPARK.raio, som: 'zap', txt: 'Paralisado', cls: 'paralisa' },
    barreira: { cor: ['#ffffff', '#cfe8ff', '#7ab8ff'], som: 'barrier', txt: 'Barreira 1', cls: 'barreira' },
    obriga: { cor: SPARK.fogo, som: 'chain', txt: 'Obrigado a bloquear', cls: 'desafiador' },
    desafio: { cor: SPARK.fogo, som: 'chain', txt: 'Desafiado', cls: 'desafiador' },
    empresta: { cor: SPARK.cura, som: 'tick', txt: 'Temporal', cls: 'temporal' },
    forca: { cor: SPARK.fogo, som: 'burn', txt: f => '+' + (f && f.amt || 1) + ' de ataque', cls: 'furia' },
    bencao: { cor: SPARK.luz, som: 'rise', txt: '+0/+1', cls: 'bencao' }
  };
  async function marca(app, kind, el, r, f, swap) {
    const m = MARCAS[kind], c = center(r), rect = { left: r.left, top: r.top, width: r.width, height: r.height };
    const srcEl = f && f.src != null && f.src !== f.uid && app.querySelector('.unit[data-uid="' + f.src + '"]');
    if (srcEl) {
      const sr = srcEl.getBoundingClientRect();
      srcEl.animate([{ transform: 'none' }, { transform: 'translateY(-8%) scale(1.06)', offset: .4 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' });
      tint({ left: sr.left, top: sr.top, width: sr.width, height: sr.height }, 'radial-gradient(circle,' + m.cor[1] + '55,transparent 65%)', 700);
      await pause(250);
      await comet(center(sr), c, m.cor, 460, 16, 50);
    }
    play(m.som);
    tint(rect, 'radial-gradient(circle,' + m.cor[1] + '55,transparent 68%)', 900);
    if (kind === 'barreira') put(make('fx-dome', DOME), rect, 1100);
    if (SVG_MARCA[kind]) {
      const w = Math.max(30, Math.min(r.width, r.height) * .72), sv = make('fx-marca ' + kind, SVG_MARCA[kind]);
      put(sv, { left: c.x - w / 2, top: c.y - w / 2, width: w, height: w }, 1300);
      sv.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .3 }, { transform: 'scale(1)', opacity: 1, offset: .7 }, { transform: 'scale(.85)', opacity: 0 }], { duration: 1250, easing: 'ease-out', fill: 'both' });
    }
    if (kind === 'paralisa') el.animate([{ transform: 'none' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 360, iterations: 2 });
    swap();
    puff(c, m.cor, 8, r.width * .6, kind === 'paralisa' ? null : 'up', 6);
    const tag = make('fx-kw ' + m.cls, typeof m.txt === 'function' ? m.txt(f) : m.txt);
    tag.style.left = c.x + 'px'; tag.style.top = (r.top + r.height * .22) + 'px';
    put(tag, null, 1100);
    await pause(950);
  }

  async function effect(app, kind, uid, hidden, swap, f) {
    const unit = () => app.querySelector('.unit[data-uid="' + uid + '"]');
    await settled();
    const el = unit();
    if (!el) { swap(); return; }
    const r = el.getBoundingClientRect();
    const rect = { left: r.left, top: r.top, width: r.width, height: r.height };

    if (kind === 'renasce') {
      /* racha, começa a se despedaçar, para no ar e volta a se juntar */
      hidden.add(uid);
      el.style.visibility = 'hidden';
      play('death');
      const pieces = SHARDS.map((shape, i) => {
        const piece = make('fx-ghost');
        piece.appendChild(el.cloneNode(true));
        piece.firstChild.style.visibility = 'visible';
        piece.style.clipPath = 'polygon(' + shape + ')';
        put(piece, rect, 2600);
        const [x, y, turn] = FLY[i], out = 'translate(' + x * 0.8 + 'px,' + y * 0.8 + 'px) rotate(' + turn * 0.8 + 'deg)';
        piece.animate([
          { transform: 'none', opacity: 1 },
          { transform: 'translate(' + x * 0.08 + 'px,' + y * 0.08 + 'px)', offset: 0.16 },
          { transform: out, opacity: .7, offset: 0.42 },
          { transform: out + ' translateY(5px)', opacity: .7, offset: 0.6 },
          { transform: 'none', opacity: 1, offset: 0.9 },
          { transform: 'none', opacity: 1 }
        ], { duration: 1900, easing: 'ease-in-out', fill: 'forwards' });
        tinge(piece, [
          ['#fff', [{ opacity: .85 }, { opacity: 0, offset: .16 }, { opacity: 0 }]],
          ['#ff7a1a', [{ opacity: 0 }, { opacity: .55, offset: .16 }, { opacity: 0, offset: .42 }, { opacity: 0 }], 'color'],
          ['#2a2a2a', [{ opacity: 0, offset: .16 }, { opacity: .6, offset: .42 }, { opacity: 0, offset: .6 }, { opacity: 0 }], 'saturation'],
          ['#6a3cff', [{ opacity: 0, offset: .42 }, { opacity: .5, offset: .6 }, { opacity: .35, offset: .9 }, { opacity: 0 }], 'color'],
          ['#d8c4ff', [{ opacity: 0, offset: .7 }, { opacity: .45, offset: .9 }, { opacity: 0 }]]
        ], 1900);
        return piece;
      });
      await pause(1100);
      play('level');
      await pause(800);
      hidden.delete(uid);
      swap();
      for (const piece of pieces) piece.remove();
      const aura = make('fx-aura');
      put(aura, rect, 800);
      await pause(450);
      return;
    }

    if (kind === 'esquiva') {
      /* Esquiva: a unidade sai de lado, deixa ecos e o golpe passa pelo vazio */
      play('wind');
      const lado = r.left + r.width / 2 < innerWidth / 2 ? 1 : -1, dx = r.width * .42 * lado;
      for (const [k, op] of [[.35, .45], [.7, .28]]) {
        const eco = make('fx-ghost');
        eco.appendChild(el.cloneNode(true));
        put(eco, rect, 900);
        eco.animate([{ transform: 'none', opacity: 0 }, { transform: 'translateX(' + dx * k + 'px)', opacity: op, offset: .3 }, { transform: 'translateX(' + dx * k + 'px)', opacity: 0 }], { duration: 800, easing: 'ease-out', fill: 'both' });
      }
      el.animate([{ transform: 'none' }, { transform: 'translateX(' + dx + 'px) rotate(' + 6 * lado + 'deg)', offset: .3 }, { transform: 'translateX(' + dx + 'px) rotate(' + 6 * lado + 'deg)', offset: .6 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' });
      const tag = make('fx-kw esquiva', 'Esquiva');
      tag.style.left = (r.left + r.width / 2) + 'px'; tag.style.top = (r.top + r.height * .3) + 'px';
      put(tag, null, 1000);
      for (let i = 0; i < 10; i++) {
        const d = dot({ x: r.left + r.width / 2, y: r.top + r.height * .85 }, rnd(5, 9), SPARK.terra);
        put(d, null, 900);
        d.animate([{ transform: 'translate(0,0)', opacity: .9 }, { transform: 'translate(' + (-lado * rnd(20, 70)) + 'px,' + -rnd(5, 30) + 'px) scale(1.6)', opacity: 0 }], { duration: rnd(500, 850), easing: 'ease-out', fill: 'both' });
      }
      await pause(950);
      swap();
      return;
    }
    if (MARCAS[kind]) { await marca(app, kind, el, r, f, swap); return; }
    swap();
    if (kind === 'resiliencia') {
      play('barrier');
      put(make('fx-dome', DOME), rect, 1300);
      const now = unit();
      if (now) shake(now);
      await pause(1250);
      return;
    }
    /* escudo: aparece na frente, segura o golpe e se parte em dois */
    play('barrier');
    const shield = make('fx-shield', SHIELD.map(d => GEM + '<path d="' + d + '"/></svg>').join(''));
    put(shield, rect, 1600);
    await pause(650);
    play('death');
    burst(center(r));
    await pause(800);
  }

  /* quadros 'maya' do motor: compra (fio da Maya até a carta + partícula de progresso), troca (o fio se rompe e outro se liga),
     revela (olho dourado sobre a carta do oponente) e percepcao (a carta escolhida volta ao baralho inimigo; fio do baralho até a mão) */
  async function maya(app, f, viewer) {
    await settled();
    const ctr = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const maoDe = side => { const h = app.querySelector(side === viewer ? '.mesa>.hand' : '.mesa>.foehand'); if (!h) return null; const r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: side === viewer ? r.top + r.height * .35 : r.top + r.height * .6 }; };
    const pileDe = side => app.querySelectorAll('.deckpile')[side === viewer ? 1 : 0];
    const baralhoDe = side => { const d = pileDe(side); return d ? ctr(d) : null; };
    const larg = side => { const d = pileDe(side); return d ? Math.max(30, d.getBoundingClientRect().width) : 46; };
    const mayaEl = f.src != null ? app.querySelector('.unit[data-uid="' + f.src + '"]') : [...app.querySelectorAll('.unit[data-uid]')].find(u => /maya/.test(u.querySelector('img') ? u.querySelector('img').getAttribute('src') || '' : ''));
    const daMaya = fallback => (mayaEl && mayaEl.isConnected ? () => ctr(mayaEl) : () => fallback);
    /* compra puxada pelo fio: a carta sai do baralho e vai para a mão, com o fio da Maya preso nela o caminho todo */
    const puxa = async (quem, img) => {
      const d = baralhoDe(quem), b = maoDe(quem);
      if (!d || !b) return;
      play('fio');
      const v = cartaVoa(d, b, larg(quem), { img, ms: 620, s1: quem === viewer ? 1.25 : 1, o1: 0.15 });
      const l = fioVivo(daMaya(d), v.pos, { arc: quem === viewer ? -40 : 40, ms: 260 });
      await v.done;
      l.some(320);
      await pause(120);
    };
    /* devolve: a carta sai da mão e volta ao baralho com o fio preso; o fio fica no baralho enquanto ele embaralha e então se rompe */
    const devolve = async (quem, de, img) => {
      const d = baralhoDe(quem);
      if (!d || !de) return;
      play('fio');
      const v = cartaVoa(de, d, larg(quem), { img, ms: 680, s0: 1.15, s1: 1, rot: d.x > de.x ? 14 : -14, salto: -40 });
      const l = fioVivo(daMaya(de), v.pos, { arc: -40, ms: 240 });
      await v.done;
      v.some(180);
      l.alvo(() => d);
      await embaralhaCanto(pileDe(quem));
      l.rompe();
      await pause(380);
    };
    const visivel = (q, p) => q === viewer || p === viewer;
    if (f.kind === 'compra') {
      await puxa(f.p);
      const a = mayaEl && mayaEl.isConnected ? ctr(mayaEl) : null, b = maoDe(f.p);
      if (f.sobe && a && b) {
        /* progresso de evolução: uma partícula dourada volta da carta para a Maya, que a absorve */
        await comet(b, a, OURO_MAYA, 420, 10, 30);
        mayaEl.animate([{ filter: 'none' }, { filter: 'brightness(1.5) drop-shadow(0 0 10px #f0c766)', offset: .4 }, { filter: 'none' }], { duration: 520 });
        const n = make('fx-plus my-conta', Math.min(f.compras, 10) + '/10'); n.style.cssText = 'left:' + (a.x - 30) + 'px;top:' + (a.y - 20) + 'px;width:60px';
        put(n, null, 900); n.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(-10px)', offset: .3 }, { opacity: 0, transform: 'translateY(-26px)' }], { duration: 900, fill: 'both' });
      }
      await pause(150);
    } else if (f.kind === 'troca') {
      const q = f.q, img = visivel(q, f.p) && IMG_FULL[f.id] ? IMG_FULL[f.id] : IMG_BACK;
      await devolve(q, maoDe(q), img);
      /* a compra nova da própria Maya já vem no quadro 'compra' seguinte (o motor o grava ao comprar): puxar aqui também
         parecia comprar duas cartas. Só a troca imposta ao oponente (sem Maya do lado dele) puxa a carta aqui. */
      if (q !== f.p) await puxa(q);
    } else if (f.kind === 'revela') {
      const b = maoDe(f.q);
      if (!b) return;
      play('sino');
      const w = 84, c = make('fx-revelada'); c.style.backgroundImage = 'url(' + IMG_FULL[f.id] + ')';
      put(c, { left: b.x - w / 2, top: b.y + 10, width: w, height: w * 1.4 }, 1500);
      c.animate([{ opacity: 0, transform: 'scale(.6) rotateY(90deg)' }, { opacity: 1, transform: 'none', offset: .3 }, { opacity: 1, offset: .8 }, { opacity: 0, transform: 'scale(.8)' }], { duration: 1400, fill: 'both' });
      /* o fio da Maya toca a carta revelada */
      const l = fioVivo(daMaya(b), () => ({ x: b.x, y: b.y + 10 + w * .7 }), { arc: 30, ms: 320 });
      const olho = make('fx-olho-maya', '<svg viewBox="0 0 40 24"><path d="M2 12C8 3 32 3 38 12 32 21 8 21 2 12z" fill="#1a0e04" stroke="#f0c766" stroke-width="2"/><circle cx="20" cy="12" r="6.5" fill="#f0c766"/><circle cx="20" cy="12" r="2.6" fill="#1a0e04"/></svg>');
      put(olho, { left: b.x - 28, top: b.y + 10 + w * .45, width: 56, height: 34 }, 1500);
      olho.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.1)', offset: .35 }, { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0 }], { duration: 1400, fill: 'both' });
      await pause(1100);
      l.some(300);
      await pause(200);
    } else if (f.kind === 'percepcao') {
      /* a carta escolhida sai da mão do oponente para o centro, presa ao fio; volta ao baralho dele, que embaralha no canto;
         depois o fio puxa uma carta do baralho de quem lançou */
      const arena = app.querySelector('.arena'), mid = arena ? ctr(arena) : { x: root.innerWidth / 2, y: root.innerHeight / 2 };
      const origem = maoDe(f.q) || mid, w = 92, img = IMG_FULL[f.id] || IMG_BACK;
      play('sino');
      const sobe = cartaVoa(origem, mid, w, { img, ms: 520, s0: .5, s1: 1, salto: 10 });
      const l = fioVivo(daMaya(baralhoDe(f.p) || mid), sobe.pos, { arc: -30, ms: 300 });
      await sobe.done;
      await pause(380);
      sobe.some(120);
      l.some(150);
      await devolve(f.q, mid, img);
      await puxa(f.p);
    }
  }

  const showLevel = (id, playerName) => new Promise(done => levelUp(id, playerName, root.Engine.CARDS, done));

  /* a carta abatida pisca, racha e os pedaços caem */
  const SHARDS = ['0 0,55% 0,45% 38%,0 30%', '55% 0,100% 0,100% 34%,45% 38%', '0 30%,45% 38%,52% 68%,0 62%', '45% 38%,100% 34%,100% 70%,52% 68%', '0 62%,52% 68%,40% 100%,0 100%', '52% 68%,100% 70%,100% 100%,40% 100%'];
  const FLY = [[-46, -22, -28], [44, -30, 24], [-58, 18, -40], [60, 12, 38], [-30, 58, -18], [34, 64, 30]];
  function shatter(card, rect) {
    SHARDS.forEach((shape, i) => {
      const piece = make('fx-ghost');
      piece.appendChild(card.cloneNode(true));
      piece.style.clipPath = 'polygon(' + shape + ')';
      put(piece, rect, 1100);
      const [x, y, turn] = FLY[i];
      piece.animate([
        { transform: 'none', opacity: 1 },
        { transform: 'translate(' + x * 0.06 + 'px,' + y * 0.06 + 'px)', offset: 0.25 },
        { transform: 'translate(' + x * 0.12 + 'px,' + y * 0.12 + 'px)', opacity: 1, offset: 0.4 },
        { transform: 'translate(' + x + 'px,' + (y + 40) + 'px) rotate(' + turn + 'deg) scale(.7)', opacity: 0 }
      ], { duration: 1050, easing: 'ease-in', fill: 'forwards' });
      tinge(piece, [
        ['#fff', [{ opacity: .85 }, { opacity: 0, offset: .25 }, { opacity: 0 }]],
        ['#ff7a1a', [{ opacity: 0 }, { opacity: .6, offset: .25 }, { opacity: .5, offset: .4 }, { opacity: 0 }], 'color'],
        ['#1a1a1a', [{ opacity: 0, offset: .4 }, { opacity: .7 }], 'saturation']
      ], 1050, 'ease-in');
    });
    burst({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  }

  /* onde a última carta da mão foi solta (para a unidade nova sair dali) */
  let dropMark = null;
  const dropAt = (x, y) => { dropMark = { x, y, t: Date.now() }; };
  /* unidade posta no campo de ataque ou de bloqueio: desce e assenta no "chão", com o som de invocar */
  /* sombra no chão sob a carta que desce (antes: drop-shadow animado na própria carta) */
  function sombraPouso(el, dur, dx, dy) {
    const r = el.getBoundingClientRect(); if (!r.width) return;
    const sb = make('fx-sombra-pouso');
    put(sb, { left: r.left - r.width * 0.08, top: r.top + r.height * 0.55, width: r.width * 1.16, height: r.height * 0.6 }, dur + 60);
    const de = dx !== undefined ? 'translate(' + dx * 0.9 + 'px,' + (dy * 0.9 + 26) + 'px) scale(1.3)' : 'translateY(22px) scale(1.25)';
    sb.animate([{ transform: de, opacity: 0.35 }, { transform: 'translateY(4px) scale(1.02)', opacity: 0.85, offset: 0.72 }, { transform: 'none', opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.3,.7,.35,1)', fill: 'forwards' });
  }
  function pousa(el, i) {
    if (!el || calm()) return;
    setTimeout(() => {
      if (!el.isConnected) return;
      sombraPouso(el, 360);
      el.animate([{ transform: 'translateY(-16px) scale(1.12)' }, { transform: 'translateY(2px) scale(.97)', offset: 0.72 }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.4,0,.6,1)' });
      setTimeout(() => { if (!el.isConnected) return; const r = el.getBoundingClientRect(); put(make('fx-ring'), { left: r.left, top: r.top, width: r.width, height: r.height }, 700); }, 230);
      play('play');
    }, (i || 0) * 90);
  }

  /* chamada depois de cada redesenho em que a mesa aparece */
  /* a magia vai ao cemitério já ao ser posicionada; enquanto não é confirmada, ela não conta
     (senão a carta aparecia ampliada no centro antes da confirmação) */
  function graveSeen(state, i) {
    const escondidas = state.stack.filter(it => it.owner === i && it.id && !it.shown).length;
    return Math.max(0, state.players[i].graveyard.length - escondidas);
  }

  function table(app, state, viewer) {
    const E = root.Engine, key = state.players.map(p => p.name).join('|');
    if (mem && (mem.key !== key || state.round < mem.round || state.logCount < mem.log)) mem = null;
    const old = mem, units = new Map(), quiet = calm();
    const sx = root.scrollX, sy = root.scrollY;
    const huds = app.querySelectorAll('.hud');
    const hudOf = p => huds[p === viewer ? 1 : 0];
    let fused = false;
    /* a Barreira reage depois que a carta da magia sai do centro da tela */
    const later = (uid, fn) => setTimeout(() => settled().then(() => {
      /* a carta pode ter mudado de lugar (a mesa vira quando troca o jogador) */
      const now = app.querySelector('.unit[data-uid="' + uid + '"]');
      if (now) fn(now.getBoundingClientRect());
    }), 0);
    for (const p of state.players) for (const u of p.board) {
      const el = app.querySelector('.unit[data-uid="' + u.uid + '"]');
      const r = el && el.getBoundingClientRect();
      units.set(u.uid, { id: u.id, kws: el ? kwsOf(el) : [], stun: u.stun, damage: u.damage, barrier: u.barrier, max: E.maxHealth(u), el: el && el.cloneNode(true), rect: r && { left: r.left + sx, top: r.top + sy, width: r.width, height: r.height } });
      if (!el || quiet || !old) continue;
      const was = old.units.get(u.uid);
      if (!was) {
        if (u.id === 'fusao') fused = true;
        /* a carta desliza de onde veio (onde a soltei, ou a mão do oponente) até o seu lugar no banco */
        const fromPt = u.owner === viewer ? (dropMark && Date.now() - dropMark.t < 2500 ? dropMark : null) : (() => { const fh = app.querySelector('.foehand'); return fh && center(fh.getBoundingClientRect()); })();
        if (u.owner === viewer) dropMark = null;
        if (fromPt) {
          const c = center(r), dx = fromPt.x - c.x, dy = fromPt.y - c.y;
          sombraPouso(el, 560, dx, dy);
          el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1.25) rotate(' + (u.owner === viewer ? -4 : 4) + 'deg)', opacity: 0.85 },
            { transform: 'translateY(-12px) scale(1.08)', opacity: 1, offset: 0.72 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3,.7,.35,1)' });
        } else el.animate([{ transform: 'scale(1.7) translateY(-14px)', opacity: 0 }, { transform: 'scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 480, easing: 'ease-in' });
        const dust = make('fx-ring');
        put(dust, r, 900);
        kwsOf(el).forEach((k, i) => {
          keywordPop(r, k, 420 + i * 260);
          if (k === 'barreira') put(make('fx-dome', DOME), r, 1300);
        });
        continue;
      }
      if (old.combat && !state.combat && was.rect) {
        const dx = was.rect.left - sx - r.left, dy = was.rect.top - sy - r.top;
        if (dx || dy) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' });
      }
      if (u.stun && !was.stun) { play('attack'); burst(center(r)); shake(el); }
      const hurt = Math.max(0, u.damage - was.damage) + Math.max(0, was.barrier - u.barrier);
      if (hurt) { floater(el, '−' + hurt, 'bad'); shake(el); }
      if (u.damage < was.damage) floater(el, '+' + (was.damage - u.damage), 'good');
      if (u.barrier > was.barrier) { later(u.uid, at => put(make('fx-dome', DOME), at, 1300)); floater(el, 'Barreira ' + u.barrier, 'bar'); }
      else if (was.barrier && !u.barrier) later(u.uid, glass);
      else if (u.barrier < was.barrier) later(u.uid, at => put(make('fx-ripple'), at, 600));
      /* palavra-chave que a carta ganhou agora (Ritmo Acelerado, Fúria) */
      kwsOf(el).filter(k => k !== 'barreira' && !was.kws.includes(k)).forEach((k, i) => keywordPop(r, k, i * 260));
      if (kwsOf(el).includes('temporal') && u.damage < was.damage && state.round > old.round) keywordPop(r, 'temporal');
      if (E.maxHealth(u) > was.max) floater(el, '+' + (E.maxHealth(u) - was.max) + ' vida', 'gold');
    }
    if (old && !quiet) {
      if (!fused) for (const [uid, u] of old.units) {
        if (units.has(uid) || !u.el) continue;
        const at = { left: u.rect.left - sx, top: u.rect.top - sy, width: u.rect.width, height: u.rect.height };
        /* quem tem fala de despedida fica no lugar, escurecendo, até terminar a frase; só então se despedaça */
        const hold = root.Talk && root.Talk.dying && root.Talk.dying(uid);
        if (hold) {
          const ghost = make('fx-ghost fx-despedida');
          ghost.appendChild(u.el.cloneNode(true));
          put(ghost, at, 16000);
          hold.then(() => { if (ghost.isConnected) { ghost.remove(); shatter(u.el, at); } });
        } else shatter(u.el, at);
      }
      state.players.forEach((p, i) => {
        const alma = hudOf(i) && hudOf(i).querySelector('.alma'), d = p.alma - old.alma[i];
        if (alma && d) { floater(alma, (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'good big' : 'bad big'); if (d < 0) { try { almaFere(alma, -d); } catch (e) { /* a animação nunca pode travar a mesa */ } } }
        for (const id of p.graveyard.slice(old.grave[i], graveSeen(state, i))) {
          const type = E.CARDS[id].type;
          if (type === 'magia' || type === 'equipamento') spellFlash(id, p.name);
        }
      });
      const slot = p => { const el = app.querySelector('[data-slot="' + p + '"]'); return el && center(el.getBoundingClientRect()); };
      /* se há carta comprada sendo mostrada no centro, a ficha espera a vez dela */
      const wait = state.players[viewer].deck.length < old.decks[viewer] ? 1750 : 250;
      const tokPos = p => { const t = app.querySelector('[data-slot="' + p + '"] .token svg'); const r = t && t.getBoundingClientRect(); return r && r.width ? center(r) : slot(p); };
      if (state.attackToken !== old.token && slot(old.token) && slot(state.attackToken)) flyToken(slot(old.token), tokPos(state.attackToken), wait, false, state.attackToken);
      state.players.forEach((p, i) => { if (p.rally && !old.rally[i] && slot(i)) flyToken({ x: root.innerWidth / 2, y: root.innerHeight / 2 }, slot(i), 500, true); });
      if (state.combat && !old.combat) {
        banner('Ataque!');
        const dir = state.combat.attacker === viewer ? -1 : 1;
        for (const lane of state.combat.lanes) {
          const el = app.querySelector('.unit[data-uid="' + lane.a + '"]');
          if (el) el.animate([{ transform: 'none' }, { transform: 'translateY(' + (-10 * dir) + 'px)', offset: 0.3 }, { transform: 'translateY(' + (18 * dir) + 'px) scale(1.08)', offset: 0.65 }, { transform: 'none' }], { duration: 560 });
        }
      } else if (state.round > old.round) bigBanner('Rodada ' + state.round);
    }

    /* compras: a minha carta vem até a mão; a do oponente só mostra o verso */
    const hands = old ? old.hands : {};
    const seen = hands[viewer] || new Set(), mine = state.players[viewer].hand;
    const deckAt = p => { const b = hudOf(p) && hudOf(p).querySelector('.back'); return b && b.getBoundingClientRect(); };
    if (!quiet) {
      const deck = deckAt(viewer);
      const fresh = mine.filter(c => !seen.has(c.uid));
      /* compra de verdade (o baralho diminuiu) é mostrada no centro; carta criada vai direto */
      const drawn = old && fresh.length <= 2 && state.players[viewer].deck.length < old.decks[viewer];
      /* quantas vieram do baralho; o resto foi criado do nada */
      const fromDeck = old ? Math.max(0, old.decks[viewer] - state.players[viewer].deck.length) : fresh.length;
      /* sem memória da mesa (pulou a animação, recarregou a partida) a mão só aparece: nada de "comprar" tudo de novo */
      if (state.phase !== 'mulligan' && old) fresh.forEach((c, i) => {
        const el = app.querySelector('.hcard [data-uid="' + c.uid + '"]');
        if (el && old && i >= fromDeck) { conjure(app, c.uid, c.id, el, (i - fromDeck) * 260); return; }
        if (el && deck) drawCard(app, c.uid, c.id, deck, el.getBoundingClientRect(), (old && state.round > old.round && drawn ? 1450 : 0) + i * (drawn ? 1500 : 160), i > 0, drawn);
      });
      const foe = 1 - viewer, deckFoe = deckAt(foe);
      if (old && old.viewer === viewer && deckFoe && state.players[foe].hand.length > old.count[foe]) {
        const el = put(make('fx-draw', '<img alt="" src="' + IMG_BACK + '">'), { left: deckFoe.left, top: deckFoe.top, width: 40, height: 56 }, 800);
        el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(90px,10px) rotate(14deg) scale(1.3)', opacity: 1, offset: 0.6 }, { transform: 'translate(120px,0) rotate(20deg) scale(.6)', opacity: 0 }], { duration: 750, fill: 'both' });
      }
    }
    /* cartas criadas dentro do baralho (Timur, Baldric, Amalia): aparecem, voam para o baralho e embaralham */
    const seenDeck = old ? old.toDeckN || 0 : (state.toDeckN || 0);
    if (!quiet && state.toDeck) {
      const novos = state.toDeck.filter(x => x.n > seenDeck);
      if (novos.length) intoDeck(app, novos, viewer);
    }
    for (const uid of flying) { const el = app.querySelector('.hcard [data-uid="' + uid + '"]'); if (el) el.parentNode.style.visibility = 'hidden'; }
    hands[viewer] = new Set(mine.map(c => c.uid));

    /* Marko: nível 1 queima 1 runa do inimigo no começo da rodada; nível 2 queima a reserva para sempre */
    if (old && !quiet) state.players.forEach((pl, p) => {
      if (pl.noReserve && !old.noRes[p]) burnMana(app, state, p, viewer, 'reserve', 300);
      else if (state.round > old.round && state.players[1 - p].board.some(u => u.id === 'marko')) burnMana(app, state, p, viewer, 'mana', 1900);
    });
    mem = {
      noRes: state.players.map(p => !!p.noReserve),
      key, round: state.round, log: state.logCount, viewer, actor: E.whoActs(state), combat: !!state.combat, units, hands,
      token: state.attackToken, rally: state.players.map(p => !!p.rally), decks: state.players.map(p => p.deck.length),
      alma: state.players.map(p => p.alma), toDeckN: state.toDeckN || 0, grave: state.players.map((p, i) => graveSeen(state, i)), count: state.players.map(p => p.hand.length)
    };
  }

  /* a carta é puxada de onde estava até o centro, para ser lida */
  function pull(app, rect) {
    const card = app.querySelector('.bigcard');
    if (!card) return;
    play('draw');
    if (calm()) return;
    const target = card.closest('.carrossel') || card, to = target.getBoundingClientRect();
    target.animate([{ transform: from(rect, to) + ' rotate(-7deg)' }, { transform: 'translateY(-10px) scale(1.05) rotate(1.5deg)', offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.25,.8,.35,1)' });
    card.closest('.overlay').animate([{ backgroundColor: 'transparent' }, {}], { duration: 300 });
  }

  /* chamada a cada redesenho da partida; viewer é null quando os dois dividem o aparelho */
  /* seen: combate já mostrado golpe a golpe (não repete sons nem a subida de nível) */
  function update(state, viewer, seen) {
    const E = root.Engine;
    const next = snapshot(state, E.whoActs(state)), events = diff(last, next, E.CARDS);
    if (state.phase === 'mulligan' && (!last || last.phase !== 'mulligan')) {
      if (state.dice) diceScene(state.dice, state.players.map(p => p.name), state.attackToken, viewer);
    }
    last = next;
    const done = new Set();
    let delay = 0;
    for (const [name, detail, extra] of events) {
      if (seen && ['hit', 'death', 'soul', 'barrier', 'heal', 'attack'].includes(name)) continue;
      if (name === 'level' && seen && seen.includes(extra)) continue;
      if (name === 'level') { levelUp(extra, state.players[detail].name, E.CARDS); continue; }
      if (name === 'fusion') { fuse(state.players[detail].name); continue; }
      if (name === 'prompt' && viewer !== null && detail !== viewer) continue;
      /* fim de partida: sem som (só a animação); a música segue no volume escolhido nas Opções */
      if (name === 'end') continue;
      let sound = name;
      /* online, avisa quando a vez chega em você */
      if (name === 'pass' && viewer !== null && detail === viewer) sound = 'turn';
      if (done.has(sound)) continue;
      done.add(sound);
      play(sound, delay);
      delay += 0.16;
    }
  }

  /* manterFixas: "Pular animação" na partida não corta a evolução que está tocando nem as que esperam */
  function reset(manterFixas) {
    last = null;
    mem = null;
    flying.clear();
    if (layer) layer.textContent = '';
    if (manterFixas) {
      const fixas = waiting.filter(x => x.fixa);
      waiting.length = 0; waiting.push(...fixas);
      if (!(showing && showing.fixa)) nextScene();
      return;
    }
    waiting.length = 0;
    nextScene();
  }
  const emCenaFixa = () => !!(showing && showing.fixa) || waiting.some(x => x.fixa);
  const emCena = () => !!(showing || waiting.length);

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

  root.Fx = { dropAt, pousa, sound: (n, d) => play(n, d), setVolume, volume, dealIn, dealOut, chains, corner, clock, seek, pauseMusic, toggleRepeat, tokenIcon, playlist: () => LIST_().map(x => x.name), trackIndex: () => GI[track], pickTrack, onTrack: fn => { onTrack = fn; }, update, reset, emCenaFixa, emCena, maya, kwNames: () => KW_NAMES, table, strike, effect, showLevel, victory, almaFere, endHTML: (mood, title, body, anim) => endHTML(mood, title, body, anim).replace('<b class="titulo"></b>', '<b class="titulo">' + title + '</b>'), cast, howl, arrow, heal, fuse, temporal, fugaz, calm, pull, shuffle: shuffleScene, dice: diceScene, burn: burnMana, toggle, music, error: () => play('error'), muted: () => muted, musicOff: () => noMusic, hasMusic: () => !!MUSIC };
})(typeof window !== 'undefined' ? window : globalThis);
