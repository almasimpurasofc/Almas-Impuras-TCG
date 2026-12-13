/* Almas Impuras · Card Creator — conta e nuvem (as mesmas contas do jogo, Firebase).
   Cada carta vai para users/{uid}/forja/{id} (o projeto em JSON) e cada arte para users/{uid}/forjaArtes/{chave}, em pedaços
   (users/{uid}/forjaArtes/{chave}/p/{n}) porque o Firestore limita cada documento a 1 MB. Exclusões ficam em users/{uid}/forjaMeta/apagadas.
   Precisa das regras do CONTA.md (subcoleções de users/{uid}); sem elas, avisa e as cartas continuam só no navegador. */
(function (root) {
  'use strict';
  const FIREBASE = {
    apiKey: 'AIzaSyCKht6BOd4_2-wPxrM_8B6TKlmegUdwxWY',
    authDomain: 'almas-impuras-tcg.firebaseapp.com',
    projectId: 'almas-impuras-tcg',
    storageBucket: 'almas-impuras-tcg.firebasestorage.app',
    messagingSenderId: '292042788776',
    appId: '1:292042788776:web:bba4de96045e3e20db579d'
  };
  const V = '10.12.2', SDK = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/${V}/firebase-${n}-compat.js`);
  const PEDACO = 700000;
  let auth = null, db = null, user = null, carregando = null, armazem = null, aoMudar = () => {};
  const E = { estado: 'fora', erro: '', quando: '', trabalhando: false, semRegras: false };
  const MSG = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Não existe conta com esse e-mail.',
    'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Use Entrar.', 'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.',
    'auth/invalid-email': 'E-mail inválido.', 'auth/popup-closed-by-user': 'Login cancelado.', 'auth/network-request-failed': 'Sem conexão.',
    'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.', 'auth/too-many-requests': 'Muitas tentativas. Espere um pouco.',
    'auth/unauthorized-domain': 'Este endereço ainda não foi autorizado no Firebase.', 'permission-denied': 'A nuvem da Forja ainda não foi liberada no Firebase (regras do CONTA.md). Suas cartas continuam salvas neste navegador.'
  };
  const msg = e => MSG[e && e.code] || (e && e.message) || 'Algo deu errado.';
  const avisa = () => { try { aoMudar(E); } catch (e) { /* tela */ } };
  const carrega = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Sem conexão com o serviço de contas.')); document.head.appendChild(s); });

  function iniciar() {
    if (carregando) return carregando;
    carregando = (async () => {
      for (const s of SDK) await carrega(s);
      const fb = root.firebase;
      if (!fb.apps.length) fb.initializeApp(FIREBASE);
      auth = fb.auth(); db = fb.firestore();
      auth.onAuthStateChanged(u => {
        user = u; E.erro = ''; E.estado = u ? 'dentro' : 'fora';
        avisa();
        if (u) sincronizar().catch(() => {});
      });
      return true;
    })().catch(e => { E.erro = e.message; carregando = null; avisa(); return false; });
    return carregando;
  }
  const raiz = () => db.collection('users').doc(user.uid);
  const blobUrl = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  function chavesDa(c) {
    const ks = new Set();
    for (const f of Object.values(c.formas || {})) { if (!f) continue; if (f.arte && f.arte.chave) ks.add(f.arte.chave); (f.camadas || []).forEach(l => l.chave && ks.add(l.chave)); }
    return [...ks];
  }
  async function sobeArte(chave) {
    const meta = raiz().collection('forjaArtes').doc(chave);
    if ((await meta.get()).exists) return;
    const b = await armazem.obterImagem(chave);
    if (!b) return;
    const url = await blobUrl(b), n = Math.ceil(url.length / PEDACO);
    for (let i = 0; i < n; i++) await meta.collection('p').doc(String(i)).set({ d: url.slice(i * PEDACO, (i + 1) * PEDACO) });
    await meta.set({ partes: n, tipo: b.type, tam: b.size, quando: Date.now() });
  }
  async function baixaArte(chave) {
    if (await armazem.obterImagem(chave)) return;
    const meta = await raiz().collection('forjaArtes').doc(chave).get();
    if (!meta.exists) return;
    const n = meta.data().partes || 0; let url = '';
    for (let i = 0; i < n; i++) { const p = await raiz().collection('forjaArtes').doc(chave).collection('p').doc(String(i)).get(); url += p.exists ? p.data().d : ''; }
    if (!url) return;
    await armazem.salvarImagem(chave, await (await fetch(url)).blob());
  }
  async function sobeCarta(c) {
    for (const k of chavesDa(c)) await sobeArte(k);
    await raiz().collection('forja').doc(c.id).set({ json: JSON.stringify(c), atualizada: c.atualizada || Date.now() });
  }
  const apagadasLocais = () => { try { return JSON.parse(localStorage.getItem('forja:apagadas') || '{}'); } catch (e) { return {}; } };

  /* junta as duas bibliotecas: por carta vence a alteração mais nova; exclusões valem nos dois lados */
  async function sincronizar() {
    if (!user || !armazem || E.trabalhando) return;
    E.trabalhando = true; E.erro = ''; avisa();
    try {
      const metaAp = raiz().collection('forjaMeta').doc('apagadas');
      const remAp = ((await metaAp.get()).data() || {}).ids || {};
      const locAp = apagadasLocais();
      const todasAp = Object.assign({}, remAp, locAp);
      if (Object.keys(locAp).some(k => !remAp[k])) await metaAp.set({ ids: todasAp });
      const remotas = {};
      (await raiz().collection('forja').get()).forEach(d => { remotas[d.id] = d.data(); });
      for (const id of Object.keys(todasAp)) { if (remotas[id]) { await raiz().collection('forja').doc(id).delete(); delete remotas[id]; } if (await armazem.obter(id)) await armazem.apagar(id); }
      const locais = await armazem.listar();
      for (const c of locais) { const r = remotas[c.id]; if (!r || (c.atualizada || 0) > (r.atualizada || 0)) await sobeCarta(c); }
      let novas = 0;
      for (const [id, r] of Object.entries(remotas)) {
        const l = locais.find(x => x.id === id);
        if (l && (l.atualizada || 0) >= (r.atualizada || 0)) continue;
        let c; try { c = JSON.parse(r.json); } catch (e) { continue; }
        for (const k of chavesDa(c)) await baixaArte(k);
        await armazem.salvar(c); novas++;
      }
      E.quando = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      E.semRegras = false;
      E.trabalhando = false; avisa();
      return novas;
    } catch (e) {
      E.trabalhando = false; E.erro = msg(e); if (e && e.code === 'permission-denied') E.semRegras = true; avisa();
      throw e;
    }
  }
  let tSalvar = null;
  const fila = new Map();
  root.AINuvem = {
    E,
    configurar(o) { armazem = o.armazem; aoMudar = o.aoMudar || aoMudar; if (localStorage.getItem('forja:conta') === '1') iniciar(); },
    iniciar, sincronizar,
    usuario: () => user,
    nome: () => user ? (user.displayName || user.email || 'Conta') : '',
    async google() { await iniciar(); if (!auth) return; try { localStorage.setItem('forja:conta', '1'); await auth.signInWithPopup(new root.firebase.auth.GoogleAuthProvider()); } catch (e) { E.erro = msg(e); avisa(); } },
    async email(mail, senha, criar) { await iniciar(); if (!auth) return; try { localStorage.setItem('forja:conta', '1'); await (criar ? auth.createUserWithEmailAndPassword(mail, senha) : auth.signInWithEmailAndPassword(mail, senha)); } catch (e) { E.erro = msg(e); avisa(); } },
    async sair() { if (auth) await auth.signOut(); localStorage.removeItem('forja:conta'); },
    /* depois de salvar no navegador: sobe a carta (agrupado em 2 s) */
    salvar(c) {
      if (!user) return;
      fila.set(c.id, JSON.parse(JSON.stringify(c)));
      clearTimeout(tSalvar);
      tSalvar = setTimeout(async () => {
        const cs = [...fila.values()]; fila.clear();
        try { for (const x of cs) await sobeCarta(x); E.quando = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); E.erro = ''; E.semRegras = false; }
        catch (e) { E.erro = msg(e); if (e && e.code === 'permission-denied') E.semRegras = true; }
        avisa();
      }, 2000);
    },
    apagar(id) {
      const ap = apagadasLocais(); ap[id] = Date.now(); localStorage.setItem('forja:apagadas', JSON.stringify(ap));
      if (user) sincronizar().catch(() => {});
    }
  };
})(window);
