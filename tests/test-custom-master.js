'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const w={console,document:{readyState:'loading'},addEventListener(){}};w.window=w;vm.createContext(w);
for(const name of ['equipment-data','magic-data','inventory','class-data','class-mastery','config','chapter-three','chapter-four','chapter-five','chapter-six','chapter-seven','chapter-eight','chapter-nine','chapter-ten','chapter-palace','chapter-royal-garden','chapter-school','rng','growth-data','talents','growth','grid','pathfinding','combat','game','training','ui','entry','loadout-ui','mastery-ui','tactical-ui'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),w,{filename:name});
const M=w.MyGO,D=M.Classes,C=M.Combat,I=M.Inventory,A=M.Mastery,plain=x=>JSON.parse(JSON.stringify(x));let count=0;
const hit={int:()=>50},miss={int:()=>100};
function test(name,run){run();count++;console.log('✓ '+name);}
function level(u,n=30){while(u.level<n)M.Growth.award(u,M.Growth.required(u.level));}
function setup(id='star_swordsman',member='tomori'){
  const g=new M.Game();g._testPositions=new Map(g.units.map(p=>[p.id,{x:p.x,y:p.y}]));const u=g.getUnit(member),e=g.getUnit('shadow_axe');level(u);D.apply(u,id);
  g.map={cols:20,rows:20,tiles:Array.from({length:20},()=>Array(20).fill('plain'))};Object.defineProperty(g.map,'units',{configurable:true,get:()=>g.units});
  g.units.forEach((p,n)=>Object.assign(p,{x:n%20,y:12}));
  Object.assign(u,{x:5,y:5,hp:100,maxHp:100,str:20,mag:20,dex:20,spd:20,lck:0,def:20,res:20});
  Object.assign(e,{x:6,y:5,hp:300,maxHp:300,str:20,mag:20,dex:20,spd:20,lck:0,def:20,res:20,tags:[],boss:false});
  return {g,u,e};
}
function savedGame(g){const s=g.serialize();if(g._testPositions)for(const p of s.units)Object.assign(p,g._testPositions.get(p.id));return s;}
function weapon(u,id){u.inventory=[I.make(id)];u.equippedWeapon=id;I.sync(u);}
function enemyWeapon(e,id){e.inventory=[I.make(id)];e.equippedWeapon=id;e.weaponTypes=[I.weapons[id].type];I.sync(e);}
function spell(u,id){if(!u.learnedSpells.includes(id))u.learnedSpells.push(id);u.spellUses[id]=I.spellCap(u,M.Magic.get(id));u._spellCaps[id]=u.spellUses[id];u.equippedWeapon=id;I.sync(u);}

