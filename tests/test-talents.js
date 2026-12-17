'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const w = {console, document:{readyState:'loading'}, addEventListener(){}};
w.window = w;
vm.createContext(w);
for (const name of ['equipment-data','magic-data','inventory','class-data','class-mastery','config','chapter-three',
  'chapter-four','chapter-five','chapter-six','chapter-seven','chapter-eight','chapter-nine','chapter-ten','rng',
  'growth-data','talents','growth','grid','pathfinding','combat','game','ui','entry','loadout-ui']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),w,{filename:name});
}
const M = w.MyGO, {Talents:T, Combat:C, Growth:G, Inventory:I, Magic:S} = M;
const plain = x => JSON.parse(JSON.stringify(x));
function game() {
  const g = new M.Game({stage:10,recruited:['nina','xueyue'],seed:1212});
  g.completeTenthIntro();
  return g;
}
function level(u,n) { while (u.level<n) G.award(u,G.required(u.level)-u.exp); return u; }
function equip(u,id) {
  const weapon = I.weapons[id];
  if (weapon.kind === 'spell') {
    if (!u.learnedSpells.includes(id)) u.learnedSpells.push(id);
    u.spellUses[id] = I.spellCap(u,weapon);
    u.mageTrained = true;
  } else {
    u.weaponTypes = [...new Set([...(u.weaponTypes||[]),weapon.type])];
    u.inventory = [I.make(id)];
  }
  u.equippedWeapon = id;
  I.sync(u);
  assert.equal(u.weapon.id,id);
}
function fixture(id,n,weapon='iron_sword',distance=1) {
  const g = game(), a = level(g.getUnit(id),n), b = g.living('enemy')[0];
  g.map = {cols:24,rows:24,tiles:Array.from({length:24},()=>Array(24).fill('plain'))};
  Object.defineProperty(g.map,'units',{get:()=>g.units,configurable:true});
  g.units.forEach((u,i)=>Object.assign(u,{x:i%24,y:18+Math.floor(i/24),acted:false}));
  Object.assign(a,{x:4,y:4,hp:200,maxHp:200,spd:20,str:20,dex:40,lck:0,status:{}});
  Object.assign(b,{x:4+distance,y:4,hp:200,maxHp:200,spd:20,str:20,dex:5,lck:0,def:10,res:10,status:{},tags:[]});
  equip(a,weapon); equip(b,'iron_sword');
  return {g,a,b};
}
function rolls(g,values) {
  let count=0;
  g.rng={int(){assert(count<values.length,'unexpected RNG draw');return values[count++];},serialize:()=>1212};
  return ()=>count;
}
const noCrit={int:(()=>{let n=0;return ()=>++n%3===0?100:1;})()};

