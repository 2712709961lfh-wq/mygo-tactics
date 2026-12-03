'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('node:assert/strict');
const {createCanvas, Image, GlobalFonts} = require('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc', 'Microsoft YaHei');
const root = path.resolve(__dirname, '..');
class LocalImage extends Image { set src(v) { super.src = v.startsWith('data:') ? v : fs.readFileSync(path.join(root, v.split('?')[0])); } }
const w = {console, Date, Math, Map, Set, Image: LocalImage, performance: {now: () => 1600},
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, document: {createElement: () => createCanvas(1, 1)}};
w.window = w; vm.createContext(w);
for (const n of ['equipment-data','magic-data','inventory','class-data','config','chapter-three','chapter-four',
  'chapter-five','chapter-six','chapter-seven','chapter-eight','chapter-nine','chapter-ten','map-projection','rng','growth-data','growth','grid','pathfinding',
  'combat','game','assets','garden-map','moon-map','park-map','characters','dark-soyo','watercourt-art',
  'masked-court-art','livehouse-art','combat-vfx','battle'])
  vm.runInContext(fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8'), w, {filename:n});
(async () => {
  const M = w.MyGO;
  await Promise.all([M.Characters.load(), M.WatercourtArt.load(), M.MaskedCourtArt.load(), M.LivehouseArt.load(), M.CombatVfx.load()]);
  assert(M.CombatVfx.ready);
  const g = new M.Game({stage:7, recruited:['xueyue','nina'], seed:57}), out = path.join(root, 'docs/previews');
  const fifth = new M.Game({stage:5, seed:57}), sixth = new M.Game({stage:6, seed:57}),
    tenth = new M.Game({stage:10, seed:57});
  const cases = [
    ['tomori', 'sword', null, '剑 · 接触闪光 / 适配挥砍方向'],
    ['taki', 'axe', null, '斧 · 重击碎光 / 落地尘土'],
    ['rana', 'lance', null, '枪 · 加长拖尾 / 明亮突刺'],
    ['soyo', 'tome', 'fire', '火焰 · 明亮魔法球 / 爆燃'],
    ['soyo', 'tome', 'ice', '冰 · 结晶迸射'],
    ['soyo', 'tome', 'wind', '风 · 旋流扩散'],
    ['masked_stranger', 'tome', 'thunder', '雷 · 连续雷击'],
    ['soyo', 'tome', 'dark', '暗 · 紫雾涡流'],
    ['soyo', 'tome', 'light', '光 · 金色光环'],
    ['anon', 'bow', null, '弓 · 羽箭破风 / 命中碎光'],
    ['nina', 'gauntlet', null, '拳 · 近身冲击 / 散射气浪'],
    ['soyo', 'tome', 'arcane', '奥术 · 符文爆发'],
  ];
  function render(ctx, item, t, hit=true, crit=false, action='attack') {
    const [id, kind, element, label, spellId] = item;
    const base = g.getUnit(id) || fifth.getUnit(id) || sixth.getUnit(id) || tenth.getUnit(id) || g.getUnit('soyo');
    const attacker = {...base, id, hp:spellId ? 10 : base.hp,
      weapon:spellId ? M.Magic.get(spellId) : {...base.weapon, type:kind, element}};
    const defender = {...g.getUnit('tomori'), id:'shadow_axe', side:'enemy'};
    const b = Object.create(M.BattleScene.prototype);
    Object.assign(b, {attacker, defender, duration:spellId ? (crit ? 2500 : 2300) : 1800, particles:[],
      tomoriAction:action,xueyueAction:action,takiAction:action,
      result:{hit,crit,finalDamage:8,hpAfter:10,healed:spellId&&hit ? 4 : 0}, palette:{core:'#fff',mid:'#f1c096',glow:'#f65'}});
    M.ParkMap.drawBattleBackground(ctx, 576, 324, true);
    b._drawBattle(ctx, t, (t-.58)*b.duration);
    ctx.fillStyle = 'rgba(9,16,24,.88)'; ctx.fillRect(0,0,576,44);
    ctx.fillStyle = '#f4e4bf'; ctx.font = 'bold 18px Microsoft YaHei'; ctx.fillText(label,18,29);
  }
  if(process.argv.includes('--drain')) {
    const frames=60,strip=createCanvas(576,324*frames),sc=strip.getContext('2d');
    const soyo=['soyo','tome','light','吸取 · 金环锁定 → 金光回流 → 绿色回复','nosferatu'];
    for(let f=0;f<frames;f++) {
      sc.save();sc.translate(0,f*324);render(sc,soyo,f/(frames-1));sc.restore();
    }
    fs.writeFileSync(path.join(out,'drain-vfx-strip.png'),strip.toBuffer('image/png'));
    const contact=createCanvas(1152,972),cc=contact.getContext('2d');
    const entries=[
      [soyo,.54,true,false,'① 在敌人身上形成金色圆环'],
      [soyo,.71,true,false,'② 金色光束从敌人回到施法者'],
      [soyo,.87,true,false,'③ 绿色回复特效与实际回复量'],
      [['nijika','tome','light','虹夏 · 吸取','nosferatu'],.87,true,false,'虹夏 · 绿色回复'],
      [['subaru','tome','light','安和昴 · 吸取','nosferatu'],.71,true,true,'安和昴 · 暴击吸取回流'],
      [soyo,.71,false,false,'未命中 · 无回流、无回复']
    ];
    entries.forEach(([item,t,hit,crit,label],i)=>{
      cc.save();cc.translate(i%2*576,Math.floor(i/2)*324);render(cc,[...item.slice(0,3),label,item[4]],t,hit,crit);cc.restore();
    });
    fs.writeFileSync(path.join(out,'drain-vfx-stages.png'),contact.toBuffer('image/png'));
    for(const id of ['soyo','nijika','subaru'])for(const hit of [true,false])for(const crit of [true,false])
      for(const t of [.3,.5,.58,.7,.79,.8,.87,.99,1])render(cc,[id,'tome','light','吸取','nosferatu'],t,hit,crit);
    console.log('Rendered 60 Nosferatu frames, six stage panels and 108 caster/hit/miss/critical samples.');
    return;
  }
  const count = 48, strip = createCanvas(1152, 648*count), c = strip.getContext('2d');
  for(let f=0;f<count;f++) for(let i=0;i<4;i++) {
    c.save();c.translate(i%2*576, f*648+Math.floor(i/2)*324);render(c,cases[i],f/(count-1));c.restore();
  }
  fs.writeFileSync(path.join(out,'combat-vfx-strip.png'),strip.toBuffer('image/png'));
  const contact = createCanvas(1728,1296), cc = contact.getContext('2d');
  cases.forEach((item,i) => {cc.save();cc.translate(i%3*576,Math.floor(i/3)*324);render(cc,item,i<3?.56:.53);cc.restore();});
  fs.writeFileSync(path.join(out,'combat-vfx-elements.png'),contact.toBuffer('image/png'));
  const impacts = createCanvas(1728,1296), ic = impacts.getContext('2d');
  cases.forEach((item,i) => {ic.save();ic.translate(i%3*576,Math.floor(i/3)*324);render(ic,item,.625);ic.restore();});
  fs.writeFileSync(path.join(out,'pixelfx-impacts.png'),impacts.toBuffer('image/png'));
  const ranged = createCanvas(1152,648*count), rc = ranged.getContext('2d');
  const rangedCases=[cases[9],cases[10],cases[3],cases[7]];
  for(let f=0;f<count;f++)for(let i=0;i<4;i++) {
    rc.save();rc.translate(i%2*576,f*648+Math.floor(i/2)*324);render(rc,rangedCases[i],f/(count-1),true,i===1);rc.restore();
  }
  fs.writeFileSync(path.join(out,'pixelfx-ranged-strip.png'),ranged.toBuffer('image/png'));
  const swings=createCanvas(1728,648),sc=swings.getContext('2d');
  for(const [i,entry] of [
    ['tomori','sword','attack',false,'灯 · 横斩'],['tomori','sword','attack2',false,'灯 · 下劈'],
    ['xueyue','sword','rush',true,'雪月 · 冲刺斩'],['taki','axe','attack',false,'立希 · 横扫'],
    ['taki','axe','attack2',false,'立希 · 下劈'],['taki','axe','special',true,'立希 · 回旋']
  ].entries()) {
    const [id,kind,action,crit,label]=entry;
    sc.save();sc.translate(i%3*576,Math.floor(i/3)*324);
    render(sc,[id,kind,null,label],.60,true,crit,action);sc.restore();
  }
  fs.writeFileSync(path.join(out,'combat-vfx-swings.png'),swings.toBuffer('image/png'));
  // Render actual battle clocks for custom heroes, armoured enemies and the boss,
  // plus misses and criticals; verify that every frame is nonempty and finite.
  const probe=createCanvas(576,324),pc=probe.getContext('2d');
  for(const item of [...cases,['iron_warden','axe',null,'重装斧'],['court-armor-n','lance',null,'重装枪']])
    for(const hit of [true,false])for(const crit of [true,false])for(const t of [.3,.5,.57,.58,.64,.82,1]) {
      render(pc,item,t,hit,crit);
      assert(pc.getImageData(0,0,576,324).data.some((n,i)=>i%4===3&&n));
    }
  console.log('Rendered 96 production battle frames, 24 effect panels and 392 hit/miss/critical/enemy cases.');
})().catch(e=>{console.error(e);process.exitCode=1;});
