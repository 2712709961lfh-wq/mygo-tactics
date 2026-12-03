/* Actual browser canvas, production BattleScene and isolated saves, including offline file://. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),{version}=require('../version.json');
const server=require('node:http').createServer((req,res)=>{
  const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html');
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,bytes)=>{if(err){res.writeHead(404).end();return;}
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');res.end(bytes);});
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,channel:'msedge'});
  try {for(const name of ['index.html','standalone.html']){
    const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Any accidental online dependency fails. Standalone may only load itself and data:.
    await page.route('**/*',r=>{
      const u=r.request().url();
      if((/^https?:/.test(u)&&!u.startsWith(base+'/'))||(name==='standalone.html'&&u.startsWith('file:')&&u!==pathToFileURL(path.join(root,name)).href)){
        external.push(u);return r.abort();
      }
      return r.continue();
    });
    await page.goto(name==='index.html'?base+'/'+name:pathToFileURL(path.join(root,name)).href);
    await page.waitForFunction(()=>window.MYGO_ENTRY&&window.MYGO_UI);
    assert.equal(await page.locator('[data-game-version]').innerText(),'游戏版本 · v'+version);
    assert(await page.evaluate(()=>MyGO.CombatVfx.load()));
    const result=await page.evaluate(async()=>{
      const M=MyGO;
      await Promise.all([M.Characters.load(),M.WatercourtArt.load(),M.MaskedCourtArt.load(),M.LivehouseArt.load()]);
      const game=new M.Game({stage:7,recruited:['xueyue','nina'],seed:57}),g5=new M.Game({stage:5,seed:57});
      const before=JSON.stringify(game.serialize()),b=MYGO_UI.battle;
      const defender={...game.getUnit('tomori'),id:'shadow_axe',side:'enemy'};
      const cases=[['tomori','sword'],['taki','axe'],['rana','lance'],['anon','bow'],['nina','gauntlet'],
        ['iron_warden','axe'],...['fire','ice','wind','thunder','dark','light','arcane'].map(e=>['soyo','tome',e])];
      let samples=0,draws=0;
      const original=b.ctx.drawImage;
      b.ctx.drawImage=function(...args){if(args[0]?.src?.includes('combat-atlas')||args[0]?.src?.startsWith('data:image/png'))draws++;return original.apply(this,args);};
      window.pixelfxFixture=(id,kind,element,t,hit=true,crit=false)=>{
        const base=game.getUnit(id)||g5.getUnit(id),attacker={...base,weapon:{...base.weapon,type:kind,element,damageType:kind==='tome'?'magic':'physical'}};
        const r={hit,crit,finalDamage:8,damage:8,hpAfter:defender.hp-8,defenderMaxHp:defender.maxHp,hitChance:95,critChance:crit?100:0,damageType:attacker.weapon.damageType,triangle:0};
        b.root.hidden=false;b.root.classList.add('active');
        void b.play(attacker,defender,r,{freezeAt:t,stage:7,lampsLit:true,mission:game.mission});
        const data=b.ctx.getImageData(0,0,b.canvas.width,b.canvas.height).data;
        if(!data.some((v,i)=>i%4===3&&v))throw Error('Empty battle canvas');
        samples++;
      };
      for(const [id,kind,element]of cases)for(const hit of [true,false])for(const crit of [true,false])
        for(const t of [.3,.52,.58,.625,.82,1])window.pixelfxFixture(id,kind,element,t,hit,crit);
      b._cancel();b.ctx.drawImage=original;
      return {samples,draws,unchanged:before===JSON.stringify(game.serialize()),ready:M.CombatVfx.ready};
    });
    assert(result.ready&&result.unchanged&&result.draws>0);
    assert.equal(result.samples,312);
    if(name==='index.html'){
      await page.evaluate(()=>pixelfxFixture('soyo','tome','fire',.52));
      await page.locator('#battle-canvas').screenshot({path:path.join(root,'docs/previews/pixelfx-browser-flight.png')});
      await page.evaluate(()=>pixelfxFixture('soyo','tome','dark',.625,true,true));
      await page.locator('#battle-canvas').screenshot({path:path.join(root,'docs/previews/pixelfx-browser-critical.png')});
    }
    // Also exercise a normally ticking animation through its natural completion.
    await page.evaluate(async()=>{
      const b=MYGO_UI.battle;b._cancel();
      await b.play(b.attacker,b.defender,{...b.result,crit:false,hit:true});
      if(b.running)throw Error('Battle animation did not finish');
    });
    assert.deepEqual(errors,[],name);assert.deepEqual(external,[],name+' requires no external resources');
    console.log(name+': PASS — v'+version+', 312 real canvas frames, seven elements, all weapons, crit/miss, natural completion, unchanged game state, '+(name==='standalone.html'?'embedded offline assets':'local assets'));
    await page.close();
  }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
