/* Fire Emblem: Three Houses playable class catalogue.
 * Beginner/intermediate/advanced follow the custom roster as of v5.33.0.
 * Master classes replaced with ten custom classes in v5.35.0. Retired definitions only migrate old saves
 * and preserve authored enemy templates; they cannot be certified.
 * Ordinary certification uses level + seal; special prerequisites remain.
 * Certified classes can be reused. See docs/CLASSES.md for reference boundaries.
 */
(function (global) {
  'use strict';
  const M = global.MyGO = global.MyGO || {};
  const tiers = Object.freeze([
    {id:'base', name:'特殊初始', level:1},
    {id:'beginner', name:'初级', level:5},
    {id:'intermediate', name:'中级', level:10},
    {id:'advanced', name:'高级', level:20},
    {id:'master', name:'最高级', level:30}
  ].map(Object.freeze));
  // id, Chinese label, English label, certification skills / unlock condition,
  // teaching specialties, base movement, magic availability, gender restriction.
  const rows = {
    base: [
      ['commoner','平民','Commoner','初始职业','无',4,true],
      ['noble','贵族','Noble','初始职业','无',4,true]
    ],
    beginner: [
      ['myrmidon','剑客','Myrmidon','剑术 D','剑',4,false],
      ['soldier','士兵','Soldier','枪术 D','枪',4,false],
      ['fighter','战士','Fighter','斧术 / 弓术 / 格斗术任一 D','斧、弓、格斗',4,false],
      ['monk','魔法师','Monk','理学 / 信仰任一 D','理学、信仰',4,true]
    ],
    intermediate: [
      ['dancer','舞者','Dancer','舞者转职证','剑、指挥',6,true],
      ['mercenary','佣兵','Mercenary','剑术 C','剑、斧',5,false],
      ['thief','盗贼','Thief','剑术 C','剑、弓',5,false],
      ['armored_knight','重骑士','Armored Knight','斧术 C、重装 D','枪、斧、重装',4,false],
      ['cavalier','战马骑士','Cavalier','枪术 C、马术 D','剑、枪、马术',7,false],
      ['brigand','土匪','Brigand','斧术 C','斧、格斗',5,false],
      ['archer','弓箭手','Archer','弓术 C','剑、弓',5,false],
      ['brawler','拳斗士','Brawler','格斗术 C','斧、格斗',5,false],
      ['mage','术师','Mage','理学 C','理学、信仰',4,true],
      ['dark_mage','暗术师','Dark Mage','理学 C；消耗暗魔法准考证','理学、信仰',4,true,'男'],
      ['priest','牧师','Priest','信仰 C','理学、信仰',4,true],
      ['pegasus_knight','天翼兵','Pegasus Knight','枪术 C、飞行 D','剑、枪、飞行',6,false,'女']
    ],
    advanced: [
      ['hero','勇者','Hero','剑术 B、斧术 C','剑、斧',5,false,'男'],
      ['swordmaster','剑圣','Swordmaster','剑术 A','剑',5,false],
      ['assassin','暗杀者','Assassin','剑术 B、弓术 C','剑、弓',6,false],
      ['fortress_knight','要塞','Fortress Knight','斧术 B、重装 B','枪、斧、重装',4,false],
      ['paladin','圣骑士','Paladin','枪术 B、马术 B','剑、枪、马术',8,false],
      ['wyvern_rider','飞龙骑士','Wyvern Rider','斧术 B、飞行 C','枪、斧、飞行',7,false],
      ['warrior','勇士','Warrior','斧术 A','斧',5,false],
      ['sniper','狙击手','Sniper','弓术 A','弓',5,false],
      ['grappler','综合格斗家','Grappler','格斗术 A','格斗',6,false,'男'],
      ['warlock','术士','Warlock','理学 A','理学、信仰',4,true],
      ['dark_bishop','暗主教','Dark Bishop','理学 A；已取得暗术师资格；消耗暗魔法准考证','理学、信仰',4,true,'男'],
      ['bishop','主教','Bishop','信仰 A','理学、信仰',4,true]
    ],
    master: [
      ['falcon_knight','圣飞马骑士','Falcon Knight','剑术 C、枪术 A、飞行 B+','剑、枪、飞行',8,false,'女'],
      ['wyvern_lord','飞龙将领','Wyvern Lord','枪术 C、斧术 A、飞行 A','枪、斧、飞行',8,false],
      ['mortal_savant','墓志','Mortal Savant','剑术 A、理学 B+','剑、理学',6,true],
      ['great_knight','英勇骑士','Great Knight','斧术 B+、重装 A、马术 B+','枪、斧、重装',7,false],
      ['bow_knight','弓骑士','Bow Knight','枪术 C、弓术 A、马术 A','枪、弓、马术',8,false],
      ['dark_knight','黑暗骑士','Dark Knight','枪术 C、理学 B+、马术 A','枪、理学、马术',7,true],
      ['holy_knight','神圣骑士','Holy Knight','枪术 C、信仰 B+、马术 A','枪、信仰、马术',7,true],
      ['gremory','格莫瑞','Gremory','理学 A、信仰 A','理学、信仰',5,true,'女'],
      ['war_master','战争将领','War Master','斧术 A、格斗术 A','斧、格斗',6,false,'男'],
      ['trickster','诈术师','Trickster','剑术 B、信仰 B；已取得盗贼资格','剑、信仰',5,true],
      ['war_monk','战争僧侣','War Monk','格斗术 B+、信仰 C+','斧、格斗、信仰',6,true,'男'],
      ['war_cleric','战争修女','War Cleric','格斗术 B+、信仰 C+','斧、格斗、信仰',6,true,'女'],
      ['dark_flier','暗天马骑士','Dark Flier','理学 B+、飞行 C','剑、理学、飞行',7,true,'女'],
      ['valkyrie','瓦尔基里','Valkyrie','理学 B、马术 B','理学、信仰、马术',6,true,'女']
    ]
  };
  const oldMasterIds=rows.master.map(row=>row[0]);
  const customMaster=[
    ['star_swordsman','星之剑士','Star Swordsman','最高级转职证','剑',5,false],
    ['spellblade_soul','封魔剑魂','Spellblade Soul','首次转职暂未开放','剑',5,false],
    ['saint_fighter','圣斗士','Saint Fighter','最高级转职证','格斗、斧',5,false],
    ['radiant_ranger','神光游侠','Radiant Ranger','最高级转职证','弓',5,false],
    ['ghost_dancer','鬼舞者','Ghost Dancer','首次转职暂未开放','剑、弓',5,false],
    ['holy_skywing','神圣天翼兵','Holy Skywing','最高级转职证','剑、枪、弓、飞行',7,false],
    ['black_skywing','黑天翼兵','Black Skywing','最高级转职证','黑魔法、暗魔法、飞行',7,true],
    ['archbishop','大主教','Archbishop','最高级转职证','黑魔法、白魔法',5,true],
    ['tyrant','暴君','Tyrant','首次转职暂未开放','斧',5,false],
    ['emperor','皇帝','Emperor','最高级转职证','剑、斧、枪',5,false]
  ];
  rows.master.push(...customMaster);
  const lockedIds=new Set(['spellblade_soul','ghost_dancer','tyrant']);
  const customIds=new Set(customMaster.map(row=>row[0]));
  const classSkills={
    star_swordsman:['星闪','装备剑时，必杀＋10、命中＋15。'],
    spellblade_soul:['魔剑／剑术精通','魔剑：使用剑攻击时，以目标有效守备与魔防中较低的一项计算伤害；攻击属性仍按武器类型决定。剑术精通：装备剑时命中＋10。'],
    saint_fighter:['圣拳','装备拳套时，回避＋10。'],
    radiant_ranger:['狙击／弓术大师','狙击：弓的最大射程＋1。弓术大师：装备弓时命中＋20。'],
    ghost_dancer:['跳舞','让相邻已行动的同伴再次行动，速度、技巧各＋5，持续至本次所属阶段结束；不能对另一名鬼舞者使用。'],
    holy_skywing:['御风','有效速度比敌人高至少7时，对该敌人的命中＋20、回避＋10。'],
    black_skywing:['黑魔加护','黑魔法、暗魔法每章使用上限为通常的3倍；命中敌人后施加魔封，使其无法使用任何魔法，持续至目标下一次所属阶段结束。不能使用白魔法。'],
    archbishop:['神魔加护','白魔法每章使用上限翻倍；使用攻击型白魔法时必杀＋10、命中＋10。可使用黑魔法，不能使用暗魔法。'],
    tyrant:['血斩','装备斧时命中＋20；每次斧攻击命中后，回复实际造成HP损失的50%（向下取整）。'],
    emperor:['后击毙命','作为防守方反击（包括防守追击）时，命中＋20、力量＋5。']
  };
  const growthCorrections={
    star_swordsman:{maxHp:20,str:10,spd:15,dex:15,def:5,lck:5},
    spellblade_soul:{maxHp:15,str:10,mag:10,spd:15,dex:15,res:10,lck:5},
    saint_fighter:{maxHp:20,str:15,spd:10,dex:10,def:5,res:5,lck:5},
    radiant_ranger:{maxHp:15,str:5,spd:20,dex:10,lck:5},
    ghost_dancer:{maxHp:10,str:5,mag:5,spd:25,dex:15,res:5},
    holy_skywing:{maxHp:20,str:10,mag:5,spd:15,dex:10,res:10,lck:10},
    black_skywing:{maxHp:15,mag:15,spd:10,dex:15,res:10,lck:5},
    archbishop:{maxHp:15,mag:25,spd:10,dex:5,res:10,lck:5},
    tyrant:{maxHp:25,str:25,spd:5,dex:5,def:10,res:-5},
    emperor:{maxHp:35,str:20,dex:5,def:30,spd:-10}
  };
  for(const r of Object.values(growthCorrections))Object.freeze(r);
  const dlc = new Set(['trickster','war_monk','war_cleric','dark_flier','valkyrie']);
  const cavalry = new Set(['cavalier','paladin','great_knight','bow_knight','dark_knight','holy_knight','valkyrie']);
  const flying = new Set(['pegasus_knight','wyvern_rider','falcon_knight','wyvern_lord','dark_flier','holy_skywing','black_skywing']);
  const armored = new Set(['armored_knight','fortress_knight','great_knight']);
  const sealFor=(id,tier)=>lockedIds.has(id)?null:id==='dancer'?'dancer_seal':['dark_mage','dark_bishop'].includes(id)?'dark_seal':dlc.has(id)?'abyssian_seal':({beginner:'beginner_seal',intermediate:'intermediate_seal',advanced:'advanced_seal',master:'master_seal'}[tier]||null);
  const sealNames={beginner_seal:'初级转职证',intermediate_seal:'中级转职证',advanced_seal:'高级转职证',master_seal:'最高级转职证',dark_seal:'暗魔法转职证',abyssian_seal:'地下转职证',dancer_seal:'舞者转职证'};
  const retiredIds = new Set(['dancer','armored_knight','cavalier','dark_mage','paladin','wyvern_rider','warrior','dark_bishop',...oldMasterIds]);
  // The complete old metadata is private: no retired class enters the UI,
  // reclass APIs, mastery catalogue or player growth tables.
  const definitions = tiers.flatMap(tier => rows[tier.id].map(row => Object.freeze({
    id:row[0], name:row[1], en:row[2], tier:tier.id, tierName:tier.name,
    minLevel:tier.level, referenceRequirements:row[3],
    seal:sealFor(row[0],tier.id), prerequisite:row[0]==='dark_bishop'?'dark_mage':row[0]==='trickster'?'thief':null,
    firstCertificationLocked:lockedIds.has(row[0]),custom:customIds.has(row[0]),
    skill:classSkills[row[0]]?Object.freeze({name:classSkills[row[0]][0],description:classSkills[row[0]][1]}):null,
    requirements:lockedIds.has(row[0])?'Lv.30 · 首次转职暂未开放':row[0]==='dancer'?'舞者转职证':tier.id==='base'?'初始职业，无需转职证':'Lv.'+tier.level+' · '+sealNames[sealFor(row[0],tier.id)]+(row[0]==='dark_bishop'?' · 需暗术师资格':row[0]==='trickster'?' · 需盗贼资格':''),
    specialties:row[4], move:row[5],
    magic:row[6], magicSchools:row[0]==='black_skywing'?Object.freeze(['black','dark']):row[0]==='archbishop'?Object.freeze(['black','faith']):null, gender:row[7] || null, dlc:dlc.has(row[0]),
    movement:flying.has(row[0])?'飞行':cavalry.has(row[0])?'骑乘':'步行',
    tags:Object.freeze([...(cavalry.has(row[0])?['cavalry']:[]),...(flying.has(row[0])?['flying']:[]),...(armored.has(row[0])?['armor']:[])])
  })));
  const legacyById = new Map(definitions.map(item => [item.id, item]));
  const items = Object.freeze(definitions.filter(item => !retiredIds.has(item.id)));
  const byId = new Map(items.map(item => [item.id, item]));
  const paths = Object.freeze({
    tomori:'剑客 → 佣兵 / 盗贼 → 剑圣 / 暗杀者 → 星之剑士',
    anon:'战士 → 弓箭手 → 狙击手 → 神光游侠',
    rana:'士兵 → 天翼兵 → 神圣天翼兵',
    soyo:'魔法师 → 术师 / 牧师 → 术士 / 主教 → 大主教 / 黑天翼兵',
    taki:'战士 → 土匪 → 要塞 → 圣斗士 / 皇帝',
    xueyue:'剑客 → 佣兵 / 盗贼 → 剑圣 / 暗杀者 → 星之剑士',
    subaru:'术师 → 术士 / 主教 → 大主教 / 黑天翼兵'
  });
  function apply(u,id){
    const job=byId.get(id);if(!job)throw Error('未知职业');
    u.combatArtId=null;if(u.status){delete u.status.classNoCounter;delete u.status.classRangerAvoid;}u.classId=id;u.className=job.name;u.move=job.move;
    u.tags=u.tags.filter(t=>!['armor','flying','cavalry'].includes(t)).concat(job.tags);
    const names={sword:'剑',lance:'枪',axe:'斧',bow:'弓',gauntlet:'格斗'};
    u.weaponTypes=Object.keys(names).filter(k=>job.specialties.split('、').includes(names[k]));
    if(!u.weaponTypes.length&&!job.custom)u.weaponTypes=['sword'];
    u.certifiedClasses=u.certifiedClasses||[];
    if(!u.certifiedClasses.includes(id))u.certifiedClasses.push(id);
    M.Inventory.learn(u);M.Inventory.sync(u);
  }
  function restore(u,s){
    u.certifiedClasses=[u.classId].filter(Boolean);
    if(!s)return [];
    if(s.version!==1||!Array.isArray(s.certified)||new Set(s.certified).size!==s.certified.length)throw Error('存档职业资格无效');
    if(!u.classId){if(s.id!==null||s.certified.length)throw Error('存档职业无效');return [];}
    // Authored enemy jobs do not use player certification level requirements.
    // Their identity remains locked to the mission template when loading.
    if(u.side==='enemy'){
      if(s.id!==u.classId||s.certified.length!==1||s.certified[0]!==u.classId)throw Error('存档敌方职业无效');
      return [];
    }
    for(const id of s.certified){const job=legacyById.get(id);
      if(!job||u.level<job.minLevel||job.gender&&job.gender!==u.gender||job.prerequisite&&!s.certified.includes(job.prerequisite))throw Error('存档职业资格无效');
    }
    if(!s.certified.includes(s.id))throw Error('存档职业资格缺失');
    const retired=s.certified.filter(id=>retiredIds.has(id));
    u._retiredClassId=retiredIds.has(s.id)?s.id:null;
    const current=retiredIds.has(s.id)?u.classId:s.id;
    u.certifiedClasses=s.certified.filter(id=>!retiredIds.has(id));
    if(!u.certifiedClasses.includes(current))u.certifiedClasses.push(current);
    // Preserve the original weapon specialism for units that have never changed class.
    if(current!==u.classId||s.certified.length>1)apply(u,current);
    return retired;
  }
  function bonus(u,key,context={},foe){
    let n=0;const job=u.classId,sword=u.weapon?.type==='sword',axe=u.weapon?.type==='axe';
    if(job==='star_swordsman'&&sword)n+=key==='hit'?15:key==='crit'?10:0;
    if(job==='spellblade_soul'&&sword&&key==='hit')n+=10;
    if(job==='saint_fighter'&&u.weapon?.type==='gauntlet'&&key==='avoid')n+=10;
    if(job==='radiant_ranger'&&u.weapon?.type==='bow'&&key==='hit')n+=20;
    if(job==='holy_skywing'&&['hit','avoid'].includes(key)&&foe&&M.Combat.speedOf(u)-M.Combat.speedOf(foe)>=7)n+=key==='hit'?20:key==='avoid'?10:0;
    if(job==='tyrant'&&axe&&key==='hit')n+=20;
    if(job==='emperor'&&context.initiatorId&&context.initiatorId!==u.id)n+=key==='hit'?20:key==='str'?5:0;
    if(job==='archbishop'&&['crit','hit'].includes(key)&&u.weapon?.kind==='spell'&&M.Magic.get(u.weapon.id)?.school==='faith'&&!u.weapon.support)n+=10;
    if(u.status?.classDance&&['spd','dex'].includes(key))n+=5;
    return n;
  }
  function spellCap(u,spell){const data=M.Magic.get(spell.id)||spell,base=data.uses;return base*(u.classId==='black_skywing'&&['black','dark'].includes(data.school)?3:u.classId==='archbishop'&&data.school==='faith'?2:1);}
  function rangeOf(u,range){return u.classId==='radiant_ranger'&&u.weapon?.type==='bow'?[range[0],range[1]+1]:range;}
  function strikeEffects(a,b,strike){
    strike.classHealing=0;
    if(!strike.hit)return;
    if(a.classId==='black_skywing'&&b.hp>0){b.status.classMagicSeal=1;strike.classMagicSeal=true;}
    if(a.classId==='tyrant'&&strike.weaponType==='axe'){
      const actual=Math.min(Math.max(0,b.hp-(b.hpFloor||0)),strike.finalDamage);
      strike.classHealing=Math.min(a.maxHp-a.hp,Math.floor(actual/2));a.hp+=strike.classHealing;
    }
  }
  M.Classes = Object.freeze({bonus,spellCap,rangeOf,strikeEffects,growthCorrections:Object.freeze(growthCorrections),tiers, items, paths,apply,restore,
    get:id => byId.get(id) || null,
    retired:id => retiredIds.has(id) ? legacyById.get(id) : null,
    forUnit:u => byId.get(u.classId) || (u.side==='enemy' ? legacyById.get(u.classId) : null) || null,
    query:tier => items.filter(item => !tier || item.tier === tier)
  });
})(window);
