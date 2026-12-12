/* Almas Impuras - motor de regras.
   Não toca na tela. O estado é um objeto JSON simples e o sorteio é guiado por semente,
   o que permite salvar a partida e, depois, sincronizar dois aparelhos. */
(function (root) {
  'use strict';

  const RULES = {
    alma: 20, deckSize: 30, maxCopies: 3, maxChampions: 6, startHand: 4,
    handLimit: 9, maxMana: 9, maxSpellMana: 3, boardSize: 5, maxRegions: 2
  };

  const CARDS = {
    alfred:        { name: 'Alfred Heleganto', short: 'Alfred', type: 'criatura', cost: 1, power: 1, health: 1, elements: ['Água'], region: 'Valandur' },
    amalia:        { name: 'Amalia Gowen, a Princesa de Crimson', short: 'Amalia', type: 'campeao', cost: 5, power: 4, health: 4, keywords: ['atropelar'], elements: ['Terra'], region: 'Crimson' },
    amanda:        { name: 'Amanda Mitler', short: 'Amanda', type: 'criatura', cost: 3, power: 2, health: 3, elements: ['Trevas'], region: 'Valandur' },
    arthon:        { name: 'Arthon Eldrin, o Mestre Alquimista', short: 'Arthon', type: 'criatura', cost: 2, power: 1, health: 1, elements: ['Água'], region: 'Crimson' },
    ava:           { name: 'Ava Thorsten', short: 'Ava', type: 'criatura', cost: 2, power: 1, health: 2, elements: ['Neutro'], region: 'Crimson' },
    baldric:       { name: 'Baldric Eldrac, o Cavaleiro do Tormento', short: 'Baldric', type: 'campeao', cost: 2, power: 1, health: 3, elements: ['Fogo', 'Água'], region: 'Valandur' },
    gorrion:       { name: 'Gorrion, Comandante de Valandur', short: 'Gorrion', type: 'criatura', cost: 4, power: 3, health: 3, keywords: ['atropelar'], elements: ['Fogo'], region: 'Valandur' },
    isabel:        { name: 'Isabel Eldrac, a Princesa de Valandur', short: 'Isabel', type: 'criatura', cost: 3, power: 3, health: 2, elements: ['Luz'], region: 'Valandur' },
    escudo_roch:   { name: 'Escudo Rochoso', short: 'Escudo Rochoso', type: 'magia', cost: 3, speed: 'rapido', target: 'ally', elements: ['Terra'], region: 'Crimson' },
    sold_crimson:  { name: 'Soldados de Crimson', short: 'Sold. Crimson', type: 'criatura', cost: 2, power: 2, health: 2, barrier: 1, elements: ['Neutro'], region: 'Crimson' },
    sold_valandur: { name: 'Soldados de Valandur', short: 'Sold. Valandur', type: 'criatura', cost: 1, power: 2, health: 1, elements: ['Neutro'], region: 'Valandur' },

    amalia_up:     { name: 'Amalia Gowen (nível 2)', short: 'Amalia II', type: 'campeao', cost: 5, power: 5, health: 5, barrier: 3, keywords: ['atropelar'], elements: ['Terra'], region: 'Crimson', created: true },
    resiliencia:   { name: 'Resiliência', short: 'Resiliência', type: 'magia', cost: 2, speed: 'reacao', elements: ['Terra'], region: 'Crimson', created: true },
    baldric_up:    { name: 'Baldric Eldrac (nível 2)', short: 'Baldric II', type: 'campeao', cost: 2, power: 2, health: 4, elements: ['Fogo', 'Água'], region: 'Valandur', created: true },
    fusao:         { name: 'Isabel Eldrac e Amanda Mitler', short: 'Isabel e Amanda', type: 'criatura', cost: 6, power: 5, health: 5, elements: ['Luz', 'Trevas'], region: 'Valandur', created: true },
    mun_fogo:      { name: 'Munição Alquímica Flamejante', short: 'Mun. Flamejante', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'any', munition: true, elements: ['Fogo'], region: 'Crimson', created: true },
    mun_incap:     { name: 'Munição Alquímica Incapacitante', short: 'Mun. Incapacitante', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'unit', munition: true, elements: ['Água'], region: 'Crimson', created: true },
    mun_veneno:    { name: 'Munição Alquímica Venenosa', short: 'Mun. Venenosa', type: 'magia', cost: 2, speed: 'rapido', fleeting: true, target: 'unit', munition: true, elements: ['Água'], region: 'Crimson', created: true },
    pocao:         { name: 'Poção de Cura', short: 'Poção de Cura', type: 'equipamento', cost: 1, speed: 'foco', consumable: true, target: 'ally_or_alma', elements: ['Neutro'], region: 'Neutro' },
    pocao_mana:    { name: 'Poção de Mana', short: 'Poção de Mana', type: 'equipamento', cost: 1, speed: 'foco', consumable: true, elements: ['Neutro'], region: 'Neutro' },
    criar_mun:     { name: 'Criar Munição Alquímica', short: 'Criar Munição', type: 'magia', cost: 2, speed: 'rapido', elements: ['Fogo', 'Água'], region: 'Valandur', created: true },
    barbaros_deserto: { name: 'Bárbaros do Deserto', short: 'Bárbaros', type: 'criatura', cost: 1, power: 2, health: 1, keywords: ['furia'], elements: ['Neutro'], region: 'Garia' },
    helena:        { name: 'Helena Crispin', short: 'Helena', type: 'criatura', cost: 3, power: 2, health: 2, elements: ['Luz'], region: 'Crimson' },
    espadas:       { name: 'Espadas Luminosas', short: 'Espadas', type: 'equipamento', cost: 3, speed: 'foco', target: 'equip', plus: [1, 0], grants: ['ataque_duplo'], elements: ['Luz'], region: 'Crimson', created: true },
    troca:         { name: 'Troca Rápida', short: 'Troca Rápida', type: 'magia', cost: 0, speed: 'reacao', fleeting: true, elements: ['Luz'], region: 'Valandur', created: true },

    timur:         { name: 'Timur De Lest', short: 'Timur', type: 'campeao', cost: 4, power: 4, health: 4, keywords: ['ataque_rapido'], elements: ['Eletricidade'], region: 'Panko' },
    sold_panko:    { name: 'Soldados de Panko', short: 'Sold. Panko', type: 'criatura', cost: 1, power: 2, health: 1, elements: ['Neutro'], region: 'Panko' },
    luxan:         { name: 'Luxan Veritas', short: 'Luxan', type: 'criatura', cost: 3, power: 2, health: 2, elements: ['Luz'], region: 'Panko' },
    frederick:     { name: 'Frederick Conrad', short: 'Frederick', type: 'criatura', cost: 3, power: 1, health: 4, elements: ['Luz'], region: 'Panko' },
    carlos:        { name: 'Carlos Martel', short: 'Carlos', type: 'criatura', cost: 4, power: 3, health: 3, keywords: ['ataque_rapido', 'oculto'], elements: ['Trevas'], region: 'Panko' },
    filipe:        { name: 'Filipe Constantino', short: 'Filipe', type: 'criatura', cost: 4, power: 3, health: 2, elements: ['Terra'], region: 'Panko' },
    faelin:        { name: 'Faelin Arwen', short: 'Faelin', type: 'criatura', cost: 2, power: 1, health: 3, keywords: ['elusivo'], elements: ['Ar'], region: 'Panko' },
    machado:       { name: 'Machado do Colosso', short: 'Machado', type: 'equipamento', cost: 3, speed: 'foco', target: 'equip', plus: [1, 0], grants: ['atropelar'], elements: ['Terra'], region: 'Panko' },
    victor:        { name: 'Victor Reynard', short: 'Victor', type: 'criatura', cost: 6, power: 5, health: 4, keywords: ['atropelar'], elements: ['Neutro'], region: 'Panko' },
    comprar_equip: { name: 'Comprar Equipamento', short: 'Comprar Equip.', type: 'magia', cost: 1, speed: 'rapido', elements: ['Neutro'], region: 'Panko' },
    espada_escudo: { name: 'Espada da Honra e Escudo da Ignorância', short: 'Espada e Escudo', type: 'magia', cost: 2, speed: 'lento', elements: ['Neutro'], region: 'Panko', created: true },
    ritmo:         { name: 'Ritmo Acelerado', short: 'Ritmo Acelerado', type: 'magia', cost: 4, speed: 'rapido', target: 'unit', elements: ['Eletricidade'], region: 'Fordoho' },
    corrente:      { name: 'Corrente de Trovões', short: 'Corrente', type: 'magia', cost: 7, speed: 'lento', target: 'chain', elements: ['Eletricidade'], region: 'Fordoho' },

    timur_up:      { name: 'Timur De Lest (nível 2)', short: 'Timur II', type: 'campeao', cost: 4, power: 5, health: 5, keywords: ['ataque_rapido'], elements: ['Eletricidade'], region: 'Panko', created: true },
    espada:        { name: 'Espada da Honra', short: 'Espada', type: 'equipamento', cost: 3, speed: 'foco', target: 'equip', plus: [0, 0], elements: ['Água'], region: 'Panko', created: true },
    escudo:        { name: 'Escudo da Ignorância', short: 'Escudo', type: 'equipamento', cost: 2, speed: 'foco', target: 'equip', plus: [0, 1], elements: ['Terra'], region: 'Panko', created: true },
    lobo:          { name: 'Lobo Atroz', short: 'Lobo Atroz', type: 'criatura', cost: 2, power: 2, health: 2, elements: ['Neutro'], region: 'Panko', created: true },

    marko:         { name: 'Marko, Avatar de Clock', short: 'Marko', type: 'campeao', cost: 5, power: 4, health: 4, keywords: ['desafiador', 'escudo_feitico'], elements: ['Fogo'], region: 'Garia' },
    marko_up:      { name: 'Marko (nível 2)', short: 'Marko II', type: 'campeao', cost: 5, power: 5, health: 5, keywords: ['desafiador', 'escudo_feitico'], elements: ['Fogo'], region: 'Garia', created: true },
    transfiguracao: { name: 'Transfiguração Divina', short: 'Transfiguração', type: 'magia', cost: 6, speed: 'lento', elements: ['Fogo'], region: 'Garia', created: true },

    rudiguer:      { name: 'Rüdiguer Beenfrost', short: 'Rüdiguer', type: 'campeao', cost: 6, power: 5, health: 5, keywords: ['furia'], elements: ['Ar'], region: 'Fordoho' },
    rudiguer_up:   { name: 'Rüdiguer Beenfrost, Guardião do Tempo', short: 'Rüdiguer II', type: 'campeao', cost: 6, power: 5, health: 5, keywords: ['furia', 'temporal'], elements: ['Ar'], region: 'Fordoho', created: true },
    remanejo:      { name: 'Remanejo Temporal', short: 'Remanejo', type: 'magia', cost: 6, speed: 'lento', elements: ['Ar'], region: 'Fordoho', created: true },
    fissura:       { name: 'Fissura no Ar', short: 'Fissura no Ar', type: 'magia', cost: 4, speed: 'rapido', target: 'fissura', elements: ['Ar'], region: 'Fordoho' },
    cleiton:       { name: 'Cleiton', short: 'Cleiton', type: 'campeao', cost: 3, power: 3, health: 3, keywords: ['ataque_rapido'], elements: ['Fogo'], region: 'Garia' },
    cleiton_up:    { name: 'Cleiton (nível 2)', short: 'Cleiton II', type: 'campeao', cost: 3, power: 4, health: 4, keywords: ['ataque_rapido', 'furia'], elements: ['Fogo'], region: 'Garia', created: true },
    magma:         { name: 'Disparo de Magma', short: 'Disparo de Magma', type: 'magia', cost: 2, speed: 'lento', fleeting: true, target: 'enemy', elements: ['Fogo'], region: 'Garia', created: true },
    magma_campeao: { name: 'Disparo de Magma (magia de campeão)', short: 'Disparo de Magma', type: 'magia', cost: 2, speed: 'lento', target: 'enemy', elements: ['Fogo'], region: 'Garia', created: true },
    escudo_petreo: { name: 'Escudo Pétreo', short: 'Escudo Pétreo', type: 'magia', cost: 3, speed: 'rapido', target: 'ally', elements: ['Terra'], region: 'Garia' },
    marcus:        { name: 'Marcus Willians', short: 'Marcus', type: 'criatura', cost: 4, power: 4, health: 3, elements: ['Eletricidade'], region: 'Fordoho' },
    sold_fordoho:  { name: 'Soldados de Fordoho', short: 'Sold. Fordoho', type: 'criatura', cost: 2, power: 2, health: 2, keywords: ['ataque_rapido'], elements: ['Neutro'], region: 'Fordoho' },
    dante:         { name: 'Dante, Templário de Lúmen', short: 'Dante', type: 'criatura', cost: 2, power: 1, health: 2, keywords: ['furia'], elements: ['Água'], region: 'Garia' },
    maya:          { name: 'Maya Lazaya', short: 'Maya', type: 'campeao', cost: 2, power: 3, health: 3, keywords: ['elusivo'], elements: ['Água'], region: 'Kurogane' },
    maya_up:       { name: 'Maya Lazaya, Imperatriz de Kurogane', short: 'Maya II', type: 'campeao', cost: 2, power: 3, health: 3, keywords: ['elusivo'], elements: ['Água'], region: 'Kurogane', created: true },
    percepcao:     { name: 'Percepção Divina', short: 'Percepção Divina', type: 'magia', cost: 5, speed: 'lento', elements: ['Água'], region: 'Kurogane', created: true },
    templarios:    { name: 'Templários de Lúmen', short: 'Templários', type: 'criatura', cost: 3, power: 2, health: 3, elements: ['Neutro'], region: 'Garia' },
    lancas:        { name: 'Lanças de Terra', short: 'Lanças de Terra', type: 'magia', cost: 4, speed: 'rapido', target: 'lancas', elements: ['Terra'], region: 'Garia' }
  };

  /* Magias com vários alvos: primeiro um aliado (ally) e depois até max inimigos (repeat: o mesmo pode ser escolhido de novo) */
  const MULTI = { corrente: { ally: true, min: 1, max: 3 }, fissura: { ally: true, min: 1, max: 1 }, lancas: { ally: false, min: 1, max: 3, repeat: true } };
  const MAGMA = ['magma', 'magma_campeao'];
  const isCleiton = id => id === 'cleiton' || id === 'cleiton_up';
  const CLEITON_MAGMAS = 3;
  const ESQUIVA_PETREO = 2;
  const DANTE_CURA = 2;

  const MUNITIONS = ['mun_fogo', 'mun_incap', 'mun_veneno'];
  const ELDRAC = ['baldric', 'baldric_up', 'isabel', 'fusao'];
  const REGIONS = ['Valandur', 'Crimson', 'Panko', 'Fordoho', 'Artemísia', 'Garia', 'Kurogane'];
  const LEVEL = { baldric: 'baldric_up', timur: 'timur_up', amalia: 'amalia_up', marko: 'marko_up', rudiguer: 'rudiguer_up', cleiton: 'cleiton_up', maya: 'maya_up' };
  /* Exceção TEMPORÁRIA de região: estas cartas entram em qualquer deck e não contam no limite de regiões.
     Para acabar com a exceção, basta tirar a carta daqui (o aviso na carta ampliada some junto). */
  const REGIAO_LIVRE = { maya: 'Temporariamente, esta campeã pode ser adicionada a qualquer deck, independentemente de sua região.' };
  /* Maya sobe de nível depois de o dono comprar 10 cartas na partida (sem contar a mão inicial e a troca) */
  const MAYA_COMPRAS = 10;
  const isMaya = id => id === 'maya' || id === 'maya_up';
  /* Marko sobe de nível depois de ver 3 magias conjuradas (dele ou do inimigo) */
  const MARKO_SPELLS = 3;
  const isTimur = id => id === 'timur' || id === 'timur_up';
  /* só a Espada e o Escudo podem ser usados juntos */
  const PAIR = ['espada', 'escudo'];

  const DEFAULT_DECK = {
    sold_valandur: 2, alfred: 1, sold_crimson: 2, arthon: 2, helena: 2, baldric: 3, amanda: 3,
    ava: 3, isabel: 3, gorrion: 3, amalia: 3, escudo_roch: 3
  };

  const TIMUR_DECK = {
    sold_panko: 3, comprar_equip: 2, luxan: 3, frederick: 3, timur: 3, carlos: 2,
    filipe: 2, ritmo: 3, victor: 2, corrente: 3, faelin: 2, machado: 2
  };

  /* Rüdiguer e Cleiton: Disparos de Magma e Lanças limpam bloqueadores, Marcus paralisa o que sobra;
     Escudo Pétreo dá Esquiva aos atacantes (Cleiton com Ataque Rápido e Fúria), Ritmo dá Ataque Duplo,
     Fissura usa o ataque alto do Rüdiguer; Dante cura (e ganha com a Fúria), Templários cavam as peças. */
  const RUDIGUER_DECK = {
    cleiton: 3, rudiguer: 3, barbaros_deserto: 3, sold_fordoho: 3, dante: 1, templarios: 3,
    marcus: 3, escudo_petreo: 2, lancas: 3, fissura: 3, ritmo: 3
  };

  const PRESETS = [
    { id: 'baldric', name: 'Deck do Baldric e Amalia', style: 'Controle', cards: DEFAULT_DECK },
    { id: 'timur', name: 'Deck do Timur', style: 'Equipamentos e ataque', cards: TIMUR_DECK },
    { id: 'rudiguer', name: 'Deck do Rüdiguer e Cleiton', style: 'Fúria e ataque', cards: RUDIGUER_DECK }
  ];

  const regionsOf = deck => REGIONS.filter(r => Object.entries(deck || {}).some(([id, n]) => n && CARDS[id] && CARDS[id].region === r && !REGIAO_LIVRE[id]));

  const deckable = () => Object.keys(CARDS)
    .filter(id => !CARDS[id].created)
    .sort((a, b) => CARDS[a].cost - CARDS[b].cost || CARDS[a].name.localeCompare(CARDS[b].name, 'pt'));

  /* Código de compartilhamento: "AI1" + (quantidade + 2 letras de cada carta) + "." + nome (base64url).
     As 2 letras vêm de um hash do id da carta; o teste garante que não há colisão entre as cartas da montagem. */
  const cardHash = id => { let h = 2166136261; for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return (h % 1296).toString(36).padStart(2, '0'); };
  const b64 = s => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); };
  function deckCode(cards, name) {
    const body = Object.keys(cards).filter(id => cards[id] > 0).sort().map(id => cards[id] + cardHash(id)).join('');
    return 'AI1' + body.toUpperCase() + (name ? '.' + b64(String(name).slice(0, 40)) : '');
  }
  function fromCode(code) {
    const m = /^AI1([0-9A-Z]+)(?:\.([A-Za-z0-9_-]+))?$/.exec(String(code || '').trim().replace(/\s+/g, ''));
    if (!m || m[1].length % 3) return null;
    const byHash = {};
    for (const id of deckable()) byHash[cardHash(id)] = id;
    const cards = {};
    for (let i = 0; i < m[1].length; i += 3) {
      const n = +m[1][i], id = byHash[m[1].slice(i + 1, i + 3).toLowerCase()];
      if (!id || !(n >= 1 && n <= 9)) return null;
      cards[id] = n;
    }
    let name = '';
    try { name = m[2] ? unb64(m[2]) : ''; } catch (e) { name = ''; }
    return { cards, name };
  }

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
    const regions = regionsOf(deck);
    if (regions.length > RULES.maxRegions) errors.push('Máximo de ' + RULES.maxRegions + ' regiões: ' + regions.join(', ') + '.');
    return { ok: errors.length === 0, total, champions, regions, errors };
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
  /* Rüdiguer nível 2 pode emprestar o Temporal: quem recebe fica com u.borrowed, ele fica com u.lent */
  const hasKw = (u, kw) => kw === 'temporal' ? !!u.borrowed || (!u.lent && (def(u).keywords || []).includes(kw)) : (kw === 'atropelar' && !!u.tf) || !(kw === 'escudo_feitico' && u.shieldGone) && ((def(u).keywords || []).includes(kw) || (u.extra || []).includes(kw) ||
    (u.equip || []).some(id => (CARDS[id].grants || []).includes(kw)));
  /* Transfiguração Divina: Marko fica imune a magias de custo 3 ou menor até o fim da rodada */
  const immune = (u, id) => !!u && !!u.tf && CARDS[id].type === 'magia' && CARDS[id].cost <= 3;
  /* Escudo de Feitiço: anula a próxima magia ou efeito do inimigo que a mire, e some */
  function spellShield(s, u, by) {
    if (!u || u.owner === by || !hasKw(u, 'escudo_feitico')) return false;
    u.shieldGone = true;
    log(s, 'O Escudo de Feitiço de ' + def(u).short + ' anula o efeito e se desfaz.');
    return true;
  }
  const equipBonus = (u, i) => (u.equip || []).reduce((t, id) => t + CARDS[id].plus[i], 0);
  const power = u => Math.max(0, def(u).power + u.powerMod + u.tempPower + (u.fury ? 1 : 0) + (u.aura ? 1 : 0) + equipBonus(u, 0) + (u.honor || 0) + (u.tf ? 2 : 0));
  const maxHealth = u => def(u).health + (u.fury ? 1 : 0) + (u.aura ? 1 : 0) + equipBonus(u, 1) + (u.honor || 0) + (u.bless || 0) + (u.tf ? 2 : 0);
  const health = u => maxHealth(u) - u.damage;
  const costOf = card => Math.max(0, def(card).cost - card.discount);
  const name = (s, p) => s.players[p].name;
  const allUnits = s => s.players[0].board.concat(s.players[1].board);
  const findUnit = (s, uid) => {
    for (const pl of s.players) for (const u of pl.board) if (u.uid === uid) return u;
    return null;
  };

  /* histórico das cartas jogadas (para a lista lateral da mesa) */
  /* s.sim: estado das simulações dos bots (sem histórico, registro nem roteiro de animação; as regras são as mesmas) */
  function noteHist(s, p, id) {
    if (s.sim) return;
    if (!s.hist) s.hist = [];
    s.hist.push({ round: s.round, p, id });
    if (s.hist.length > 80) s.hist.shift();
  }

  function log(s, text) {
    if (s.sim) { s.logCount++; return; }
    s.log.push({ n: s.logCount++, round: s.round, text });
    if (s.log.length > 250) s.log.shift();
  }

  function makeCard(s, id) { return { uid: s.uid++, id, discount: 0 }; }

  function makeUnit(s, id, owner, uid) {
    return {
      uid: uid || s.uid++, id, owner, damage: 0, powerMod: 0, tempPower: 0,
      barrier: CARDS[id].barrier || 0, lock: null, amandaUsed: false, saveUsed: false, seen: 0, fury: false, aura: false,
      equip: [], honor: 0, extra: [], stun: false, taunt: null, bless: 0, guardUsed: false, attacked: false,
      killer: null, declined: false, kills: 0
    };
  }

  /* Fúria: +1/+1 enquanto ataca (ligada em onAttack, desligada em endCombat); nada muda com o dano */
  function updateFury() {}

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
    /* compras da partida (a mão inicial e a troca não contam): requisito da Maya */
    if (s.phase !== 'mulligan') {
      pl.drawn = (pl.drawn || 0) + 1;
      const maya = pl.board.find(u => isMaya(u.id));
      if (maya) record(s, { type: 'maya', kind: 'compra', p, src: maya.uid, compras: pl.drawn, sobe: maya.id === 'maya' }); /* não usar 'n': é a sequência dos quadros */
    }
    return true;
  }

  /* ---------- criação da partida ---------- */

  function createGame(opts) {
    const seed = (opts.seed === undefined ? Math.floor(Math.random() * 4294967296) : opts.seed) >>> 0;
    const s = {
      v: 6, seq: 0, seed, autoPass: opts.autoPass === 'wait' ? 'wait' : !!opts.autoPass, swap: !!opts.swap, rng: seed, uid: 1, round: 0, attackToken: 0, tokenUsed: false, priority: 0, passes: 0,
      added: false, chainStarter: null, phase: 'mulligan', winner: null, stack: [], combat: null,
      queue: [], prompt: null, log: [], logCount: 0, hist: [], players: []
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
        mana: 0, maxMana: 0, spellMana: 0, mulliganDone: false, leveled: [], rally: false
      });
      for (let i = 0; i < RULES.startHand; i++) draw(s, p);
    }
    if (opts.firstPlayer === 0 || opts.firstPlayer === 1) s.attackToken = opts.firstPlayer;
    else {
      /* cada um rola um d20; o maior começa com a ficha; empate rola de novo */
      s.dice = [];
      let a, b;
      do {
        a = 1 + Math.floor(rand(s) * 20);
        b = 1 + Math.floor(rand(s) * 20);
        s.dice.push([a, b]);
      } while (a === b);
      s.attackToken = a > b ? 0 : 1;
      log(s, 'Dados: ' + name(s, 0) + ' ' + a + ', ' + name(s, 1) + ' ' + b + '.');
    }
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

  const hidden = (s, u) => !!s.combat && hasKw(u, 'oculto');

  function validTargets(s, p, id) {
    const t = CARDS[id].target;
    /* Oculto: durante o combate não pode ser alvo de magias */
    if (t === 'unit') return allUnits(s).filter(u => !(CARDS[id].type === 'magia' && hidden(s, u)) && !immune(u, id)).map(u => u.uid);
    if (t === 'any') return allUnits(s).filter(u => !hidden(s, u) && !immune(u, id)).map(u => u.uid).concat('alma', 'foe_alma');
    if (t === 'ally') return s.players[p].board.filter(u => !hidden(s, u) && !immune(u, id)).map(u => u.uid);
    if (t === 'ally_or_alma') return s.players[p].board.map(u => u.uid).concat('alma');
    if (t === 'equip') return s.players[p].board.filter(u => canEquip(u, id)).map(u => u.uid);
    if (t === 'enemy') return s.players[1 - p].board.filter(u => !hidden(s, u) && !immune(u, id)).map(u => u.uid);
    /* Corrente de Trovões e Fissura no Ar: primeiro o aliado; precisa haver pelo menos um inimigo */
    if (t === 'chain' || t === 'fissura') return foesFor(s, p, id).length ? s.players[p].board.filter(u => !hidden(s, u) && !immune(u, id)).map(u => u.uid) : [];
    /* Lanças de Terra: só inimigos */
    if (t === 'lancas') return foesFor(s, p, id);
    return [];
  }

  const foesFor = (s, p, id) => s.players[1 - p].board.filter(u => !hidden(s, u) && !immune(u, id)).map(u => u.uid);

  const canEquip = (u, id) => !u.equip.length || (PAIR.includes(id) && u.equip.every(e => e !== id && PAIR.includes(e)));

  function validChain(s, p, id, list) {
    const m = MULTI[id], n = m.ally ? 1 : 0;
    if (!Array.isArray(list) || list.length < n + m.min || list.length > n + m.max) return false;
    if (!m.repeat && new Set(list).size !== list.length) return false;
    const foes = foesFor(s, p, id);
    return (!m.ally || validTargets(s, p, id).includes(list[0])) && list.slice(n).every(uid => foes.includes(uid));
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
    const full = speed === 'unidade' && pl.board.length >= RULES.boardSize;
    if (full && !s.swap) return no('Seu campo está cheio.');
    const targets = d.target ? validTargets(s, p, card.id) : null;
    if (targets && !targets.length) return no('Não há alvo disponível.');
    /* Disparo de Magma: só com o Cleiton em campo */
    if (MAGMA.includes(card.id) && !pl.board.some(u => isCleiton(u.id))) return no('Só pode ser usada com o Cleiton em campo.');
    const m = MULTI[card.id];
    return { ok: true, targets, replace: full ? pl.board.map(u => u.uid) : null, chain: m ? foesFor(s, p, card.id) : null, multi: m || null };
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

  const hasToken = (s, p) => (s.attackToken === p && !s.tokenUsed) || s.players[p].rally;
  const canAttack = (s, p) => s.phase === 'play' && !s.prompt && s.priority === p && context(s) === 'main' &&
    hasToken(s, p) && s.players[p].board.some(u => !u.stun);

  function canBlock(s, blockerUid, attackerUid) {
    const b = findUnit(s, blockerUid), a = findUnit(s, attackerUid);
    if (!b || !a || b.stun) return false;
    return !hasKw(a, 'elusivo') || hasKw(b, 'elusivo');
  }

  /* Carlos Martel: quem foi escolhido é obrigado a bloqueá-lo. Devolve {faixa: bloqueador}. */
  function forcedBlocks(s) {
    const out = {};
    if (!s.combat) return out;
    const used = new Set();
    s.combat.lanes.forEach((lane, i) => {
      const b = s.players[1 - s.combat.attacker].board.find(u => u.taunt === lane.a && !used.has(u.uid) && canBlock(s, u.uid, lane.a));
      if (b) { out[i] = b.uid; used.add(b.uid); }
    });
    return out;
  }

  const lockCost = (s, uids) => uids.filter(uid => { const u = findUnit(s, uid); return u && u.lock; })
    .reduce((total, uid) => total + findUnit(s, uid).lock.n, 0);

  const championId = (pl, base) => pl.leveled.includes(base) ? LEVEL[base] : base;
  function insertInDeck(s, p, id) {
    const pl = s.players[p];
    pl.deck.splice(Math.floor(rand(s) * (pl.deck.length + 1)), 0, makeCard(s, id));
    /* público: a tela mostra a carta indo para o baralho */
    if (!s.toDeck) s.toDeck = [];
    s.toDeck.push({ p, id, n: (s.toDeckN = (s.toDeckN || 0) + 1) });
    if (s.toDeck.length > 10) s.toDeck.shift();
  }

  /* Com o campeão em campo, as cópias na mão viram a magia dele; sem ele, voltam a ser o campeão. */
  const CHAMPION_SPELL = { baldric: 'criar_mun', timur: 'espada_escudo', amalia: 'resiliencia', marko: 'transfiguracao', rudiguer: 'remanejo', cleiton: 'magma_campeao', maya: 'percepcao' };
  const CHAMPION_BASES = Object.keys(CHAMPION_SPELL);
  function syncChampionSpells(s) {
    for (const pl of s.players) {
      for (const base of CHAMPION_BASES) {
        const spell = CHAMPION_SPELL[base], up = LEVEL[base];
        let onBoard = false;
        for (const u of pl.board) if (u.id === base || u.id === up) { onBoard = true; break; }
        for (const c of pl.hand) {
          if (onBoard && (c.id === base || c.id === up)) { c.id = spell; c.discount = 0; }
          else if (!onBoard && c.id === spell) { c.id = championId(pl, base); c.discount = 0; }
        }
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

  /* abre a escolha de uma Munição; com a mão cheia não há o que escolher */
  function askMunition(s, p, extra) {
    if (s.players[p].hand.length >= RULES.handLimit) {
      log(s, 'A mão de ' + name(s, p) + ' está cheia: a Munição se perdeu.');
      return false;
    }
    s.prompt = Object.assign({ type: 'municao', player: p }, extra);
    return true;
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
        if (!askMunition(s, p, { reduceAll: true })) discountMunitions(s, p);
        break;
      case 'ava':
        if (s.players[p].hand.length < RULES.handLimit) s.prompt = { type: 'ava', player: p };
        else log(s, 'A mão de ' + name(s, p) + ' está cheia: Ava não cria nada.');
        break;
      case 'helena':
        u.equip.push('espadas');
        log(s, name(s, p) + ' cria Espadas Luminosas e equipa Helena.');
        break;
      case 'gorrion':
        for (const ally of s.players[p].board) ally.tempPower += 1;
        log(s, 'Gorrion dá +1 de ataque aos aliados até a próxima rodada.');
        break;
      case 'isabel':
        createCard(s, p, 'troca');
        break;
      case 'timur':
        insertInDeck(s, p, 'escudo');
        insertInDeck(s, p, 'espada');
        log(s, name(s, p) + ' cria Escudo da Ignorância e Espada da Honra no baralho.');
        break;
      case 'victor': {
        const n = s.players[1 - p].board.length;
        u.tempPower += n;
        if (n) { log(s, 'Victor ganha +' + n + ' de ataque até a próxima rodada.'); record(s, { type: 'effect', kind: 'forca', uid: u.uid, amt: n, after: snap(s) }); }
        break;
      }
      case 'luxan':
        if (!hasToken(s, p)) { s.players[p].rally = true; log(s, name(s, p) + ' recebe a ficha de ataque.'); }
        break;
      case 'filipe':
        s.queue.unshift({ op: 'ask', kind: 'filipe', source: uid });
        break;
      case 'marcus':
        /* paralisa um inimigo até o fim da rodada */
        s.queue.unshift({ op: 'ask', kind: 'stun', source: uid });
        break;
      case 'dante':
        /* cura 2 de uma Alma ou de uma unidade (qualquer lado) */
        s.queue.unshift({ op: 'ask', kind: 'dante', source: uid });
        break;
      case 'templarios': {
        /* compra duas cartas e depois descarta uma */
        let n = 0;
        for (let i = 0; i < 2; i++) if (draw(s, p)) n++;
        log(s, name(s, p) + ' compra ' + n + (n === 1 ? ' carta' : ' cartas') + ' com os Templários de Lúmen.');
        if (s.players[p].hand.length) s.prompt = { type: 'descarte', player: p, options: s.players[p].hand.map(c => String(c.uid)) };
        break;
      }
      case 'amalia':
      case 'amalia_up':
        s.queue.unshift({ op: 'ask', kind: 'amalia', source: uid });
        break;
      case 'marko_up':
        destroyReserve(s, 1 - p);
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

  /* Cada golpe passa por quatro perguntas antes de ser aplicado:
     0 Troca Rápida, 1 Resiliência, 2 Isabel e Amanda, 3 Frederick. Devolve o aviso a mostrar, ou null. */
  function nextReaction(s, hit, index) {
    while (hit.stage < 4) {
      const t = findUnit(s, hit.tgt);
      if (!t || hit.amt <= 0) { hit.stage = 4; break; }
      const p = t.owner;
      const lethal = () => s.combat && !hit.resilient && hit.amt >= t.barrier + health(t);
      if (hit.stage === 0) {
        if (s.combat && !hidden(s, t) && hit.kind === 'strike' && hit.fromAttacker && findReaction(s, p, 'troca')) {
          const isabel = s.players[p].board.find(u => u.id === 'isabel' && u.uid !== t.uid && health(u) > 0);
          if (isabel) return { type: 'troca', player: p, index, target: t.uid, other: isabel.uid, amount: hit.amt, source: hit.src };
        }
        hit.stage = 1;
      } else if (hit.stage === 1) {
        if (!hidden(s, t) && t.barrier > 0 && hit.amt >= t.barrier && findReaction(s, p, 'resiliencia'))
          return { type: 'resiliencia', player: p, index, target: t.uid, amount: hit.amt, source: hit.src };
        hit.stage = 2;
      } else if (hit.stage === 2) {
        if (lethal()) {
          const guard = s.players[p].board.find(u => u.id === 'fusao' && u.uid !== t.uid && health(u) > 0);
          if (guard) return { type: 'fusao', player: p, index, target: t.uid, other: guard.uid, amount: hit.amt, source: hit.src };
        }
        hit.stage = 3;
      } else {
        if (lethal()) {
          const guard = s.players[p].board.find(u => u.id === 'frederick' && !u.guardUsed && u.uid !== t.uid && health(u) > 0);
          if (guard) return { type: 'frederick', player: p, index, target: t.uid, other: guard.uid, amount: hit.amt, source: hit.src };
        }
        hit.stage = 4;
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
      if (health(t) <= 0 && hit.src && !t.killer) t.killer = hit.src;
      results.push({ hit, t, dealt, excess });
    }
    for (const r of results) {
      const { hit, t, dealt, excess } = r;
      const through = hit.overwhelm ? excess : 0;
      hit.through = through;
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

  /* Roteiro para a tela animar na ordem: golpes e subidas de nível do combate, e efeitos que
     salvam uma unidade (Baldric, Resiliência, Escudo), com o campo daquele momento. Não influencia as regras. */
  const snap = s => s.sim ? null : JSON.parse(JSON.stringify({ units: s.players.map(p => p.board), alma: s.players.map(p => p.alma), combat: s.combat }));
  function record(s, frame) {
    if (s.sim) return;
    s.replayN = (s.replayN || 0) + 1;
    (s.replay || (s.replay = [])).push(Object.assign({ n: s.replayN }, frame));
  }

  function levelUp(s, p, base) {
    const pl = s.players[p], up = LEVEL[base];
    const first = !pl.leveled.includes(base);
    if (first) pl.leveled.push(base);
    for (const u of pl.board) if (u.id === base) { u.id = up; log(s, CARDS[base].short + ' de ' + pl.name + ' subiu de nível!'); }
    for (const c of pl.hand.concat(pl.deck)) if (c.id === base) c.id = up;
    for (const u of pl.board) if (u.id === up && CARDS[up].barrier) giveBarrier(u, CARDS[up].barrier);
    if (up === 'marko_up') destroyReserve(s, 1 - p);
    if (first && s.combat) record(s, { type: 'level', p, id: base, after: snap(s) });
  }

  /* Marko nível 2: a reserva de mana do oponente é destruída para o resto da partida */
  function destroyReserve(s, p) {
    const pl = s.players[p];
    if (pl.noReserve) return;
    pl.noReserve = true;
    pl.spellMana = 0;
    log(s, 'Marko destrói a reserva de mana de ' + pl.name + ' para sempre.');
  }

  /* Marko conta as magias conjuradas por qualquer lado enquanto está em campo */
  function markoSeesSpell(s) {
    for (let p = 0; p < 2; p++) {
      const pl = s.players[p];
      if (!pl.board.some(u => u.id === 'marko')) continue;
      pl.markoSpells = (pl.markoSpells || 0) + 1;
      if (pl.markoSpells >= MARKO_SPELLS) levelUp(s, p, 'marko');
    }
  }

  /* Timur sobe de nível quando está com a Espada e o Escudo. */
  function syncLevels(s) {
    for (let p = 0; p < 2; p++) {
      /* Rüdiguer sobe ao atingir o limite máximo de mana */
      if (s.players[p].maxMana >= RULES.maxMana && s.players[p].board.some(u => u.id === 'rudiguer')) levelUp(s, p, 'rudiguer');
      if (s.players[p].board.some(u => u.id === 'timur' && PAIR.every(e => u.equip.includes(e)))) levelUp(s, p, 'timur');
      /* Maya sobe depois de 10 compras */
      if ((s.players[p].drawn || 0) >= MAYA_COMPRAS && s.players[p].board.some(u => u.id === 'maya')) levelUp(s, p, 'maya');
    }
  }

  function returnToHand(s, p, id) {
    const pl = s.players[p];
    if (pl.hand.length >= RULES.handLimit) {
      pl.graveyard.push(id);
      log(s, 'A mão de ' + pl.name + ' está cheia: ' + CARDS[id].name + ' se perdeu.');
      return;
    }
    pl.hand.push(makeCard(s, id));
    log(s, CARDS[id].name + ' volta para a mão de ' + pl.name + '.');
  }

  function processDeaths(s) {
    /* 1. Baldric nível 2 se recusa a cair uma vez */
    for (const u of allUnits(s)) {
      if (health(u) > 0 || u.id !== 'baldric_up' || u.saveUsed || u.sacrificed) continue;
      const before = snap(s);
      let fallen = null;
      u.saveUsed = true;
      u.damage = maxHealth(u) - 1;
      u.killer = null;
      log(s, 'Baldric de ' + name(s, u.owner) + ' se recusa a cair e fica com 1 de vida.');
      const options = s.players[1 - u.owner].board.filter(e => def(e).type === 'criatura' && health(e) > 0);
      if (options.length) {
        const victim = pick(s, options);
        victim.damage = maxHealth(victim);
        victim.killer = u.uid;
        log(s, 'Baldric abate ' + def(victim).short + '.');
        fallen = victim.uid;
      }
      record(s, { type: 'effect', kind: 'renasce', uid: u.uid, victim: fallen, before, after: snap(s) });
    }
    /* 2. Escudo da Ignorância: o dono decide antes de a unidade cair */
    const shielded = allUnits(s).find(u => health(u) <= 0 && u.equip.includes('escudo') && !u.declined);
    if (shielded) {
      s.queue.unshift({ op: 'deaths' });
      s.prompt = { type: 'escudo', player: shielded.owner, target: shielded.uid };
      return;
    }
    /* 3. quem ficou sem vida sai do campo */
    const dying = allUnits(s).filter(u => health(u) <= 0);
    if (!dying.length) return;
    const gone = new Set(dying.map(u => u.uid));
    for (const pl of s.players) {
      for (const u of pl.board) if (gone.has(u.uid)) { pl.graveyard.push(u.id); (pl.fallen || (pl.fallen = [])).push(u.id); log(s, def(u).short + ' de ' + pl.name + ' foi abatido(a).'); }
      pl.board = pl.board.filter(u => !gone.has(u.uid));
    }
    for (const u of dying) for (const id of u.equip) returnToHand(s, u.owner, id);
    /* Espada da Honra: +1/+1 por abate, até +3/+3 */
    for (const u of dying) {
      const k = u.killer ? findUnit(s, u.killer) : null;
      if (k && k.equip.includes('espada') && k.honor < 3) { k.honor += 1; log(s, 'Espada da Honra: ' + def(k).short + ' ganha +1/+1.'); }
    }
    for (const u of dying) {
      const k = u.killer ? findUnit(s, u.killer) : null;
      if (k && k.owner !== u.owner) k.kills += 1;
    }
    for (let p = 0; p < 2; p++) if (s.players[p].board.some(u => u.id === 'amalia' && u.kills >= 2)) levelUp(s, p, 'amalia');
    const creatures = dying.filter(u => def(u).type === 'criatura').length;
    const avaFell = dying.some(u => u.id === 'ava');
    for (let p = 0; p < 2; p++) {
      let level = false;
      for (const u of s.players[p].board) {
        if (u.id !== 'baldric') continue;
        u.seen = Math.min(3, u.seen + creatures);
        if (u.seen >= 3 || avaFell) level = true;
      }
      if (level) levelUp(s, p, 'baldric');
    }
    syncAuras(s);
    s.queue.unshift({ op: 'deaths' });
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
      for (const e of i.equip.concat(a.equip)) {
        if (canEquip(merged, e)) merged.equip.push(e);
        else returnToHand(s, p, e);
      }
      merged.honor = Math.max(i.honor, a.honor);
      merged.bless = i.bless + a.bless;
      pl.board.splice(at, 1, merged);
      pl.board = pl.board.filter(u => u.uid !== a.uid);
      log(s, 'Isabel e Amanda de ' + pl.name + ' agora lutam como uma só.');
    }
  }

  /* posição de uma unidade no combate: {i: faixa, side: 'a' (ataca) ou 'b' (bloqueia)}, ou null no banco */
  function laneOf(s, uid) {
    if (!s.combat) return null;
    const i = s.combat.lanes.findIndex(l => l.a === uid || (l.blocked && l.b === uid));
    return i < 0 ? null : { i, side: s.combat.lanes[i].a === uid ? 'a' : 'b' };
  }
  /* quem entra no lugar do outro precisa poder estar ali: sem paralisia e, no bloqueio, podendo bloquear aquele atacante */
  function fits(s, u, pos) {
    if (!pos) return true;
    if (u.stun) return false;
    return pos.side === 'a' || canBlock(s, u.uid, s.combat.lanes[pos.i].a);
  }
  function canSwap(s, r, x) {
    if (!s.combat || r.owner !== x.owner || r.uid === x.uid) return false;
    const pr = laneOf(s, r.uid), px = laneOf(s, x.uid);
    if (!pr && !px) return false;
    return fits(s, x, pr) && fits(s, r, px);
  }
  function doSwap(s, r, x) {
    const c = s.combat, pr = laneOf(s, r.uid), px = laneOf(s, x.uid);
    const put = (pos, u) => { if (pos) c.lanes[pos.i][pos.side] = u.uid; };
    put(pr, x);
    put(px, r);
    /* no banco também trocam de lugar */
    const board = s.players[r.owner].board, ir = board.indexOf(r), ix = board.indexOf(x);
    board[ir] = x; board[ix] = r;
    /* Fúria: vale enquanto ataca */
    for (const [u, pos] of [[r, px], [x, pr]]) {
      const attacking = !!pos && pos.side === 'a' && c.attacker === u.owner;
      if (attacking && hasKw(u, 'furia') && !u.fury) u.fury = true;
      if (!attacking && u.fury) { u.fury = false; u.damage = Math.min(u.damage, Math.max(0, maxHealth(u) - 1)); }
      if (attacking) u.attacked = true;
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
      const before = snap(s), { id, owner, target } = op.item;
      noteHist(s, owner, id);
      OPS.spellBody(s, op);
      if (MAGMA.includes(id)) {
        /* Cleiton sobe depois de 3 Disparos de Magma (contam mesmo se o alvo se protegeu) */
        const pl = s.players[owner];
        pl.magmas = (pl.magmas || 0) + 1;
        if (pl.magmas >= CLEITON_MAGMAS) levelUp(s, owner, 'cleiton');
        if (id === 'magma_campeao') { insertInDeck(s, owner, championId(pl, 'cleiton')); log(s, pl.name + ' coloca um Cleiton no próprio baralho.'); }
      }
      record(s, { type: 'cast', id, owner, tgts: Array.isArray(target) ? target.slice() : typeof target === 'number' ? [target] : [], soul: target === 'alma' || target === 'foe_alma' ? target : null, before, after: snap(s),
        /* Percepção Divina: as cartas reveladas da mão do oponente aparecem na cena */
        revela: id === 'percepcao' && s.prompt && s.prompt.type === 'percepcao' ? s.prompt.cards.map(x => x[1]) : undefined });
      if (CARDS[id].type === 'magia') markoSeesSpell(s);
    },

    spellBody: (s, op) => {
      const { id, owner, target } = op.item;
      const d = CARDS[id];
      const unit = Array.isArray(target) ? findUnit(s, target[0]) : typeof target === 'number' ? findUnit(s, target) : null;
      if (d.target && target !== 'alma' && target !== 'foe_alma' && !unit) { log(s, d.short + ' não encontrou o alvo.'); return; }
      if (!MULTI[id] && immune(unit, id)) { log(s, def(unit).short + ' está imune a ' + d.short + '.'); return; }
      if (!MULTI[id] && spellShield(s, unit, owner)) return;
      if (id === 'transfiguracao') {
        const markos = s.players[owner].board.filter(u => u.id === 'marko' || u.id === 'marko_up');
        if (!markos.length) log(s, 'Marko não está em campo: a Transfiguração Divina não tem efeito.');
        for (const u of markos) {
          if (!u.tf) { u.tf = true; u.tfBarrier = u.barrier; }
          giveBarrier(u, 2);
          log(s, def(u).short + ' se transfigura: +2/+2, Atropelar, Barreira 2 e imune a magias de custo 3 ou menor até o fim da rodada.');
        }
        insertInDeck(s, owner, championId(s.players[owner], 'marko'));
        log(s, name(s, owner) + ' coloca um Marko no próprio baralho.');
      }
      log(s, d.short + ' de ' + name(s, owner) + ' resolve' + (unit ? ' em ' + def(unit).short : '') + '.');
      if (id === 'mun_fogo') {
        if (target === 'alma') damageAlma(s, owner, 1);
        else if (target === 'foe_alma') damageAlma(s, 1 - owner, 1);
        else s.queue.unshift({ op: 'damage', hits: [{ src: null, srcOwner: owner, tgt: unit.uid, amt: 1, kind: 'spell', overwhelm: true, stage: 0 }] });
      }
      if (id === 'escudo_roch') giveBarrier(unit, 2);
      /* Percepção Divina: revela a mão do oponente, uma carta volta ao baralho dele (embaralhado) e quem lançou compra 1 */
      if (id === 'percepcao') {
        const foe = s.players[1 - owner];
        if (foe.hand.length) {
          log(s, name(s, owner) + ' vê a mão de ' + foe.name + '.');
          s.prompt = { type: 'percepcao', player: owner, options: foe.hand.map(c => String(c.uid)), cards: foe.hand.map(c => [String(c.uid), c.id]) };
        } else { log(s, foe.name + ' não tem cartas na mão.'); draw(s, owner); }
      }
      /* Escudo Pétreo: Esquiva 2 até o início da próxima rodada (não soma: vale a maior) */
      if (id === 'escudo_petreo') unit.esquiva = Math.max(unit.esquiva || 0, ESQUIVA_PETREO);
      if (id === 'mun_veneno') reducePower(s, unit);
      if (id === 'criar_mun') {
        const pl = s.players[owner];
        askMunition(s, owner, { discount: 1, source: 'criar_mun' });
        insertInDeck(s, owner, championId(pl, 'baldric'));
        log(s, pl.name + ' coloca um Baldric no próprio baralho.');
      }
      if (id === 'mun_incap') {
        unit.lock = unit.lock || { n: 0, next: 0 };
        unit.lock[s.combat && s.combat.attacker === unit.owner ? 'next' : 'n'] += 1;
      }
      if (id === 'ritmo' && !unit.extra.includes('ataque_duplo')) unit.extra.push('ataque_duplo');
      if (id === 'corrente') {
        const ops = [];
        for (const b of target.slice(1)) if (!spellShield(s, findUnit(s, b), owner)) ops.push({ op: 'duel', a: target[0], b }, { op: 'deaths' });
        s.queue.unshift(...ops);
      }
      if (MAGMA.includes(id)) {
        s.queue.unshift({ op: 'damage', hits: [{ src: null, srcOwner: owner, tgt: unit.uid, amt: 2, kind: 'spell', stage: 0 }] });
      }
      if (id === 'fissura') {
        /* dano no inimigo igual ao ataque do aliado escolhido */
        const foe = findUnit(s, target[1]);
        if (!foe) log(s, 'Fissura no Ar não encontrou o inimigo.');
        else if (!immune(foe, id) && !spellShield(s, foe, owner)) s.queue.unshift({ op: 'damage', hits: [{ src: null, srcOwner: owner, tgt: foe.uid, amt: power(unit), kind: 'spell', stage: 0 }] });
      }
      if (id === 'lancas') {
        /* 1 de dano por lança, uma de cada vez (o mesmo inimigo pode receber mais de uma) */
        const ops = [];
        for (const uid of target) ops.push({ op: 'lanca', uid, owner }, { op: 'deaths' });
        s.queue.unshift(...ops);
      }
      if (id === 'remanejo') {
        const pl = s.players[owner], back = [];
        for (const fid of pl.fallen || []) {
          if (pl.board.length >= RULES.boardSize) { log(s, 'O campo de ' + pl.name + ' está cheio: nem todos voltaram.'); break; }
          const gi = pl.graveyard.lastIndexOf(fid);
          if (gi >= 0) pl.graveyard.splice(gi, 1);
          const u = makeUnit(s, fid, owner);
          pl.board.push(u);
          back.push(fid);
          log(s, def(u).short + ' volta ao campo de ' + pl.name + '.');
        }
        pl.fallen = (pl.fallen || []).slice(back.length);
        if (!back.length) log(s, 'Nenhum aliado de ' + pl.name + ' morreu nesta rodada.');
        if (!hasToken(s, owner)) { pl.rally = true; log(s, pl.name + ' recebe a ficha de ataque.'); }
        insertInDeck(s, owner, championId(pl, 'rudiguer'));
        log(s, pl.name + ' coloca um Rüdiguer no próprio baralho.');
      }
      if (id === 'comprar_equip') {
        const pl = s.players[owner];
        let i = pl.deck.length - 1;
        while (i >= 0 && def(pl.deck[i]).type !== 'equipamento') i--;
        if (i < 0) log(s, 'Não há equipamento no baralho de ' + pl.name + '.');
        else if (pl.hand.length >= RULES.handLimit) log(s, 'A mão de ' + pl.name + ' está cheia: nada foi comprado.');
        else { pl.hand.push(pl.deck.splice(i, 1)[0]); log(s, pl.name + ' compra um equipamento.'); }
      }
      if (id === 'espada_escudo') {
        /* só dá para escolher o que ainda está no baralho; sem nenhum, a magia só coloca o Timur no baralho */
        const options = PAIR.filter(e => s.players[owner].deck.some(c => c.id === e));
        if (options.length > 1) s.prompt = { type: 'equip', player: owner, options };
        else buyEquip(s, owner, options[0]);
      }
      if (id === 'pocao_mana') {
        const pl = s.players[owner];
        if (pl.noReserve) log(s, 'Marko destruiu a reserva de ' + pl.name + ': a Poção de Mana não tem efeito.');
        else { pl.spellMana = RULES.maxSpellMana; log(s, pl.name + ' recupera toda a reserva de mana.'); }
      }
      if (id === 'pocao') {
        if (target === 'alma') healAlma(s, owner, 2);
        else { unit.damage = Math.max(0, unit.damage - 2); updateFury(unit); }
      }
    },

    municao: (s, op) => { askMunition(s, op.player); },

    /* Maya: manter a primeira compra da rodada ou embaralhá-la de volta e comprar outra */
    maya: (s, op) => {
      const c = s.players[op.player].hand.find(x => x.uid === op.uid);
      if (c) s.prompt = { type: 'maya', player: op.player, card: c.uid, id: c.id };
    },
    /* Maya nível 2: revela a primeira compra do oponente; pode obrigá-lo a trocá-la */
    mayaRevela: (s, op) => {
      const c = s.players[1 - op.player].hand.find(x => x.uid === op.uid);
      if (!c) return;
      c.revealed = true;
      log(s, 'Maya revela ' + def(c).name + ', que ' + name(s, 1 - op.player) + ' acabou de comprar.');
      record(s, { type: 'maya', kind: 'revela', p: op.player, q: 1 - op.player, uid: c.uid, id: c.id });
      s.prompt = { type: 'mayaRevela', player: op.player, card: c.uid, id: c.id };
    },

    lanca: (s, op) => {
      const u = findUnit(s, op.uid);
      if (!u || spellShield(s, u, op.owner)) return;
      s.queue.unshift({ op: 'damage', hits: [{ src: null, srcOwner: op.owner, tgt: u.uid, amt: 1, kind: 'spell', stage: 0 }] });
    },

    ask: (s, op) => {
      const u = findUnit(s, op.source);
      if (!u) return;
      const own = s.players[u.owner].board, foes = s.players[1 - u.owner].board;
      const list = op.kind === 'barrier' ? own.filter(x => x.barrier < 1)
        : op.kind === 'stun' ? foes.filter(x => !x.stun)
        : op.kind === 'taunt' ? foes.filter(x => !x.stun)
        : op.kind === 'amalia' ? foes.filter(x => !hidden(s, x))
        : op.kind === 'desafio' ? (s.combat && s.combat.step === 'block' ? foes.filter(x => !x.stun && !x.taunt && canBlock(s, x.uid, u.uid)) : [])
        : op.kind === 'faelin' ? foes.concat(own)
        : op.kind === 'dante' ? own.concat(foes)
        : op.kind === 'temporal' ? own.filter(x => x.uid !== u.uid)
        : op.kind === 'rudiguer' ? own.filter(x => x.uid !== u.uid && canSwap(s, u, x))
        : foes;
      /* Faelin pode mirar as Almas também; a do oponente vem primeiro (é a escolha quando o tempo acaba) */
      const targets = op.kind === 'dante' ? ['alma'].concat(list.map(x => x.uid), ['foe_alma'])
        : (op.kind === 'faelin' ? ['foe_alma'] : []).concat(list.map(x => x.uid), op.kind === 'faelin' ? ['alma'] : []);
      if (!targets.length) return;
      s.prompt = { type: 'target', kind: op.kind, player: u.owner, source: u.uid, targets, optional: ['barrier', 'desafio', 'taunt', 'temporal', 'rudiguer'].includes(op.kind) };
    },

    /* Rüdiguer: antes do ataque se resolver, o dono pode trocá-lo de posição com outro aliado (quem ataca primeiro) */
    swaps: s => {
      const c = s.combat;
      if (!c || c.duel) return;
      const asks = [];
      for (const p of [c.attacker, 1 - c.attacker]) {
        for (const u of s.players[p].board) if ((u.id === 'rudiguer' || u.id === 'rudiguer_up') && s.players[p].board.some(x => x !== u && canSwap(s, u, x))) asks.push({ op: 'ask', kind: 'rudiguer', source: u.uid });
      }
      s.queue.unshift(...asks);
    },

    /* Corrente de Trovões: o aliado e um inimigo se golpeiam ao mesmo tempo */
    duel: (s, op) => {
      const a = findUnit(s, op.a), b = findUnit(s, op.b);
      if (!a || !b) return;
      const strike = (x, y) => ({ src: x.uid, srcOwner: x.owner, tgt: y.uid, amt: power(x), kind: 'effect', lifesteal: hasKw(x, 'roubo_de_vida'), stage: 0 });
      s.queue.unshift({ op: 'damage', hits: [strike(a, b), strike(b, a)] });
    },

    endDuel: (s, op) => { const u = findUnit(s, op.uid); if (u) u.barrier = Math.min(u.barrier, op.prev); },

    /* efeitos "ao atacar" */
    onAttack: s => {
      const c = s.combat, p = c.attacker, pl = s.players[p];
      for (const uid of c.lanes.map(l => l.a)) {
        const u = findUnit(s, uid);
        if (hasKw(u, 'furia') && !u.fury) { u.fury = true; log(s, def(u).short + ' entra em Fúria: +1/+1 durante o ataque.'); }
        if (u.id === 'sold_panko') { log(s, 'Soldados de Panko ferem a Alma inimiga.'); damageAlma(s, 1 - p, 1); }
        if (u.id === 'filipe' && !u.attacked) {
          if (pl.board.length >= RULES.boardSize) log(s, 'Sem espaço no campo de ataque: o Lobo Atroz é destruído.');
          else {
            const before = snap(s);
            const wolf = makeUnit(s, 'lobo', p);
            pl.board.splice(pl.board.indexOf(u) + 1, 0, wolf);
            c.lanes.splice(c.lanes.findIndex(l => l.a === uid) + 1, 0, { a: wolf.uid, b: null, blocked: false });
            record(s, { type: 'howl', uid: wolf.uid, src: uid, before, after: snap(s) });
            log(s, 'Um Lobo Atroz ataca ao lado de Filipe.');
          }
        }
        u.attacked = true;
      }
      frederickGrant(s, 'a');
      /* Desafiador: escolhe qual inimigo é obrigado a bloqueá-lo */
      const asks = [];
      for (const u of c.duel ? [] : c.lanes.map(l => findUnit(s, l.a)).filter(u => u && hasKw(u, 'desafiador'))) {
        if (!c.challenges || !(u.uid in c.challenges)) { asks.push({ op: 'ask', kind: 'desafio', source: u.uid }); continue; }
        /* já escolhido no posicionamento do ataque */
        const t = s.players[1 - p].board.find(x => x.uid === c.challenges[u.uid]);
        if (t && !t.stun && !t.taunt && canBlock(s, t.uid, u.uid)) { t.taunt = u.uid; t.challenged = true; log(s, def(u).short + ' desafia ' + def(t).short + ', que é obrigado(a) a bloqueá-lo.'); }
      }
      s.queue.unshift(...asks);
    },

    lane: (s, op) => {
      const c = s.combat;
      const lane = c.lanes[op.i];
      const a = s.players[c.attacker].board.find(u => u.uid === lane.a);
      if (!a) return;
      const defender = 1 - c.attacker;
      const b = lane.blocked ? s.players[defender].board.find(u => u.uid === lane.b) : null;
      const double = hasKw(a, 'ataque_duplo');
      if (!b) {
        if (lane.blocked && !hasKw(a, 'atropelar')) return;
        for (let i = 0; i < (double ? 2 : 1); i++) hitAlma(s, a, defender);
        return;
      }
      const attack = attackHit(a, b);
      if (double) {
        s.queue.unshift({ op: 'damage', hits: [attack] }, { op: 'deaths' }, { op: 'second', i: op.i }, { op: 'deaths' });
      } else if (hasKw(a, 'ataque_rapido')) {
        s.queue.unshift({ op: 'damage', hits: [attack] }, { op: 'deaths' }, { op: 'counter', i: op.i }, { op: 'deaths' });
      } else {
        s.queue.unshift({ op: 'damage', hits: [attack, counterHit(a, b)] }, { op: 'deaths' });
      }
    },

    /* segundo golpe do Ataque Duplo, junto com o contra-golpe */
    second: (s, op) => {
      const lane = s.combat.lanes[op.i];
      const a = findUnit(s, lane.a), b = findUnit(s, lane.b);
      if (!a) return;
      if (b) s.queue.unshift({ op: 'damage', hits: [attackHit(a, b), counterHit(a, b)] });
      else if (hasKw(a, 'atropelar')) hitAlma(s, a, 1 - s.combat.attacker);
    },

    counter: (s, op) => {
      const c = s.combat;
      const lane = c.lanes[op.i];
      const a = findUnit(s, lane.a), b = findUnit(s, lane.b);
      if (a && b) s.queue.unshift({ op: 'damage', hits: [counterHit(a, b)] });
    },

    endCombat: s => {
      const attacker = s.combat.attacker, duel = s.combat.duel;
      if (duel) { const u = findUnit(s, duel.uid); if (u) u.barrier = Math.min(u.barrier, duel.prev); }
      for (const u of s.players[attacker].board) {
        if (!u.lock) continue;
        u.lock = u.lock.next ? { n: u.lock.next, next: 0 } : null;
      }
      for (const u of allUnits(s)) {
        u.guardUsed = false;
        /* a Fúria acaba com o ataque; o +1 de vida que some não mata a unidade */
        if (u.fury) { u.fury = false; u.damage = Math.min(u.damage, Math.max(0, maxHealth(u) - 1)); }
        if (u.challenged) { u.taunt = null; u.challenged = false; }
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
      /* fim da Transfiguração Divina: Marko volta ao normal (sem cair por perder os +2 de vida) */
      for (const u of allUnits(s)) {
        if (!u.tf) continue;
        u.tf = false;
        u.barrier = Math.min(u.barrier, u.tfBarrier || 0);
        u.damage = Math.min(u.damage, maxHealth(u) - 1);
        updateFury(u);
        log(s, def(u).short + ' volta à forma normal.');
      }
      for (let p = 0; p < 2; p++) {
        fuse(s, p);
        const pl = s.players[p];
        pl.hand = pl.hand.filter(c => !def(c).fleeting);
        pl.spellMana = pl.noReserve ? 0 : Math.min(RULES.maxSpellMana, pl.spellMana + pl.mana);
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
      /* Marko, Avatar de Clock: o adversário perde 1 runa de mana nesta rodada */
      for (let p = 0; p < 2; p++) {
        if (!s.players[p].board.some(u => u.id === 'marko')) continue;
        const foe = s.players[1 - p];
        foe.mana = Math.max(0, foe.mana - 1);
        log(s, 'Marko tira 1 runa de mana de ' + foe.name + ' nesta rodada.');
      }
      for (const pl of s.players) { pl.rally = false; pl.fallen = []; }
      const healing = allUnits(s).filter(u => hasKw(u, 'temporal') && u.damage > 0).map(u => u.uid), beforeHeal = healing.length && snap(s);
      for (const u of allUnits(s)) {
        u.tempPower = 0;
        u.stun = false;
        u.taunt = null;
        u.esquiva = 0;
        if (hasKw(u, 'temporal')) { u.damage = 0; updateFury(u); }
      }
      /* Temporal: a tela mostra a carta voltando no tempo */
      if (healing.length) record(s, { type: 'temporal', uids: healing, before: beforeHeal, after: snap(s) });
      /* o Temporal emprestado pelo Rüdiguer volta para ele (depois de curar quem o recebeu) */
      for (const u of allUnits(s)) {
        if (u.borrowed) { u.borrowed = false; log(s, def(u).short + ' devolve o Temporal.'); }
        if (u.lent) { u.lent = false; log(s, def(u).short + ' recupera o Temporal.'); }
      }
      for (const u of allUnits(s)) {
        if (u.id === 'amalia_up') {
          if (u.barrier > 0) { u.powerMod += 1; log(s, 'Amalia ganha +1 de ataque.'); }
          else { giveBarrier(u, 1); log(s, 'Amalia recebe Barreira 1.'); }
        }
      }
      const antes = s.players.map(pl => pl.hand.length);
      const failed = [0, 1].filter(p => !draw(s, p));
      /* a primeira carta comprada na rodada (se coube na mão), para a Maya */
      const primeira = s.players.map((pl, p) => pl.hand.length > antes[p] ? pl.hand[pl.hand.length - 1].uid : null);
      if (failed.length) {
        s.phase = 'over';
        s.winner = failed.length === 2 ? 'draw' : 1 - failed[0];
        for (const p of failed) log(s, name(s, p) + ' não tem mais cartas para comprar.');
        return;
      }
      for (let p = 0; p < 2; p++) {
        for (const u of s.players[p].board) {
          if (u.id === 'baldric') createCard(s, p, pick(s, MUNITIONS), 'uma Munição Alquímica');
          if (isCleiton(u.id)) {
            const n = s.players[p].hand.length;
            createCard(s, p, 'magma', 'um Disparo de Magma' + (u.id === 'cleiton_up' ? ' com custo 0' : ''));
            if (u.id === 'cleiton_up' && s.players[p].hand.length > n) s.players[p].hand[n].discount = CARDS.magma.cost;
          }
        }
      }
      /* escolhas de início de rodada: Maya primeiro (é sobre a carta recém-comprada), depois Timur dos dois lados, depois Carlos de quem ataca */
      const asks = [];
      for (const p of [s.attackToken, 1 - s.attackToken]) {
        const b = s.players[p].board;
        if (b.some(u => isMaya(u.id)) && primeira[p]) asks.push({ op: 'maya', player: p, uid: primeira[p] });
        if (b.some(u => u.id === 'maya_up') && primeira[1 - p]) asks.push({ op: 'mayaRevela', player: p, uid: primeira[1 - p] });
      }
      /* Baldric nível 2 deixa escolher a Munição */
      for (const p of [s.attackToken, 1 - s.attackToken]) {
        for (const u of s.players[p].board) if (u.id === 'baldric_up') asks.push({ op: 'municao', player: p });
      }
      for (const p of [s.attackToken, 1 - s.attackToken]) {
        for (const u of s.players[p].board) {
          if (isTimur(u.id)) asks.push({ op: 'ask', kind: 'barrier', source: u.uid });
          if (u.id === 'timur_up') asks.push({ op: 'ask', kind: 'stun', source: u.uid });
          if (u.id === 'faelin') asks.push({ op: 'ask', kind: 'faelin', source: u.uid });
          if (u.id === 'rudiguer_up') asks.push({ op: 'ask', kind: 'temporal', source: u.uid });
        }
      }
      for (const u of s.players[s.attackToken].board) if (u.id === 'carlos') asks.push({ op: 'ask', kind: 'taunt', source: u.uid });
      s.queue.unshift(...asks);
    }
  };

  function hitAlma(s, a, defender) {
    const dmg = power(a);
    const before = s.combat && dmg > 0 && snap(s);
    damageAlma(s, defender, dmg);
    if (hasKw(a, 'roubo_de_vida')) healAlma(s, a.owner, dmg);
    if (before) record(s, { type: 'strike', before, after: snap(s), hits: [{ src: a.uid, tgt: 'alma', side: defender }] });
  }

  function attackHit(a, b) {
    return {
      src: a.uid, srcOwner: a.owner, tgt: b.uid, amt: power(a), kind: 'strike', fromAttacker: true,
      overwhelm: hasKw(a, 'atropelar'), lifesteal: hasKw(a, 'roubo_de_vida'), stage: 0
    };
  }

  /* Esquiva N: quem ataca não recebe dano de unidades com poder N ou menor */
  const dodges = (a, b) => (a.esquiva || 0) > 0 && power(b) > 0 && power(b) <= a.esquiva;

  function counterHit(a, b) {
    const dodged = dodges(a, b);
    return {
      src: b.uid, srcOwner: b.owner, tgt: a.uid, amt: dodged ? 0 : power(b), dodged, kind: 'strike', fromAttacker: false,
      lifesteal: hasKw(b, 'roubo_de_vida'), stage: 0
    };
  }

  function checkWin(s) {
    if (s.phase === 'over' || s.combat) return;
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
        const strikes = s.combat ? op.hits.filter(h => h.kind === 'strike' && h.amt > 0 && findUnit(s, h.tgt)) : [];
        const before = strikes.length && snap(s);
        applyHits(s, op.hits);
        if (before) record(s, { type: 'strike', before, after: snap(s), hits: strikes.map(h => ({ src: h.src, tgt: h.tgt, through: h.through || 0, side: 1 - h.srcOwner, effect: h.kind === 'effect' })) });
        for (const h of op.hits) if (h.resilient && findUnit(s, h.tgt)) record(s, { type: 'effect', kind: 'resiliencia', uid: h.tgt, after: snap(s) });
        for (const h of op.hits) if (h.dodged && findUnit(s, h.tgt)) { record(s, { type: 'effect', kind: 'esquiva', uid: h.tgt, src: h.src, after: snap(s) }); log(s, def(findUnit(s, h.tgt)).short + ' esquiva do golpe.'); }
      } else {
        s.queue.shift();
        OPS[op.op](s, op);
      }
      syncChampionSpells(s);
      syncAuras(s);
      syncLevels(s);
      checkWin(s);
    }
    syncChampionSpells(s);
    syncAuras(s);
    syncLevels(s);
    checkWin(s);
    if (s.phase === 'over') { s.queue = []; s.prompt = null; }
  }

  /* ---------- ações dos jogadores ---------- */

  function doOk(s) {
    const p = s.priority;
    if (s.added) {
      s.added = false;
      s.priority = 1 - p;
      for (let i = s.stack.length - 1; i >= 0 && s.stack[i].owner === p && !s.stack[i].shown; i--) {
        const it = s.stack[i], sd = def(it), tg = findUnit(s, Array.isArray(it.target) ? it.target[0] : it.target);
        it.shown = true;
        log(s, name(s, p) + ' conjura ' + sd.short + (tg ? ' mirando ' + def(tg).short : '') + '.');
      }
      return;
    }
    if (s.combat) {
      s.queue.push({ op: 'resolveStack' }, { op: 'swaps' });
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
    frederickGrant(s, 'b');
  }

  /* Frederick: ao atacar ou ao bloquear, concede +0/+1 permanente ao aliado à direita dele no combate. */
  function frederickGrant(s, side) {
    const lanes = s.combat.lanes;
    lanes.forEach((lane, i) => {
      const f = lane[side] && findUnit(s, lane[side]);
      const nextLane = lanes.slice(i + 1).find(l => l[side]);
      const next = nextLane && findUnit(s, nextLane[side]);
      if (!f || f.id !== 'frederick' || !next) return;
      next.bless++;
      log(s, 'Frederick concede +0/+1 a ' + def(next).short + '.');
      record(s, { type: 'effect', kind: 'bencao', uid: next.uid, src: f.uid, after: snap(s) });
    });
  }

  /* Fora de combate: dá para jogar alguma carta ou atacar? */
  const canDoAnything = (s, p) => canAttack(s, p) || s.players[p].hand.some(c => canPlay(s, p, c.uid).ok);

  /* O que acontece quando o tempo do jogador acaba: o mesmo que não fazer nada. */
  function idleActions(s) {
    if (s.phase === 'over') return [];
    if (s.prompt) {
      const pr = s.prompt;
      const choice = pr.type === 'ava' || pr.type === 'municao' ? MUNITIONS[0] : pr.type === 'equip' || pr.type === 'descarte' || pr.type === 'percepcao' ? pr.options[0]
        : pr.type === 'target' ? (pr.optional ? 'skip' : pr.targets[0]) : 'no';
      return [{ type: 'answer', player: pr.player, choice }];
    }
    if (s.phase === 'mulligan') return [0, 1].filter(p => !s.players[p].mulliganDone).map(p => ({ type: 'mulligan', player: p, uids: [] }));
    const p = s.priority;
    return [context(s) === 'block' ? { type: 'block', player: p, blocks: forcedBlocks(s) } : { type: 'ok', player: p }];
  }

  /* Pula janelas de resposta em que o jogador não tem nada para fazer. */
  function autoAdvance(s) {
    for (let guard = 0; guard < 20; guard++) {
      if (s.phase !== 'play' || s.prompt || s.queue.length) return;
      const p = s.priority;
      const ctx = context(s);
      if (ctx === 'main' && s.autoPass === true && !canDoAnything(s, p)) {
        log(s, name(s, p) + ' não tem o que fazer e passa a vez.');
        doOk(s);
        run(s);
      } else if (ctx === 'block' && !hasCastable(s, p) && !s.players[p].board.some(b => s.combat.lanes.some(l => canBlock(s, b.uid, l.a)))) {
        doBlock(s, {});
      } else if ((ctx === 'combat' || ctx === 'response') && !s.added && !hasCastable(s, p)) {
        doOk(s);
        run(s);
      } else return;
    }
  }

  /* Espada e Escudo: compra o equipamento escolhido (se houver) e devolve um Timur ao baralho */
  function buyEquip(s, p, id) {
    const pl = s.players[p];
    const i = id ? pl.deck.findIndex(c => c.id === id) : -1;
    if (i >= 0) {
      const card = pl.deck.splice(i, 1)[0];
      if (pl.hand.length < RULES.handLimit) { pl.hand.push(card); log(s, pl.name + ' compra ' + CARDS[id].short + '.'); }
      else log(s, 'A mão de ' + pl.name + ' está cheia: ' + CARDS[id].name + ' foi descartado.');
    } else log(s, pl.name + ' não tem equipamento no baralho para comprar.');
    insertInDeck(s, p, championId(pl, 'timur'));
    log(s, pl.name + ' coloca um Timur no próprio baralho.');
  }

  function answer(s, a) {
    const pr = s.prompt;
    s.prompt = null;
    const p = pr.player;
    if (pr.type === 'ava') {
      createCard(s, p, a.choice, 'uma carta');
      return;
    }
    if (pr.type === 'municao') {
      createCard(s, p, a.choice, 'uma Munição Alquímica');
      if (pr.discount) s.players[p].hand[s.players[p].hand.length - 1].discount = pr.discount;
      if (pr.reduceAll) discountMunitions(s, p);
      return;
    }
    if (pr.type === 'target') {
      if (a.choice === 'skip') return;
      if (pr.kind === 'faelin') {
        const src = findUnit(s, pr.source);
        if (!src) return;
        if (findUnit(s, a.choice)) record(s, { type: 'arrow', src: src.uid, tgt: a.choice, before: snap(s) });
        if (a.choice === 'alma') { damageAlma(s, p, 1); log(s, 'Faelin causa 1 de dano à Alma de ' + name(s, p) + '.'); return; }
        if (a.choice === 'foe_alma') { damageAlma(s, 1 - p, 1); log(s, 'Faelin causa 1 de dano à Alma de ' + name(s, 1 - p) + '.'); return; }
        const t = findUnit(s, a.choice);
        if (!t || spellShield(s, t, p)) return;
        log(s, 'Faelin causa 1 de dano a ' + def(t).short + '.');
        s.queue.unshift({ op: 'damage', hits: [{ src: src.uid, srcOwner: p, tgt: t.uid, amt: 1, kind: 'effect', stage: 0 }] }, { op: 'deaths' });
        return;
      }
      if (pr.kind === 'dante') {
        const src = findUnit(s, pr.source), before = snap(s);
        if (a.choice === 'alma' || a.choice === 'foe_alma') {
          const side = a.choice === 'alma' ? p : 1 - p;
          healAlma(s, side, DANTE_CURA);
          record(s, { type: 'heal', src: src ? src.uid : null, tgt: 'alma', side, amt: DANTE_CURA, before, after: snap(s) });
          return;
        }
        const t = findUnit(s, a.choice);
        if (!t || (t.owner !== p && spellShield(s, t, p))) return;
        const cura = Math.min(DANTE_CURA, t.damage);
        t.damage -= cura;
        updateFury(t);
        log(s, 'Dante cura ' + cura + ' de ' + def(t).short + '.');
        record(s, { type: 'heal', src: src ? src.uid : null, tgt: t.uid, amt: DANTE_CURA, before, after: snap(s) });
        return;
      }
      const t = findUnit(s, a.choice), src = findUnit(s, pr.source);
      if (!t || !src) return;
      /* efeitos sem cena própria: quadro 'effect' para a tela mostrar quem fez o quê (só visual) */
      const antes = s.sim ? null : snap(s), marca = kind => record(s, { type: 'effect', kind, uid: t.uid, src: src.uid, before: antes, after: snap(s) });
      if (pr.kind === 'temporal') { src.lent = true; t.borrowed = true; log(s, def(src).short + ' concede Temporal a ' + def(t).short + ' até o início da próxima rodada.'); marca('empresta'); }
      if (pr.kind === 'rudiguer') {
        if (!canSwap(s, src, t)) return;
        const before = snap(s);
        doSwap(s, src, t);
        record(s, { type: 'swap', a: src.uid, b: t.uid, before, after: snap(s) });
        log(s, def(src).short + ' troca de posição com ' + def(t).short + '.');
      }
      if (pr.kind === 'barrier') { giveBarrier(t, 1); log(s, def(src).short + ' concede Barreira 1 a ' + def(t).short + '.'); marca('barreira'); }
      if (pr.kind === 'stun') { t.stun = true; log(s, def(src).short + ' paralisa ' + def(t).short + '.'); marca('paralisa'); }
      if (pr.kind === 'taunt') { t.taunt = src.uid; log(s, def(t).short + ' fica obrigado(a) a bloquear ' + def(src).short + '.'); marca('obriga'); }
      if (pr.kind === 'desafio') { t.taunt = src.uid; t.challenged = true; log(s, def(src).short + ' desafia ' + def(t).short + ', que é obrigado(a) a bloqueá-lo.'); marca('desafio'); }
      if (pr.kind === 'amalia') {
        /* um ataque de verdade só com a Amalia, e o alvo puxado para bloqueá-la; não gasta a ficha de ataque */
        const before = snap(s), prev = src.barrier;
        giveBarrier(src, 2);
        s.combat = { attacker: src.owner, step: 'respond', duel: { uid: src.uid, prev }, lanes: [{ a: src.uid, b: t.uid, blocked: true }] };
        s.priority = 1 - src.owner;
        s.added = false;
        s.passes = 0;
        record(s, { type: 'chain', src: src.uid, tgt: t.uid, before, after: snap(s) });
        log(s, def(src).short + ' puxa ' + def(t).short + ' com as correntes e o ataca, com Barreira 2 até o fim do ataque.');
      }
      if (pr.kind === 'filipe') {
        record(s, { type: 'arrow', src: src.uid, tgt: t.uid, before: snap(s) });
        s.queue.unshift({ op: 'damage', hits: [{ src: src.uid, srcOwner: p, tgt: t.uid, amt: 2, kind: 'effect', stage: 0 }] }, { op: 'deaths' });
      }
      return;
    }
    if (pr.type === 'equip') { buyEquip(s, p, a.choice); return; }
    if (pr.type === 'maya' || pr.type === 'mayaRevela') {
      /* troca: a carta volta ao baralho, que é embaralhado, e o dono dela compra outra */
      const q = pr.type === 'maya' ? p : 1 - p, pl = s.players[q], i = pl.hand.findIndex(c => c.uid === pr.card);
      if (a.choice !== 'yes' || i < 0) { log(s, pr.type === 'maya' ? name(s, p) + ' mantém a carta comprada.' : name(s, q) + ' fica com a carta revelada.'); return; }
      const [c] = pl.hand.splice(i, 1);
      delete c.revealed;
      pl.deck.push(c);
      shuffle(s, pl.deck);
      log(s, pr.type === 'maya' ? name(s, p) + ' embaralha a carta de volta e compra outra.' : 'Maya obriga ' + pl.name + ' a embaralhar ' + def(c).name + ' de volta e comprar outra.');
      record(s, { type: 'maya', kind: 'troca', p, q, id: c.id });
      draw(s, q);
      return;
    }
    if (pr.type === 'percepcao') {
      const foe = s.players[1 - p], i = foe.hand.findIndex(c => String(c.uid) === a.choice);
      if (i < 0) return;
      const [c] = foe.hand.splice(i, 1);
      delete c.revealed;
      foe.deck.push(c);
      shuffle(s, foe.deck);
      log(s, foe.name + ' embaralha ' + def(c).name + ' de volta no baralho.');
      record(s, { type: 'maya', kind: 'percepcao', p, q: 1 - p, id: c.id, ids: pr.cards.map(x => x[1]) });
      draw(s, p);
      return;
    }
    if (pr.type === 'descarte') {
      const pl = s.players[p], i = pl.hand.findIndex(c => String(c.uid) === a.choice);
      if (i < 0) return;
      const [c] = pl.hand.splice(i, 1);
      pl.graveyard.push(c.id);
      log(s, name(s, p) + ' descarta ' + def(c).short + '.');
      return;
    }
    if (pr.type === 'escudo') {
      const t = findUnit(s, pr.target);
      if (a.choice === 'yes') {
        t.equip = t.equip.filter(e => e !== 'escudo');
        t.damage = maxHealth(t) - 1;
        t.killer = null;
        updateFury(t);
        log(s, 'Escudo da Ignorância se quebra: ' + def(t).short + ' fica com 1 de vida.');
        record(s, { type: 'effect', kind: 'escudo', uid: t.uid, after: snap(s) });
      } else t.declined = true;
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
        insertInDeck(s, p, championId(s.players[p], 'amalia'));
        log(s, name(s, p) + ' usa Resiliência e coloca uma Amalia no próprio baralho.');
      }
      hit.stage = 2;
    } else if (pr.type === 'fusao') {
      if (yes) {
        hit.tgt = pr.other;
        hit.guarded = true;
        log(s, 'Isabel e Amanda recebem o dano no lugar de um aliado.');
      }
      hit.stage = 3;
    } else if (pr.type === 'frederick') {
      if (yes) {
        findUnit(s, pr.other).guardUsed = true;
        hit.tgt = pr.other;
        log(s, 'Frederick recebe o dano no lugar de um aliado.');
      }
      hit.stage = 4;
    }
  }

  const card0 = (s, a) => { const c = s.players[a.player].hand.find(x => x.uid === a.card); return c && c.id; };

  function apply(s, a) {
    const fail = error => ({ ok: false, error });
    if (s.phase === 'over') return fail('A partida acabou.');
    /* na troca de mão inicial os dois decidem ao mesmo tempo */
    const together = s.phase === 'mulligan' && !s.prompt && a.type === 'mulligan' && s.players[a.player] && !s.players[a.player].mulliganDone;
    if (a.player !== whoActs(s) && !together) return fail('Não é a sua vez.');

    let answered = false;
    if (s.prompt) {
      if (a.type !== 'answer') return fail('Responda ao aviso primeiro.');
      const pr = s.prompt;
      const valid = pr.type === 'ava' ? MUNITIONS.concat('pocao') : pr.type === 'municao' ? MUNITIONS : pr.type === 'equip' || pr.type === 'descarte' || pr.type === 'percepcao' ? pr.options
        : pr.type === 'target' ? pr.targets.concat(pr.optional ? ['skip'] : []) : ['yes', 'no'];
      if (!valid.includes(a.choice)) return fail('Resposta inválida.');
      s.replay = [];
      answered = true;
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
      if (check.multi ? !validChain(s, a.player, card0(s, a), a.target) : check.targets && !check.targets.includes(a.target)) return fail('Alvo inválido.');
      if (check.replace && !check.replace.includes(a.replace)) return fail('Campo cheio: escolha uma unidade para destruir e dar lugar à nova.');
      const pl = s.players[a.player];
      const card = pl.hand.find(c => c.uid === a.card);
      const d = def(card);
      const before = { mana: pl.mana, spell: pl.spellMana };
      payFor(s, a.player, card);
      pl.hand = pl.hand.filter(c => c.uid !== card.uid);
      if (check.replace) {
        const old = findUnit(s, a.replace);
        old.sacrificed = true;
        old.damage = maxHealth(old) + old.barrier + 9;
        old.killer = null;
        log(s, pl.name + ' destrói ' + def(old).short + ' para dar lugar a ' + d.short + '.');
        processDeaths(s);
      }
      if (isUnitCard(card.id)) {
        const unit = makeUnit(s, card.id, a.player, card.uid);
        pl.board.push(unit);
        s.passes = 0;
        log(s, pl.name + ' invoca ' + d.short + '.');
        noteHist(s, a.player, card.id);
        s.queue.push({ op: 'summon', uid: unit.uid }, { op: 'priority', to: 1 - a.player });
      } else if (d.type === 'equipamento' && !d.consumable) {
        const unit = findUnit(s, a.target);
        unit.equip.push(card.id);
        s.passes = 0;
        log(s, pl.name + ' equipa ' + def(unit).short + ' com ' + d.short + '.');
        noteHist(s, a.player, card.id);
        s.queue.push({ op: 'deaths' }, { op: 'priority', to: 1 - a.player });
      } else {
        pl.graveyard.push(card.id);
        const item = { uid: card.uid, id: card.id, owner: a.player, target: !d.target ? null : Array.isArray(a.target) ? a.target.slice() : a.target };
        item.card = card;
        item.refund = { mana: before.mana, spell: before.spell };
        if (d.speed === 'instantaneo' || d.speed === 'foco') {
          log(s, pl.name + ' usa ' + d.short + '.');
          s.queue.push({ op: 'spell', item }, { op: 'deaths' });
        } else {
          item.prev = { added: s.added, passes: s.passes, starter: s.chainStarter };
          s.stack.push(item);
          if (!s.combat && s.chainStarter === null) s.chainStarter = a.player;
          s.added = true;
          s.passes = 0;
          log(s, pl.name + ' posiciona uma magia (ainda não confirmada).');
        }
      }
    } else if (a.type === 'retract') {
      const top = s.stack[s.stack.length - 1];
      if (!s.added || s.priority !== a.player || s.prompt || !top || top.owner !== a.player || top.shown || !top.card) return fail('Não há magia para retirar.');
      const pl = s.players[a.player];
      s.stack.pop();
      pl.mana = top.refund.mana;
      pl.spellMana = top.refund.spell;
      const gi = pl.graveyard.lastIndexOf(top.id);
      if (gi >= 0) pl.graveyard.splice(gi, 1);
      pl.hand.push(top.card);
      s.added = top.prev.added;
      s.passes = top.prev.passes;
      s.chainStarter = top.prev.starter;
      log(s, pl.name + ' retira a magia posicionada.');
    } else if (a.type === 'attack') {
      if (!canAttack(s, a.player)) return fail('Você não pode atacar agora.');
      const pl = s.players[a.player];
      const uids = a.units || [];
      if (!uids.length || new Set(uids).size !== uids.length || !uids.every(uid => pl.board.some(u => u.uid === uid))) return fail('Escolha atacantes válidos.');
      if (uids.some(uid => findUnit(s, uid).stun)) return fail('Unidade paralisada não ataca.');
      /* Desafiador escolhido ainda no posicionamento: {atacante: inimigo desafiado} (0 = não desafia).
         Sem a chave (bots, partidas antigas), o desafio é perguntado depois, como antes. */
      let challenges = null;
      if (a.challenges && typeof a.challenges === 'object') {
        challenges = {};
        const foes = s.players[1 - a.player].board, taken = new Set();
        for (const [k, v] of Object.entries(a.challenges)) {
          const src = +k, tgt = +v || 0;
          if (!uids.includes(src) || !hasKw(findUnit(s, src), 'desafiador')) return fail('Só quem tem Desafiador pode desafiar.');
          if (tgt) {
            const t = foes.find(u => u.uid === tgt);
            if (!t || t.stun || t.taunt || taken.has(tgt) || !canBlock(s, tgt, src)) return fail('Esse inimigo não pode ser desafiado.');
            taken.add(tgt);
          }
          challenges[src] = tgt;
        }
      }
      const extra = lockCost(s, uids);
      if (extra > pl.mana) return fail('Mana insuficiente para atacar com unidades incapacitadas.');
      pl.mana -= extra;
      if (s.attackToken === a.player && !s.tokenUsed) s.tokenUsed = true; else pl.rally = false;
      s.combat = { attacker: a.player, step: 'block', lanes: uids.map(uid => ({ a: uid, b: null, blocked: false })) };
      if (challenges) s.combat.challenges = challenges;
      s.priority = 1 - a.player;
      s.added = false;
      s.passes = 0;
      log(s, pl.name + ' ataca com ' + uids.map(uid => def(findUnit(s, uid)).short).join(', ') + (extra ? ' (pagou ' + extra + ' de mana)' : '') + '.');
      s.queue.push({ op: 'onAttack' });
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
      for (const [i, uid] of Object.entries(forcedBlocks(s))) {
        if (blocks[i] !== uid) return fail(def(findUnit(s, uid)).short + ' é obrigado(a) a bloquear ' + def(findUnit(s, s.combat.lanes[i].a)).short + '.');
      }
      doBlock(s, blocks);
    } else if (a.type === 'ok') {
      if (context(s) === 'block') return fail('Confirme os bloqueios.');
      doOk(s);
    } else return fail('Ação desconhecida.');

    if (!answered) s.replay = [];
    s.seq += 1;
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
      if (i !== p) pl.hand = pl.hand.map(c => c.revealed ? { uid: 0, id: c.id, discount: 0, revealed: true } : hidden());
    });
    if (s.added) {
      for (let i = v.stack.length - 1; i >= 0 && v.stack[i].owner === s.priority && !v.stack[i].shown; i--) {
        if (v.stack[i].owner !== p) {
          /* a carta não confirmada também sai do cemitério que o oponente recebe */
          const g = v.players[v.stack[i].owner].graveyard, gi = g.lastIndexOf(v.stack[i].id);
          if (gi >= 0) g.splice(gi, 1);
          v.stack[i] = { uid: 0, id: null, owner: v.stack[i].owner, target: null, hidden: true };
        }
      }
    }
    v.stack.forEach(it => { delete it.card; delete it.refund; delete it.prev; });
    if (v.prompt && v.prompt.player !== p) v.prompt = { type: 'wait', player: v.prompt.player };
    return v;
  }

  const Engine = {
    viewFor,
    RULES, CARDS, MUNITIONS, DEFAULT_DECK, PRESETS, REGIONS, LEVEL, CHAMPION_SPELL, REGIAO_LIVRE, MAYA_COMPRAS, regionsOf, deckCode, fromCode, cardHash, forcedBlocks, hasToken, deckable, checkDeck, createGame, apply, whoActs, context, idleActions, canDoAnything,
    canPlay, canAttack, canBlock, lockCost, power, health, maxHealth, costOf, findUnit, isUnitCard, hasKw, MARKO_SPELLS,
    _internal: { makeUnit, makeCard, run, autoAdvance, giveBarrier }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
