const E=require('./src/engine.js');
const N=3000; E.RULES.alma=+process.argv[2]||20; const rounds=[]; const w={first:0,second:0,draw:0}; let unspent=0,turns=0,deckout=0;
for(let g=0;g<N;g++){
 const s=E.createGame({names:['A','B'],decks:[E.DEFAULT_DECK,E.DEFAULT_DECK],seed:g*31+5}); const first=s.attackToken; let n=0,last=0;
 while(s.phase!=='over'&&n++<5000){
  const p=E.whoActs(s),me=s.players[p],op=s.players[1-p]; let a;
  if(s.prompt) a={type:'answer',choice:s.prompt.type==='ava'?'municao':'yes'};
  else if(s.phase==='mulligan') a={type:'mulligan',uids:me.hand.filter(c=>E.CARDS[c.id].cost>3).map(c=>c.uid)};
  else if(E.context(s)==='block'){
    const free=me.board.slice(),blocks={}; let incoming=s.combat.lanes.reduce((t,l)=>t+E.power(E.findUnit(s,l.a)||{id:'ava',powerMod:0,tempPower:0}),0);
    s.combat.lanes.forEach((l,i)=>{const x=E.findUnit(s,l.a); if(!x)return; const ap=E.power(x); if(!ap)return;
      let c=free.filter(b=>E.health(b)+b.barrier>ap); if(!c.length) c=free.filter(b=>E.power(b)>=E.health(x)+x.barrier);
      if(!c.length&&incoming>=me.alma) c=free.slice(); if(c.length){const b=c[0];blocks[i]=b.uid;free.splice(free.indexOf(b),1);incoming-=ap;}});
    a={type:'block',blocks};
  } else {
    const plays=me.hand.map(c=>({c,k:E.canPlay(s,p,c.uid)})).filter(x=>x.k.ok).map(x=>{
      const id=x.c.id; let t;
      if(x.k.targets){ if(id==='pocao'){t=me.alma<19?'alma':null;} else { const foes=op.board.filter(u=>id!=='mun_fogo'||E.health(u)+u.barrier<=2||true).sort((a,b)=>E.power(b)-E.power(a)); const f=foes.find(u=>id==='mun_fogo'?E.health(u)+u.barrier<=2:E.power(u)>0); t=f?f.uid:null; } if(t===null) return null; }
      return {...x,t};}).filter(Boolean).sort((a,b)=>E.costOf(b.c)-E.costOf(a.c));
    if(plays.length) a={type:'play',card:plays[0].c.uid,target:plays[0].t};
    else if(E.canAttack(s,p)){ const u=me.board.filter(x=>E.power(x)>0&&!x.lock&&(!op.board.length||E.health(x)+x.barrier>1||E.power(x)>=2)).map(x=>x.uid); a=u.length?{type:'attack',units:u}:{type:'ok'}; }
    else a={type:'ok'};
  }
  a.player=p; const r0=s.round,m=s.players.map(q=>q.mana);
  if(!E.apply(s,a).ok) throw new Error(JSON.stringify(a));
  if(s.round>r0&&r0>0){turns+=2;}
 }
 rounds.push(s.round); if(s.winner==='draw')w.draw++; else if(s.winner===first)w.first++; else w.second++;
 if(s.players.every(q=>q.alma>0)) deckout++;
}
rounds.sort((a,b)=>a-b); const q=f=>rounds[Math.floor(f*(N-1))];
console.log({p10:q(.1),mediana:q(.5),p90:q(.9),max:q(1),vitorias:w,porBaralhoVazio:deckout});