test('十职业名单、武器、魔法、飞行与全部80项成长率逐项一致',()=>{
  const expected={
    star_swordsman:['sword',false,false,[20,10,0,15,15,5,5,0]],spellblade_soul:['sword',false,false,[15,10,10,15,15,5,0,10]],
    saint_fighter:['axe,gauntlet',false,false,[20,15,0,10,10,5,5,5]],radiant_ranger:['bow',false,false,[15,5,0,10,20,5,0,0]],
    ghost_dancer:['sword,bow',false,false,[10,5,5,15,25,0,0,5]],holy_skywing:['sword,lance,bow',false,true,[20,10,5,10,15,10,0,10]],
    black_skywing:['',true,true,[15,0,15,15,10,5,0,10]],archbishop:['',true,false,[15,0,25,5,10,5,0,10]],
    tyrant:['axe',false,false,[25,25,0,5,5,0,10,-5]],emperor:['sword,lance,axe',false,false,[35,20,0,5,-10,0,30,0]]
  };
  assert.equal(D.items.length,32);assert.equal(D.query('master').length,10);
  for(const [id,[types,magic,flying,rates]] of Object.entries(expected)){
    const {u}=setup(id);assert.equal(u.weaponTypes.join(','),types,id);assert.equal(I.magicAllowed(u),magic,id);assert.equal(u.tags.includes('flying'),flying,id);
    assert.equal(M.GrowthData.keys.map(k=>M.GrowthData.classes[id][k]).join(','),rates.join(','),id);assert.equal(D.get(id).gender,null);assert(D.get(id).skill);
    if(!types)for(const w of ['iron_sword','iron_lance','iron_axe','iron_bow','iron_gauntlets'])assert(!I.canEquip(u,I.item(w)));
  }
});
test('七种最高级使用同一转职证，三种特殊职业暂不开放首次转职',()=>{
  for(const job of D.query('master')){
    const g=new M.Game(),u=g.getUnit('tomori');level(u);g.convoy.push(I.make('master_seal'));const before=JSON.stringify(savedGame(g));
    if(['tyrant','ghost_dancer','spellblade_soul'].includes(job.id)){assert.equal(job.seal,null);assert.throws(()=>g.reclassUnit(u,job.id),/暂未开放/);assert.equal(JSON.stringify(savedGame(g)),before);}
    else {assert.equal(job.seal,'master_seal');g.reclassUnit(u,job.id);assert.equal(u.classId,job.id);assert(!g.convoy.some(i=>i.id==='master_seal'));}
  }
  const g=new M.Game(),u=g.getUnit('tomori');level(u,29);u.level=29;g.convoy.push(I.make('master_seal'));assert.match(g.reclassReason(u,'star_swordsman'),/Lv.30/);
});
test('职业修正只影响后续成长，转职不直接加属性或恢复HP，固有技能不占专精栏',()=>{
  const g=new M.Game(),u=g.getUnit('tomori');level(u);u.hp=9;const stats=M.GrowthData.keys.map(k=>u[k]),slots=u.masteryEquipped.join(',');
  D.apply(u,'emperor');assert.equal(M.GrowthData.keys.map(k=>u[k]).join(','),stats.join(','));assert.equal(u.hp,9);assert.equal(u.masteryEquipped.join(','),slots);
  assert.equal(M.Growth.rates(u).maxHp,M.Growth.personalRates(u).maxHp+35);assert.equal(A.get('emperor').required,200);assert.equal(A.get('emperor').rewards.length,0);
});
test('Starflash grants sword hit +15 and crit +10, never avoid',()=>{
  const {g,u,e}=setup();weapon(u,'iron_sword');const ctx={initiatorId:u.id},hit=C.hitOf(u,ctx,e),avoid=C.avoidOf(u,g.map,ctx,e),crit=C.critRateOf(u,ctx,e);
  u.classId='myrmidon';assert.equal(hit-C.hitOf(u,ctx,e),15);assert.equal(crit-C.critRateOf(u,ctx,e),10);assert.equal(avoid,C.avoidOf(u,g.map,ctx,e));
  u.classId='star_swordsman';u.weapon={...u.weapon,type:'bow'};for(const key of ['hit','crit','avoid'])assert.equal(D.bonus(u,key,ctx,e),0);
});

test('魔剑选择含地形装备和状态的较低双防，力量/魔力仍由剑自身决定',()=>{
  const {g,u,e}=setup('spellblade_soul');weapon(u,'iron_sword');e.def=40;e.res=5;assert.equal(C.preview(u,e,g.map).defense,5);assert.equal(C.preview(u,e,g.map).atkStat,C.strOf(u,g.map,{initiatorId:u.id}));
  e.def=2;e.res=30;g.map.tiles[e.y][e.x]='forest';e.gear.def=3;const expected=Math.min(C.defenseOf(e,g.map,false),C.defenseOf(e,g.map,true));assert.equal(C.preview(u,e,g.map).defense,expected);
  weapon(u,'levin_sword');assert.equal(C.preview(u,e,g.map).atkStat,u.mag);assert.equal(C.preview(u,e,g.map).defense,expected);
});
test('Saint fist is passive gauntlet avoid +10; obsolete no-counter never activates or blocks retaliation',()=>{
  const {g,u,e}=setup('saint_fighter');weapon(u,'iron_gauntlets');const avoid=C.avoidOf(u,g.map,{},e),hp=u.hp;
  u.classId='brawler';assert.equal(avoid-C.avoidOf(u,g.map,{},e),10);u.classId='saint_fighter';
  assert.throws(()=>g.activateClassSkill(u),/没有/);assert.equal(u.hp,hp);
  u.status.classNoCounter=1;assert(g.previewCombat(u,e).canCounter,'old status cannot suppress counter');
  weapon(u,'iron_axe');assert.equal(D.bonus(u,'avoid',{},e),0);
});

