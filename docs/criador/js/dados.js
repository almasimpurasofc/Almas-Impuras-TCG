/* Almas Impuras · Card Creator — dados do jogo e layout das cartas.
   As coordenadas são as do desenho original das molduras (molduras/molde.html), numa carta de 1500 × 2100.
   Tudo o que é automático (posição de nome, custo, números, caixa de texto) sai daqui. */
(function (root) {
  'use strict';
  const W = 1500, H = 2100;

  /* o que já existe no jogo (src/engine.js, src/icones.js): não inventar categorias */
  const TIPOS = { campeao: 'Campeão', criatura: 'Criatura', magia: 'Magia', equipamento: 'Equipamento' };
  const ELEMENTOS = ['Fogo', 'Água', 'Terra', 'Ar', 'Eletricidade', 'Luz', 'Trevas', 'Criação', 'Neutro'];
  const REGIOES = ['Valandur', 'Crimson', 'Panko', 'Fordoho', 'Artemísia', 'Garia', 'Kurogane'];
  /* velocidade das magias (engine: rapido, lento, foco, reacao) */
  const VELOCIDADES = ['Rápida', 'Lenta', 'Foco', 'Reação'];
  /* palavras-chave e termos das cartas (KW_NAMES e termos do jogo); n = leva número (Barreira 2, Esquiva 1) */
  const PALAVRAS = [
    { nome: 'Ataque Rápido', desc: 'Ao atacar, golpeia antes do bloqueador.' },
    { nome: 'Ataque Duplo', desc: 'Ao atacar, golpeia primeiro e depois outra vez junto com o bloqueador.' },
    { nome: 'Atropelar', desc: 'O dano que sobra depois de matar o bloqueador vai para a Alma.' },
    { nome: 'Barreira', n: true, desc: 'Vida extra temporária. Não soma: vale a maior.' },
    { nome: 'Desafiador', desc: 'Ao atacar, escolhe qual inimigo é obrigado a bloqueá-lo.' },
    { nome: 'Elusivo', desc: 'Só pode ser bloqueado por outra unidade Elusiva.' },
    { nome: 'Escudo de Feitiço', desc: 'Anula a primeira magia ou efeito do inimigo que o mirar.' },
    { nome: 'Esquiva', n: true, desc: 'Ao atacar, não recebe dano de unidades com poder igual ou menor.' },
    { nome: 'Fúria', desc: '+1/+1 enquanto ataca.' },
    { nome: 'Oculto', desc: 'Não pode ser alvo de magias durante o combate.' },
    { nome: 'Roubo de Vida', desc: 'O dano causado cura a sua Alma.' },
    { nome: 'Temporal', desc: 'Recupera toda a vida no início de cada rodada.' },
    { nome: 'Imune', desc: 'Não sofre o efeito indicado.' },
    { nome: 'Paralisado', desc: 'Não ataca nem bloqueia.' },
    { nome: 'Fugaz', desc: 'Some no fim da rodada.' },
    { nome: 'Consumível', desc: 'Equipamento usado uma vez.' },
    { nome: 'Munição', desc: 'Carta de munição.' },
    { nome: 'Rápida', desc: 'Magia rápida.' },
    { nome: 'Lenta', desc: 'Magia lenta.' },
    { nome: 'Foco', desc: 'Magia de foco.' },
    { nome: 'Reação', desc: 'Magia de reação.' }
  ];
  const SUBIR = 'Subir de Nível:';
  /* modelos de texto (Forja 1.2): frases prontas com os códigos de formatação */
  const MODELOS = [
    { nome: 'Ao me invocar', t: 'Ao me invocar, ' },
    { nome: 'Quando eu atacar', t: 'Quando eu atacar, ' },
    { nome: 'Quando eu bloquear', t: 'Quando eu bloquear, ' },
    { nome: 'Quando eu morrer', t: 'Quando eu morrer, ' },
    { nome: 'Início da rodada', t: 'No início da rodada, ' },
    { nome: 'Fim da rodada', t: 'No fim da rodada, ' },
    { nome: 'Causar dano', t: 'cause {2} de dano a uma unidade inimiga.' },
    { nome: 'Dano na Alma', t: 'cause {2} de dano à Alma inimiga.' },
    { nome: 'Curar', t: 'cure {2} de vida de um aliado.' },
    { nome: 'Comprar carta', t: 'compre {1} carta.' },
    { nome: 'Bônus na rodada', t: 'conceda +{1}/+{1} a um aliado nesta rodada.' },
    { nome: 'Conceder Barreira', t: 'conceda {bold}Barreira{1}{/bold} a um aliado.' },
    { nome: 'Conceder palavra-chave', t: 'conceda {bold}Atropelar{/bold} a um aliado nesta rodada.' },
    { nome: 'Paralisar', t: 'deixe uma unidade inimiga {bold}Paralisada{/bold} nesta rodada.' },
    { nome: 'Criar carta', t: 'crie uma cópia de {i}nome da carta{/i} no seu baralho.' },
    { nome: 'Recuperar mana', t: 'recupere {1} {mana}.' },
    { nome: 'Subir de nível', t: '{bold}Subir de Nível:{/bold} ' }
  ];

  /* cores dos elementos (as mesmas do molde) */
  const COR = {
    Fogo: '#d8461f', 'Água': '#1f63c4', Terra: '#5f852b', Ar: '#3aa39a', Eletricidade: '#1d9fd0',
    Luz: '#d2a536', Trevas: '#6c34ad', 'Criação': '#2e9c72', Neutro: '#76707e'
  };
  const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');

  /* janela da arte (retângulo com cantos chanfrados) */
  const ARTE = { x: 78, y: 120, w: W - 156, h: 1000, ch: 40 };
  /* parte da arte que fica livre: abaixo da faixa do nome (y 212) e acima da fita do elemento (y 1080). Rostos vão aqui. */
  const LIVRE = { y0: 214, y1: 1078 };

  /* estilos padrão de cada texto, copiados do molde */
  const OURO_CLARO = '#fbe9c0', CREME = '#fff4dc', BORDA = '#2a0406';
  const ESTILO = {
    nome: { fonte: 'Marcellus', tam: 84, min: 40, cor: OURO_CLARO, alinh: 'center', linha: 1, espac: 1.7, sombra: { x: 0, y: 3, blur: 0, cor: '#2a0608' }, brilho: true, umaLinha: true },
    custo: { fonte: 'Marcellus', tam: 112, cor: CREME, alinh: 'center', contorno: { cor: BORDA, larg: 10 }, umaLinha: true, numero: true },
    ataque: { fonte: 'Marcellus', tam: 112, cor: CREME, alinh: 'center', contorno: { cor: BORDA, larg: 10 }, umaLinha: true, numero: true },
    vida: { fonte: 'Marcellus', tam: 112, cor: CREME, alinh: 'center', contorno: { cor: BORDA, larg: 10 }, umaLinha: true, numero: true },
    elementoRot: { fonte: 'Marcellus', tam: 30, cor: '#f6dc9c', alinh: 'center', espac: 4, umaLinha: true, caixaAlta: true },
    regiaoRot: { fonte: 'Marcellus', tam: 30, cor: '#f6dc9c', alinh: 'center', espac: 4, umaLinha: true, caixaAlta: true },
    texto: { fonte: 'Montserrat', peso: 500, tam: 64, min: 38, cor: '#2b170b', alinh: 'center', linha: 1.22, vAlinh: 'center' },
    tipoRot: { fonte: 'Marcellus', tam: 54, cor: OURO_CLARO, alinh: 'center', espac: 6, umaLinha: true, caixaAlta: true },
    creditos: { fonte: 'Montserrat', tam: 24, cor: '#e8d4a8', alinh: 'center', opac: .75, umaLinha: true }
  };
  /* cores da caixa de texto (pergaminho) */
  const TINTA = { chave: '#7d1712', frase: '#5a3d22', autor: '#6e4b2a' };

  /* caixas (x, y, w, h) de cada campo; dependem da variante da moldura */
  function caixas(variante, semNumeros) {
    const magia = variante === 'magia' || variante === 'magiacampeao';
    const gy = 1080, ty = magia ? 2010 : 1930;
    return {
      arte: { ...ARTE },
      nome: { x: 330, y: 92, w: 840, h: 120 },
      custo: { x: 50, y: 90, w: 200, h: 120 },
      elementoRot: { x: W / 2 - 360, y: gy - 22, w: 260, h: 44 },
      regiaoRot: { x: W / 2 + 100, y: gy - 22, w: 260, h: 44 },
      texto: magia ? { x: 175, y: 1185, w: 1150, h: 720 } : { x: 175, y: 1185, w: 1150, h: 620 },
      tipoRot: { x: W / 2 - 300, y: ty - 36, w: 600, h: 72 },
      ataque: { x: 100, y: 1900, w: 200, h: 120 },
      vida: { x: W - 300, y: 1900, w: 200, h: 120 },
      creditos: magia ? { x: 300, y: 2062, w: 900, h: 30 } : { x: 300, y: 2034, w: 900, h: 32 },
      brasao: { x: W - 150 - 64, y: 150 - 64, w: 128, h: 128 }
    };
  }
  /* variante da moldura: campeão; magia (sem números, caixa maior); magiacampeao (magia de campeão: a mesma caixa, com o ouro e a coroa do campeão);
     normal (criatura, equipamento e magia com números) */
  function variante(dados, forma) {
    if (forma && forma.molduraManual) return forma.molduraManual.split(':')[1];
    if (dados.tipo === 'campeao') return 'campeao';
    if (dados.tipo === 'magia' && !mostraNumeros(dados, forma)) return dados.magiaCampeao ? 'magiacampeao' : 'magia';
    if (dados.tipo === 'magia' && dados.magiaCampeao) return 'campeao';
    return 'normal';
  }
  function elementoMoldura(dados, forma) { return forma && forma.molduraManual ? forma.molduraManual.split(':')[0] : (dados.elemento || 'Neutro'); }
  /* magias começam sem espada e escudo; qualquer tipo pode ligar/desligar */
  function mostraNumeros(dados, forma) {
    if (forma && typeof forma.numeros === 'boolean') return forma.numeros;
    return dados.tipo !== 'magia';
  }
  function classificacao(dados, forma) {
    if (forma && forma.classificacao) return forma.classificacao;
    const t = TIPOS[dados.tipo] || 'Criatura';
    return dados.tipo === 'magia' && dados.velocidade ? t + ' · ' + dados.velocidade : t;
  }

  root.AIDados = { LIVRE, W, H, TIPOS, ELEMENTOS, REGIOES, VELOCIDADES, PALAVRAS, SUBIR, MODELOS, COR, ARTE, ESTILO, TINTA, slug, caixas, variante, elementoMoldura, mostraNumeros, classificacao,
    CREDITOS: '© {ano} Almas Impuras · Yuri Andrade Silva' };
})(window);
