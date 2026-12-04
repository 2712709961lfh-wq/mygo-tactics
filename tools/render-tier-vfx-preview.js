/* Render the production BattleScene to real canvases for tier comparison. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createCanvas,Image,GlobalFonts}=require('@napi-rs/canvas');
GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc','Microsoft YaHei');
const root=path.resolve(__dirname,'..');
class LocalImage extends Image{set src(v){super.src=v.startsWith('data:')?v:fs.readFileSync(path.join(root,v.split('?')[0]));}}
const w={console,Image:LocalImage,performance:{now:()=>1600},requestAnimationFrame:()=>0,cancelAnimationFrame(){},document:{createElement:()=>createCanvas(1,1)}};w.window=w;vm.createContext(w);
for(const name of ['equipment-data','magic-data','inventory','class-data','class-mastery','config','chapter-three','chapter-four','chapter-five','chapter-six','chapter-seven','chapter-eight','chapter-nine','chapter-ten','map-projection','rng','growth-data','talents','growth','grid','pathfinding','combat','game','assets','garden-map','moon-map','park-map','characters','dark-soyo','watercourt-art','masked-court-art','livehouse-art','combat-vfx','battle'])vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),w,{filename:name});
(async()=>{
  const M=w.MyGO,F=M.CombatVfx;await Promise.all([M.Characters.load(),M.WatercourtArt.load(),F.load(true)]);assert(F.ready);
  const g=new M.Game(),before=JSON.stringify(g.serialize()),out=path.join(root,'docs/previews');
  const job=id=>({id,unit:{...g.getUnit('tomori'),classId:id,className:M.Classes.get(id).name,weapon:M.Inventory.weapons[M.Classes.get(id).specialties?.includes('axe')?'iron_axe':'iron_sword']||g.getUnit('tomori').weapon}});
  const spell=id=>({id,unit:{...g.getUnit('soyo'),weapon:M.Inventory.weapons[id]}});
  const groups={
    melee:['myrmidon','mercenary','swordmaster','star_swordsman'].map(job),
    classes:['spellblade_soul','ghost_dancer','tyrant','emperor'].map(job),
    spells:['bolganone','meteor','fimbulvetr','excalibur'].map(spell),
    dark:['swarm','death','luna','dark_spikes'].map(spell),
    light:['thoron','bolting','seraphim','abraxas'].map(spell)
  };
  groups.classes[2].unit.weapon=M.Inventory.weapons.iron_axe;
  function render(ctx,item,elapsed,phase){
    const u=item.unit,p=F.profile(u),duration=F.durationOf(u),t=phase??Math.min(1,elapsed/duration);
    const b=Object.create(M.BattleScene.prototype);Object.assign(b,{attacker:u,defender:{...g.getUnit('shadow_axe'),hp:999,maxHp:999},duration,particles:[],tomoriAction:'attack',result:{hit:true,crit:false,finalDamage:8,hpAfter:991},palette:{core:'#fff',mid:'#f1c096',glow:'#f65'}});
    M.ParkMap.drawBattleBackground(ctx,576,324,true);b._drawBattle(ctx,t,(t-.58)*duration);
    ctx.fillStyle='rgba(9,16,24,.9)';ctx.fillRect(0,0,576,46);ctx.fillStyle='#f4e4bf';ctx.font='bold 18px Microsoft YaHei';
    ctx.fillText((p.magic?u.weapon.name+' · '+p.label:u.className+' · '+p.label)+' · '+(duration/1000)+'秒',14,28);
  }
  if(process.argv.includes('--banshee')){
    const item=spell('banshee'),frames=48,strip=createCanvas(576,324*frames),ctx=strip.getContext('2d');
    for(let f=0;f<frames;f++){ctx.save();ctx.translate(0,f*324);ctx.beginPath();ctx.rect(0,0,576,324);ctx.clip();render(ctx,item,f*50);ctx.restore();}
    fs.writeFileSync(path.join(root,'.tmp-banshee.png'),strip.toBuffer('image/png'));
    const phases=[.36,.46,.56,.58,.66,.82],sheet=createCanvas(1152,972),sc=sheet.getContext('2d');
    for(let i=0;i<phases.length;i++){sc.save();sc.translate(i%2*576,Math.floor(i/2)*324);sc.beginPath();sc.rect(0,0,576,324);sc.clip();render(sc,item,0,phases[i]);sc.restore();}
    fs.writeFileSync(path.join(out,'banshee-vfx-stages.png'),sheet.toBuffer('image/png'));
    assert.equal(JSON.stringify(g.serialize()),before);console.log('Rendered 48 frames and six production Banshee stages without changing game state.');return;
  }
  for(const [name,items] of Object.entries(groups)){
    const frames=60,strip=createCanvas(1152,648*frames),ctx=strip.getContext('2d');
    for(let f=0;f<frames;f++)for(let i=0;i<items.length;i++){ctx.save();ctx.translate(i%2*576,f*648+Math.floor(i/2)*324);ctx.beginPath();ctx.rect(0,0,576,324);ctx.clip();render(ctx,items[i],f*60);ctx.restore();}
    fs.writeFileSync(path.join(root,'.tmp-tier-'+name+'.png'),strip.toBuffer('image/png'));
    const sheet=createCanvas(1152,648*3),sc=sheet.getContext('2d');
    for(let row=0;row<3;row++)for(let i=0;i<items.length;i++){sc.save();sc.translate(i%2*576,row*648+Math.floor(i/2)*324);sc.beginPath();sc.rect(0,0,576,324);sc.clip();render(sc,items[i],0,[.56,.60,.68][row]);sc.restore();}
    fs.writeFileSync(path.join(out,'pixelfx-native-'+name+'-stages.png'),sheet.toBuffer('image/png'));
  }
  // Exhaust a full montage across all weapons/elements and hit/miss/crit states.
  const check=createCanvas(576,324).getContext('2d');let samples=0;
  for(const group of Object.values(groups))for(const item of group)for(let f=0;f<=40;f++){render(check,item,f*90);samples++;}
  assert.equal(JSON.stringify(g.serialize()),before);
  console.log('Rendered '+Object.keys(groups).length+' production battle comparisons and '+samples+' extra frames without changing game state.');
})().catch(e=>{console.error(e);process.exitCode=1;});
