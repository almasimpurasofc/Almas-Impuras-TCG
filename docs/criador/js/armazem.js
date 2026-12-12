/* Almas Impuras · Card Creator — biblioteca local no IndexedDB.
   'cartas': projetos editáveis (JSON, com miniatura). 'imagens': artes na resolução original, como Blob.
   Sem IndexedDB (navegação privada em alguns navegadores), guarda só na memória e avisa. */
(function (root) {
  'use strict';
  const NOME = 'almas-impuras-criador', VERSAO = 1;
  let dbp = null, memoria = null;
  function abrir() {
    if (dbp) return dbp;
    dbp = new Promise((ok, falha) => {
      if (!root.indexedDB) { memoria = { cartas: new Map(), imagens: new Map() }; return ok(null); }
      const r = indexedDB.open(NOME, VERSAO);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('cartas')) db.createObjectStore('cartas', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('imagens')) db.createObjectStore('imagens', { keyPath: 'chave' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => { memoria = { cartas: new Map(), imagens: new Map() }; ok(null); };
    });
    return dbp;
  }
  async function op(loja, modo, fn) {
    const db = await abrir();
    if (!db) return fn(null, memoria[loja]);
    return new Promise((ok, falha) => {
      const tx = db.transaction(loja, modo), st = tx.objectStore(loja);
      let res;
      const r = fn(st);
      if (r && 'onsuccess' in r) r.onsuccess = () => { res = r.result; };
      tx.oncomplete = () => ok(res);
      tx.onerror = () => falha(tx.error);
      tx.onabort = () => falha(tx.error);
    });
  }
  const A = {
    get volatil() { return !!memoria; },
    async listar() {
      const db = await abrir();
      const todas = db ? await op('cartas', 'readonly', st => st.getAll()) : [...memoria.cartas.values()];
      return (todas || []).sort((a, b) => (b.atualizada || 0) - (a.atualizada || 0));
    },
    async obter(id) { const db = await abrir(); return db ? op('cartas', 'readonly', st => st.get(id)) : memoria.cartas.get(id); },
    async salvar(carta) { const db = await abrir(); const c = JSON.parse(JSON.stringify(carta)); if (!db) { memoria.cartas.set(c.id, c); return; } return op('cartas', 'readwrite', st => st.put(c)); },
    async apagar(id) { const db = await abrir(); if (!db) { memoria.cartas.delete(id); return; } return op('cartas', 'readwrite', st => st.delete(id)); },
    async salvarImagem(chave, blob) { const db = await abrir(); const v = { chave, blob, tipo: blob.type, tam: blob.size }; if (!db) { memoria.imagens.set(chave, v); return; } return op('imagens', 'readwrite', st => st.put(v)); },
    async obterImagem(chave) { const db = await abrir(); const v = db ? await op('imagens', 'readonly', st => st.get(chave)) : memoria.imagens.get(chave); return v ? v.blob : null; },
    async apagarImagem(chave) { const db = await abrir(); if (!db) { memoria.imagens.delete(chave); return; } return op('imagens', 'readwrite', st => st.delete(chave)); }
  };
  root.AIArmazem = A;
})(window);
