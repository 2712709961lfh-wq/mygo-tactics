/* Talents are derived from level, with one personal talent that upgrades in place. */
(function (global) {
  'use strict';
  const M = global.MyGO = global.MyGO || {};
  const LEVEL = 15, UPGRADE_LEVEL = 25, COMMON_LEVEL = 10;
  const common = Object.freeze({name:'掌握战斗', description:'命中＋5、技巧＋1。技巧计入基础属性，命中适用于所有出手。'});
  const data = {
    tomori: {name:'勇气赞歌', description:'主动发起交战时力量＋3、命中＋15，持续本次交战。',
      upgrade:'主动发起交战时力量＋3、速度＋5、命中＋30，持续本次交战。'},
    anon: {name:'自信者光芒', description:'对速度与技巧之和严格低于自己的敌人，命中＋5，弓必杀＋10。首击、反击、追击均生效。',
      upgrade:'对速度与技巧之和严格低于自己的敌人，命中＋10，弓必杀＋10，弓威力提升50%（向下取整）。首击、反击、追击均生效。'},
    rana: {name:'哈气幸运猫', description:'攻速领先至少5点时回避＋10，领先超过7点时额外力量＋2。本次交战闪避后，后续反击及防守方追击必杀＋10，直到交战结束，不叠加。',
      upgrade:'攻速领先至少5点时回避＋20，领先超过7点时额外力量＋2。本次交战闪避后，后续反击及防守方追击必杀＋10，直到交战结束，不叠加。'},
    soyo: {name:'魔力觉醒', description:'魔力＋3。魔法命中后，交战结束时使存活目标守备、魔防−3，持续至下次我方阶段开始。重复命中刷新，不叠加。',
      upgrade:'魔力＋6。魔法命中后，交战结束时使存活目标守备、魔防−5，持续至下次我方阶段开始。重复命中刷新，不叠加。'},
    taki: {name:'拿好武器', description:'使用斧子时命中＋10、守备＋3，换用其他攻击手段时失效。',
      upgrade:'使用斧子时命中＋15、守备＋4、魔防＋4、力量＋5，换用其他攻击手段时失效。'},
    xueyue: {name:'冰霜剑意', description:'剑攻击造成实际伤害后，交战结束时使存活目标速度−6，持续两个完整的目标方回合。反击同样生效，重复施加刷新、不叠加。',
      upgrade:'剑命中＋10。剑攻击造成实际伤害后，交战结束时使存活目标速度−10，持续两个完整的目标方回合。反击同样生效，重复施加刷新、不叠加。'},
    nina: {name:'战斗爽', description:'拳套必杀＋5。每次击破敌人回复7 HP，不超过上限。反击击破同样生效。',
      upgrade:'拳套必杀＋7。每次击破敌人回复7 HP，必杀击破时改为回复最大HP的三分之一（向上取整），不超过上限。反击击破同样生效。'},
    nijika: {name:'妈妈守护', description:'恢复HP的治疗魔法最大射程＋1、回复量＋10。',
      upgrade:'恢复HP的治疗魔法最大射程＋2、回复量＋20。'},
    subaru: {name:'幸运女孩', description:'魔法必杀＋5。使用魔法时有25%几率保留次数，每次独立判定，仍须有剩余次数。',
      upgrade:'魔法必杀＋7。使用魔法或药品时有33%几率保留次数，每次独立判定，仍须有剩余次数。'}
  };
  for (const talent of Object.values(data)) Object.freeze(talent);
  Object.freeze(data);

  function get(u, slot = 1) {
    const personal = data[typeof u === 'string' ? u : u?.id];
    if (!personal) return null;
    if (slot === 0) return common;
    if (slot !== 1) return null;
    return tier(u) === 2 ? {...personal, name:personal.name+'+', description:personal.upgrade} : personal;
  }
  function active(u, slot = 1) {
    if (!data[u?.id] || u.side === 'enemy') return false;
    return slot === 0 ? u.level >= COMMON_LEVEL : slot === 1 && u.level >= LEVEL;
  }
  function tier(u) {
    if (!active(u)) return 0;
    return u.level >= UPGRADE_LEVEL ? 2 : 1;
  }
  function list(u) {
    if (!data[u?.id] || u.side === 'enemy') return [];
    const upgraded = tier(u) === 2;
    return [
      {slot:0, level:COMMON_LEVEL, ...common, active:active(u,0)},
      {slot:1, level:LEVEL, upgradeLevel:UPGRADE_LEVEL, ...get(u), active:active(u), upgraded}
    ];
  }
  // Character sheets show both descriptions while combat and level-ups use list().
  function detailRows(u) {
    const [shared, personal] = list(u);
    if (!personal) return [];
    const base = data[u.id];
    return [
      {name:shared.name, description:shared.description, label:'通用天赋', level:shared.level,
        unlocked:shared.active, status:shared.active?'已觉醒':'未觉醒'},
      {name:base.name, description:base.description, label:'个人天赋', level:personal.level,
        unlocked:personal.active, status:personal.upgraded?'强化前':personal.active?'已觉醒':'未觉醒'},
      {name:base.name+'+', description:base.upgrade, label:'天赋强化', level:personal.upgradeLevel,
        unlocked:personal.upgraded, status:personal.upgraded?'已强化':'未强化'}
    ];
  }
  function sync(u) {
    const before = u._talentBonuses || {};
    const next = {};
    if (active(u,0)) next.dex = 1;
    if (u.id === 'soyo' && tier(u)) next.mag = tier(u) * 3;
    for (const key of new Set([...Object.keys(before), ...Object.keys(next)])) {
      u[key] += (next[key] || 0) - (before[key] || 0);
    }
    u._talentBonuses = next;
  }

  const initiates = (u, context) => u?.id === context?.initiatorId;
  const axeTier = u => u?.id === 'taki' && u.weapon?.type === 'axe' ? tier(u) : 0;
  const healingSpell = s => ['heal','fortify'].includes(s?.effect);

  function rangeBonus(u,s) {
    return u.id === 'nijika' && healingSpell(s) ? tier(u) : 0;
  }
  function healingAmount(u,s,amount) {
    return amount + rangeBonus(u,s) * 10;
  }
  function preserveChance(u,kind) {
    if (u?.id !== 'subaru') return 0;
    const level = tier(u);
    if (level === 0 || (kind !== 'spell' && !(kind === 'consumable' && level === 2))) return 0;
    return level === 2 ? 33 : 25;
  }
  function canPreserve(u,kind) { return preserveChance(u,kind) > 0; }
  function preserveUse(u,kind,rng) {
    const chance = preserveChance(u,kind);
    return chance > 0 && rng.int(1,100) <= chance;
  }
  function confident(u,foe,context) {
    if (u?.id !== 'anon' || !tier(u) || !M.Grid.hostile(u,foe)) return false;
    const {speedOf,dexOf} = M.Combat;
    return speedOf(u,context) + dexOf(u,context) > speedOf(foe,context) + dexOf(foe,context);
  }
  function haqiBonus(u,context,foe) {
    return u?.id === 'rana' && tier(u) && M.Grid.hostile(u,foe) && context?.initiatorId === foe.id &&
      context.dodgedIds?.has(u.id) ? 10 : 0;
  }
  function critBonus(u,context,foe) {
    const level = tier(u);
    if (!level) return 0;
    if (u.id === 'anon' && u.weapon?.type === 'bow' && confident(u,foe,context)) return 10;
    if (u.id === 'rana') return haqiBonus(u,context,foe);
    if (u.id === 'nina' && u.weapon?.type === 'gauntlet' && u.weapon.kind !== 'unarmed') return level === 2 ? 7 : 5;
    if (u.id === 'subaru' && u.weapon?.kind === 'spell') return level === 2 ? 7 : 5;
    return 0;
  }
  function weaponMight(u,foe,context) {
    const might = u.weapon.might;
    return u.weapon.type === 'bow' && tier(u) === 2 && confident(u,foe,context) ? Math.floor(might * 1.5) : might;
  }
  function hitBonus(u,context,foe) {
    const level = tier(u);
    let bonus = active(u,0) ? 5 : 0;
    if (u.id === 'tomori' && initiates(u,context)) bonus += 15 * level;
    if (confident(u,foe,context)) bonus += 5 * level;
    if (axeTier(u)) bonus += level === 2 ? 15 : 10;
    if (u.id === 'xueyue' && level === 2 && u.weapon?.type === 'sword') bonus += 10;
    return bonus;
  }
  function avoidBonus(u,context) {
    return u?.id === 'rana' && context?.ranaAttackSpeedLead >= 5 ? 10 * tier(u) : 0;
  }
  function strBonus(u,map,context) {
    if (u.id === 'tomori' && tier(u) && initiates(u,context)) return 3;
    if (u.id === 'rana' && tier(u) && context?.ranaAttackSpeedLead > 7) return 2;
    return axeTier(u) === 2 ? 5 : 0;
  }
  function speedBonus(u,context) {
    return u.id === 'tomori' && tier(u) === 2 && initiates(u,context) ? 5 : 0;
  }
  function defBonus(u) {
    const level = axeTier(u);
    return level ? 2 + level : 0;
  }
  function resBonus(u) { return axeTier(u) === 2 ? 4 : 0; }

  const present = u => !!u && !u.dead && !u.escaped && u.hp > 0;
  const magicPenalty = u => u.status?.talentResDown || 0;
  const frostPenalty = u => u.status?.frostSpeedDown ? (u.status.frostStrength || 6) : 0;

  function afterMagic(attacker,target,hit,magic) {
    if (!hit || !magic || attacker.id !== 'soyo' || !tier(attacker) || !present(target) || !M.Grid.hostile(attacker,target)) return 0;
    const amount = tier(attacker) === 2 ? 5 : 3;
    target.status.talentResDown = amount;
    return amount;
  }
  function afterDamage(attacker,target,damage,hit,phase,weaponType = attacker.weapon?.type) {
    if (weaponType !== 'sword' || !hit || damage <= 0 || attacker.id !== 'xueyue' ||
      !tier(attacker) || !present(target) || !M.Grid.hostile(attacker,target)) return 0;
    const amount = tier(attacker) === 2 ? 10 : 6;
    target.status.frostStrength = amount;
    target.status.frostSpeedDown = 2;
    // A counter during the target's phase does not count that partial phase.
    if (phase === target.side) target.status.frostFresh = 1;
    else delete target.status.frostFresh;
    return amount;
  }
  function expireFrost(u) {
    if (u.status.frostFresh) { delete u.status.frostFresh; return; }
    if (u.status.frostSpeedDown && --u.status.frostSpeedDown === 0) {
      delete u.status.frostSpeedDown;
      delete u.status.frostStrength;
    }
  }
  function killHealing(u,target,crit,hp = u.hp) {
    if (u.id !== 'nina' || !tier(u) || u.dead || hp <= 0 || target.side !== 'enemy') return 0;
    const amount = tier(u) === 2 && crit ? Math.ceil(u.maxHp / 3) : 7;
    return Math.max(0, Math.min(amount,u.maxHp-hp));
  }
  function onKill(u,target,killed,crit) {
    const restored = killed ? killHealing(u,target,crit) : 0;
    u.hp += restored;
    return restored;
  }
  function penalty(u,key,amount) { return u.status?.[key] ? amount : 0; }

  M.Talents = Object.freeze({LEVEL, UPGRADE_LEVEL, common, data, get, active, tier, list, detailRows, sync, penalty,
    healingSpell, rangeBonus, canPreserve, preserveUse, healingAmount, confident, haqiBonus, weaponMight,
    defBonus, resBonus, critBonus, hitBonus, avoidBonus, strBonus, speedBonus,
    magicPenalty, frostPenalty, afterMagic, afterDamage, expireFrost, killHealing, onKill});
})(window);
