/* Almas Impuras - motor de regras.
   Não toca na tela. O estado é um objeto JSON simples e o sorteio é guiado por semente,
   o que permite salvar a partida e, depois, sincronizar dois aparelhos. */
(function (root) {
  'use strict';

  const RULES = {
    alma: 20, deckSize: 30, maxCopies: 3, maxChampions: 6, startHand: 4,
    handLimit: 9, maxMana: 9, maxSpellMana: 3, boardSize: 5
  };

  const CARDS = {
    alfred:        { name: 'Alfred Heleganto', short: 'Alfred', type: 'criatura', cost: 1, power: 1, health: 1, elements: ['Água'], region: 'Valandur' },
    amalia:        { name: 'Amalia Gowen, a Princesa de Crimson', short: 'Amalia', type: 'criatura', cost: 5, power: 3, health: 3, barrier: 3, elements: ['Terra'], region: 'Crimson' },
    amanda:        { name: 'Amanda Mitler', short: 'Amanda', type: 'criatura', cost: 3, power: 2, health: 3, elements: ['Trevas'], region: 'Valandur' },
    arthon:        { name: 'Arthon Eldrin, o Mestre Alquimista', short: 'Arthon', type: 'criatura', cost: 2, power: 1, health: 1, elements: ['Água'], region: 'Crimson' },
    ava:           { name: 'Ava Thorsten', short: 'Ava', type: 'criatura', cost: 2, power: 1, health: 2, elements: ['Neutro'], region: 'Crimson' },
    baldric:       { name: 'Baldric Eldrac, o Cavaleiro do Tormento', short: 'Baldric', type: 'campeao', cost: 2, power: 1, health: 3, elements: ['Fogo', 'Água'], region: 'Valandur' },
    gorrion:       { name: 'Gorrion, Comandante de Valandur', short: 'Gorrion', type: 'criatura', cost: 4, power: 3, health: 3, keywords: ['atropelar'], elements: ['Fogo'], region: 'Valandur' },
    isabel:        { name: 'Isabel Eldrac, a Princesa de Valandur', short: 'Isabel', type: 'criatura', cost: 3, power: 3, health: 2, elements: ['Luz'], region: 'Valandur' },
    resiliencia:   { name: 'Resiliência', short: 'Resiliência', type: 'magia', cost: 2, speed: 'reacao', elements: ['Terra'], region: 'Crimson' },
    sold_crimson:  { name: 'Soldados de Crimson', short: 'Sold. Crimson', type: 'criatura', cost: 2, power: 2, health: 2, barrier: 1, elements: ['Neutro'], region: 'Crimson' },
    sold_valandur: { name: 'Soldados de Valandur', short: 'Sold. Valandur', type: 'criatura', cost: 1, power: 2, health: 1, elements: ['Neutro'], region: 'Valandur' },

    baldric_up:    { name: 'Baldric Eldrac (nível 2)', short: 'Baldric II', type: 'campeao', cost: 2, power: 2, health: 4, elements: ['Fogo', 'Água'], region: 'Valandur', created: true },
    fusao:         { name: 'Isabel Eldrac e Amanda Mitler', short: 'Isabel e Amanda', type: 'criatura', cost: 6, power: 5, health: 5, elements: ['Luz', 'Trevas'], region: 'Valandur', created: true },
    mun_fogo:      { name: 'Munição Alquímica Flamejante', short: 'Mun. Flamejante', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'unit', munition: true, elements: ['Fogo'], region: 'Crimson', created: true },
    mun_incap:     { name: 'Munição Alquímica Incapacitante', short: 'Mun. Incapacitante', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'unit', munition: true, elements: ['Água'], region: 'Crimson', created: true },
    mun_veneno:    { name: 'Munição Alquímica Venenosa', short: 'Mun. Venenosa', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'unit', munition: true, elements: ['Água'], region: 'Crimson', created: true },
    pocao:         { name: 'Poção de Cura', short: 'Poção de Cura', type: 'equipamento', cost: 1, speed: 'foco', consumable: true, target: 'ally_or_alma', elements: ['Neutro'], region: 'Neutro', created: true },
    criar_mun:     { name: 'Criar Munição Alquímica', short: 'Criar Munição', type: 'magia', cost: 2, speed: 'rapido', elements: ['Fogo', 'Água'], region: 'Valandur', created: true },
    troca:         { name: 'Troca Rápida', short: 'Troca Rápida', type: 'magia', cost: 0, speed: 'reacao', fleeting: true, elements: ['Luz'], region: 'Valandur', created: true }
  };

  const MUNITIONS = ['mun_fogo', 'mun_incap', 'mun_veneno'];
  const ELDRAC = ['baldric', 'baldric_up', 'isabel', 'fusao'];

  const DEFAULT_DECK = {
    sold_valandur: 2, alfred: 2, sold_crimson: 2, arthon: 3, baldric: 3, amanda: 3,
    ava: 3, isabel: 3, gorrion: 3, amalia: 3, resiliencia: 3
  };

  const deckable = () => Object.keys(CARDS)
    .filter(id => !CARDS[id].created)
    .sort((a, b) => CARDS[a].cost - CARDS[b].cost || CARDS[a].name.localeCompare(CARDS[b].name, 'pt'));

  function checkDeck(deck) {
    let total = 0, champions = 0;
    const errors = [];
    for (const [id, n] of Object.entries(deck || {})) {
      if (!n) continue;
      const c = CARDS[id];
      if (!c || c.created) { errors.push('Carta que não pode entrar no baralho: ' + id); continue; }
      if (!Number.isInteger(n) || n < 0 || n > RULES.maxCopies) errors.push('Máximo de ' + RULES.maxCopies + ' cópias: ' + c.name);
      total += n;
      if (c.type === 'campeao') champions += n;
    }
    if (total !== RULES.deckSize) errors.push('O baralho precisa de ' + RULES.deckSize + ' cartas (tem ' + total + ').');
    if (champions > RULES.maxChampions) errors.push('Máximo de ' + RULES.maxChampions + ' campeões.');
    return { ok: errors.length === 0, total, champions, errors };
  }

  /* ---------- utilidades ---------- */

  function rand(s) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, list) => list[Math.floor(rand(s) * list.length)];
  function shuffle(s, list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand(s) * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const def = x => CARDS[x.id];
  const isUnitCard = id => CARDS[id].type === 'criatura' || CARDS[id].type === 'campeao';
  const hasKw = (u, kw) => (def(u).keywords || []).includes(kw);
  const power = u => Math.max(0, def(u).power + u.powerMod + u.tempPower + (u.fury ? 1 : 0) + (u.aura ? 1 : 0));
  const maxHealth = u => def(u).health + (u.fury ? 1 : 0) + (u.aura ? 1 : 0);
  const health = u => maxHealth(u) - u.damage;
  const costOf = card => Math.max(0, def(card).cost - card.discount);
  const name = (s, p) => s.players[p].name;
  const allUnits = s => s.players[0].board.concat(s.players[1].board);
  const findUnit = (s, uid) => allUnits(s).find(u => u.uid === uid) || null;

  function log(s, text) {
    s.log.push({ n: s.logCount++, round: s.round, text });
    if (s.log.length > 250) s.log.shift();
  }

  function makeCard(s, id) { return { uid: s.uid++, id, discount: 0 }; }

  function makeUnit(s, id, owner, uid) {
    return {
      uid: uid || s.uid++, id, owner, damage: 0, powerMod: 0, tempPower: 0,
      barrier: CARDS[id].barrier || 0, lock: null, amandaUsed: false, saveUsed: false, seen: 0, fury: false, aura: false
    };
  }

  function updateFury(u) {
    if (!hasKw(u, 'furia')) return;
    const base = def(u).health - u.damage;
    if (!u.fury) { if (base > 0 && base < def(u).health / 2) u.fury = true; }
    else if (base >= def(u).health / 2) u.fury = false;
  }

  function reducePower(s, u) {
    if (power(u) <= 0) return;
    u.powerMod -= 1;
    log(s, def(u).short + ' perde 1 de ataque.');
  }

  function giveBarrier(u, n) { u.barrier = Math.max(u.barrier, n); }

  function damageAlma(s, p, amount) {
    if (amount <= 0) return;
    s.players[p].alma -= amount;
    log(s, name(s, p) + ' perde ' + amount + ' de Alma.');
  }

  function healAlma(s, p, amount) {
    const pl = s.players[p];
    const gain = Math.max(0, Math.min(amount, RULES.alma - pl.alma));
    if (!gain) return;
    pl.alma += gain;
    log(s, name(s, p) + ' recupera ' + gain + ' de Alma.');
  }

  function createCard(s, p, id, label) {
    const pl = s.players[p];
    if (pl.hand.length >= RULES.handLimit) {
      log(s, 'A mão de ' + pl.name + ' está cheia: a carta criada se perdeu.');
      return;
    }
    pl.hand.push(makeCard(s, id));
    log(s, pl.name + ' cria ' + (label || CARDS[id].name) + ' na mão.');
  }

  function draw(s, p) {
    const pl = s.players[p];
    if (!pl.deck.length) return false;
    const card = pl.deck.pop();
    if (pl.hand.length >= RULES.handLimit) {
      pl.graveyard.push(card.id);
      log(s, 'A mão de ' + pl.name + ' está cheia: ' + def(card).name + ' foi descartada.');
    } else pl.hand.push(card);
    return true;
  }

  /* ---------- criação da partida ---------- */

  function createGame(opts) {
    const seed = (opts.seed === undefined ? Math.floor(Math.random() * 4294967296) : opts.seed) >>> 0;
    const s = {
      v: 2, rng: seed, uid: 1, round: 0, attackToken: 0, tokenUsed: false, priority: 0, passes: 0,
      added: false, chainStarter: null, phase: 'mulligan', winner: null, stack: [], combat: null,
      queue: [], prompt: null, log: [], logCount: 0, players: []
    };
    for (let p = 0; p < 2; p++) {
      const deckDef = opts.decks[p];
      const check = checkDeck(deckDef);
      if (!check.ok) throw new Error(check.errors.join(' '));
      const deck = [];
      for (const [id, n] of Object.entries(deckDef)) for (let i = 0; i < n; i++) deck.push(makeCard(s, id));
      shuffle(s, deck);
      s.players.push({
        name: opts.names[p], alma: RULES.alma, deck, hand: [], board: [], graveyard: [],
        mana: 0, maxMana: 0, spellMana: 0, mulliganDone: false, leveled: false
      });
      for (let i = 0; i < RULES.startHand; i++) draw(s, p);
    }
    s.attackToken = opts.firstPlayer === 0 || opts.firstPlayer === 1 ? opts.firstPlayer : (rand(s) < 0.5 ? 0 : 1);
    s.priority = s.attackToken;
    log(s, name(s, s.attackToken) + ' começa com a ficha de ataque.');
    return s;
  }

  /* ---------- consultas usadas pela interface ---------- */

  function whoActs(s) {
    if (s.phase === 'over') return null;
    if (s.prompt) return s.prompt.player;
    if (s.phase === 'mulligan') return s.players[0].mulliganDone ? 1 : 0;
    return s.priority;
  }

  function context(s) {
    if (s.combat) return s.combat.step === 'block' ? 'block' : 'combat';
    return s.stack.length ? 'response' : 'main';
  }

  function validTargets(s, p, id) {
    const t = CARDS[id].target;
    if (t === 'unit') return allUnits(s).map(u => u.uid);
    if (t === 'ally_or_alma') return s.players[p].board.map(u => u.uid).concat('alma');
    return [];
  }

  const manaFor = (pl, id) => pl.mana + (CARDS[id].type === 'magia' ? pl.spellMana : 0);

  function canPlay(s, p, cardUid) {
    const no = reason => ({ ok: false, reason });
    if (s.phase !== 'play' || s.prompt) return no('Aguarde.');
    if (s.priority !== p) return no('Não é a sua vez.');
    const pl = s.players[p];
    const card = pl.hand.find(c => c.uid === cardUid);
    if (!card) return no('Carta não está na mão.');
    const d = def(card);
    const speed = isUnitCard(card.id) ? 'unidade' : d.speed;
    if (speed === 'reacao') return no('Reação: o jogo oferece esta carta na hora certa.');
    if ((speed === 'unidade' || speed === 'lento' || speed === 'foco') && context(s) !== 'main') return no('Só pode ser usada fora de combate e sem magias pendentes.');
    if (costOf(card) > manaFor(pl, card.id)) return no('Mana insuficiente.');
    if (speed === 'unidade' && pl.board.length >= RULES.boardSize) return no('Seu campo está cheio.');
    const targets = d.target ? validTargets(s, p, card.id) : null;
    if (targets && !targets.length) return no('Não há alvo disponível.');
    return { ok: true, targets };
  }

  function hasCastable(s, p) {
    const pl = s.players[p];
    return pl.hand.some(c => {
      const d = def(c);
      if (d.type !== 'magia' || (d.speed !== 'rapido' && d.speed !== 'instantaneo')) return false;
      if (costOf(c) > manaFor(pl, c.id)) return false;
      return !d.target || validTargets(s, p, c.id).length > 0;
    });
  }

  const canAttack = (s, p) => s.phase === 'play' && !s.prompt && s.priority === p && context(s) === 'main' &&
    s.attackToken === p && !s.tokenUsed && s.players[p].board.length > 0;

  function canBlock(s, blockerUid, attackerUid) {
    const b = findUnit(s, blockerUid), a = findUnit(s, attackerUid);
    if (!b || !a) return false;
    return !hasKw(a, 'elusivo') || hasKw(b, 'elusivo');
  }

  const lockCost = (s, uids) => uids.filter(uid => { const u = findUnit(s, uid); return u && u.lock; })
    .reduce((total, uid) => total + findUnit(s, uid).lock.n, 0);

  /* Com um Baldric em campo, as cópias na mão viram a magia dele; sem ele, voltam a ser o campeão. */
  const isBaldric = id => id === 'baldric' || id === 'baldric_up';
  function syncChampionSpells(s) {
    for (const pl of s.players) {
      const onBoard = pl.board.some(u => isBaldric(u.id));
      for (const c of pl.hand) {
        if (onBoard && isBaldric(c.id)) { c.id = 'criar_mun'; c.discount = 0; }
        else if (!onBoard && c.id === 'criar_mun') { c.id = pl.leveled ? 'baldric_up' : 'baldric'; c.discount = 0; }
      }
    }
  }

  /* Soldados de Valandur: +1/+1 enquanto houver um Eldrac no mesmo lado do campo. */
  function syncAuras(s) {
    for (const pl of s.players) {
      const eldrac = pl.board.some(u => ELDRAC.includes(u.id));
      for (const u of pl.board) if (u.id === 'sold_valandur') u.aura = eldrac;
    }
  }

  /* ---------- efeitos de entrada ---------- */

  function discountMunitions(s, p) {
    let n = 0;
    for (const c of s.players[p].hand) if (def(c).munition && costOf(c) > 0) { c.discount += 1; n++; }
    if (n) log(s, name(s, p) + ' reduz o custo das Munições na mão.');
  }

  function onSummon(s, uid) {
    const u = findUnit(s, uid);
    if (!u) return;
    const p = u.owner;
    switch (u.id) {
      case 'alfred':
        discountMunitions(s, p);
        break;
      case 'arthon':
        createCard(s, p, pick(s, MUNITIONS), 'uma Munição Alquímica');
        discountMunitions(s, p);
        break;
      case 'ava':
        if (s.players[p].hand.length < RULES.handLimit) s.prompt = { type: 'ava', player: p };
        else log(s, 'A mão de ' + name(s, p) + ' está cheia: Ava não cria nada.');
        break;
      case 'gorrion':
        for (const ally of s.players[p].board) ally.tempPower += 1;
        log(s, 'Gorrion dá +1 de ataque aos aliados até a próxima rodada.');
        break;
      case 'isabel':
        createCard(s, p, 'troca');
        break;
    }
  }

  /* ---------- dano, reações e mortes ---------- */

  function findReaction(s, p, id) {
    const pl = s.players[p];
    return pl.hand.find(c => c.id === id && costOf(c) <= manaFor(pl, id)) || null;
  }

  function payFor(s, p, card) {
    const pl = s.players[p];
    let cost = costOf(card);
    if (def(card).type === 'magia') {
      const fromSpell = Math.min(pl.spellMana, cost);
      pl.spellMana -= fromSpell;
      cost -= fromSpell;
    }
    pl.mana -= cost;
  }

  function discard(s, p, card) {
    const pl = s.players[p];
    pl.hand = pl.hand.filter(c => c.uid !== card.uid);
    pl.graveyard.push(card.id);
  }

  /* Cada golpe passa por três perguntas antes de ser aplicado:
     0 Troca Rápida, 1 Resiliência, 2 Isabel e Amanda. Devolve o aviso a mostrar, ou null. */
  function nextReaction(s, hit, index) {
    while (hit.stage < 3) {
      const t = findUnit(s, hit.tgt);
      if (!t || hit.amt <= 0) { hit.stage = 3; break; }
      const p = t.owner;
      if (hit.stage === 0) {
        if (s.combat && hit.kind === 'strike' && hit.fromAttacker && findReaction(s, p, 'troca')) {
          const inCombat = new Set(s.combat.lanes.map(l => l.b));
          const isabel = s.players[p].board.find(u => u.id === 'isabel' && u.uid !== t.uid && !inCombat.has(u.uid) && health(u) > 0);
          if (isabel) return { type: 'troca', player: p, index, target: t.uid, other: isabel.uid, amount: hit.amt, source: hit.src };
        }
        hit.stage = 1;
      } else if (hit.stage === 1) {
        if (def(t).type === 'criatura' && t.barrier > 0 && hit.amt >= t.barrier && findReaction(s, p, 'resiliencia'))
          return { type: 'resiliencia', player: p, index, target: t.uid, amount: hit.amt, source: hit.src };
        hit.stage = 2;
      } else {
        if (s.combat && !hit.resilient && hit.amt >= t.barrier + health(t)) {
          const guard = s.players[p].board.find(u => u.id === 'fusao' && u.uid !== t.uid && health(u) > 0);
          if (guard) return { type: 'fusao', player: p, index, target: t.uid, other: guard.uid, amount: hit.amt, source: hit.src };
        }
        hit.stage = 3;
      }
    }
    return null;
  }

  function applyHits(s, hits) {
    const results = [];
    for (const hit of hits) {
      const t = findUnit(s, hit.tgt);
      if (!t || hit.amt <= 0) continue;
      let dealt, excess = 0;
      if (hit.resilient) {
        dealt = Math.max(0, t.barrier - 1);
        t.barrier = 1;
        log(s, def(t).short + ' mantém 1 de Barreira.');
      } else {
        const absorbed = Math.min(t.barrier, hit.amt);
        t.barrier -= absorbed;
        const rest = hit.amt - absorbed;
        const toHealth = Math.min(rest, Math.max(0, health(t)));
        t.damage += rest;
        dealt = absorbed + toHealth;
        excess = rest - toHealth;
        log(s, def(t).short + ' sofre ' + hit.amt + ' de dano' + (absorbed ? ' (' + absorbed + ' na Barreira)' : '') + '.');
      }
      updateFury(t);
      results.push({ hit, t, dealt, excess });
    }
    for (const r of results) {
      const { hit, t, dealt, excess } = r;
      const through = hit.overwhelm ? excess : 0;
      if (through > 0) damageAlma(s, 1 - hit.srcOwner, through);
      if (hit.lifesteal && dealt + through > 0) healAlma(s, hit.srcOwner, dealt + through);
      const src = hit.src ? findUnit(s, hit.src) : null;
      if (!src) continue;
      if (hit.guarded) reducePower(s, src);
      if (dealt > 0) {
        if (t.id === 'amanda' && !t.amandaUsed) { t.amandaUsed = true; reducePower(s, src); }
        if (src.id === 'amanda' && !src.amandaUsed) { src.amandaUsed = true; reducePower(s, t); }
      }
    }
  }

  function levelUp(s, p) {
    const pl = s.players[p];
    pl.leveled = true;
    for (const u of pl.board) if (u.id === 'baldric') { u.id = 'baldric_up'; log(s, 'Baldric de ' + pl.name + ' subiu de nível!'); }
    for (const c of pl.hand.concat(pl.deck)) if (c.id === 'baldric') c.id = 'baldric_up';
  }

  function processDeaths(s) {
    let dying = allUnits(s).filter(u => health(u) <= 0);
    if (!dying.length) return;
    const extra = [];
    for (const u of dying) {
      if (u.id !== 'baldric_up' || u.saveUsed) continue;
      u.saveUsed = true;
      u.damage = maxHealth(u) - 1;
      log(s, 'Baldric de ' + name(s, u.owner) + ' se recusa a cair e fica com 1 de vida.');
      const options = s.players[1 - u.owner].board.filter(e => def(e).type === 'criatura' && health(e) > 0 && !extra.includes(e));
      if (options.length) {
        const victim = pick(s, options);
        extra.push(victim);
        log(s, 'Baldric abate ' + def(victim).short + '.');
      }
    }
    dying = dying.filter(u => health(u) <= 0).concat(extra);
    if (!dying.length) return;
    const gone = new Set(dying.map(u => u.uid));
    for (const pl of s.players) {
      for (const u of pl.board) if (gone.has(u.uid)) { pl.graveyard.push(u.id); log(s, def(u).short + ' de ' + pl.name + ' foi abatido(a).'); }
      pl.board = pl.board.filter(u => !gone.has(u.uid));
    }
    const creatures = dying.filter(u => def(u).type === 'criatura').length;
    const avaFell = dying.some(u => u.id === 'ava');
    for (let p = 0; p < 2; p++) {
      let level = false;
      for (const u of s.players[p].board) {
        if (u.id !== 'baldric') continue;
        u.seen = Math.min(3, u.seen + creatures);
        if (u.seen >= 3 || avaFell) level = true;
      }
      if (level) levelUp(s, p);
    }
    syncAuras(s);
    processDeaths(s);
  }

  /* ---------- rodada ---------- */

  function fuse(s, p) {
    const pl = s.players[p];
    for (;;) {
      const i = pl.board.find(u => u.id === 'isabel');
      const a = pl.board.find(u => u.id === 'amanda');
      if (!i || !a) return;
      const at = pl.board.indexOf(i);
      const merged = makeUnit(s, 'fusao', p);
      pl.board.splice(at, 1, merged);
      pl.board = pl.board.filter(u => u.uid !== a.uid);
      log(s, 'Isabel e Amanda de ' + pl.name + ' agora lutam como uma só.');
    }
  }

  const OPS = {
    summon: (s, op) => onSummon(s, op.uid),

    priority: (s, op) => { s.priority = op.to; s.added = false; },

    deaths: s => processDeaths(s),

    resolveStack: s => {
      if (!s.stack.length) return;
      const item = s.stack.pop();
      s.queue.unshift({ op: 'spell', item }, { op: 'deaths' }, { op: 'resolveStack' });
    },

    spell: (s, op) => {
      const { id, owner, target } = op.item;
      const d = CARDS[id];
      const unit = typeof target === 'number' ? findUnit(s, target) : null;
      if (d.target && target !== 'alma' && !unit) { log(s, d.short + ' não encontrou o alvo.'); return; }
      log(s, d.short + ' de ' + name(s, owner) + ' resolve' + (unit ? ' em ' + def(unit).short : '') + '.');
      if (id === 'mun_fogo') s.queue.unshift({ op: 'damage', hits: [{ src: null, srcOwner: owner, tgt: unit.uid, amt: 2, kind: 'spell', overwhelm: true, stage: 0 }] });
      if (id === 'mun_veneno') reducePower(s, unit);
      if (id === 'criar_mun') {
        const pl = s.players[owner];
        if (pl.hand.length < RULES.handLimit) {
          createCard(s, owner, pick(s, MUNITIONS), 'uma Munição Alquímica');
          pl.hand[pl.hand.length - 1].discount = 1;
        } else log(s, 'A mão de ' + pl.name + ' está cheia: a Munição se perdeu.');
        const copy = makeCard(s, pl.leveled ? 'baldric_up' : 'baldric');
        pl.deck.splice(Math.floor(rand(s) * (pl.deck.length + 1)), 0, copy);
        log(s, pl.name + ' coloca um Baldric no próprio baralho.');
      }
      if (id === 'mun_incap') {
        unit.lock = unit.lock || { n: 0, next: 0 };
        unit.lock[s.combat && s.combat.attacker === unit.owner ? 'next' : 'n'] += 1;
      }
      if (id === 'pocao') {
        if (target === 'alma') healAlma(s, owner, 2);
        else { unit.damage = Math.max(0, unit.damage - 2); updateFury(unit); }
      }
    },

    lane: (s, op) => {
      const c = s.combat;
      const lane = c.lanes[op.i];
      const a = s.players[c.attacker].board.find(u => u.uid === lane.a);
      if (!a) return;
      const defender = 1 - c.attacker;
      if (!lane.blocked) {
        const dmg = power(a);
        damageAlma(s, defender, dmg);
        if (hasKw(a, 'roubo_de_vida')) healAlma(s, c.attacker, dmg);
        return;
      }
      const b = s.players[defender].board.find(u => u.uid === lane.b);
      if (!b) {
        if (hasKw(a, 'atropelar')) {
          const dmg = power(a);
          damageAlma(s, defender, dmg);
          if (hasKw(a, 'roubo_de_vida')) healAlma(s, c.attacker, dmg);
        }
        return;
      }
      const attack = {
        src: a.uid, srcOwner: a.owner, tgt: b.uid, amt: power(a), kind: 'strike', fromAttacker: true,
        overwhelm: hasKw(a, 'atropelar'), lifesteal: hasKw(a, 'roubo_de_vida'), stage: 0
      };
      if (hasKw(a, 'ataque_rapido')) {
        s.queue.unshift({ op: 'damage', hits: [attack] }, { op: 'deaths' }, { op: 'counter', i: op.i }, { op: 'deaths' });
      } else {
        s.queue.unshift({ op: 'damage', hits: [attack, counterHit(a, b)] }, { op: 'deaths' });
      }
    },

    counter: (s, op) => {
      const c = s.combat;
      const lane = c.lanes[op.i];
      const a = findUnit(s, lane.a), b = findUnit(s, lane.b);
      if (a && b) s.queue.unshift({ op: 'damage', hits: [counterHit(a, b)] });
    },

    endCombat: s => {
      const attacker = s.combat.attacker;
      for (const u of s.players[attacker].board) {
        if (!u.lock) continue;
        u.lock = u.lock.next ? { n: u.lock.next, next: 0 } : null;
      }
      s.combat = null;
      s.chainStarter = null;
      s.added = false;
      s.passes = 0;
      s.priority = 1 - attacker;
    },

    afterChain: s => {
      s.priority = 1 - s.chainStarter;
      s.chainStarter = null;
      s.added = false;
      s.passes = 0;
    },

    roundEnd: s => {
      for (let p = 0; p < 2; p++) {
        fuse(s, p);
        const pl = s.players[p];
        pl.hand = pl.hand.filter(c => !def(c).fleeting);
        pl.spellMana = Math.min(RULES.maxSpellMana, pl.spellMana + pl.mana);
        pl.mana = 0;
      }
      s.queue.unshift({ op: 'roundStart' });
    },

    roundStart: s => {
      s.round += 1;
      if (s.round > 1) s.attackToken = 1 - s.attackToken;
      s.tokenUsed = false;
      s.passes = 0;
      s.added = false;
      s.chainStarter = null;
      s.priority = s.attackToken;
      log(s, 'Rodada ' + s.round + ': ' + name(s, s.attackToken) + ' tem a ficha de ataque.');
      for (const pl of s.players) {
        pl.maxMana = Math.min(RULES.maxMana, pl.maxMana + 1);
        pl.mana = pl.maxMana;
      }
      for (const u of allUnits(s)) {
        u.tempPower = 0;
        if (hasKw(u, 'temporal')) { u.damage = 0; updateFury(u); }
        if (u.id === 'amalia' && u.barrier > 0) { u.powerMod += 1; log(s, 'Amalia ganha +1 de ataque.'); }
      }
      const failed = [0, 1].filter(p => !draw(s, p));
      if (failed.length) {
        s.phase = 'over';
        s.winner = failed.length === 2 ? 'draw' : 1 - failed[0];
        for (const p of failed) log(s, name(s, p) + ' não tem mais cartas para comprar.');
        return;
      }
      for (let p = 0; p < 2; p++) {
        for (const u of s.players[p].board) {
          if (u.id === 'baldric' || u.id === 'baldric_up') createCard(s, p, pick(s, MUNITIONS), 'uma Munição Alquímica');
        }
      }
    }
  };

  function counterHit(a, b) {
    return {
      src: b.uid, srcOwner: b.owner, tgt: a.uid, amt: power(b), kind: 'strike', fromAttacker: false,
      lifesteal: hasKw(b, 'roubo_de_vida'), stage: 0
    };
  }

  function checkWin(s) {
    if (s.phase === 'over') return;
    const dead = [0, 1].filter(p => s.players[p].alma <= 0);
    if (!dead.length) return;
    s.phase = 'over';
    s.winner = dead.length === 2 ? 'draw' : 1 - dead[0];
  }

  function run(s) {
    while (!s.prompt && s.queue.length && s.phase !== 'over') {
      const op = s.queue[0];
      if (op.op === 'damage') {
        for (let i = 0; i < op.hits.length && !s.prompt; i++) s.prompt = nextReaction(s, op.hits[i], i);
        if (s.prompt) break;
        s.queue.shift();
        applyHits(s, op.hits);
      } else {
        s.queue.shift();
        OPS[op.op](s, op);
      }
      syncChampionSpells(s);
      syncAuras(s);
      checkWin(s);
    }
    syncChampionSpells(s);
    syncAuras(s);
    if (s.phase === 'over') { s.queue = []; s.prompt = null; }
  }

  /* ---------- ações dos jogadores ---------- */

  function doOk(s) {
    const p = s.priority;
    if (s.added) {
      s.added = false;
      s.priority = 1 - p;
      return;
    }
    if (s.combat) {
      s.queue.push({ op: 'resolveStack' });
      s.combat.lanes.forEach((_, i) => s.queue.push({ op: 'lane', i }));
      s.queue.push({ op: 'endCombat' });
      return;
    }
    if (s.stack.length) {
      s.queue.push({ op: 'resolveStack' }, { op: 'afterChain' });
      return;
    }
    s.passes += 1;
    log(s, name(s, p) + ' passa.');
    if (s.passes >= 2) s.queue.push({ op: 'roundEnd' });
    else s.priority = 1 - p;
  }

  function doBlock(s, blocks) {
    const c = s.combat;
    const defender = 1 - c.attacker;
    let count = 0;
    c.lanes.forEach((lane, i) => {
      const uid = blocks[i];
      if (uid) { lane.b = uid; lane.blocked = true; count++; }
    });
    c.step = 'respond';
    s.priority = c.attacker;
    s.added = false;
    log(s, name(s, defender) + (count ? ' bloqueia com ' + count + (count > 1 ? ' unidades.' : ' unidade.') : ' não bloqueia.'));
  }

  /* Pula janelas de resposta em que o jogador não tem nada para fazer. */
  function autoAdvance(s) {
    for (let guard = 0; guard < 20; guard++) {
      if (s.phase !== 'play' || s.prompt || s.queue.length) return;
      const p = s.priority;
      const ctx = context(s);
      if (ctx === 'block' && !hasCastable(s, p) && !s.players[p].board.some(b => s.combat.lanes.some(l => canBlock(s, b.uid, l.a)))) {
        doBlock(s, {});
      } else if ((ctx === 'combat' || ctx === 'response') && !s.added && !hasCastable(s, p)) {
        doOk(s);
        run(s);
      } else return;
    }
  }

  function answer(s, a) {
    const pr = s.prompt;
    s.prompt = null;
    const p = pr.player;
    if (pr.type === 'ava') {
      if (a.choice === 'pocao') createCard(s, p, 'pocao', 'uma carta');
      else createCard(s, p, pick(s, MUNITIONS), 'uma carta');
      return;
    }
    const hit = s.queue[0].hits[pr.index];
    const yes = a.choice === 'yes';
    if (pr.type === 'troca') {
      if (yes) {
        discard(s, p, findReaction(s, p, 'troca'));
        hit.tgt = pr.other;
        log(s, name(s, p) + ' usa Troca Rápida: Isabel recebe o golpe.');
      }
      hit.stage = 1;
    } else if (pr.type === 'resiliencia') {
      if (yes) {
        const card = findReaction(s, p, 'resiliencia');
        payFor(s, p, card);
        discard(s, p, card);
        hit.resilient = true;
        log(s, name(s, p) + ' usa Resiliência.');
      }
      hit.stage = 2;
    } else if (pr.type === 'fusao') {
      if (yes) {
        hit.tgt = pr.other;
        hit.guarded = true;
        log(s, 'Isabel e Amanda recebem o dano no lugar de um aliado.');
      }
      hit.stage = 3;
    }
  }

  function apply(s, a) {
    const fail = error => ({ ok: false, error });
    if (s.phase === 'over') return fail('A partida acabou.');
    if (a.player !== whoActs(s)) return fail('Não é a sua vez.');

    if (s.prompt) {
      if (a.type !== 'answer') return fail('Responda ao aviso primeiro.');
      const valid = s.prompt.type === 'ava' ? ['municao', 'pocao'] : ['yes', 'no'];
      if (!valid.includes(a.choice)) return fail('Resposta inválida.');
      answer(s, a);
    } else if (s.phase === 'mulligan') {
      if (a.type !== 'mulligan') return fail('Escolha a mão inicial primeiro.');
      const pl = s.players[a.player];
      const back = pl.hand.filter(c => (a.uids || []).includes(c.uid));
      pl.hand = pl.hand.filter(c => !back.includes(c));
      for (let i = 0; i < back.length; i++) draw(s, a.player);
      pl.deck.push(...back);
      shuffle(s, pl.deck);
      pl.mulliganDone = true;
      log(s, pl.name + (back.length ? ' troca ' + back.length + (back.length > 1 ? ' cartas.' : ' carta.') : ' mantém a mão.'));
      if (s.players[0].mulliganDone && s.players[1].mulliganDone) {
        s.phase = 'play';
        s.queue.push({ op: 'roundStart' });
      }
    } else if (a.type === 'play') {
      const check = canPlay(s, a.player, a.card);
      if (!check.ok) return fail(check.reason);
      if (check.targets && !check.targets.includes(a.target)) return fail('Alvo inválido.');
      const pl = s.players[a.player];
      const card = pl.hand.find(c => c.uid === a.card);
      const d = def(card);
      payFor(s, a.player, card);
      pl.hand = pl.hand.filter(c => c.uid !== card.uid);
      if (isUnitCard(card.id)) {
        const unit = makeUnit(s, card.id, a.player, card.uid);
        pl.board.push(unit);
        s.passes = 0;
        log(s, pl.name + ' invoca ' + d.short + '.');
        s.queue.push({ op: 'summon', uid: unit.uid }, { op: 'priority', to: 1 - a.player });
      } else {
        pl.graveyard.push(card.id);
        const item = { uid: card.uid, id: card.id, owner: a.player, target: d.target ? a.target : null };
        if (d.speed === 'instantaneo' || d.speed === 'foco') {
          log(s, pl.name + ' usa ' + d.short + '.');
          s.queue.push({ op: 'spell', item }, { op: 'deaths' });
        } else {
          s.stack.push(item);
          if (!s.combat && s.chainStarter === null) s.chainStarter = a.player;
          s.added = true;
          s.passes = 0;
          const t = typeof item.target === 'number' ? findUnit(s, item.target) : null;
          log(s, pl.name + ' conjura ' + d.short + (t ? ' mirando ' + def(t).short : '') + '.');
        }
      }
    } else if (a.type === 'attack') {
      if (!canAttack(s, a.player)) return fail('Você não pode atacar agora.');
      const pl = s.players[a.player];
      const uids = a.units || [];
      if (!uids.length || new Set(uids).size !== uids.length || !uids.every(uid => pl.board.some(u => u.uid === uid))) return fail('Escolha atacantes válidos.');
      const extra = lockCost(s, uids);
      if (extra > pl.mana) return fail('Mana insuficiente para atacar com unidades incapacitadas.');
      pl.mana -= extra;
      s.tokenUsed = true;
      s.combat = { attacker: a.player, step: 'block', lanes: uids.map(uid => ({ a: uid, b: null, blocked: false })) };
      s.priority = 1 - a.player;
      s.added = false;
      s.passes = 0;
      log(s, pl.name + ' ataca com ' + uids.map(uid => def(findUnit(s, uid)).short).join(', ') + (extra ? ' (pagou ' + extra + ' de mana)' : '') + '.');
    } else if (a.type === 'block') {
      if (context(s) !== 'block') return fail('Não há ataque para bloquear.');
      const blocks = a.blocks || {};
      const used = new Set();
      for (const [i, uid] of Object.entries(blocks)) {
        if (!uid) continue;
        const lane = s.combat.lanes[i];
        if (!lane || used.has(uid) || !s.players[a.player].board.some(u => u.uid === uid) || !canBlock(s, uid, lane.a)) return fail('Bloqueio inválido.');
        used.add(uid);
      }
      doBlock(s, blocks);
    } else if (a.type === 'ok') {
      if (context(s) === 'block') return fail('Confirme os bloqueios.');
      doOk(s);
    } else return fail('Ação desconhecida.');

    run(s);
    autoAdvance(s);
    return { ok: true };
  }

  /* O que o jogador p pode ver: sem a mão do oponente, sem a ordem dos baralhos e sem o sorteio. */
  function viewFor(s, p) {
    const v = JSON.parse(JSON.stringify(s));
    const hidden = () => ({ uid: 0, id: null, discount: 0 });
    v.rng = 0;
    v.queue = [];
    v.players.forEach((pl, i) => {
      pl.deck = pl.deck.map(hidden);
      if (i !== p) pl.hand = pl.hand.map(hidden);
    });
    if (v.prompt && v.prompt.player !== p) v.prompt = { type: 'wait', player: v.prompt.player };
    return v;
  }

  const Engine = {
    viewFor,
    RULES, CARDS, MUNITIONS, DEFAULT_DECK, deckable, checkDeck, createGame, apply, whoActs, context,
    canPlay, canAttack, canBlock, lockCost, power, health, maxHealth, costOf, findUnit, isUnitCard,
    _internal: { makeUnit, makeCard, run, autoAdvance, giveBarrier }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