test('Radiant ranger bows gain max range +1 and hit +20, without modifying shared weapons or old avoid',()=>{
  const {g,u,e}=setup('radiant_ranger');weapon(u,'iron_bow');assert.equal(u.weapon.range.join(','),'2,3');assert.equal(I.weapons.iron_bow.range.join(','),'2,2');
  assert.equal(D.bonus(u,'hit',{},e),20);u.status.classRangerAvoid=1;assert.equal(D.bonus(u,'avoid',{initiatorId:e.id},e),0);
  e.x=8;assert(g.canAttack(u,e));e.x=9;assert(!g.canAttack(u,e));
  const mini=I.withAttackWeapon(u,'mini_bow');assert.equal(mini.weapon.range.join(','),'1,3');
  const long=I.withAttackWeapon(u,'longbow');assert.equal(long.weapon.range.join(','),'2,4');
  assert.equal(A.rangeOf(u).join(','),'2,3');assert.equal(D.rangeOf(u,[2,3]).join(','),'2,4');
  assert(!I.canEquip(u,I.item('iron_sword')));D.apply(u,'archer');assert.equal(u.weapon.range.join(','),'2,2');assert.equal(D.bonus(u,'hit',{},e),0);
});

test('御风按有效速度差至少7判断，速度增减益与装备计入，非7差无加成',()=>{
  const {g,u,e}=setup('holy_skywing');weapon(u,'iron_lance');u.spd=e.spd+6;assert.equal(D.bonus(u,'hit',{},e),0);u.spd++;assert.equal(D.bonus(u,'hit',{},e),20);assert.equal(D.bonus(u,'avoid',{},e),10);
  u.status.spdDown=1;assert.equal(D.bonus(u,'hit',{},e),0);u.gear.spd=5;assert.equal(D.bonus(u,'hit',{},e),20);assert.equal(D.bonus(u,'hit'),0);
  assert(Number.isFinite(M.Grid.movementCost({cols:1,rows:1,tiles:[['water']]},u,0,0)));
});
test('Black skywing allows black/dark x3, archbishop black/white with white x2, sword soul has no casting',()=>{
  const {g,u,e}=setup('black_skywing','soyo');
  for(const data of M.Magic.items){assert.equal(I.spellCap(u,data),data.uses*(['black','dark'].includes(data.school)?3:1));assert.equal(I.magicAllowed(u,data),['black','dark'].includes(data.school));}
  assert.equal(u.spellUses.fire,30);assert.equal(u.spellUses.heal,10);assert(!I.options(u).includes('nosferatu'));assert(!M.UI.prototype.supportSpells.call({},u,true).length);
  const t=g.getUnit('tomori');t.hp=1;t.x=u.x+1;t.y=u.y;assert(!g.supportTargets(u,'heal').length);assert.throws(()=>g.castSupport(u,'heal',t));
  D.apply(u,'archbishop');for(const data of M.Magic.items){assert.equal(I.spellCap(u,data),data.uses*(data.school==='faith'?2:1));assert.equal(I.magicAllowed(u,data),data.school!=='dark');}
  assert(g.supportTargets(u,'heal').includes(t));assert.equal(u.spellUses.fire,10);assert.equal(u.spellUses.heal,20);
  spell(u,'miasma');assert(!I.options(u).includes('miasma'));assert(!I.usable(u,I.weapons.miasma));assert.notEqual(u.weapon.id,'miasma');
  D.apply(u,'spellblade_soul');assert(!I.magicAllowed(u));assert(!I.options(u).some(id=>M.Magic.get(id)));
  weapon(u,'iron_sword');assert.equal(D.bonus(u,'hit'),10);u.weapon={...u.weapon,type:'axe'};assert.equal(D.bonus(u,'hit'),0);
});

