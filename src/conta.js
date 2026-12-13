/* Conta (Google ou e-mail) para levar decks, capas e herói de um aparelho a outro.
   Funciona com o Firebase (gratuito). Sem configuração, o jogo segue só com o salvamento deste aparelho.
   Para ligar: crie o projeto, ative Authentication (Google e E-mail/senha) e Firestore, e cole a
   configuração do app web abaixo no lugar de null. Passo a passo em CONTA.md. */
(function () {
  'use strict';
  const FIREBASE = {
    apiKey: "AIzaSyCKht6BOd4_2-wPxrM_8B6TKlmegUdwxWY",
    authDomain: "almas-impuras-tcg.firebaseapp.com",
    projectId: "almas-impuras-tcg",
    storageBucket: "almas-impuras-tcg.firebasestorage.app",
    messagingSenderId: "292042788776",
    appId: "1:292042788776:web:bba4de96045e3e20db579d"
  };
  const V = '10.12.2', SDK = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/${V}/firebase-${n}-compat.js`);
  let auth = null, db = null, user = null, loading = null, bridge = null, timer = 0, error = '', working = false, synced = '';
  const subs = [];
  /* primeira resposta do Firebase (entrou ou não, e os dados já puxados): a tela "Fazendo login..." espera por ela */
  let primeira = null, avisar = null;
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { /* tela cuida */ } });
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Sem conexão com o serviço de contas.')); document.head.appendChild(s); });
  const MSG = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Não existe conta com esse e-mail.',
    'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Use Entrar.', 'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.',
    'auth/invalid-email': 'E-mail inválido.', 'auth/popup-closed-by-user': 'Login cancelado.', 'auth/network-request-failed': 'Sem conexão.',
    'auth/unauthorized-domain': 'Este endereço do site ainda não foi autorizado no Firebase (Authentication > Configurações > Domínios autorizados).',
    'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.', 'auth/too-many-requests': 'Muitas tentativas. Espere um pouco.'
  };
  const fail = e => { error = MSG[e && e.code] || (e && e.message) || 'Algo deu errado.'; working = false; emit(); };

  function init() {
    if (!FIREBASE) return Promise.resolve(false);
    if (loading) return loading;
    loading = (async () => {
      for (const s of SDK) await load(s);
      const fb = window.firebase;
      if (!fb.apps.length) fb.initializeApp(FIREBASE);
      auth = fb.auth(); db = fb.firestore();
      auth.onAuthStateChanged(async u => {
        user = u; error = '';
        if (u) { try { await pull(); } catch (e) { error = 'Entrou, mas não consegui sincronizar: ' + (e.message || e); } }
        if (avisar) { const f = avisar; avisar = null; f({ user, error }); }
        emit();
      });
      return true;
    })().catch(e => { error = e.message; loading = null; if (avisar) { const f = avisar; avisar = null; f({ user: null, error, offline: true }); } emit(); return false; });
    return loading;
  }
  const ref = () => db.collection('users').doc(user.uid);
  async function pull() {
    if (!bridge) return;
    const snap = await ref().get();
    if (snap.exists) { try { bridge.merge(JSON.parse(snap.data().dados)); } catch (e) { /* dado antigo ou ilegível: o local vale */ } }
    await push();
  }
  async function push() {
    if (!user || !bridge) return;
    const dados = JSON.stringify(bridge.get());
    await ref().set({ dados, atualizado: Date.now() }, { merge: true }); // merge: o app da Ficha guarda o campo "ficha" no mesmo documento
    synced = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); emit();
  }
  const run = async f => { await init(); if (!auth) return; working = true; error = ''; emit(); try { await f(); working = false; emit(); } catch (e) { fail(e); } };

  /* resolve com {user, error, offline?}; depois de ms sem resposta, {timeout: true} */
  function ready(ms) {
    if (!FIREBASE) return Promise.resolve({ user: null, error: '', off: true });
    if (!primeira) primeira = new Promise(ok => { avisar = ok; init(); });
    return Promise.race([primeira, new Promise(ok => setTimeout(() => ok({ user, error: error || 'O serviço de contas demorou para responder.', timeout: true }), ms || 10000))]);
  }

  /* caixa de entrada entre amigos (mensagens, replays, pedidos de amizade) para quem está com o jogo fechado.
     caixas/{código}/itens: qualquer jogador com conta deposita; só o dono do código (donos/{código}.uid) lê e apaga.
     Precisa das regras de CONTA.md; sem elas as chamadas falham e o jogo usa só a entrega direta (os dois online). */
  let caixaOk = null, caixaOff = null;
  const caixa = {
    disponivel: () => !!(user && db) && caixaOk !== false,
    async registrar(cod) {
      if (!user || !db || !cod) return false;
      try {
        const d = db.collection('donos').doc(cod), s0 = await d.get();
        if (!s0.exists) await d.set({ uid: user.uid, criado: Date.now() });
        else if (s0.data().uid !== user.uid) { caixaOk = false; return false; }
        caixaOk = true; return true;
      } catch (e) { caixaOk = false; return false; }
    },
    async enviar(cod, item) {
      if (!user || !db || caixaOk === false) return false;
      try { await db.collection('caixas').doc(cod).collection('itens').add(Object.assign({}, item, { quando: Date.now() })); return true; }
      catch (e) { return false; }
    },
    ouvir(cod, fn) {
      if (caixaOff) { caixaOff(); caixaOff = null; }
      if (!user || !db || !cod) return;
      caixaOff = db.collection('caixas').doc(cod).collection('itens').onSnapshot(snap => {
        snap.docChanges().forEach(ch => { if (ch.type !== 'added') return; try { fn(ch.doc.data()); } catch (e) { /* item ruim */ } ch.doc.ref.delete().catch(() => {}); });
      }, () => { caixaOk = false; });
    },
    parar() { if (caixaOff) { caixaOff(); caixaOff = null; } }
  };

  window.Conta = {
    caixa,
    configured: () => !!FIREBASE, ready,
    user: () => user, error: () => error, working: () => working, synced: () => synced,
    label: () => user ? (user.displayName || user.email || 'Conta') : '',
    subscribe: f => subs.push(f),
    bind: b => { bridge = b; if (FIREBASE) ready(); },
    touch: () => { if (!user) return; clearTimeout(timer); timer = setTimeout(() => push().catch(() => { /* tenta no próximo ajuste */ }), 1500); },
    google: () => run(() => { const fb = window.firebase; return auth.signInWithPopup(new fb.auth.GoogleAuthProvider()); }),
    email: (mail, pass, create) => run(() => create ? auth.createUserWithEmailAndPassword(mail, pass) : auth.signInWithEmailAndPassword(mail, pass)),
    reset: mail => run(async () => { await auth.sendPasswordResetEmail(mail); error = 'Enviei um e-mail para redefinir a senha.'; }),
    sync: () => run(pull),
    out: () => run(() => auth.signOut())
  };
})();
