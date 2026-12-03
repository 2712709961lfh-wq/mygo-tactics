'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const w={console};w.window=w;vm.createContext(w);
for(const name of ['equipment-data','magic-data','inventory','class-data','class-mastery','config','chapter-three','chapter-four','chapter-five','chapter-six','chapter-seven','chapter-eight','chapter-nine','chapter-ten','chapter-palace','chapter-royal-garden','chapter-school','rng','growth-data','talents','growth','grid','pathfinding','combat','game'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),w,{filename:name});
const M=w.MyGO,D=M.Classes,A=M.Mastery,plain=x=>JSON.parse(JSON.stringify(x));let count=0;
function test(name,run){run();count++;console.log('✓ '+name);}
function level(u,n){while(u.level<n)M.Growth.award(u,M.Growth.required(u.level));}
function legacy(g,id,xp,equipped=['hp5']){
  const u=g.getUnit('tomori');level(u,30);const s=g.serialize(),v=s.units.find(t=>t.id===u.id);
  v.classState={version:1,id,certified:['myrmidon',id]};
  v.classMastery={version:1,starterVersion:1,xp:{myrmidon:17,[id]:xp},equipped};return {s,v,u};
}

test('三个阶段逐项匹配名单，最高级仍为原14种',()=>{
  const expected={beginner:'剑客,士兵,战士,魔法师',intermediate:'佣兵,盗贼,土匪,弓箭手,拳斗士,术师,牧师,天翼兵',advanced:'勇者,剑圣,暗杀者,要塞,狙击手,综合格斗家,术士,主教'};
  for(const [tier,names] of Object.entries(expected))assert.equal(D.query(tier).map(j=>j.name).join(','),names);
  assert.equal(D.query('master').map(j=>j.id).join(','),'falcon_knight,wyvern_lord,mortal_savant,great_knight,bow_knight,dark_knight,holy_knight,gremory,war_master,trickster,war_monk,war_cleric,dark_flier,valkyrie');
  assert.equal(D.query('base').map(j=>j.id).join(','),'commoner,noble');
});
test('删除职业不出现在转职、玩家成长与专精目录，持证也不能转职',()=>{
  const g=new M.Game(),u=g.getUnit('tomori');level(u,30);
  g.convoy.push(...['intermediate_seal','advanced_seal','dancer_seal','dark_seal'].map(id=>M.Inventory.make(id)));
  for(const id of ['dancer','armored_knight','cavalier','dark_mage','paladin','wyvern_rider','warrior','dark_bishop']){
    assert.equal(D.get(id),null);assert.equal(A.get(id),null);assert.equal(M.GrowthData.classes[id],undefined);
    const before=JSON.stringify(g.serialize());assert.throws(()=>g.reclassUnit(u,id),/不能转/);assert.equal(JSON.stringify(g.serialize()),before);
  }
});
test('恢复狙击手的认证、成长、旧档专精及跨章，150经验习得猎箭齐发',()=>{
  const g=new M.Game(),u=g.getUnit('anon');level(u,20);g.convoy.push(M.Inventory.make('advanced_seal'));
  g.reclassUnit(u,'sniper');assert.equal(u.className,'狙击手');assert.equal(u.move,5);assert.equal(u.weaponTypes.join(','),'bow');assert(!g.convoy.some(i=>i.id==='advanced_seal'));
  assert(M.GrowthData.classes.sniper);assert.equal(D.get('sniper').tier,'advanced');assert.equal(D.get('sniper').minLevel,20);assert.equal(D.retired('sniper'),null);
  A.award(u,149);const h=new M.Game();h.restore(g.serialize());const p=h.getUnit('anon');assert.equal(p.classId,'sniper');assert.equal(p.classXp.sniper,149);
  const report=A.award(p);assert.equal(report.unlocked.join(','),'hunters_volley');assert(A.availableArts(p).some(a=>a.id==='hunters_volley'));
  const next=new M.Game({stage:2,loadout:h.exportLoadout()}),n=next.getUnit('anon');assert.equal(n.classId,'sniper');assert.equal(n.classXp.sniper,150);assert(n.certifiedClasses.includes('sniper'));
  assert(A.availableArts(n).some(a=>a.id==='hunters_volley'));D.apply(n,'archer');assert(!A.availableArts(n).some(a=>a.id==='hunters_volley'));
});
test('有效旧档迁回原职业，保留成长、专精、伤势、行动与物品，重复读档稳定',()=>{
  for(const [id,xp,skill] of [['dancer',150,'special_dance'],['armored_knight',100,'armored_blow'],['cavalier',100,'desperation'],['paladin',150,'aegis'],['wyvern_rider',150,'seal_defense'],['warrior',150,'wrath']]){
    const g=new M.Game(),{s,v,u}=legacy(g,id,xp,skill?['hp5',skill]:['hp5']);v.hp=7;v.acted=true;v.inventory[0].uses=11;
    const original=JSON.stringify(s),h=new M.Game();h.restore(s);const p=h.getUnit(u.id);
    assert.equal(p.classId,'myrmidon');assert.equal(p.className,'剑客');assert.equal(p.hp,7);assert(p.acted);
    assert.equal(p.level,u.level);assert.deepEqual(plain(p.growthGains),plain(u.growthGains));assert.equal(p.inventory[0].uses,11);
    assert.equal(p.classXp.myrmidon,17);assert.equal(p.classXp[id],undefined);assert.equal(p.masteryEquipped.join(','),'hp5');assert(!p.certifiedClasses.includes(id));
    const again=new M.Game();again.restore(h.serialize());assert.deepEqual(plain(again.serialize()),plain(h.serialize()));assert.equal(JSON.stringify(s),original);
  }
});
test('男性限定旧职业仅经合法资格迁移；无关伪造技能和经验仍拒绝',()=>{
  const g=new M.Game(),u=g.getUnit('tomori');level(u,30);u.gender='男';
  for(const [id,certified,cap,skill] of [['dark_mage',['myrmidon','dark_mage'],100,'poison_strike'],['dark_bishop',['myrmidon','dark_mage','dark_bishop'],150,'lifetaker']]){
    const retired=D.restore(u,{version:1,id,certified});A.restore(u,{version:1,starterVersion:1,xp:{[id]:cap},equipped:[skill]},false,retired);
    assert.equal(u.classId,'myrmidon');assert.equal(u.masteryEquipped.length,0);assert.equal(Object.keys(u.classXp).length,0);
  }
  const {s,v}=legacy(new M.Game(),'cavalier',101);assert.throws(()=>new M.Game().restore(s),/存档职业经验/);
  v.classMastery.xp.cavalier=100;v.classMastery.equipped=['wrath'];assert.throws(()=>new M.Game().restore(s),/未习得/);
  v.classMastery.equipped=['hp5'];v.classState.certified=['myrmidon'];v.classState.id='myrmidon';assert.throws(()=>new M.Game().restore(s),/存档职业经验/);
});
test('撤退旧角色迁移不复活，保留职业改名与已有进度',()=>{
  const {s,v}=legacy(new M.Game(),'cavalier',35);v.hp=0;v.dead=true;v.acted=true;
  const h=new M.Game();h.restore(s);const u=h.getUnit('tomori');assert.equal(u.hp,0);assert(u.dead);assert(u.acted);
  const g=new M.Game(),soyo=g.getUnit('soyo');A.award(soyo,12);const j=new M.Game();j.restore(g.serialize());assert.equal(j.getUnit('soyo').className,'魔法师');assert.equal(A.progress(j.getUnit('soyo')).xp,12);
});
test('跨章导入旧职业清理失效奖励，保留有效职业资格与最高级技能',()=>{
  const g=new M.Game(),u=g.getUnit('tomori');level(u,30);D.apply(u,'thief');D.apply(u,'trickster');A.award(u,150);
  const data=g.exportLoadout(),v=data.units.find(t=>t.id==='tomori');v.classState.id='warrior';v.classState.certified.push('warrior');v.classMastery.xp.warrior=150;
  const h=new M.Game({stage:2,loadout:data}),p=h.getUnit('tomori');assert.equal(p.classId,'myrmidon');assert(p.certifiedClasses.includes('trickster'));assert(A.has(p,'duelists_blow'));assert.equal(p.classXp.trickster,150);assert(!('warrior' in p.classXp));assert.equal(p.hp,p.maxHp);
});
test('旧飞行职业水上存档迁到最近空地，其他单位坐标和伤势保持',()=>{
  const g=new M.Game({stage:5}),{s,v}=legacy(g,'wyvern_rider',33);let water;
  for(let y=0;y<g.map.rows;y++)for(let x=0;x<g.map.cols;x++)if(M.Grid.terrainAt(g.map,x,y).id==='water'&&!g.unitAt(x,y))water={x,y};
  assert(water);Object.assign(v,water,{hp:9});const h=new M.Game();h.restore(s);const u=h.getUnit('tomori');
  assert(Number.isFinite(M.Grid.movementCost(h.map,u,u.x,u.y)));assert.equal(u.hp,9);assert.equal(u.classId,'myrmidon');
  const occupied=s.units.filter(t=>t.id!==u.id&&!t.dead&&!t.escaped);let nearest=Infinity;
  for(let y=0;y<h.map.rows;y++)for(let x=0;x<h.map.cols;x++)if(Number.isFinite(M.Grid.movementCost(h.map,u,x,y))&&!occupied.some(t=>t.x===x&&t.y===y))nearest=Math.min(nearest,M.Grid.manhattan(water,{x,y}));
  assert.equal(M.Grid.manhattan(water,u),nearest);
  for(const other of s.units.filter(t=>t.id!==u.id)){assert.equal(h.getUnit(other.id).x,other.x);assert.equal(h.getUnit(other.id).y,other.y);}
  const again=new M.Game();again.restore(h.serialize());assert.deepEqual(plain(again.serialize()),plain(h.serialize()));
});
test('关卡骑兵保持原模板、骑乘与存档，不能被玩家认证',()=>{
  for(const stage of [11,12,13]){
    const g=new M.Game({stage}),horse=g.living('enemy').find(u=>u.classId==='cavalier');assert(horse);assert(horse.tags.includes('cavalry'));assert.equal(horse.move,7);
    const h=new M.Game();h.restore(g.serialize());assert.equal(h.getUnit(horse.id).classId,'cavalier');assert.equal(h.getUnit(horse.id).hp,horse.hp);assert.equal(h.getUnit(horse.id).move,7);
  }
});
console.log('Class roster: '+count+' cases passed.');
