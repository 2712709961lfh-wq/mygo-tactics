/* Five physical slots; learned spells and their per-map charges live separately. */
(function(global){
  'use strict';
  const M=global.MyGO=global.MyGO||{}, E=M.Equipment, Magic=M.Magic;
  const weaponIds=['training_sword','iron_sword','steel_sword','silver_sword','training_lance','iron_lance','steel_lance','silver_lance','javelin',
    'training_axe','iron_axe','steel_axe','silver_axe','hand_axe','training_bow','iron_bow','steel_bow','silver_bow','mini_bow','longbow',
    'training_gauntlets','iron_gauntlets','steel_gauntlets','silver_gauntlets'];
  const accessoryIds=['leather_shield','iron_shield','steel_shield','silver_shield','talisman_shield','hexlock_shield','accuracy_ring','critical_ring','evasion_ring','speed_ring','march_ring','magic_staff','healing_staff'];
  const courtyardKey=Object.freeze({id:'courtyard_key',name:'内庭钥匙',kind:'key',category:'key',uses:1,icon:'accuracy-ring',
    effect:'开启第一关内庭大门。持有者须站在门旁使用，使用后消耗钥匙并结束行动。'});
  const strangeDoorKey=Object.freeze({id:'strange_door_key',name:'奇怪的门的钥匙',kind:'key',category:'key',uses:1,icon:'accuracy-ring',
    effect:'第九关击败裂空天马后，在奇怪的门旁使用并通关。钥匙在运输队或战利品暂存中时也可使用。'});
  const chestKey=Object.freeze({id:'chest_key',name:'宝箱钥匙',kind:'key',category:'key',uses:1,icon:'accuracy-ring',
    effect:'持有者站在宝箱上或相邻1格，消耗钥匙开箱并结束行动。'});
  const trainingTicket=Object.freeze({id:'training_ticket',name:'训练之塔门票',en:'Training Tower Ticket',kind:'ticket',category:'ticket',uses:1,
    icon:'beginner_seal',effect:'派两位同伴入塔时消耗一张。每通关一章，累计购买上限增加两张。'});
  const specialItems=new Map([courtyardKey,strangeDoorKey,chestKey,trainingTicket].map(e=>[e.id,e]));
  const supplyIds=E.items.filter(e=>['consumable','seal'].includes(e.kind)).map(e=>e.id);
  const allowed=new Set([...E.items.map(e=>e.id),...specialItems.keys()]);
  const spellLearningVersion=3;
  // Soyo's original v4.8 spell list is accepted only for save migration.
  const retiredSoyoSpells=new Set(['wind','thunder','thoron','nosferatu','physic','restore','ward','rescue','warp','silence','fortify']);
  const weapons=Object.fromEntries(E.items.filter(e=>e.kind==='weapon').map(e=>{
    const r=e.range.split('-').map(Number),targets={'飞行特效':['flying'],'重装特效':['armor'],'骑马特效':['cavalry'],'双重特效':['armor','cavalry'],'龙特效':['dragon']};
    const effectiveAgainst=[...new Set(e.tags.flatMap(t=>targets[t]||[]))];
    return[e.id,Object.freeze({...e,type:e.category,range:[r[0],r[1]||r[0]],color:'#b4cadc',absoluteHit:true,
      brave:e.category==='gauntlet'||e.tags.includes('连续攻击'),effectiveAgainst,effectiveMultiplier:effectiveAgainst.length?3:undefined})];
  }));
  for(const s of Magic.items)if(!s.support)weapons[s.id]=Object.freeze({...s,absoluteHit:true});
  const unarmed=Object.freeze({id:'unarmed',name:'未装备攻击手段',type:'none',range:[0,0],might:0,hit:0,crit:0,weight:0,damageType:'physical',cannotAttack:true,color:'#aaa'});
  weapons.unarmed=unarmed;
  function item(id){return specialItems.get(id)||E.get(id);}
  function make(id){if(!allowed.has(id))throw Error('该物品尚未开放配置');const e=item(id);return{id,uses:e.uses};}
  function magicAllowed(u,spell){
    const job=M.Classes?.forUnit(u);if(u.classId&&!job?.magic)return false;
    const data=typeof spell==='string'?Magic.get(spell):spell;
    return !data||!job?.magicSchools||job.magicSchools.includes(data.school);
  }
  function spellCap(u,s){return M.Classes?.spellCap(u,s)??s.uses;}
  function sealed(u){return !!(u.status?.silence||u.status?.classMagicSeal);}
  // Keep usage debt when leaving a doubled-capacity class. Switching classes
  // never refills charges or discards casts beyond the smaller normal cap.
  function syncSpellCaps(u){
    u._spellCaps=u._spellCaps||{};u.spellOverdraw=u.spellOverdraw||{};
    for(const id of u.learnedSpells||[]){const s=Magic.get(id),cap=spellCap(u,s),old=u._spellCaps[id]??s.uses;
      const spent=old-(u.spellUses[id]??old)+(u.spellOverdraw[id]||0);
      u.spellUses[id]=Math.max(0,cap-spent);u.spellOverdraw[id]=Math.max(0,spent-cap);u._spellCaps[id]=cap;
    }
  }
  function canEquip(u,e){
    if(e?.kind!=='weapon')return e?.kind==='equipment';
    if(e.category==='gauntlet'&&(u.tags.includes('cavalry')||u.tags.includes('flying')))return false;
    return (u.weaponTypes||[u.weaponType]).includes(e.category);
  }
  function learn(u){
    if(u.side==='enemy')return [];
    const rows=Magic.learningFor(u);if(!rows.length)return [];
    u.mageTrained=true;
    const added=[];
    for(const row of rows)if(u.level>=row.level&&!u.learnedSpells.includes(row.id)){
      u.learnedSpells.push(row.id);u.spellUses[row.id]=spellCap(u,Magic.get(row.id));(u._spellCaps=u._spellCaps||{})[row.id]=u.spellUses[row.id];added.push(row.id);
    }
    return added;
  }
  function usable(u,w=u.weapon){
    if(!w||w.cannotAttack||w.support)return false;
    if(w.id==='mastery_unarmed')return !!M.Mastery?.canUnarmed(u);
    if(w.kind==='spell')return magicAllowed(u,w)&&!sealed(u)&&u.learnedSpells.includes(w.id)&&(u.spellUses[w.id]||0)>0;
    if(!u.inventory)return true; // Pure combat fixtures may supply standalone weapons.
    return u.inventory.some(i=>i.id===w.id&&i.uses>0);
  }
  function options(u){return [...new Set([...u.inventory.filter(i=>i.uses>0&&canEquip(u,weapons[i.id])).map(i=>i.id),
    ...(M.Mastery?.canUnarmed(u)?['mastery_unarmed']:[]),...u.learnedSpells.filter(id=>magicAllowed(u,id)&&!Magic.get(id).support&&u.spellUses[id]>0&&!sealed(u))])];}
  function weaponFor(u,id){
    const weapon=weapons[id]||unarmed;
    if(u.trainingSlime&&id==='training_sword')return {...weapon,name:'黏液撞击',might:2,hit:75,crit:0,weight:0};
    if(weapon.kind!=='spell'){
      const range=M.Classes?.rangeOf({...u,weapon},weapon.range)||weapon.range;
      return range===weapon.range?weapon:{...weapon,range};
    }
    const range=Magic.rangeOf(weapon,u);
    const uses=spellCap(u,weapon);return uses!==weapon.uses||range.some((n,i)=>n!==weapon.range[i])?{...weapon,range,uses}:weapon;
  }
  function withAttackWeapon(u,id){
    return {...u,weaponId:id,weapon:weaponFor(u,id),combatArtId:null};
  }
  function sync(u){
    syncSpellCaps(u);
    const available=options(u);
    let id=u.equippedWeapon;
    if(!available.includes(id))id=available[0]||'unarmed';
    u.equippedWeapon=id;u.weaponId=id;u.weapon=weaponFor(u,id);
    const candidate=u.inventory.find(i=>i.id===u.equippedAccessory)&&item(u.equippedAccessory);
    const e=candidate?.kind==='equipment'?candidate:null;
    u.equippedAccessory=e?e.id:null;u.equipmentWeight=e?e.weight:0;
    u.gear={def:e?.protection||0,res:e?.resilience||0,hit:e?.id==='accuracy_ring'?10:0,crit:e?.id==='critical_ring'?5:0,
      avoid:e?.id==='evasion_ring'?10:0,spd:e?.id==='speed_ring'?2:0,move:e?.id==='march_ring'?1:0,
      magic:e?.id==='magic_staff'?3:0,heal:e?.id==='healing_staff'?10:0};
  }
  function init(u,t){
    const w=weapons[t.weapon];if(!w)throw Error('未知攻击手段：'+t.weapon);
    u.weaponType=w.type;u.inventory=w.kind==='spell'?[]:[make(w.id)];
    u.learnedSpells=u.side!=='enemy'&&Magic.personalLearning[u.id]?[]:(t.spells|| (w.kind==='spell'?[w.id]:[])).slice();
    u.spellUses=Object.fromEntries(u.learnedSpells.map(id=>[id,Magic.get(id).uses]));
    u.status={};u.equippedWeapon=w.id;u.equippedAccessory=null;learn(u);sync(u);
  }
  function consume(u,id,preserved=false,count=1){
    if(id==='mastery_unarmed')return;
    if(!Number.isInteger(count)||count<1)throw Error('耐久消耗无效');
    if(u.trainingPractice) return;
    if(count>1){
      const slots=u.inventory.filter(i=>i.id===id&&i.uses>0);
      if(slots.reduce((n,i)=>n+i.uses,0)<count)throw Error('武器耐久不足');
      if(!preserved)for(const slot of slots){const n=Math.min(count,slot.uses);slot.uses-=n;count-=n;}return;
    }
    if(Magic.get(id)){if(!(u.spellUses[id]>0))throw Error('魔法次数不足');if(!preserved)u.spellUses[id]--;}
    else {const i=u.inventory.find(i=>i.id===id&&i.uses>0);if(!i)throw Error('武器耐久不足');if(!preserved)i.uses--;}
  }
  function copy(u){return {...u,inventory:u.inventory?.map(i=>({...i})),learnedSpells:u.learnedSpells?.slice(),spellUses:{...u.spellUses},spellOverdraw:{...u.spellOverdraw},_spellCaps:{...u._spellCaps},status:{...u.status},gear:{...u.gear}};}
  function pack(u){return{inventory:u.inventory.map(i=>({...i})),equippedWeapon:u.equippedWeapon,equippedAccessory:u.equippedAccessory,
    classMastery:M.Mastery?.pack(u),stolenDrops:(u.stolenDrops||[]).slice(),
    classState:{version:1,id:u.classId,certified:(u.certifiedClasses||[u.classId]).filter(Boolean)},mageTrained:!!u.mageTrained,
    spellLearningVersion,spellCapacityVersion:2,spellOverdraw:Object.fromEntries(Object.entries(u.spellOverdraw||{}).filter(([,n])=>n>0)),learnedSpells:u.learnedSpells.slice(),spellUses:{...u.spellUses},status:{...u.status}};}
  function validateBag(bag,max=5){
    if(!Array.isArray(bag)||bag.length>max)throw Error('背包格数无效');
    return bag.map(i=>{const e=i&&item(i.id);if(!e||!allowed.has(i.id))throw Error('存档包含未知物品');
      if(e.uses!==null&&(!Number.isInteger(i.uses)||i.uses<(['key','seal','consumable','ticket'].includes(e.kind)?1:0)||i.uses>e.uses))throw Error('存档耐久无效');return{id:i.id,uses:e.uses===null?null:i.uses};});
  }
  function restore(u,s,refresh){
    if(!s||!Array.isArray(s.inventory)){learn(u);sync(u);return;}
    u.inventory=validateBag(s.inventory);
    const stolen=s.stolenDrops??[],authoredDrops=[...new Set([...(u.drops||[]),...(u.stolenDrops||[])])];
    if(!Array.isArray(stolen)||stolen.some(id=>!authoredDrops.includes(id))||new Set(stolen).size!==stolen.length)throw Error('存档偷窃记录无效');
    u.stolenDrops=stolen.slice();u.drops=authoredDrops.filter(id=>!stolen.includes(id));
    if(s.mageTrained!==undefined&&typeof s.mageTrained!=='boolean')throw Error('存档魔法训练无效');
    u.mageTrained=!!s.mageTrained||u.id==='soyo'||!!M.Classes?.forUnit(u)?.magic;
    if(s.spellLearningVersion!==undefined&&![1,2,spellLearningVersion].includes(s.spellLearningVersion))throw Error('存档魔法学习版本无效');
    const personal=u.side!=='enemy'&&Magic.personalLearning[u.id];
    u._spellCaps={};u.spellOverdraw={};
    if(personal){u.learnedSpells=[];u.spellUses={};}
    learn(u);
    if(!Array.isArray(s.learnedSpells)||new Set(s.learnedSpells).size!==s.learnedSpells.length||s.learnedSpells.some(id=>!Magic.get(id)))throw Error('存档魔法无效');
    const legacy=new Set();
    if(personal&&s.spellLearningVersion!==spellLearningVersion){
      // Older saves can contain shared spells or spells learned at earlier
      // personal thresholds. Only the current list determines what is kept.
      if(s.spellLearningVersion!==2||!personal.length){
        for(const row of Magic.learning)if(row.level<=u.level)legacy.add(row.id);
      }
      if(s.spellLearningVersion===2){
        for(const row of personal)legacy.add(row.id);
      }else{
        if(u.id==='subaru')for(const id of ['fire','thunder','heal'])legacy.add(id);
        if(u.id==='nijika')for(const id of ['nosferatu','heal'])legacy.add(id);
        if(u.id==='soyo')for(const id of retiredSoyoSpells)legacy.add(id);
      }
    }
    if(s.learnedSpells.some(id=>!u.learnedSpells.includes(id)&&!legacy.has(id)))throw Error('角色尚未学会该魔法');
    if(s.spellCapacityVersion!==undefined&&![1,2].includes(s.spellCapacityVersion))throw Error('存档魔法上限版本无效');
    // v1 black skywings had black x2 / dark x1. Convert casts already spent,
    // rather than treating the old remaining charges as a fresh x3 capacity.
    const oldCap=spell=>s.spellCapacityVersion===2?spellCap(u,spell):s.spellCapacityVersion===1?
      spell.uses*((u.classId==='black_skywing'&&spell.school==='black'||u.classId==='archbishop'&&spell.school==='faith')?2:1):spell.uses;
    const over=s.spellOverdraw??{};
    if(!over||typeof over!=='object'||Array.isArray(over))throw Error('存档魔法消耗记录无效');
    for(const [id,n] of Object.entries(over)){
      const spell=Magic.get(id);if(!spell||!s.learnedSpells.includes(id)||!Number.isInteger(n)||n<0||n>spell.uses*(s.spellCapacityVersion===2?2:1)||n>0&&(s.spellUses?.[id]!==0||oldCap(spell)!==spell.uses))throw Error('存档魔法消耗记录无效');
    }
    for(const id of s.learnedSpells){const n=s.spellUses?.[id];if(n!==undefined&&(!Number.isInteger(n)||n<0||n>oldCap(Magic.get(id))))throw Error('存档魔法次数无效');}
    for(const id of u.learnedSpells){const spell=Magic.get(id),cap=spellCap(u,spell),n=s.learnedSpells.includes(id)?s.spellUses?.[id]:undefined;
      const spent=n===undefined?0:oldCap(spell)-n+(over[id]||0);
      u.spellUses[id]=refresh?cap:Math.max(0,cap-spent);u.spellOverdraw[id]=refresh?0:Math.max(0,spent-cap);u._spellCaps[id]=cap;
    }
    u.equippedWeapon=s.equippedWeapon;u.equippedAccessory=s.equippedAccessory;
    u.status={};if(!refresh)for(const k of ['defDown','spdDown','moveDown','silence','ward','poison','masteryDance','masteryTransmute','masterySealDef','masterySealRes','classDance','classMagicSeal','classNoCounter','classRangerAvoid']){const n=s.status?.[k];if(Number.isInteger(n)&&n>0&&n<=7)u.status[k]=n;}
    if(!refresh){
      const turns=s.status?.frostSpeedDown,fresh=s.status?.frostFresh,strength=s.status?.frostStrength;
      const magicPenalty=s.status?.talentResDown;
      if(magicPenalty===2)u.status.talentResDown=5; // Old saves stored a flag rather than the penalty.
      else if([3,5].includes(magicPenalty))u.status.talentResDown=magicPenalty;
      if((turns!==undefined&&![1,2].includes(turns))||
        (fresh!==undefined&&(fresh!==1||turns===undefined))||
        (strength!==undefined&&(![6,10].includes(strength)||turns===undefined)))throw Error('存档冰霜剑意状态无效');
      if(turns!==undefined){u.status.frostSpeedDown=turns;u.status.frostStrength=strength??6;}
      if(fresh===1)u.status.frostFresh=1;
    }
    delete u.status.classNoCounter;delete u.status.classRangerAvoid;
    M.Talents?.sync(u);
    sync(u);
  }
  function stock(){return [...Array.from({length:25},()=>make('vulnerary')),...['iron_sword','iron_lance','iron_axe','iron_bow','iron_gauntlets'].map(make)];}
  function equip(u,index){u.combatArtId=null;const i=u.inventory[index],e=i&&item(i.id);if(!e)throw Error('背包物品不存在');
    if(e.kind==='key')throw Error('钥匙需在对应门旁使用');
    if(['consumable','seal','ticket'].includes(e.kind))throw Error('该物品需要使用，不能装备');
    if(e.kind==='weapon'){if(!canEquip(u,e))throw Error('当前职业不能装备此类武器');if(i.uses<=0)throw Error('该武器已损坏');u.equippedWeapon=i.id;
      // Duplicate items are selected by slot: put the selected instance first among its family.
      const first=u.inventory.findIndex(a=>a.id===i.id);[u.inventory[first],u.inventory[index]]=[u.inventory[index],u.inventory[first]];
    }else u.equippedAccessory=u.equippedAccessory===i.id?null:i.id;sync(u);
  }
  function select(u,id){u.combatArtId=null;if(!options(u).includes(id))throw Error('攻击手段不可用');u.equippedWeapon=id;sync(u);}
  function drainHealing(hp,maxHp,targetHp,damage){
    return Math.min(maxHp-hp,Math.floor(Math.min(targetHp,damage)/2));
  }
  function useEffects(a,b,s,damage,hit){
    if(!hit||!s)return 0;
    if(['defDown','spdDown','moveDown','silence'].includes(s.effect))b.status[s.effect]=1;
    const heal=s.effect==='drain'?drainHealing(a.hp,a.maxHp,b.hp,damage):0;
    a.hp+=heal;return heal;
  }
  M.Inventory={MAX_SLOTS:5,weaponIds,accessoryIds,supplyIds,weapons,item,make,usable,options,withAttackWeapon,sync,init,consume,copy,pack,restore,validateBag,stock,equip,select,drainHealing,useEffects,learn,magicAllowed,spellCap,sealed,canEquip};

  // Retain legacy product prices/limits for old saves and selling existing items.
  // The current campaign's buy shelves are selected below.
  const products=[];
  function offer(id,price,stage,limit=null){products.push(Object.freeze({id,price,stage,limit}));}
  const prices={training_sword:260,iron_sword:520,steel_sword:910,silver_sword:1560,killing_edge:1800,brave_sword:4000,armorslayer:2500,rapier:2000,levin_sword:1500,
    training_lance:280,iron_lance:560,steel_lance:910,silver_lance:1800,killer_lance:1800,brave_lance:4000,javelin:600,horseslayer:2500,arrow_of_indra:2000,
    training_axe:300,iron_axe:600,steel_axe:1100,silver_axe:2000,killer_axe:1800,brave_axe:4000,hand_axe:700,hammer:2500,bolt_axe:1500,
    training_bow:350,iron_bow:600,steel_bow:1000,silver_bow:2000,killer_bow:1800,brave_bow:4000,mini_bow:700,longbow:2000,magic_bow:1500,
    training_gauntlets:240,iron_gauntlets:480,steel_gauntlets:600,silver_gauntlets:1000,killer_gauntlets:1800,aura_knuckles:2000,dragon_claws:3000};
  for(const e of E.items.filter(e=>e.kind==='weapon'&&e.edition==='base')){
    const stage=/^(training|iron)_/.test(e.id)?1:/^(steel)_/.test(e.id)||['javelin','hand_axe','mini_bow'].includes(e.id)?2:/^(silver|killer)_/.test(e.id)||e.id==='killing_edge'?3:4;
    offer(e.id,prices[e.id],stage,stage===4?2:null);
  }
  [['leather_shield',500,1],['iron_shield',1000,2],['steel_shield',1500,3],['silver_shield',2000,4],['magic_staff',1500,3],['healing_staff',1500,3]].forEach(r=>offer(...r));
  for(const e of E.items.filter(e=>['consumable','seal'].includes(e.kind))){
    const stage=({vulnerary:1,concoction:2,elixir:4,antitoxin:1,pure_water:2,beginner_seal:1,intermediate_seal:1,advanced_seal:3,master_seal:4,dark_seal:3,abyssian_seal:4,dancer_seal:2})[e.id];
    offer(e.id,e.price,stage,e.kind==='seal'?e.id==='dancer_seal'?1:3:null);
  }
  offer(trainingTicket.id,500,3);
  const earlyShelf=new Set(['iron_sword','iron_lance','iron_axe','iron_bow','iron_gauntlets',
    'vulnerary','beginner_seal','intermediate_seal','leather_shield']);
  const steelShelf=new Set(['steel_sword','steel_lance','steel_axe','steel_bow','steel_gauntlets',
    'iron_shield','concoction','antitoxin']);
  const chapterOf=game=>game.chapterNumber??(game.stage===11?10:game.stage===10?9:game.stage);
  // Later chapter saves also prove chapter six has been passed, including old
  // saves without its reward record. Victory in chapter six unlocks immediately.
  const steelUnlocked=game=>!!game.rewardedChapters?.includes(6)||chapterOf(game)>6||
    (chapterOf(game)===6&&game.phase==='victory'&&game.winner==='player');
  const trainingUnlocked=game=>!!game.rewardedChapters?.includes(3)||(game.chapterNumber===3&&game.phase==='victory');
  const unlocked=(game,p)=>p.id===trainingTicket.id?trainingUnlocked(game):earlyShelf.has(p.id)||steelShelf.has(p.id)&&steelUnlocked(game);
  const ticketAllowance=(clearedChapters=[])=>clearedChapters.length*2;
  const limit=(game,p)=>p.id===trainingTicket.id?ticketAllowance(game.rewardedChapters):p.limit;
  function remaining(game,p){
    const cap=limit(game,p);
    if(cap===null)return null;
    const purchased=p.id===trainingTicket.id?game.trainingTicketsPurchased:game.shopPurchases[p.id];
    return Math.max(0,cap-(purchased||0));
  }
  M.Shop=Object.freeze({products:Object.freeze(products),START_GOLD:3000,CHAPTER_REWARD:2000,TICKET:trainingTicket.id,trainingUnlocked,steelUnlocked,unlocked,ticketAllowance,remaining,
    get:id=>products.find(p=>p.id===id)||null,
    stock:game=>products.filter(p=>earlyShelf.has(p.id)||steelShelf.has(p.id)||p.id===trainingTicket.id).map(p=>({...p,item:item(p.id),locked:!unlocked(game,p),
      unlockLabel:p.id===trainingTicket.id?'第 3 关通关后开放':steelShelf.has(p.id)?'第 6 关通关后开放':'初始开放',
      limit:limit(game,p),remaining:remaining(game,p)}))});
})(window);