test('换职业保留本章已用次数，超过普通上限的使用债务不会被反复转职抹掉',()=>{
  const {g,u}=setup('black_skywing','soyo');u.spellUses.fire=5; // 25 casts out of 30.
  D.apply(u,'monk');assert.equal(u.spellUses.fire,0);assert.equal(u.spellOverdraw.fire,15);
  let h=new M.Game();h.restore(savedGame(g));const p=h.getUnit(u.id);assert.equal(p.spellUses.fire,0);assert.equal(p.spellOverdraw.fire,15);
  for(let n=0;n<3;n++){D.apply(p,'black_skywing');assert.equal(p.spellUses.fire,5);D.apply(p,'monk');assert.equal(p.spellUses.fire,0);}
  const next=new M.Game({stage:2,loadout:h.exportLoadout()});assert.equal(next.getUnit(u.id).spellUses.fire,10);assert.equal(next.getUnit(u.id).spellOverdraw.fire,0);
});
test('翻倍上限读档不刷新，跨章补满，拒绝超过当前上限的次数和非法消耗债务',()=>{
  const {g,u}=setup('archbishop','soyo');u.spellUses.heal=17;const h=new M.Game();h.restore(savedGame(g));assert.equal(h.getUnit(u.id).spellUses.heal,17);
  const next=new M.Game({stage:2,loadout:g.exportLoadout()});assert.equal(next.getUnit(u.id).spellUses.heal,20);
  const saved=savedGame(g),v=saved.units.find(p=>p.id===u.id);v.spellUses.heal=21;assert.throws(()=>new M.Game().restore(saved),/次数无效/);
  v.spellUses.heal=17;v.spellOverdraw={heal:3};assert.throws(()=>new M.Game().restore(saved),/消耗记录无效/);
});
test('Legacy doubled black caps migrate spent casts once; new triple caps persist through save and class changes',()=>{
  const {g,u}=setup('black_skywing','soyo'),saved=savedGame(g),old=saved.units.find(x=>x.id===u.id);
  old.spellCapacityVersion=1;for(const id of old.learnedSpells)old.spellUses[id]=M.Magic.get(id).uses*(M.Magic.get(id).school==='black'?2:1);
  old.spellUses.fire=5;old.equippedWeapon='nosferatu';old.status.classNoCounter=1;old.status.classRangerAvoid=1;
  const h=new M.Game();h.restore(saved);const v=h.getUnit(u.id);assert.equal(v.spellUses.fire,15,'old 15 casts stay spent out of 30');assert.notEqual(v.weapon.id,'nosferatu');assert(v.learnedSpells.includes('nosferatu'));
  assert.equal(v.status.classNoCounter,undefined);assert.equal(v.status.classRangerAvoid,undefined);
  const again=new M.Game();again.restore(h.serialize());assert.equal(again.getUnit(v.id).spellUses.fire,15,'migration is not repeated');
  D.apply(v,'monk');assert.equal(v.spellUses.fire,0);assert.equal(v.spellOverdraw.fire,5);D.apply(v,'black_skywing');assert.equal(v.spellUses.fire,15);
  const next=new M.Game({stage:2,loadout:h.exportLoadout()});assert.equal(next.getUnit(v.id).spellUses.fire,30);
});

test('Legacy dark charges grow to x3 without restoring spent casts; blocked schools retain learning and charges',()=>{
  const g=new M.Game({stage:10,recruited:['nina','xueyue']});g.completeTenthIntro();const u=g.getUnit('subaru');level(u,35);D.apply(u,'black_skywing');
  const saved=g.serialize(),old=saved.units.find(x=>x.id===u.id);old.spellCapacityVersion=1;
  for(const id of old.learnedSpells)old.spellUses[id]=M.Magic.get(id).uses*(M.Magic.get(id).school==='black'?2:1);
  old.spellUses.miasma=4;old.equippedWeapon='miasma';const h=new M.Game();h.restore(saved);const v=h.getUnit(u.id);
  assert.equal(v.spellUses.miasma,24);assert.equal(v.weapon.id,'miasma');D.apply(v,'archbishop');assert.equal(v.spellUses.miasma,4);assert(!I.options(v).includes('miasma'));assert(v.learnedSpells.includes('miasma'));
  D.apply(v,'black_skywing');assert.equal(v.spellUses.miasma,24);assert(I.options(v).includes('miasma'));
  v.spellUses.miasma=0;D.apply(v,'monk');assert.equal(v.spellOverdraw.miasma,20);const copy=I.copy(v);I.restore(copy,I.pack(v),false);assert.equal(copy.spellOverdraw.miasma,20);D.apply(copy,'black_skywing');assert.equal(copy.spellUses.miasma,0);
});

