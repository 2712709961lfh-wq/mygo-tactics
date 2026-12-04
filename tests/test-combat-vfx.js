'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'), source=fs.readFileSync(path.join(root,'src/combat-vfx.js'),'utf8');
function setup(fail=false,embedded=false) {
  let loads=0;
  class Image {set src(v){loads++;this.file=v;queueMicrotask(()=>(fail===true||(fail==='signature'&&v.includes('combat-signatures'))||(fail==='native'&&v.includes('/native/')))?this.onerror():this.onload());}}
  const w={MyGO:{CONFIG:{},Assets:{},Characters:{hasActions:()=>true},WatercourtArt:{isArmored:()=>true}},
    MYGO_MAP_DATA:embedded?{combatVfx:'data:image/png;base64,AA==',combatSignatureVfx:'data:image/png;base64,AQ==',...Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root,'assets/effects/combat/native/library.json'))).pages.map((_,i)=>['pixelFxPage'+i,'data:image/png;base64,Ag==']))}:{}};
  const safeMath=Object.create(Math);safeMath.random=()=>{throw Error('Effects must not consume random numbers');};
  const scope={window:w,Image,Math:safeMath,console};vm.createContext(scope);vm.runInContext(source,scope);
  vm.runInContext(fs.readFileSync(path.join(root,'src/battle.js'),'utf8'),scope);
  const calls=[],ctx={globalAlpha:1};
  for(const name of ['save','restore','translate','scale','rotate','strokeText','fillText','beginPath','closePath','moveTo','lineTo','arc','ellipse','stroke','fill','fillRect'])ctx[name]=(...args)=>calls.push([name,...args]);
  for(const name of ['createRadialGradient','createLinearGradient'])ctx[name]=(...args)=>{
    for(const value of args)assert(Number.isFinite(value));
    const stops=[];calls.push([name,args,stops]);
    return {addColorStop(offset,color){stops.push([offset,color]);}};
  };
  ctx.drawImage=(...args)=>{for(const v of args.slice(1))assert(Number.isFinite(v));calls.push(['drawImage',...args]);};
  return {fx:w.MyGO.CombatVfx,M:w.MyGO,ctx,calls,get loads(){return loads;}};
}
(async()=>{
  const a=setup();assert.equal(a.fx.magic(a.ctx,{},.5,0,0,100,100),false,'fallback until loaded');
  assert.strictEqual(a.fx.load(),a.fx.load(),'one shared preload');await a.fx.load(true);assert.equal(a.loads,2+a.fx.library.pages.length);
  for(const stem of ['combat-atlas','combat-signatures']){
  const meta=JSON.parse(fs.readFileSync(path.join(root,'assets/effects/combat/'+stem+'.json')));
  assert.deepEqual(JSON.parse(JSON.stringify(stem==='combat-atlas'?a.fx.tracks:a.fx.signatureTracks)),meta.tracks);
  const png=fs.readFileSync(path.join(root,'assets/effects/combat/'+stem+'.png'));
  assert.equal(png.readUInt32BE(16),meta.width);assert.equal(png.readUInt32BE(20),meta.height);
  assert(meta.width<=4096&&meta.height<=4096,'atlas stays within mobile texture dimensions');
  assert.equal(meta.revision,'5294518ce7c72e48b6100a744596e0acf57f2826');assert.equal(meta.license,'MIT');
  assert.equal(Object.values(meta.tracks).reduce((n,s)=>n+s.count,0),stem==='combat-atlas'?600:504);
  // Decode our dependency-free PNG writer's Sub-filter rows to inspect the real
  // baked alpha, rather than trusting draw-call mocks for export quality.
  const idat=[];for(let pos=8;pos<png.length;){const n=png.readUInt32BE(pos),type=png.toString('ascii',pos+4,pos+8);if(type==='IDAT')idat.push(png.subarray(pos+8,pos+8+n));pos+=n+12;}
  const packed=require('node:zlib').inflateSync(Buffer.concat(idat)),stride=meta.width*4;
  const pixels=Buffer.alloc(meta.width*meta.height*4);
  for(let y=0;y<meta.height;y++){
    assert.equal(packed[y*(stride+1)],1,'PNG writer uses Sub filtering');
    for(let x=0;x<stride;x++)pixels[y*stride+x]=(packed[y*(stride+1)+1+x]+(x>=4?pixels[y*stride+x-4]:0))&255;
  }
  for(const [name,spec]of Object.entries(meta.tracks))for(let f=0;f<spec.count;f++){
    let alpha=0;const ox=f%meta.columns*128,oy=(spec.row+Math.floor(f/meta.columns))*128;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const a=pixels[((oy+y)*meta.width+ox+x)*4+3];alpha+=a;
      if(x===0||y===0||x===127||y===127)assert.equal(a,0,name+' has no rectangular crop edge');
    }
    if(f===0&&name.startsWith('hit_'))assert(alpha>2000,name+' is visible on the first contact frame');
    if(f===23&&meta.animations.find(a=>a.name===name).tail)assert.equal(alpha,0,name+' fades completely before ending');
  }
  for(const [file,sha]of Object.entries(meta.inputs))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/effects/combat/pixelfx',file))).digest('hex'),sha);
  for(const [name,spec]of Object.entries(meta.tracks)) {
    assert.equal(a.fx.frameAt(name,0),0);assert.equal(a.fx.frameAt(name,.999999),spec.count-1);
    for(const p of [-1,1,Infinity,NaN])assert.equal(a.fx.frameAt(name,p),-1);
  }
  }
  const meta=JSON.parse(fs.readFileSync(path.join(root,'assets/effects/combat/combat-atlas.json')));
  const proto=a.M.BattleScene.prototype;
  for(const [id,kind]of [['tomori','sword'],['xueyue','sword'],['taki','axe'],['iron_warden','axe'],['rana','lance'],['court-armor-n','lance']]){
    const unit={id,weapon:{type:kind}};a.calls.length=0;
    assert(a.fx.weapon(a.ctx,kind,.575,350,242,434,242));
    a.fx.accents(a.ctx,unit,{hit:true},.575,350,242,434,242);
    assert(a.calls.some(c=>c[0]==='drawImage'),id+' must receive native textures despite character artwork');
  }
  for(const element of ['fire','ice','wind','thunder','dark','light','arcane']){
    const unit={weapon:{type:'tome',element}};
    a.calls.length=0;a.fx.accents(a.ctx,unit,{hit:true},.52,142,242,434,242);assert(a.calls.some(c=>c[0]==='drawImage'),element+' native flight');
    for(const hit of [false,true]){
      a.calls.length=0;proto._drawImpact.call({attacker:unit,result:{hit,crit:false,finalDamage:8}},a.ctx,434,178,180,'tome');
      assert(a.calls.some(c=>c[0]==='fillText'&&c[1]===(hit?'-8':'MISS')),'damage/miss text preserved');
    }
  }
  assert.equal(a.fx.elementOf({weapon:{element:'unknown'}}),'arcane');
  assert.equal(a.fx.weapon(a.ctx,'bow',.55,0,0,0,0),false,'bow is handled separately so the authored bow/string remain');
  for(const id of ['anon','enemy_archer']) {
    a.calls.length=0;proto._drawBowShot.call({attacker:{id}},a.ctx,.52,142,242,434,242);
    assert(a.calls.some(c=>c[0]==='drawImage'&&c[3]===meta.tracks.arrow.row*128),'PixelFX arrow flies for custom and generic archers');
    for(const t of [.1,.459,.58,.8]) {
      a.calls.length=0;a.fx.arrow(a.ctx,t,300,180);assert(!a.calls.length,'arrow only exists between release and impact');
    }
  }
  for(const kind of ['sword','axe','lance','bow','gauntlet','tome']) {
    a.calls.length=0;a.fx.impact(a.ctx,{weapon:{element:'fire'}},{hit:true,crit:true},kind,434,178,0);
    assert(a.calls.some(c=>c[0]==='drawImage'&&c[3]===meta.tracks.crit.row*128),'crit flare starts on contact for '+kind);
    a.calls.length=0;a.fx.impact(a.ctx,{}, {hit:false,crit:true},kind,434,178,0);
    assert(!a.calls.length,'miss has no hit or critical burst for '+kind);
    a.calls.length=0;a.fx.impact(a.ctx,{}, {hit:true,crit:true},kind,434,178,800);
    assert(!a.calls.length,'all bursts have finished for '+kind);
  }
  const b=setup(true);assert.equal(await b.fx.load(),false);assert.equal(b.fx.weapon(b.ctx,'sword',.55,0,0,0,0),false,'asset failure retains procedural fallback');
  const drainUnit={id:'soyo',weapon:{id:'nosferatu',type:'tome',element:'light'}};
  assert(a.fx.isDrain(drainUnit));assert(!a.fx.isDrain({weapon:{id:'heal',type:'tome',element:'light'}}));
  const gotTrack=name=>a.calls.some(c=>c[0]==='drawImage'&&c[3]===meta.tracks[name].row*128);
  const drainHit={hit:true,crit:false,finalDamage:8,healed:4};
  for(const t of [.3,.52,.7,.87]) {
    a.calls.length=0;assert(a.fx.magic(a.ctx,drainUnit,t,142,242,434,242));
    assert(!a.calls.length,'Nosferatu has no outgoing generic orb');
  }
  a.calls.length=0;a.fx.drain(a.ctx,drainUnit,drainHit,.52,142,242,434,242);
  assert(gotTrack('drain_ring'));assert(!gotTrack('drain_flow')&&!gotTrack('drain_heal'));
  assert(a.calls.some(c=>c[0]==='translate'&&c[1]===434&&c[2]===184),'seal is centred on the victim');
  a.calls.length=0;a.fx.drain(a.ctx,drainUnit,drainHit,.71,142,242,434,242);
  assert(gotTrack('drain_flow')&&!gotTrack('drain_heal'));
  const beam=a.calls.find(c=>c[0]==='createLinearGradient');
  assert(beam&&beam[1][0]>beam[1][2],'beam moves from victim on the right towards caster on the left');
  a.calls.length=0;a.fx.drain(a.ctx,drainUnit,drainHit,.87,142,242,434,242);
  assert(gotTrack('drain_heal')&&!gotTrack('drain_flow'));
  assert(a.calls.some(c=>c[0]==='fillText'&&c[1]==='+4'&&c[2]<200),'actual strike recovery floats over the caster');
  assert(a.calls.some(c=>c[0]==='translate'&&c[1]===145),'green recovery is anchored to the caster');
  a.calls.length=0;a.fx.drain(a.ctx,drainUnit,{...drainHit,healed:0},.87,142,242,434,242);
  assert(!a.calls.some(c=>c[0]==='fillText'),'full HP never displays a false recovery number');
  for(const result of [{...drainHit,hit:false},{...drainHit,finalDamage:0}])for(const t of [.71,.87]) {
    a.calls.length=0;a.fx.drain(a.ctx,drainUnit,result,t,142,242,434,242);
    assert(!a.calls.length,'misses and zero damage never return energy or heal');
  }
  for(const t of [.1,1,NaN,Infinity]) {
    a.calls.length=0;a.fx.drain(a.ctx,drainUnit,drainHit,t,142,242,434,242);assert(!a.calls.length,'drain ends cleanly');
  }
  a.calls.length=0;a.fx.impact(a.ctx,drainUnit,drainHit,'tome',434,178,120);
  assert(!a.calls.length,'drain suppresses the unrelated holy explosion');
  b.calls.length=0;assert(b.fx.drain(b.ctx,drainUnit,drainHit,.71,142,242,434,242));
  assert(b.calls.some(c=>c[0]==='ellipse'),'gold return rings remain available after atlas failure');
  const e=setup(false,true);assert(await e.fx.load());e.fx.weapon(e.ctx,'sword',.55,350,242,434,242);
  assert(e.calls.find(c=>c[0]==='drawImage')[1].file.startsWith('data:'),'standalone uses embedded image');
  await e.fx.prepareFor({classId:'star_swordsman',weapon:{type:'sword'}});e.calls.length=0;e.fx.accents(e.ctx,{classId:'star_swordsman',weapon:{type:'sword'}},{hit:true},.60,350,242,434,242);assert(e.calls.some(c=>c[0]==='drawImage'&&c[1].file==='data:image/png;base64,Ag=='),'native animation also uses embedded pages');
  const missing=setup('native');await missing.fx.load();assert.equal(await missing.fx.prepareFor({classId:'myrmidon',weapon:{type:'sword'}}),false);assert(!missing.fx.nativeReady);assert.equal(missing.fx.magic(missing.ctx,{weapon:{type:'tome'}},.52,0,0,100,100),false,'missing native pages retain procedural fallback');
  const partial=setup('signature');assert(await partial.fx.load());
  assert.equal(partial.fx.nativeReady,false,'base preload does not decode the full native library');
  await partial.fx.prepareFor({classId:'myrmidon',weapon:{type:'sword'}});assert(partial.fx.nativeReady);
  assert(partial.loads<2+partial.fx.library.pages.length,'normal preparation loads only this move');
  console.log('PixelFX: 600 base frames + 504 signature frames, MIT sources, weapons/elements, drain seal, return direction, real healing, miss/zero/full HP, fallback and standalone loading passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
