'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),w={console,MyGO:{Assets:{}},document:{readyState:'loading'},addEventListener(){},performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){}};w.window=w;
class Image{set src(v){queueMicrotask(()=>this.onload());}}
w.Image=Image;vm.createContext(w);
for(const name of ['equipment-data','magic-data','inventory','class-data','class-mastery','config','rng','growth-data','talents','growth','grid','pathfinding','combat','game','combat-vfx','battle'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),w,{filename:name});
const M=w.MyGO,F=M.CombatVfx;let count=0;
function test(name,run){run();count++;console.log('✓ '+name);}
const melee=classId=>({classId,side:'player',level:99,weapon:{type:'sword',id:'iron_sword'}});
const spell=id=>({classId:'archbishop',side:'player',level:99,weapon:M.Inventory.weapons[id]});
const calls=[],stack=[],ctx={globalAlpha:1};
for(const name of ['translate','scale','rotate','beginPath','closePath','moveTo','lineTo','arc','ellipse','stroke','fill','fillRect','strokeText','fillText'])ctx[name]=(...a)=>{assert(a.filter(v=>typeof v==='number').every(Number.isFinite),name);calls.push([name,...a]);};
ctx.save=()=>stack.push(ctx.globalAlpha);ctx.restore=()=>{ctx.globalAlpha=stack.pop();};
ctx.drawImage=(...a)=>{assert(a.slice(1).every(Number.isFinite));calls.push(['drawImage',...a]);};
for(const name of ['createLinearGradient','createRadialGradient'])ctx[name]=(...a)=>{assert(a.every(Number.isFinite));return {addColorStop(){}};};
(async()=>{
await F.load(true);
test('近战四阶按职业而非角色等级升级，全部近战武器一致，弓保持原时长',()=>{
  const jobs=['myrmidon','mercenary','swordmaster','star_swordsman'];const times=[1800,2100,2450,2850];
  for(const type of ['sword','axe','lance','gauntlet'])for(let i=0;i<jobs.length;i++){const u=melee(jobs[i]);u.weapon.type=type;assert.equal(F.profile(u).grade,i+1);assert.equal(F.durationOf(u),times[i]);}
  assert.equal(F.profile(melee('myrmidon')).grade,1,'Lv99 beginner remains visually beginner');
  assert.equal(F.durationOf({...melee('star_swordsman'),weapon:{type:'bow'}}),1800);
});
test('攻击魔法按固有等级E/D/C/B/A/S升级，强职业不抬高低阶魔法',()=>{
  for(const [id,grade,ms] of [['fire',1,1800],['bolganone',3,2350],['ragnarok',4,2750],['agneas_arrow',5,3200]]){
    assert.equal(F.profile(spell(id)).grade,grade);assert.equal(F.durationOf(spell(id)),ms);
  }
  for(const [rank,grade] of [['D',2],['S',6]])assert.equal(F.profile({weapon:{type:'tome',rank}}).grade,grade);
  assert.equal(F.profile({classId:'monk',weapon:M.Inventory.weapons.agneas_arrow}).grade,5);
  assert.equal(F.profile({classId:'spellblade_soul',weapon:{type:'sword',damageType:'magic',id:'levin_sword'}}).grade,4);
});
test('所有现有法术/职业获得有界正数时长，暴击增加时长，敌军职业和无元数据有合理回退',()=>{
  for(const s of M.Magic.items){const u={weapon:s};assert(F.durationOf(u)>=1800&&F.durationOf(u)<=3800);assert(F.durationOf(u,{crit:true})>F.durationOf(u));}
  for(const j of M.Classes.items)assert(Number.isFinite(F.profile(melee(j.id)).impactMs));
  assert.equal(F.profile({...melee('cavalier'),side:'enemy'}).grade,2);
  assert.equal(F.profile({level:30,weapon:{type:'axe'}}).grade,4);assert.equal(F.profile({}).grade,1);
  assert.equal(F.durationOf(spell('nosferatu')),2300);assert.equal(F.durationOf(spell('nosferatu'),{crit:true}),2500);
});
test('Class signatures use distinct geometry and no generic floor halos',()=>{
  const styles=new Set();
  for(const id of ['myrmidon','mercenary','swordmaster','assassin','star_swordsman','spellblade_soul','ghost_dancer','emperor']){
    const u=melee(id);styles.add(F.profile(u).style);calls.length=0;
    F.backdrop(ctx,u,{hit:true},.60,350,242,434,242);F.accents(ctx,u,{hit:true},.60,350,242,434,242);assert(calls.some(c=>c[0]==='drawImage'),id);
    assert(!calls.some(c=>c[0]==='ellipse'),'melee has blade paths, no floor ring');
  }assert.equal(styles.size,8);assert(!Object.keys(F.tracks).some(n=>n.startsWith('aura_')));
  assert.equal(F.profile({...melee('tyrant'),weapon:{type:'axe'}}).style,'blood_cleave');
  assert.equal(F.profile({...melee('saint_fighter'),weapon:{type:'gauntlet'}}).style,'sun_fist');
});
test('Every attack spell has its own explicit style, finite flight and impact, without universal rings',()=>{
  const fingerprints=new Set();
  for(const s of M.Magic.items.filter(s=>!s.support)){
    const u=spell(s.id),p=F.profile(u);assert(F.spellStyles[s.id],s.id);
    calls.length=0;
    for(const t of [.26,.35,.45,.48,.52,.57]){F.backdrop(ctx,u,{hit:true},t,142,242,434,242);F.accents(ctx,u,{hit:true},t,142,242,434,242);}
    for(const age of [0,100,250,450,650,850]){const t=.58+age/p.duration;F.backdrop(ctx,u,{hit:true},t,142,242,434,242);F.accents(ctx,u,{hit:true},t,142,242,434,242);}
    if(s.id!=='nosferatu'){assert(calls.length>0,s.id);assert(!Object.keys(F.tracks).some(n=>n.startsWith('aura_')));}
    const normalized=calls.map(c=>[c[0],...c.slice(2,6)]);fingerprints.add(JSON.stringify(normalized));
    calls.length=0;F.impact(ctx,u,{hit:true},'tome',434,178,p.impactMs+1);assert(!calls.length);
  }
  assert.equal(fingerprints.size,26,'all 26 attack spells have different actual drawing geometry');
  for(const ids of [['fire','bolganone','ragnarok','meteor'],['thunder','thoron','bolting'],['wind','cutting_gale','excalibur'],['miasma','mire','swarm','banshee','death','luna','dark_spikes','hades']])assert.equal(new Set(ids.map(id=>F.profile(spell(id)).style)).size,ids.length);
});
test('Native contact frames align exactly at 58% and missed spells have no target effects',()=>{
  for(const u of [melee('myrmidon'),melee('tyrant'),spell('meteor'),spell('bolganone'),spell('bolting')])for(const name of F.effectNames(u)){
    const spec=F.library.effects[name];assert.equal(F.sourceTime(name,u,.58),Math.ceil(spec.contact*spec.fps)/spec.fps);
  }
  for(const data of M.Magic.items.filter(s=>!s.support&&s.id!=='nosferatu'))for(const t of [.6,.7,.9]){
    calls.length=0;F.accents(ctx,spell(data.id),{hit:false},t,142,242,434,242);assert(!calls.some(c=>c[0]==='drawImage'),data.id+' miss has no target impact');
  }
});
test('Banshee uses a restrained native curse, flares on contact and leaves no ghost or miss effects',()=>{
  const u=spell('banshee'),hex=F.library.effects.banshee_hex,deps=F.effectNames(u);
  assert(deps.includes('banshee_hex')&&deps.includes('banshee_flames'));
  assert(!deps.includes('ghost')&&!deps.includes('curse'));assert(!F.library.effects.ghost);
  const contact=Math.floor(hex.contact*hex.fps)+1,rect=hex.frames[contact][1];
  const hasContact=()=>calls.some(c=>c[0]==='drawImage'&&c[2]===rect[1]&&c[3]===rect[2]&&c[4]===rect[3]&&c[5]===rect[4]);
  calls.length=0;F.accents(ctx,u,{hit:true},.56,142,242,434,242);assert(!hasContact(),'no premature flare');
  calls.length=0;F.accents(ctx,u,{hit:true},.58,142,242,434,242);assert(hasContact(),'authored white flare starts at the actual hit');
  for(const t of [.58,.65,.8,.95]){calls.length=0;F.accents(ctx,u,{hit:false},t,142,242,434,242);assert(!calls.some(c=>c[0]==='drawImage'));}
  calls.length=0;F.accents(ctx,u,{hit:true},.96,142,242,434,242);assert(!calls.length,'curse and embers end before the scene ends');
  assert.equal(F.durationOf(u),2350);
});

test('Caster class signatures differ even when casting the same low-rank spell',()=>{
  const prints=new Set();
  for(const classId of ['mage','warlock','spellblade_soul','black_skywing','archbishop']){
    calls.length=0;F.accents(ctx,{...spell('fire'),classId},{hit:true},.35,142,242,434,242);prints.add(JSON.stringify(calls));
  }assert.equal(prints.size,5);
});
test('未命中不画命中/暴击/余波，演出尾端没有残留，吸取不混用普通球/爆炸',()=>{
  for(const u of [melee('star_swordsman'),spell('agneas_arrow')]){
    for(const age of [0,100,400,850,1100]){calls.length=0;F.impact(ctx,u,{hit:false,crit:true},u.weapon.type,434,178,age);assert(!calls.length);}
    for(const t of [0,1,NaN,Infinity]){calls.length=0;F.preparation(ctx,u,{hit:true},t,142,242);F.accents(ctx,u,{hit:true},t,142,242,434,242);assert(!calls.length);}
  }
  calls.length=0;F.magic(ctx,spell('nosferatu'),.52,142,242,434,242);F.impact(ctx,spell('nosferatu'),{hit:true},'tome',434,178,180);assert(!calls.length);
});
test('BattleScene使用实际分级时长，命中始终58%，自然结束与跳过可完成',()=>{
  const P=M.BattleScene.prototype;
  for(const u of [melee('myrmidon'),melee('star_swordsman'),spell('fire'),spell('agneas_arrow'),spell('nosferatu')]){
    const b=Object.create(P);Object.assign(b,{_setupDom(){},_draw(){},_triggerImpact(){this.impacted=true;},_buildBackground(){}});
    b.play(u,{},{hit:true,crit:false});assert.equal(b.duration,F.durationOf(u));assert.equal(b.impactAt,b.duration*.58);b._frame(b.duration);assert(!b.running);assert(b.impacted);
    b.play(u,{},{hit:true,crit:false});b.skip();assert(!b.running);assert(b.impacted);
  }
});
test('分级演示只使用副本，匹配职业武器、伤害显示和吸取回复空间',()=>{
  vm.runInContext(fs.readFileSync(path.join(root,'src/ui.js'),'utf8'),w,{filename:'ui'});
  const g=new M.Game(),before=JSON.stringify(g.serialize()),ui=Object.create(M.UI.prototype);ui.game=g;
  let scene;ui.showCutin=(a,b,r)=>{scene={a,b,r};};
  ui.startTierVfxDemo('tyrant');assert.equal(scene.a.weapon.type,'axe');assert.equal(scene.r.damage,scene.r.finalDamage);
  ui.startTierVfxDemo('saint_fighter');assert.equal(scene.a.weapon.type,'gauntlet');
  ui.startTierVfxDemo('agneas_arrow');assert.equal(scene.a.weapon.rank,'A');
  ui.startTierVfxDemo('nosferatu');assert(scene.a.maxHp-scene.a.hp>=scene.r.healed);
  assert.equal(JSON.stringify(g.serialize()),before);
});
test('多次渲染不改变角色/存档/RNG或Math.random，画布状态平衡',()=>{
  const g=new M.Game(),u={...g.getUnit('tomori'),classId:'star_swordsman'},before=JSON.stringify(g.serialize()),unitBefore=JSON.stringify(u);
  vm.runInContext('Math.random=()=>{throw Error("render must be deterministic")}',w);
  for(let i=0;i<=60;i++){const t=i/60;F.preparation(ctx,u,{hit:true},t,350,242);F.accents(ctx,u,{hit:true},t,350,242,434,242);F.impact(ctx,u,{hit:true},'sword',434,178,(t-.58)*2850);}
  assert.equal(JSON.stringify(g.serialize()),before);assert.equal(JSON.stringify(u),unitBefore);assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,1);
});
console.log('VFX tiers: '+count+' cases passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
