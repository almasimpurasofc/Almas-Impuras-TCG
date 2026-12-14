/* Tutoriais (0.2.3): uma partida guiada contra o "Instrutor" para cada campeão, em situações montadas de propósito.
   Cada lição: monta(E) cria o estado; passos = info (botão Continuar), espera (uma jogada sua que combina) ou ate (até o estado mudar).
   Enquanto um passo "espera", outras jogadas suas são barradas com uma dica (respostas, confirmar magia e combate seguem livres).
   O Instrutor não joga cartas na primeira rodada (as situações montadas); bloqueia quando a lição pede. Da segunda rodada em diante,
   e ao continuar depois da lição, quem joga é o bot normal (Alma 8 e baralho de cartas baratas, para a partida acabar rápido). O jogador pode pular a qualquer
   momento e refazer em Jogar › Contra o bot. Também roda no Node (test.js confere que cada lição chega ao fim). */
(function (root) {
  'use strict';
  const unidade = (s, id, p = 0) => s.players[p].board.find(u => u.id === id);
  const naMao = (s, pre) => s.players[0].hand.find(c => c.id.startsWith(pre));
  const nivel = id => s => !!unidade(s, id + '_up');
  const joga = pre => (a, s) => a.type === 'play' && (() => { const c = s.players[0].hand.find(x => x.uid === a.card); return c && c.id.startsWith(pre); })();
  function monta(E, c) {
    const { makeUnit, makeCard } = E._internal;
    const s = E.createGame({ names: [c.nome || 'Você', 'Instrutor'], decks: [E.DEFAULT_DECK, E.DEFAULT_DECK], seed: 11, firstPlayer: 0, autoPass: 'wait', swap: false });
    E.apply(s, { type: 'mulligan', player: 0, uids: [] }); E.apply(s, { type: 'mulligan', player: 1, uids: [] });
    const [p0, p1] = s.players;
    p0.hand = c.mao.map(id => makeCard(s, id));
    p0.board = (c.campo || []).map(id => { const u = makeUnit(s, id, 0); u.summonSick = false; return u; });
    p0.mana = p0.maxMana = c.mana; p0.deck = (c.deck || Array(12).fill('sold_valandur')).map(id => makeCard(s, id));
    if (c.prep) c.prep(s, E);
    p1.hand = []; p1.board = (c.inimigos || []).map(id => { const u = makeUnit(s, id, 1); u.summonSick = false; return u; });
    /* 0.2.3 rev2: Alma 8 (a partida acaba rápido) e baralho de verdade, com cartas baratas: depois da primeira rodada o bot normal joga */
    p1.alma = c.alma || 8; p1.mana = p1.maxMana = 0;
    const cartas = ['sold_valandur', 'sold_crimson', 'alfred', 'arthon', 'ava', 'helena', 'amanda', 'isabel', 'sold_valandur', 'sold_crimson', 'alfred', 'arthon', 'ava', 'amanda', 'helena', 'gorrion'];
    p1.deck = cartas.map(id => makeCard(s, id));
    s.tutorial = true;
    return s;
  }
  /* O Instrutor: bloqueia com a primeira unidade que puder (quando a lição pede) e, de resto, faz a jogada mais passiva */
  function jogadaInstrutor(E, s, licao) {
    const ctx = E.context(s);
    if (!s.prompt && ctx === 'block' && licao.bloqueia) {
      const blocks = Object.assign({}, E.forcedBlocks(s)), usados = new Set(Object.values(blocks));
      s.combat.lanes.forEach((l, i) => { if (blocks[i]) return; const b = s.players[1].board.find(u => !usados.has(u.uid) && !u.stun); if (b) { blocks[i] = b.uid; usados.add(b.uid); } });
      const tenta = { type: 'block', player: 1, blocks }, copia = JSON.parse(JSON.stringify(s));
      return E.apply(copia, tenta).ok ? tenta : E.idleActions(s)[0];
    }
    return E.idleActions(s)[0];
  }
  const LICOES = [
    { id: 'baldric', campeao: 'baldric', titulo: 'Baldric · munições e abates',
      monta: E => monta(E, { mao: ['baldric', 'mun_fogo', 'mun_fogo', 'mun_fogo'], mana: 8, inimigos: ['sold_valandur', 'sold_valandur', 'sold_valandur'] }),
      passos: [
        { txt: 'Tá, tá, você é o novato. Eu sou <b>Baldric Eldrac</b>, o Cavaleiro do Tormento. Todo começo de rodada eu tiro uma <b>Munição Alquímica</b> do bolso pra você. E quando eu vejo <b>3 criaturas</b> caírem, eu fico bem mais perigoso.' },
        { txt: 'Primeiro me põe em campo. Arrasta a minha carta da mão pra mesa: custo <b>2</b> de mana, aquele número no canto. A sua mana é o artefato ali do lado.', alvo: 'mao:baldric', espera: joga('baldric') },
        { txt: 'Agora sim. Com eu em campo, sou eu que disparo as munições. Arrasta uma <b>Munição Flamejante</b> e toca num desses Soldados.', alvo: 'mao:mun_', espera: joga('mun_') },
        { txt: 'Viu a seta na minha carta? Cada um que cai conta. Derruba os outros dois Soldados e eu subo de nível. Promessa é promessa.', alvo: 'campo:baldric', ate: nivel('baldric'), livre: true }
      ],
      fim: 'Subi de nível! Na sua partida, as munições chegam uma por rodada: guarde pra quem mais incomoda. E não conta pra ninguém que eu prometi.' },
    { id: 'amalia', campeao: 'amalia', titulo: 'Amalia · ataque ao invocar e Atropelar', bloqueia: true,
      monta: E => monta(E, { mao: ['amalia'], mana: 5, inimigos: ['amanda', 'sold_valandur'] }),
      passos: [
        { txt: 'Sou <b>Amalia Gowen</b>, a Princesa de Crimson. Eu tenho <b>Atropelar</b>: o dano que sobra depois de derrubar quem me bloqueia vai direto para a Alma deles. E, ao chegar, eu ataco um inimigo à sua escolha, com <b>Barreira 2</b>. Dois abates e eu mostro meu verdadeiro poder.' },
        { txt: 'Me invoque: arraste a minha carta para o campo. Custo <b>5</b>.', alvo: 'mao:amalia', espera: joga('amalia') },
        { txt: 'Escolha a <b>Amanda Mitler</b>. Toque nela e confirme: eu cuido do resto.', alvo: 'inimigo:amanda', ate: s => ((unidade(s, 'amalia') || {}).kills || 0) >= 1 && !s.prompt, livre: true },
        { txt: 'Um já foi, olhe a seta na minha carta. Agora ataque comigo: arraste-me para o campo de combate e toque em <b>Atacar</b>.', alvo: 'campo:amalia', espera: (a, s) => a.type === 'attack' && (a.units || []).includes((unidade(s, 'amalia') || {}).uid) },
        { txt: 'Ele pôs o Soldado na minha frente. Ótimo. Deixe o combate se resolver.', ate: nivel('amalia'), livre: true }
      ],
      fim: 'Agora sim. Use a minha chegada para tirar do caminho quem bloquearia o seu ataque. O poder define quem merece governar.' },
    { id: 'timur', campeao: 'timur', titulo: 'Timur · equipamentos',
      monta: E => monta(E, { mao: ['timur', 'escudo', 'espada'], mana: 9, inimigos: ['amanda'] }),
      passos: [
        { txt: 'Sou <b>Timur De Lest</b>. Tenho <b>Ataque Rápido</b>: eu golpeio antes de quem me bloqueia. Quando chego, ponho o <b>Escudo da Ignorância</b> e a <b>Espada da Honra</b> no seu baralho; no início da rodada posso dar Barreira 1 a um aliado. Equipado com os dois, eu subo de nível.' },
        { txt: 'Me chame para a mesa: arraste minha carta. Custo <b>4</b>.', alvo: 'mao:timur', espera: joga('timur') },
        { txt: 'Hoje o escudo e a espada já vieram para a sua mão. Arraste o <b>Escudo da Ignorância</b> e toque em mim para eu equipá-lo.', alvo: 'mao:escudo', espera: joga('escudo') },
        { txt: 'Agora a <b>Espada da Honra</b>, também em mim. A coragem alimenta as guerras.', alvo: 'mao:espada', ate: nivel('timur'), livre: true }
      ],
      fim: 'Equipado e completo. Na partida, os equipamentos vêm do baralho: compre e equipe assim que puder.' },
    { id: 'marko', campeao: 'marko', titulo: 'Marko · magias e Desafiador',
      monta: E => monta(E, { mao: ['mun_fogo', 'mun_fogo', 'mun_fogo'], campo: ['marko'], mana: 9, inimigos: ['amanda', 'sold_valandur'] }),
      passos: [
        { txt: 'EU SOU <b>MARKO</b>, AVATAR DE CLOCK! <b>Desafiador</b>: eu escolho quem é obrigado a me bloquear. <b>Escudo de Feitiço</b>: a primeira magia contra mim não me pega. E todo início de rodada o adversário perde 1 runa de mana. Três magias conjuradas na minha frente e eu me liberto!' },
        { txt: 'Conjure! Arraste uma <b>Munição Flamejante</b> e toque num inimigo.', alvo: 'mao:mun_', espera: joga('mun_') },
        { txt: 'MAIS! Mais duas magias e as correntes quebram. Olhe a minha seta!', alvo: 'campo:marko', ate: nivel('marko'), livre: true }
      ],
      fim: 'LIVRE! Na partida, ataque comigo e arraste um inimigo para a minha frente: o Desafiador o obriga a me bloquear.' },
    { id: 'rudiguer', campeao: 'rudiguer', titulo: 'Rüdiguer · troca de posição e mana máxima',
      monta: E => monta(E, { mao: [], campo: ['rudiguer', 'sold_valandur'], mana: 8, inimigos: ['amanda'], alma: 14 }),
      passos: [
        { txt: 'Eu sou <b>Rüdiguer Beenfrost</b>. Tenho <b>Fúria</b>: ganho +1/+1 enquanto ataco. Antes de um ataque se resolver, posso trocar de lugar com um aliado. E quando a sua mana chega ao máximo, 9, eu subo de nível.' },
        { txt: 'Vamos juntos: arraste eu e o <b>Soldado</b> para o campo de combate e toque em Atacar.', alvo: 'campo:rudiguer', espera: (a, s) => a.type === 'attack' && (a.units || []).includes((unidade(s, 'rudiguer') || {}).uid) },
        { txt: 'Antes dos golpes, eu posso trocar de posição com um aliado. Toque no Soldado para trocar, ou em Não usar. Depois resolva o combate.', ate: s => !s.combat && !s.prompt, livre: true },
        { txt: 'Sua mana máxima está em 8. Toque em <b>Passar a vez</b>: na próxima rodada ela chega a 9, e aí eu mostro o que um homem com tempo pode fazer.', ate: nivel('rudiguer'), livre: true }
      ],
      fim: 'Pronto. A mana máxima sobe 1 por rodada: quanto mais longa a batalha, mais forte eu fico.' },
    { id: 'cleiton', campeao: 'cleiton', titulo: 'Cleiton · Disparos de Magma',
      monta: E => monta(E, { mao: ['magma', 'magma', 'magma'], campo: ['cleiton'], mana: 6, inimigos: ['amanda', 'sold_valandur', 'alfred'] }),
      passos: [
        { txt: 'Sou o <b>Cleiton</b>. <b>Ataque Rápido</b>. Todo início de rodada eu te dou um <b>Disparo de Magma</b>. Três disparos e eu subo de nível. Não preciso de mil feitiços.' },
        { txt: 'Arraste um <b>Disparo de Magma</b> e toque num inimigo.', alvo: 'mao:magma', espera: joga('magma') },
        { txt: 'De novo. Mais dois. Olhe a seta na minha carta.', alvo: 'campo:cleiton', ate: nivel('cleiton'), livre: true }
      ],
      fim: 'Os disparos são Fugazes: somem no fim da rodada. Use-os na mesma rodada em que chegam.' },
    { id: 'maya', campeao: 'maya', titulo: 'Maya · compras e Elusivo',
      monta: E => monta(E, { mao: [], campo: ['maya'], mana: 3, inimigos: ['amanda'], prep: (s, E) => { s.players[0].drawn = (E.MAYA_COMPRAS || 10) - 1; } }),
      passos: [
        { txt: 'Oi! Eu sou a <b>Maya Lazaya</b>. Sou <b>Elusiva</b>: só outra unidade Elusiva consegue me bloquear. No começo da rodada, quando você compra a primeira carta, pode ficar com ela ou embaralhá-la de volta e comprar outra. Depois de <b>10 compras</b>, eu evoluo.' },
        { txt: 'Já te vi comprar 9 cartas. Toque em <b>Passar a vez</b> (e de novo para encerrar a rodada): a próxima compra é a décima.', ate: s => s.round >= 2 || !!s.prompt || nivel('maya')(s), livre: true },
        { txt: 'Agora escolha: fica com a carta ou troca por outra? As duas contam para mim.', ate: nivel('maya'), livre: true }
      ],
      fim: 'Evoluí! Troque as cartas que não servem agora: cada compra conta para mim. De que serve enxergar tão longe, se não percebo quem está ao meu lado?' }
  ];
  const api = { LICOES, monta, jogadaInstrutor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Tutoriais = api;
})(typeof window !== 'undefined' ? window : globalThis);