test('Negative master growth corrections reduce future rates without subtracting earned stats',()=>{
  const {u}=setup('emperor');const speed=u.spd,personal=M.Growth.personalRates(u).spd;assert.equal(M.Growth.rates(u).spd,Math.max(0,personal-10));assert.equal(u.spd,speed);
  D.apply(u,'tyrant');assert.equal(M.Growth.rates(u).res,Math.max(0,M.Growth.personalRates(u).res-5));
});

test('黑魔加护命中立即封锁魔法反击，未命中仍能反击，零伤害命中也施加魔封',()=>{
  const {g,u,e}=setup('black_skywing','soyo');spell(u,'fire');e.classId=null;e.learnedSpells=['fire'];e.spellUses={fire:10};e.equippedWeapon='fire';I.sync(e);u.dex=100;u.mag=0;e.res=999;
  const before=JSON.stringify(savedGame(g)),r=C.rollRound(u,e,g.map,hit);assert.equal(JSON.stringify(savedGame(g)),before);assert(r.strikes[0].classMagicSeal);assert(r.strikes[0].finalDamage>=0);assert(!r.strikes.some(s=>s.attackerId===e.id));
  g.applyCombat(r);assert.equal(e.status.classMagicSeal,1);assert(!I.usable(e,I.weapons.fire));g.expireStatuses('enemy');assert.equal(e.status.classMagicSeal,undefined);
  u.dex=0;u.weapon={...u.weapon,hit:0};const fail=C.rollRound(u,e,g.map,miss);assert(!fail.strikes[0].hit);assert(fail.strikes.some(s=>s.attackerId===e.id));
});
test('魔封覆盖攻击和辅助魔法，可由复原解除，目标回合结束自动解除',()=>{
  const {g,u,e}=setup('archbishop','soyo'),t=g.getUnit('tomori');u.status.classMagicSeal=1;t.hp=1;t.x=u.x+1;t.y=u.y;
  assert(!g.supportTargets(u,'heal').length);assert(!I.options(u).some(id=>M.Magic.get(id)));g.expireStatuses('player');assert(g.supportTargets(u,'heal').some(p=>p.id===t.id));
  const caster=g.getUnit('soyo'),target=g.getUnit('rana');D.apply(caster,'archbishop');level(caster);spell(caster,'restore');target.status.classMagicSeal=1;target.x=caster.x+1;target.y=caster.y;g.castSupport(caster,'restore',target);assert.equal(target.status.classMagicSeal,undefined);
});
test('Archbishop attacking white spells gain hit/crit +10, black spells and support spells do not',()=>{
  const {u,e}=setup('archbishop','soyo');
  for(const id of ['nosferatu','fire','miasma','heal']){
    u.weapon=M.Magic.get(id);const hit=C.hitOf(u,{},e),crit=C.critRateOf(u);u.classId='monk';
    const expected=id==='nosferatu'?10:0;assert.equal(hit-C.hitOf(u,{},e),expected);assert.equal(crit-C.critRateOf(u),expected);u.classId='archbishop';
  }
});