{
  const g=game();
  for (const id of Object.keys(T.data)) {
    const u=level(g.getUnit(id),14);
    assert.equal(T.list(u).length,2);
    assert.equal(T.active(u),false);
    const unlock=G.award(u,G.required(14)-u.exp).levels[0];
    assert.equal(unlock.awakened.name,T.data[id].name);
    level(u,19);
    assert.equal(G.award(u,G.required(19)-u.exp).levels[0].awakened,null);
    level(u,24);
    const upgrade=G.award(u,G.required(24)-u.exp).levels[0];
    assert.equal(upgrade.awakened.name,T.data[id].name+'+');
    assert.equal(upgrade.awakened.slot,1);
    assert.equal(upgrade.awakened.upgraded,true);
    assert.equal(T.list(u).filter(t=>t.active).length,2);
    assert.equal(T.list({...u,side:'enemy'}).length,0);
  }
  const s=g.getUnit('soyo');
  const save=plain(g.serialize());
  save.units.find(u=>u.id==='nina').talentAttackCount=9;
  save.units.find(u=>u.id==='anon').talentSwapReady=true;
  const fresh=game();
  for(let n=0;n<2;n++){
    fresh.restore(save);
    for(const a of g.living('player')){
      const b=fresh.getUnit(a.id);
      assert.deepEqual(plain(G.pack(b)),plain(G.pack(a)));
      for(const k of M.GrowthData.keys)assert.equal(b[k],a[k],a.id+'/'+k);
    }
  }
  assert.equal(s.mag,s.growthBase.stats.mag+s.growthGains.mag+6);
  const nina=fresh.serialize().units.find(u=>u.id==='nina');
  assert.equal(nina.talentAttackCount,undefined);
}
{
  const {g,a,b}=fixture('tomori',25);
  a.spd=b.spd;
  const p=C.forecast(a,b,g.map), q=C.forecast(b,a,g.map);
  assert.equal(p.atkStat,a.str+3);
  assert.equal(p.attackSpeed-q.defenderAttackSpeed,5);
  assert(p.order.some(s=>s.attackerId===a.id&&s.kind==='followup'));
  assert.equal(q.counter.atkStat,a.str);
  assert.equal(T.hitBonus(a,{initiatorId:a.id},b),35);
  a.level=15;
  assert.equal(T.hitBonus(a,{initiatorId:a.id},b),20);
  assert.equal(C.speedOf(a,{initiatorId:a.id}),a.spd);
  assert.equal(T.hitBonus(a,{initiatorId:b.id},b),5);
}
{
  const {g,a,b}=fixture('anon',25,'iron_bow',2);
  equip(b,'iron_bow');
  Object.assign(a,{spd:28,dex:11});
  Object.assign(b,{spd:20,dex:18});
  // A bow with odd Might checks flooring ahead of the rest of the formula.
  a.weapon={...a.weapon,might:7};
  for (const [from,to] of [[a,b],[b,a]]) {
    const round=C.rollRound(from,to,g.map,noCrit);
    const shots=round.strikes.filter(s=>s.attackerId===a.id);
    assert(shots.some(s=>s.kind==='followup'));
    for(const s of shots){assert(s.confident);assert.equal(s.weaponPower,10);}
  }
  assert.equal(T.hitBonus(a,{},b),15);
  assert.equal(T.critBonus(a,{},b),10);
  a.level=15;
  assert.equal(T.weaponMight(a,b,{}),7);
  assert.equal(T.hitBonus(a,{},b),10);
  b.dex++;
  assert(!T.confident(a,b,{}));
  assert.equal(T.critBonus(a,{},b),0);
  b.dex--;
  equip(a,'iron_sword');
  assert.equal(T.hitBonus(a,{},b),10);
  assert.equal(T.critBonus(a,{},b),0);
}
{
  const {g,a,b}=fixture('rana',25);
  a.weapon={...a.weapon,weight:5}; b.weapon={...b.weapon,weight:5};
  a.str=18; b.str=18;
  for(const [lead,avoid,str] of [[4,0,0],[5,20,0],[7,20,0],[8,20,2]]){
    a.spd=b.spd+lead;
    const preview=C.forecast(b,a,g.map);
    assert.equal(preview.targetAvoid,C.avoidOf(a,g.map)+avoid);
    assert.equal(preview.counter.atkStat,a.str+str);
  }
  a.level=15;
  assert.equal(C.forecast(b,a,g.map).targetAvoid,C.avoidOf(a,g.map)+10);
  const p=C.forecast(b,a,g.map);
  assert.equal(p.counter.critAfterDodge,Math.min(100,p.counter.crit+10));
  const count=rolls(g,[100,100,100,1,1,100,1,1,100]);
  const round=g.rollCombat(b,a);
  assert.equal(count(),9);
  assert(!round.strikes[0].hit);
  assert.deepEqual(Array.from(round.strikes.filter(s=>s.attackerId===a.id),s=>s.haqiBonus),[10,10]);
  assert.equal(C.forecast(b,a,g.map).counter.haqiBonus,0);
  assert.equal(T.haqiBonus(a,{initiatorId:a.id,dodgedIds:new Set([a.id])},b),0);
}
for(const n of [15,25]){
  const {g,a,b}=fixture('soyo',n,'fire');
  const penalty=n===25?5:3, power=n===25?6:3;
  assert.equal(a.mag,a.growthBase.stats.mag+a.growthGains.mag+power);
  a.spd=70;b.cannotCounter=true;
  const r=C.rollRound(a,b,g.map,noCrit);
  assert(r.strikes.length>=2);
  assert(r.strikes.every(s=>s.hit&&s.defense===10));
  assert.equal(b.status.talentResDown,undefined);
  g.applyCombat(r);
  assert.equal(b.status.talentResDown,penalty);
  assert.equal(C.defenseOf(b,g.map,true),10-penalty);
  assert.equal(C.defenseOf(b,g.map,false),10-penalty);
  g.beginNextPlayerPhase();
  assert.equal(b.status.talentResDown,undefined);
}
{
  const {g,a,b}=fixture('taki',25,'iron_axe');
  assert.equal(T.hitBonus(a,{},b),20);
  assert.equal(C.defenseOf(a,g.map,false),a.def+4);
  assert.equal(C.defenseOf(a,g.map,true),a.res+4);
  assert.equal(C.preview(a,b,g.map).atkStat,a.str+5);
  a.level=15;
  assert.equal(T.hitBonus(a,{},b),15);
  assert.equal(C.defenseOf(a,g.map,false),a.def+3);
  assert.equal(C.defenseOf(a,g.map,true),a.res);
  a.level=25;
  equip(a,'iron_sword');
  assert.equal(T.hitBonus(a,{},b),5);
  assert.equal(C.preview(a,b,g.map).atkStat,a.str);
  assert.equal(C.defenseOf(a,g.map,false),a.def);
}
for(const [n,reverse] of [[15,false],[25,true]]){
  const {g,a,b}=fixture('xueyue',n);
  g.phase=reverse?'enemy':'player';
  const penalty=n===25?10:6;
  assert.equal(T.hitBonus(a,{},b),n===25?15:5);
  const r=C.rollRound(reverse?b:a,reverse?a:b,g.map,noCrit);
  assert.equal(b.status.frostSpeedDown,undefined);
  g.applyCombat(r);
  assert.equal(C.speedOf(b),20-penalty);
  assert.equal(b.status.frostSpeedDown,2);
  assert.equal(T.afterDamage(a,b,0,true,g.phase),0);
  assert.equal(T.afterDamage(a,b,2,true,g.phase,'axe'),0);
  T.afterDamage(a,b,1,true,g.phase);
  if(reverse)g.expireStatuses('enemy');
  assert.equal(b.status.frostSpeedDown,2);
  g.expireStatuses('enemy');assert.equal(b.status.frostSpeedDown,1);
  g.expireStatuses('enemy');assert.equal(C.speedOf(b),20);
}
{
  const g=game(), save=plain(g.serialize()), e=g.living('enemy')[0];
  const stored=save.units.find(u=>u.id===e.id);
  stored.status={talentResDown:2,frostSpeedDown:2,frostFresh:1};
  const h=game();
  h.restore(save);
  const u=h.getUnit(e.id);
  assert.equal(T.magicPenalty(u),5);
  assert.equal(T.frostPenalty(u),6);
  const modern=plain(h.serialize());
  modern.units.find(u=>u.id===e.id).status.frostStrength=10;
  modern.units.find(u=>u.id===e.id).status.talentResDown=3;
  h.restore(modern);
  assert.equal(T.frostPenalty(h.getUnit(e.id)),10);
  assert.equal(T.magicPenalty(h.getUnit(e.id)),3);
}
for(const [n,crit,reverse,expected] of [[15,true,false,7],[25,false,false,7],[25,true,true,14]]){
  const {g,a,b}=fixture('nina',n,'iron_gauntlets');
  Object.assign(a,{maxHp:40,hp:10,spd:20,str:80,lck:100});
  Object.assign(b,{hp:1,maxHp:20,str:0});
  if(reverse)g.phase='enemy';
  assert.equal(T.critBonus(a,{},b),n===25?7:5);
  assert.equal(T.killHealing(a,b,true,39),1);
  const r=C.rollRound(reverse?b:a,reverse?a:b,g.map,crit?{int:()=>1}:noCrit);
  const kill=r.strikes.find(s=>s.attackerId===a.id);
  assert.equal(kill.crit,crit);
  assert.equal(kill.talentHealed,expected);
  assert.equal(a.hp,10);
  const lockedHp=reverse?r.defenderHpAfter:r.attackerHpAfter;
  g.applyCombat(r);
  assert(b.dead);
  assert.equal(a.hp,lockedHp);
  assert.equal(a.hp,kill.attackerHpAfterStrike);
  assert.throws(()=>g.applyCombat(r),/已结算/);
}
for (const [n,extraRange,extraHeal] of [[14,0,0],[15,1,10],[25,2,20]]){
  const {g,a}=fixture('nijika',n,'nosferatu');
  const target=g.getUnit('tomori'), s=S.get('heal');
  M.Classes.apply(a,'priest');
  Object.assign(target,{x:a.x+1+extraRange,y:a.y,hp:1,maxHp:100});
  assert.equal(S.rangeOf(s,a)[1],1+extraRange);
  assert.equal(S.rangeOf(S.get('ward'),a)[1],1);
  assert.equal(T.rangeBonus(a,S.get('fortify')),extraRange);
  assert.equal(S.healAmount(s,a),s.might+Math.floor(a.mag/3)+extraHeal);
  const healed=g.castSupport(a,'heal',target);
  assert.equal(healed.changes[0].amount,S.healAmount(s,a));
  assert.equal(healed.changes.length,1);
}
for (const [n,chance,crit] of [[15,25,5],[25,33,7]]){
  for (const first of [chance,chance+1]){
    const {g,a,b}=fixture('subaru',n,'miasma');
    a.spd=60;b.cannotCounter=true;a.spellUses.miasma=1;
    assert.equal(T.critBonus(a,{},b),crit);
    const draw=rolls(g,first===chance?[1,1,100,first,1,1,100,chance+1]:[1,1,100,first]);
    assert(C.forecast(a,b,g.map).order[1].resourceConditional);
    const r=g.rollCombat(a,b);
    assert.equal(r.strikes.length,first===chance?2:1);
    assert.equal(r.strikes[0].resourcePreserved,first===chance);
    assert.equal(a.spellUses.miasma,1);
    g.applyCombat(r);
    assert.equal(draw(),r.strikes.length*4);
    assert.equal(a.spellUses.miasma,0);
  }
  for(const roll of [33,34]){
    const {g,a}=fixture('subaru',n,'miasma');a.hp=1;
    a.inventory=[I.make('vulnerary')];a.inventory[0].uses=1;
    const draw=rolls(g,n===25?[roll]:[]);
    const used=g.useMedicine(a,0), preserved=n===25&&roll===33;
    assert.equal(used.resourcePreserved,preserved);
    assert.equal(a.inventory.length,preserved?1:0);
    assert.equal(draw(),n===25?1:0);
  }
  const {g,a}=fixture('subaru',n,'miasma');
  const target=g.getUnit('tomori');Object.assign(target,{x:a.x+1,y:a.y,hp:1});
  rolls(g,[chance]);a.spellUses.heal=1;
  assert(g.castSupport(a,'heal',target).resourcePreserved);
  assert.equal(a.spellUses.heal,1);
}
{
  const {g,a,b}=fixture('subaru',25,'miasma');
  a.spellUses.miasma=1;
  // Bypass the hit roll without bypassing the actual resource checks.
  const draw=rolls(g,[100,100,100,100,100,100,33]);
  a.spd=5;b.spd=5;a.str=30;
  const r=g.rollCombat(b,a);
  const counter=r.strikes.find(s=>s.kind==='counter');
  assert(counter&&!counter.hit&&counter.resourcePreserved);
  g.applyCombat(r);
  assert.equal(a.spellUses.miasma,1);
  assert.equal(draw(),7);
  a.spellUses.miasma=0;
  assert(!C.forecast(b,a,g.map).canCounter);
}
(async()=>{
  const g=game(),u=level(g.getUnit('tomori'),24),r=G.award(u,G.required(24)-u.exp);
  const ui=Object.create(M.UI.prototype);let html='';
  Object.assign(ui,{game:g,renderer:{floatText(){}},updateAll(){},openOverlay(s){html=s;}});
  const pending=ui.showGrowthResults([r]);
  assert(html.includes('个人天赋强化 · 勇气赞歌+'));
  ui.confirmHandler();await pending;
  console.log('Personal talents: all nine characters, upgrade UI, combat, resources, statuses and save migration passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
