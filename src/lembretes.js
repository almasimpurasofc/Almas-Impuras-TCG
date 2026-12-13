/* Almas Impuras - lembretes a cada 8 horas: um campeão chama o jogador de volta com uma frase.
   Aplicativo Android: notificações locais (plugin @capacitor/local-notifications) agendadas para os próximos 7 dias
   (21 avisos, um a cada 8 h); a cada abertura do jogo a agenda é refeita a partir de agora.
   PC (aplicativo Windows) e navegador: enquanto o jogo estiver aberto, mesmo em segundo plano, um aviso do sistema a cada 8 h.
   Opção em Configurações (store 'lembretes', ligado por padrão). */
(function (root) {
  'use strict';
  const H8 = 8 * 3600 * 1000, N = 21, BASE_ID = 8800;
  /* cada campeão fala com o jogador, no tom da sua carta */
  const FALAS = {
    timur: ['Timur De Lest', ['As tropas de Panko aguardam suas ordens, comandante. Não nos deixe esperando.', 'Escudo erguido, espada afiada. Falta só você no campo de batalha.', 'A coragem alimenta as guerras... e a sua ainda não foi testada hoje.']],
    baldric: ['Baldric Eldrac', ['Prometi que voltaria. Agora é a sua vez de cumprir a promessa.', 'Tenho munições alquímicas sobrando. Quer ver o que elas fazem?', 'Ava diz que estou com saudade de você. Ela mente... um pouco.']],
    amalia: ['Amalia Gowen', ['Crimson não se defende sozinho. Venha mostrar que merece governar.', 'Uma princesa não espera. Ainda assim, estou esperando por você.', 'Minha barreira está de pé. E a sua coragem?']],
    marko: ['Marko', ['Clock observa. Os fracos descansam; os fortes voltam à arena.', 'Minha fúria precisa de um adversário à altura. Será você?', 'Nada neste mundo será capaz de me deter... venha tentar mesmo assim.']],
    rudiguer: ['Rüdiguer Beenfrost', ['O tempo não para. Volte antes que ele leve mais uma chance.', 'Enquanto houver tempo, haverá outra partida. Que tal agora?', 'Conquistei reinos, mas a melhor batalha é a que ainda vamos lutar juntos.']],
    cleiton: ['Cleiton', ['Meu magma esfria sem você por perto.', 'Não preciso de mil feitiços. Só de você na mesa, de novo.', 'Mais três disparos e eu fico mais forte. Vem me ajudar a contar?']],
    maya: ['Maya Lazaya', ['Vi o seu futuro nos fios dourados: uma vitória espera por você.', 'De que serve enxergar tão longe, se você não está ao meu lado?', 'As cartas do seu baralho sussurram o seu nome. Volte para ouvi-las.']]
  };
  const ids = Object.keys(FALAS);
  const armazena = { get: k => { try { return localStorage.getItem('almas:' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('almas:' + k, v); } catch (e) { /* sem armazenamento */ } } };
  const ligado = () => armazena.get('lembretes') !== 'false';
  /* sorteio sem repetir o mesmo campeão em seguida */
  function frases(n) {
    const out = []; let ant = null;
    for (let i = 0; i < n; i++) {
      let c; do c = ids[Math.floor(Math.random() * ids.length)]; while (c === ant && ids.length > 1);
      ant = c;
      const [nome, lista] = FALAS[c];
      out.push({ campeao: c, titulo: nome, corpo: lista[Math.floor(Math.random() * lista.length)] });
    }
    return out;
  }
  const cap = () => { const c = root.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.LocalNotifications; };

  async function agendarAndroid(pedir) {
    const LN = cap();
    if (!LN) return 'sem-plugin';
    try {
      await LN.cancel({ notifications: Array.from({ length: N }, (_, i) => ({ id: BASE_ID + i })) });
      if (!ligado()) return 'desligado';
      let p = await LN.checkPermissions();
      if (p.display !== 'granted' && pedir !== false) p = await LN.requestPermissions();
      if (p.display !== 'granted') return 'negado';
      const agora = Date.now(), fs = frases(N);
      await LN.schedule({ notifications: fs.map((f, i) => ({ id: BASE_ID + i, title: f.titulo, body: f.corpo, schedule: { at: new Date(agora + (i + 1) * H8), allowWhileIdle: true }, smallIcon: 'ic_stat_almas', iconColor: '#D9A94E', extra: { campeao: f.campeao } })) });
      return 'ok';
    } catch (e) { return 'erro'; }
  }

  /* PC e navegador: conta 8 h a partir da abertura (ou do último aviso) e só avisa com o jogo fora da tela */
  function vigiar() {
    if (cap()) return;
    armazena.set('lembreteult', String(Date.now()));
    setInterval(() => {
      if (!ligado() || !('Notification' in root) || Notification.permission !== 'granted') return;
      const ult = +armazena.get('lembreteult') || Date.now();
      if (document.visibilityState === 'visible') { armazena.set('lembreteult', String(Date.now())); return; }
      if (Date.now() - ult < H8) return;
      armazena.set('lembreteult', String(Date.now()));
      const f = frases(1)[0];
      try { const n = new Notification(f.titulo, { body: f.corpo, icon: 'arte/' + f.campeao + '-p.jpg', tag: 'almas-lembrete' }); n.onclick = () => { try { root.focus(); } catch (e) { /* janela */ } n.close(); }; } catch (e) { /* sem avisos */ }
    }, 60000);
  }

  root.Lembretes = {
    ligado, FALAS, frases,
    nativo: () => !!cap(),
    permissao: () => cap() ? 'nativo' : ('Notification' in root ? Notification.permission : 'indisponivel'),
    async ligar(v) {
      armazena.set('lembretes', v ? 'true' : 'false');
      if (cap()) return agendarAndroid(true);
      if (v && 'Notification' in root && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* sem avisos */ } }
      return 'ok';
    },
    iniciar() { if (cap()) agendarAndroid(true); else vigiar(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(() => root.Lembretes.iniciar(), 4000));
  else setTimeout(() => root.Lembretes.iniciar(), 4000);
})(window);