test('血斩逐击按实际伤害吸血，过量击破和保护HP不多回，未命中不回复',()=>{
  const {g,u,e}=setup('tyrant');weapon(u,'iron_axe');u.hp=10;u.str=999;u.dex=200;e.hp=9;const r=C.rollRound(u,e,g.map,hit);assert.equal(r.strikes[0].classHealing,4);assert.equal(u.hp,10);g.applyCombat(r);assert.equal(u.hp,14);assert.equal(u.hp,r.attackerHpAfter);
  e.dead=false;e.hp=10;e.hpFloor=1;u.hp=10;const floor=C.rollRound(u,e,g.map,hit);assert.equal(floor.strikes[0].classHealing,4);
  e.hpFloor=0;u.dex=0;u.weapon={...u.weapon,hit:0};const fail=C.rollRound(u,e,g.map,miss);assert.equal(fail.strikes[0].classHealing,0);assert.equal(D.bonus(u,'hit'),20);
});
test('后击毙命只在防守交战生效，预告和实际反击/防守追击均加力命中',()=>{
  const {g,u,e}=setup('emperor');weapon(u,'iron_lance');const ctx={initiatorId:e.id};assert.equal(C.strOf(u,g.map,ctx),u.str+M.Talents.strBonus(u,g.map,ctx)+5);assert.equal(D.bonus(u,'hit',ctx,e),20);
  const f=C.forecast(e,u,g.map);assert(f.canCounter);assert.equal(f.counter.atkStat,C.strOf(u,g.map,ctx));
});
test('鬼舞者跳舞再行动并加速度技巧5，幸运不变，禁止自身/未行动/远处/其他舞者',()=>{
  const {g,u,e}=setup('ghost_dancer'),t=g.getUnit('anon');e.x=15;t.x=6;t.y=5;t.acted=true;const before=[C.speedOf(t),C.dexOf(t),C.critAvoidOf(t)];
  assert(A.assistTargets(g,u,'dance').includes(t));const r=g.useMasteryAssist(u,t,'dance');assert(!t.acted);assert(u.acted);assert.equal(C.speedOf(t),before[0]+5);assert.equal(C.dexOf(t),before[1]+5);assert.equal(C.critAvoidOf(t),before[2]);assert.equal(r.experience[0].mastery.gained,1);
  g.expireStatuses('player');assert.equal(C.speedOf(t),before[0]);u.acted=false;t.acted=true;D.apply(t,'ghost_dancer');assert(!A.assistTargets(g,u,'dance').includes(t));
});
test('职业临时状态保存/读取不叠加，跨章不带入，撤退不复活',()=>{
  const {g,u}=setup('radiant_ranger');u.status.classRangerAvoid=1;u.status.classDance=1;u.hp=0;u.dead=true;
  const h=new M.Game();h.restore(savedGame(g));const p=h.getUnit(u.id);assert.equal(p.status.classRangerAvoid,undefined);assert.equal(p.hp,0);assert(p.dead);
  const next=new M.Game({stage:2,loadout:g.exportLoadout()});assert.equal(next.getUnit(u.id).status.classRangerAvoid,undefined);assert.equal(next.getUnit(u.id).status.classDance,undefined);
});
test('原14种最高级旧档安全迁回起始职业，清理旧专精并保留其他进度',()=>{
  for(const [id,cap,skill,gender,pre] of [['falcon_knight',200,'defiant_avoid','女'],['war_master',200,'quick_riposte','男'],['trickster',150,'duelists_blow','女','thief'],['dark_flier',150,'transmute','女']]){
    const {g,u}=setup();u.gender=gender;const s=savedGame(g),v=s.units.find(p=>p.id===u.id);v.classState={version:1,id,certified:['myrmidon',...(pre?[pre]:[]),id]};v.classMastery={version:1,starterVersion:1,xp:{[id]:cap,myrmidon:31},equipped:['hp5',skill]};v.hp=8;
    // Use the template gender for actual campaign restoration.
    if(gender==='男'){const retired=D.restore(u,v.classState);A.restore(u,v.classMastery,false,retired);assert.equal(u.classId,'star_swordsman');assert(!u.masteryEquipped.includes(skill));continue;}
    const h=new M.Game();h.restore(s);const p=h.getUnit(u.id);assert.equal(p.classId,'myrmidon');assert.equal(p.classXp.myrmidon,31);assert.equal(p.classXp[id],undefined);assert.equal(p.hp,8);assert(!p.masteryEquipped.includes(skill));
  }
});
test('最高级目录展示10种固有技能和3项锁定，魔法界面显示翻倍上限',()=>{
  const {g,u}=setup('archbishop','soyo'),entry=Object.create(M.EntryScreen.prototype);entry.ui={game:g,busy:false,mode:'idle'};entry.players=()=>g.living('player');entry.selectedUnitId=u.id;entry.dom={formationDetail:{innerHTML:'',querySelector:()=>null},formation:{classList:{toggle(){}}}};entry.renderPoseDock=()=>{};entry.drawPortrait=()=>{};
  entry.loadoutTab='classes';entry.classTier='master';entry.renderFormationDetail();let html=entry.dom.formationDetail.innerHTML;assert.equal((html.match(/class="class-card/g)||[]).length,10);for(const label of ['星闪','魔剑','黑魔加护','神魔加护','后击毙命','首次转职暂未开放'])assert(html.includes(label));
  assert(M.MasteryUI.rewards(u,u.classId).includes('转入即生效'));assert(M.MasteryUI.skills(u,'').includes('神魔加护'));
  entry.loadoutTab='magic';entry.renderFormationDetail();html=entry.dom.formationDetail.innerHTML;assert(html.includes('20<small>/20</small>'));
  spell(u,'nosferatu');assert.equal(u.weapon.uses,24);assert.equal(I.spellCap(u,u.weapon),24);entry.loadoutTab='stats';entry.renderFormationDetail();assert(entry.dom.formationDetail.innerHTML.includes('24 / 24'));
});
test('School locks and class bow range are visible in character loadout pages',()=>{
  const {g,u}=setup('black_skywing','soyo'),entry=Object.create(M.EntryScreen.prototype);
  entry.ui={game:g,busy:false,mode:'idle'};entry.players=()=>g.living('player');entry.selectedUnitId=u.id;entry.dom={formationDetail:{innerHTML:'',querySelector:()=>null},formation:{classList:{toggle(){}}}};entry.renderPoseDock=()=>{};entry.drawPortrait=()=>{};
  entry.loadoutTab='magic';entry.renderFormationDetail();let html=entry.dom.formationDetail.innerHTML;assert(html.includes('30<small>/30</small>'));assert(html.includes('当前职业不可使用此学派'));assert(!html.includes('data-spell-equip="nosferatu"'));
  D.apply(u,'radiant_ranger');weapon(u,'iron_bow');entry.loadoutTab='bag';entry.renderFormationDetail();assert(entry.dom.formationDetail.innerHTML.includes('射程 2–3'));
});

test('旧最高级训练中存档迁移保留史莱姆原数值、战斗进度，保存后再次读取稳定',()=>{
  const g=new M.Game({stage:4,recruited:['xueyue']});g.rewardedChapters=[1,2,3];g.retreat={chapterIntroPlayed:true};
  const u=g.getUnit('tomori');level(u);Object.assign(u,{classId:'bow_knight',className:'弓骑士',move:8});u.certifiedClasses.push('bow_knight');u.classXp.bow_knight=200;u.masteryEquipped.push('defiant_spd');
  const old=new M.Training.Game(g,['tomori','soyo'],4455),s=old.serialize();old.getUnit('tomori').hp=9;s.training.units.find(p=>p.id==='tomori').hp=9;
  const campaign=new M.Game();campaign.restore(s);const battle=M.Training.Game.fromSnapshot(campaign,s.training);assert.equal(battle.getUnit('tomori').classId,'myrmidon');assert.equal(battle.getUnit('tomori').hp,9);
  for(const slime of old.living('enemy'))assert.equal(battle.getUnit(slime.id).maxHp,slime.maxHp);
  const next=battle.serialize(),again=new M.Game();again.restore(next);const restored=M.Training.Game.fromSnapshot(again,next.training);
  assert.deepEqual(plain(restored.serialize()),plain(battle.serialize()));
});
console.log('Custom master classes: '+count+' cases passed.');
