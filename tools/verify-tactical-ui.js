'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const {version}=require('../version.json');
const server=http.createServer((req,res)=>{const file=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html');if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}fs.readFile(file,(e,b)=>{if(e){res.writeHead(404).end();return;}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');res.end(b);});});
async function bounded(page){assert(await page.evaluate(()=>{const r=document.getElementById('unit-commands'),f=r.parentElement;return !r.hidden&&r.offsetLeft>=0&&r.offsetTop>=0&&r.offsetLeft+r.offsetWidth<=f.clientWidth&&r.offsetTop+r.offsetHeight<=f.clientHeight;}),'commands stay inside battlefield');}
async function mapSelection(page) {
 assert(await page.locator('#unit-commands').isHidden());
 assert(await page.locator('#info-side #action-buttons').isVisible());
 assert.equal(await page.locator('#board-frame .board-tools').count(),0);
 assert.equal(await page.locator('#board-frame #toast').count(),0);
 const cells=await page.evaluate(()=>{
   const ui=MYGO_UI, board=ui.dom.board;
   const rect=board.getBoundingClientRect(), clip=ui.dom.boardViewport.getBoundingClientRect();
   const rotated=document.getElementById('game-shell').dataset.rotated==='true';
   const records=ui.mode==='warp'?ui.pendingWarp.cells:[...ui.reachable.values()].filter(r=>r.stoppable);
   const tile=MyGO.CONFIG.TILE;
   return records.map(({x,y})=>{
     const point=MyGO.MapProjection.project(ui.renderer.projection,(x+.5)*tile,(y+.5)*tile);
     const nx=point.x/ui.renderer.logicalWidth, ny=point.y/ui.renderer.logicalHeight;
     const px=rect.left+(rotated?1-ny:nx)*rect.width, py=rect.top+(rotated?nx:ny)*rect.height;
     const hit=document.elementFromPoint(px,py);
     const control=hit?.closest('#unit-peek,#end-turn-btn,#info-panel,.party-unit,#battle-menu');
     return {x,y,px,py,clear:hit===board,control:!!control};
   }).filter(c=>c.px>clip.left+2&&c.px<clip.right-2&&c.py>clip.top+2&&c.py<clip.bottom-2);
 });
 assert(cells.length>0,'at least one valid tile is visible');
 assert(cells.every(c=>c.clear||c.control),'decorative HUD regions leave map tiles interactive');
 const clear=cells.filter(c=>c.clear);
 assert(clear.length>0,'there are reachable tiles outside the controls');
 return clear;
}
async function unitPoint(page,id,offsetY=0){
 return page.evaluate(({id,offsetY})=>{
   const ui=MYGO_UI,u=ui.game.getUnit(id),board=ui.dom.board.getBoundingClientRect(),tile=MyGO.CONFIG.TILE;
   const p=MyGO.MapProjection.project(ui.renderer.projection,(u.x+.5)*tile,(u.y+.5)*tile+offsetY);
   return {x:board.left+p.x/ui.renderer.logicalWidth*board.width,y:board.top+p.y/ui.renderer.logicalHeight*board.height};
 },{id,offsetY});
}
async function fillsWindow(page) {
 await page.waitForFunction(()=>{
   const r=MYGO_UI.dom.boardViewport.getBoundingClientRect(), near=(a,b)=>Math.abs(a-b)<2;
   return near(r.top,0)&&near(r.left,0)&&near(r.right,innerWidth)&&near(r.bottom,innerHeight);
 },null,{timeout:3000});
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,channel:'msedge'}),base='http://127.0.0.1:'+server.address().port;
try{for(const name of ['index.html','standalone.html']){
 const page=await browser.newPage({viewport:{width:1360,height:768},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
   const testPad={id:'Nintendo Switch Pro Controller',buttons:Array.from({length:17},()=>({pressed:false})),axes:[0,0]};
   window.testBattlePad=testPad;
   Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
 });
 const preview=async label=>{
   if(name==='index.html'&&process.env.MYGO_UI_SCREENSHOTS)await page.screenshot({
     path:path.join(process.env.MYGO_UI_SCREENSHOTS,'ui-v'+version+'-'+label+'.png'),animations:'disabled'
   });
 };
 if(name==='standalone.html')await page.route('**/*',r=>r.request().url()===base+'/'+name?r.continue():r.abort());
 await page.goto(base+'/'+name);await page.waitForFunction(()=>window.MYGO_ENTRY&&window.MYGO_UI);
 assert.equal(await page.locator('[data-game-version]').innerText(),'游戏版本 · v'+version);
 await page.locator('[data-entry-action="formation"]').click();
 assert.equal(await page.locator('.sheet-column').count(),3);
 assert.equal(await page.locator('.sheet-skill[open]').count(),0);
 assert(!(await page.locator('#formation-detail').innerText()).includes('未说出口的话'));
 await page.locator('.sheet-skill summary').first().click();assert.equal(await page.locator('.sheet-skill[open]').count(),1);
 await page.locator('.sheet-skill summary').nth(1).click();assert.equal(await page.locator('.sheet-skill[open]').count(),1);
 assert(await page.evaluate(()=>{const d=document.getElementById('formation-detail');return d.scrollWidth<=d.clientWidth+1&&[...d.querySelectorAll('.sheet-column')].every(c=>c.scrollWidth<=c.clientWidth+1);}),'status sheet has no horizontal overflow');
 await page.locator('.sheet-skill[open] summary').click();
 assert(await page.evaluate(()=>{const c=document.querySelector('.sheet-person');return c.scrollHeight<=c.clientHeight+1;}),'all basic stats fit without scrolling');
 await preview('status');
 await page.locator('[data-loadout-tab="bag"]').click();assert(await page.locator('.bag-slots').isVisible());
 await page.locator('[data-loadout-tab="stats"]').click();assert.equal(await page.locator('.sheet-column').count(),3);
 await page.locator('[data-formation-close]').click();
 await page.locator('[data-entry-action="start"]').click();
 await page.waitForSelector('#retreat-screen');
 assert(await page.locator('#chapter-intro').isHidden());
 await page.locator('[data-retreat-overview]').click();
 await page.locator('[data-station="stage"]').click();
 await page.waitForFunction(()=>MYGO_ENTRY.retreat.stageLit&&document.querySelector('[data-retreat-district]').textContent==='排练舞台');
 await page.locator('[data-retreat-overview]').click();
 await page.locator('[data-station="portal"]').click();
 await page.waitForSelector('#chapter-intro');
 await page.keyboard.press('Enter');await page.waitForFunction(()=>MYGO_UI.dom.chapterIntro.hidden);await page.waitForFunction(()=>MYGO_UI.dom.turnBanner.hidden&&MYGO_UI.dom.toast.hidden);
 await fillsWindow(page);
 await page.setViewportSize({width:1440,height:900});
 await fillsWindow(page);
 await page.setViewportSize({width:1360,height:768});
 assert(await page.locator('#board-frame').isVisible());
 assert((await page.locator('.board-head').innerText()).includes('击败全部敌军'));
 assert(await page.locator('#info-panel').isHidden());
 const minimap=page.locator('#battle-minimap');
 assert(await minimap.isVisible());
 await page.locator('#battle-menu summary').click();
 await page.locator('#minimap-btn').click();
 assert(await minimap.isHidden());
 await page.locator('#battle-menu summary').click();
 await page.locator('#minimap-btn').click();
 await page.keyboard.press('Escape');
 assert(await minimap.isVisible());
 await preview('battle-overview');
 await page.locator('#battle-menu summary').click();
 await page.locator('#battle-guide-btn').click();
 assert(await page.locator('#overlay-card .mission-steps').isVisible());
 await page.keyboard.press('Escape');
 await page.locator('#battle-menu summary').click();
 await page.locator('#help-btn').click();
 assert.equal(await page.locator('#battle-menu').getAttribute('open'),null);
 const topics=page.locator('.battle-help .info-fold');
 assert.equal(await page.locator('.battle-help [open]').count(),0);
 await topics.first().locator('summary').click();
 await topics.nth(1).locator('summary').click();
 assert.equal(await page.locator('.battle-help [open]').count(),1);
 await page.keyboard.press('Escape');
 const point=await unitPoint(page,'tomori');
 await page.mouse.move(point.x,point.y);
 const peek=page.locator('#unit-peek'),sheet=page.locator('#battle-unit-sheet');
 assert.equal(await peek.getAttribute('data-unit'),'tomori');
 assert.equal(await peek.getAttribute('data-side'),'player');
 const stats=peek.locator('#unit-peek-stats > span');
 const expectedStats=await page.evaluate(()=>{
   const game=MYGO_UI.game,unit=game.getUnit('tomori'),combat=MyGO.Combat;
   return ['物攻 '+combat.baseAttackOf(unit,game.map),'命中 '+combat.hitOf(unit),
     '守备 '+combat.defenseOf(unit,game.map,false),'魔防 '+combat.defenseOf(unit,game.map,true)];
 });
 assert.deepEqual(await stats.allTextContents(),expectedStats);
 assert(await stats.last().isVisible());
 const caster=await unitPoint(page,'soyo');
 await page.mouse.move(caster.x,caster.y);
 assert.equal(await peek.getAttribute('data-unit'),'soyo');
 assert.match(await stats.first().textContent(),/^魔攻 /);
 const sprite=await unitPoint(page,'tomori',-25);
 await page.mouse.move(sprite.x,sprite.y);
 assert.equal(await peek.getAttribute('data-unit'),'tomori');
 assert.deepEqual(await stats.allTextContents(),expectedStats);
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'idle');
 assert(await page.locator('#info-panel').isHidden());
 await preview('hover');
 await page.keyboard.press('x');
 assert(await sheet.isVisible());
 assert.equal(await sheet.locator('.sheet-column').count(),3);
 assert((await sheet.locator('.sheet-name').innerText()).includes('高松灯'));
 assert(await page.evaluate(()=>document.querySelector('.battle-layout').inert));
 const skill=sheet.locator('.sheet-skill summary').first();
 await skill.click();
 assert.equal(await sheet.locator('.sheet-skill[open]').count(),1);
 await preview('battle-details');
 await page.keyboard.press('Escape');
 assert(await sheet.isHidden());
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'idle');
 await page.mouse.move(point.x+2,point.y+2);
 await page.evaluate(()=>{testBattlePad.buttons[3].pressed=true;});
 await sheet.waitFor();
 await page.evaluate(()=>{testBattlePad.buttons[3].pressed=false;testBattlePad.buttons[0].pressed=true;});
 await sheet.waitFor({state:'hidden'});
 await page.evaluate(()=>{testBattlePad.buttons[0].pressed=false;});
 const enemyPoint=await unitPoint(page,'shadow_axe');
 await page.mouse.move(enemyPoint.x,enemyPoint.y);
 assert.equal(await peek.getAttribute('data-side'),'enemy');
 assert.equal(await peek.locator('#unit-peek-stats b').count(),4);
 assert(await page.evaluate(()=>MYGO_UI.renderer.view.peekThreatTiles.size>0&&MYGO_UI.enemyThreatId===null));
 await preview('enemy-intel');
 const hoverBefore=await peek.getAttribute('data-unit');
 await page.keyboard.press(']');
 assert.notEqual(await peek.getAttribute('data-unit'),hoverBefore);
 await page.keyboard.press('[');
 assert.equal(await peek.getAttribute('data-unit'),hoverBefore);
 await page.keyboard.press('x');
 assert(await sheet.isVisible());
 assert((await sheet.locator('.sheet-name').innerText()).includes('迷途回声·斧'));
 await page.keyboard.press('Escape');
 const allyAfterBrowse=await unitPoint(page,'tomori');
 await page.mouse.move(allyAfterBrowse.x,allyAfterBrowse.y);
 await page.locator('#board').focus();
 const cursor=await page.evaluate(()=>MYGO_UI.mapCursor.x);
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>MYGO_UI.mapCursor.x),cursor+1);
 await page.evaluate(()=>{testBattlePad.buttons[15].pressed=true;});
 await page.waitForFunction(x=>MYGO_UI.mapCursor.x===x,cursor+2);
 await page.evaluate(()=>{testBattlePad.buttons[15].pressed=false;});
 await page.locator('[data-party-id="tomori"]').click();
 await page.keyboard.press('x');
 assert(await sheet.isVisible());
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'move');
 const origin=await page.evaluate(()=>MYGO_UI.origin);
 const landing=(await mapSelection(page)).filter(c=>c.x>origin.x).sort((a,b)=>b.x-a.x)[0];
 assert(landing,'a landing tile on the former menu side is visible');
 await page.mouse.move(landing.px,landing.py);
 assert.deepEqual(await page.evaluate(()=>MYGO_UI.previewPath.at(-1)),{x:landing.x,y:landing.y});
 assert((await page.locator('#terrain-readout-effects').innerText()).includes('移动'));
 await preview('move');
 await page.mouse.click(landing.px,landing.py);
 await page.waitForFunction(()=>MYGO_UI.mode==='action'&&!MYGO_UI.busy);await bounded(page);
 assert(await page.evaluate(({x,y})=>{const u=MYGO_UI.game.getUnit(MYGO_UI.activeId);return u.x===x&&u.y===y;},landing));
 assert(await page.locator('#action-buttons').evaluate(e=>e.closest('#unit-commands')!==null));
 await preview('actions');
 const moved=await page.evaluate(()=>{const u=MYGO_UI.game.getUnit(MYGO_UI.activeId);return {x:u.x,y:u.y,origin:MYGO_UI.origin};});
 const menu=page.locator('#command-actions');
 assert.equal(await menu.locator('.attack, .heal-action, .dance-action').count(),0);
 await menu.getByRole('button',{name:'装备',exact:true}).click();
 assert(await page.locator('#command-picker [data-equip-choice].is-equipped').isVisible());
 assert.equal(await page.locator('#command-picker [data-support-choice]').count(),0);
 assert(await page.locator('#overlay-root').isHidden());await bounded(page);
 await preview('weapons');
 await page.keyboard.press('Escape');assert(await page.locator('#command-picker').isHidden());assert.equal(await page.evaluate(()=>MYGO_UI.moved),true);
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>MYGO_UI.mode),'move');
 assert(await page.evaluate(o=>{const u=MYGO_UI.game.getUnit(MYGO_UI.activeId);return u.x===o.x&&u.y===o.y;},moved.origin));
 await mapSelection(page);
 await page.evaluate(()=>MYGO_UI.setZoom(2.2));
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.getElementById('game-shell').dataset.rotated==='true');
 await fillsWindow(page);
 await page.evaluate(({x,y})=>MYGO_UI.revealCell(x,y),origin);
 await mapSelection(page);
 await page.locator('#info-side button').filter({hasText:'原地行动'}).click();
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'action');
 await page.setViewportSize({width:1360,height:768});await page.evaluate(()=>MYGO_UI.setZoom(1));
 // A reachable target for the spare weapon enables Attack. Equipment changes at settlement.
 await page.evaluate(()=>{
   const ui=MYGO_UI,u=ui.game.getUnit('tomori'),e=ui.game.getUnit('shadow_axe');
   const cell=[{x:u.x+2,y:u.y},{x:u.x-2,y:u.y},{x:u.x,y:u.y+2},{x:u.x,y:u.y-2}]
     .find(c=>MyGO.Grid.inBounds(ui.game.map,c.x,c.y)&&!ui.game.unitAt(c.x,c.y));
   Object.assign(e,cell,{hp:200,maxHp:200});ui.renderer.snapUnit(e);
   u.inventory.push(MyGO.Inventory.make('levin_sword'));ui.enterActionMode();
 });
 const equipped=await page.evaluate(()=>MYGO_UI.game.getUnit('tomori').equippedWeapon);
 assert.deepEqual(await menu.locator('button').allTextContents().then(items=>items.slice(0,2)),['攻击›','装备›']);
 await menu.locator('.attack').click();
 assert.equal(await page.locator('[data-attack-choice]').count(),1);
 await page.locator('[data-attack-choice="levin_sword"]').click();
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'attack');assert(await page.locator('#overlay-root').isHidden());
 assert(await page.locator('#unit-commands').isHidden());
 assert(await page.locator('#info-side #action-buttons').getByRole('button',{name:'返回行动'}).isVisible());
 const confirmAttack=page.getByRole('button',{name:'确认攻击',exact:true});
 assert(await confirmAttack.isDisabled());
 await page.keyboard.press('ArrowRight');
 assert(await confirmAttack.isEnabled());
 assert.equal(await page.locator('.combat-forecast .forecast-row').count(),2);
 const estimates=await page.locator('[data-projected-hp]').allTextContents();
 assert.equal(estimates.length,2);
 assert(Number(estimates[1])<200);
 assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('shadow_axe').hp),200);
 const forecastDetails=page.locator('.combat-forecast summary');
 assert(await page.getByText('交战细节',{exact:true}).isVisible());
 await page.waitForFunction(()=>MYGO_UI.dom.toast.hidden);
 await preview('forecast-no-counter');
 await forecastDetails.click();
 assert.equal(await page.locator('.combat-forecast details[open]').count(),1);
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>MYGO_UI.mode),'action');
 assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('tomori').equippedWeapon),equipped);

 await menu.locator('.attack').click();
 await page.locator('[data-attack-choice="levin_sword"]').click();
 const targetPoint=await page.evaluate(()=>{
   const ui=MYGO_UI,e=ui.game.getUnit('shadow_axe');
   ui.showCutin=async()=>{}; // Skip animation while keeping the real attack and settlement handlers.
   const board=ui.dom.board.getBoundingClientRect(),tile=MyGO.CONFIG.TILE;
   const point=MyGO.MapProjection.project(ui.renderer.projection,(e.x+.5)*tile,(e.y+.5)*tile);
   return {x:board.left+point.x/ui.renderer.logicalWidth*board.width,y:board.top+point.y/ui.renderer.logicalHeight*board.height};
 });
 await page.mouse.move(targetPoint.x,targetPoint.y);
 assert.equal(await page.evaluate(()=>MYGO_UI.hoveredTargetId),'shadow_axe');
 await page.mouse.move(1350,740);
 assert((await page.locator('.forecast-row[data-side="enemy"]').innerText()).includes(await page.evaluate(()=>MYGO_UI.game.getUnit('shadow_axe').name)));
 await page.keyboard.press('Escape');
 await menu.locator('.attack').click();
 await page.locator('[data-attack-choice="levin_sword"]').click();
 await page.touchscreen.tap(targetPoint.x,targetPoint.y);
 assert.equal(await page.evaluate(()=>MYGO_UI.hoveredTargetId),'shadow_axe');
 assert.equal(await page.evaluate(()=>MYGO_UI.busy),false,'first tap only previews the target');
 await confirmAttack.click();
 const settle=page.locator('#overlay-card [data-confirm]').filter({hasText:'确认结算'});
 await settle.waitFor();
 assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('tomori').equippedWeapon),equipped);
 await settle.click();
 await page.waitForFunction(()=>!MYGO_UI.busy&&MYGO_UI.mode==='idle');
 assert.deepEqual(await page.evaluate(()=>{
   const game=MYGO_UI.game,u=game.getUnit('tomori'),e=game.getUnit('shadow_axe');
   const weapon=u.inventory.find(i=>i.id==='levin_sword');
   return {equipped:u.equippedWeapon,counter:MyGO.Combat.forecast(e,u,game.map).canCounter,
     spent:weapon.uses<MyGO.Inventory.item(weapon.id).uses,acted:u.acted};
 }),{equipped:'levin_sword',counter:true,spent:true,acted:true});
 await page.evaluate(()=>{
   const ui=MYGO_UI,u=ui.game.getUnit('tomori');delete ui.showCutin;
   u.acted=false;ui.selectUnit(u);ui.enterActionMode();
 });
 await menu.locator('.equip-action').click();
 await page.locator('[data-equip-choice="'+equipped+'"]').click();
 assert.deepEqual(await page.evaluate(()=>{
   const game=MYGO_UI.game,u=game.getUnit('tomori'),e=game.getUnit('shadow_axe');
   return {equipped:u.equippedWeapon,counter:MyGO.Combat.forecast(e,u,game.map).canCounter,acted:u.acted};
 }),{equipped,counter:false,acted:false});
 await page.evaluate(()=>{
   const ui=MYGO_UI,u=ui.game.getUnit('tomori'),e=ui.game.getUnit('shadow_axe');
   const cell=[{x:u.x+1,y:u.y},{x:u.x-1,y:u.y},{x:u.x,y:u.y+1},{x:u.x,y:u.y-1}]
     .find(c=>MyGO.Grid.inBounds(ui.game.map,c.x,c.y)&&!ui.game.unitAt(c.x,c.y));
   Object.assign(e,cell);ui.renderer.snapUnit(e);ui.enterActionMode();
 });
 await page.evaluate(()=>{
   const ui=MYGO_UI,u=ui.game.getUnit(ui.activeId),target=ui.game.getUnit('shadow_axe');
   u.inventory.push(MyGO.Inventory.make('training_sword'));
   ui.enterAttackMode(u.equippedWeapon);
   ui.showHoverForecast(target);
 });
 assert(await page.locator('.forecast-step[data-side="enemy"]').first().isVisible());
 assert(await page.locator('#info-side .action-buttons').evaluate(group=>
   new Set([...group.children].map(button=>button.offsetTop)).size===1));
 await page.waitForFunction(()=>MYGO_UI.dom.toast.hidden);
 await preview('forecast');
 await page.getByRole('button',{name:'下一种可用武器'}).click();
 assert.notEqual(await page.evaluate(()=>MYGO_UI.getAttackUnit().weapon.id),equipped);
 assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('tomori').equippedWeapon),equipped);
 await page.keyboard.press('Escape');
 // Scroll and rotate while the same selection is active.
 await page.evaluate(()=>MYGO_UI.setZoom(2.2));await page.waitForTimeout(100);await bounded(page);
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(150);await bounded(page);
 assert.equal(await page.locator('#game-shell').getAttribute('data-rotated'),'true');
 await preview('portrait');
 await page.setViewportSize({width:1360,height:768});await page.evaluate(()=>MYGO_UI.setZoom(1));
 // Class arts use the same local menu and lead directly to map targeting.
 await page.evaluate(()=>{const ui=MYGO_UI,u=ui.game.getUnit(ui.activeId);u.classId='swordmaster';u.classXp.swordmaster=MyGO.Mastery.get('swordmaster').required;ui.enterActionMode();});
 await page.getByRole('button',{name:/^职业战技/}).click();assert(await page.locator('#command-picker').isVisible());assert(await page.locator('#overlay-root').isHidden());
 await page.locator('[data-mastery-action="astra"]').click();assert.equal(await page.evaluate(()=>MYGO_UI.mode),'attack');assert.equal(await page.evaluate(()=>MyGO.Mastery.selectedArt(MYGO_UI.game.getUnit(MYGO_UI.activeId)).id),'astra');
 await page.keyboard.press('Escape');
 // Medicine consumes one action and closes the local menu.
 await page.evaluate(()=>{const ui=MYGO_UI,u=ui.game.getUnit(ui.activeId);u.hp-=10;u.inventory.push(MyGO.Inventory.make('vulnerary'));ui.enterActionMode();});
 await page.getByRole('button',{name:'使用药品',exact:true}).click();assert(await page.locator('#overlay-root').isHidden());await page.locator('[data-battle-medicine]').click();assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('tomori').acted),true);assert(await page.locator('#unit-commands').isHidden());
 // Support targeting and backing out stay local; confirmation uses existing rules.
 await page.evaluate(()=>{const ui=MYGO_UI,u=ui.game.getUnit('soyo'),t=ui.game.getUnit('tomori');t.hp-=6;const c=[{x:t.x+1,y:t.y},{x:t.x-1,y:t.y},{x:t.x,y:t.y+1},{x:t.x,y:t.y-1}].find(c=>MyGO.Grid.inBounds(ui.game.map,c.x,c.y)&&!ui.game.unitAt(c.x,c.y));Object.assign(u,c);if(!u.learnedSpells.includes('heal'))u.learnedSpells.push('heal');u.spellUses.heal=10;ui.renderer.snapUnit(u);ui.selectUnit(u);ui.enterActionMode();});
 await page.evaluate(()=>{const ui=MYGO_UI,u=ui.game.getUnit('soyo');u.learnedSpells.push('warp');u.spellUses.warp=1;u.mag=20;ui.enterActionMode();});
 await menu.locator('.support-action').click();
 assert.equal(await page.locator('[data-support-choice="heal"]').count(),0);
 await page.locator('[data-support-choice="warp"]').click();
 await page.locator('[data-support-target="tomori"]').click();
 const warp=(await mapSelection(page))[0];
 await page.mouse.click(warp.px,warp.py);
 await page.keyboard.press('Escape');
 assert(await page.locator('#overlay-root').isHidden());
 assert.equal(await page.evaluate(()=>MYGO_UI.mode),'warp');
 await page.mouse.click(warp.px,warp.py);
 await page.locator('#overlay-root [data-support-back]').click();
 assert(await page.locator('#command-picker [data-support-target="tomori"]').isVisible());
 await page.keyboard.press('Escape');
 await page.keyboard.press('Escape');
 await menu.locator('.heal-action').click();
 assert.equal(await page.locator('[data-support-choice="warp"]').count(),0);
 await page.locator('[data-support-choice="heal"]').click();assert(await page.locator('[data-support-target="tomori"]').isVisible());assert(await page.locator('#overlay-root').isHidden());
 await page.keyboard.press('Escape');assert(await page.locator('[data-support-choice="heal"]').isVisible());
 await page.locator('[data-support-choice="heal"]').click();await page.locator('[data-support-target="tomori"]').click();assert(await page.locator('[data-cast-confirm]').isVisible());
 await page.locator('[data-cast-confirm]').click();await page.waitForFunction(()=>!MYGO_UI.busy&&MYGO_UI.mode==='idle');assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('soyo').spellUses.heal),9);assert.equal(await page.evaluate(()=>MYGO_UI.game.getUnit('soyo').acted),true);
 // The Ghost Dancer's Dance command refreshes a spent adjacent ally.
 await page.evaluate(()=>{
   const ui=MYGO_UI,u=ui.game.getUnit('anon'),t=ui.game.getUnit('tomori');
   const cell=[{x:t.x+1,y:t.y},{x:t.x-1,y:t.y},{x:t.x,y:t.y+1},{x:t.x,y:t.y-1}]
     .find(c=>MyGO.Grid.inBounds(ui.game.map,c.x,c.y)&&!ui.game.unitAt(c.x,c.y));
   Object.assign(u,cell,{classId:'ghost_dancer'});ui.renderer.snapUnit(u);
   ui.selectUnit(u);ui.enterActionMode();
 });
 await menu.getByRole('button',{name:'跳舞',exact:true}).click();
 assert.equal(await page.locator('[data-mastery-action="dance"]').count(),0);
 await page.locator('[data-mastery-target="tomori"]').click();
 await page.waitForFunction(()=>!MYGO_UI.busy&&MYGO_UI.mode==='idle');
 assert(await page.evaluate(()=>MYGO_UI.game.getUnit('anon').acted&&!MYGO_UI.game.getUnit('tomori').acted));
 await page.evaluate(()=>MYGO_UI.resetSelection());assert(await page.locator('#unit-commands').isHidden());
 assert.equal(await page.locator('#info-side #action-buttons').count(),1,'idle actions return to the information panel');
 assert(await page.locator('#info-side').isHidden(),'the idle panel has no repeated actions');

 // Reproduce the reported map and unit. Use real clicks before and after undo.
 await page.waitForFunction(()=>MYGO_UI.dom.toast.hidden);
 await page.evaluate(()=>{
   const game=new MyGO.Game({seed:42,stage:5,recruited:['xueyue','nina']});
   MYGO_UI.loadSnapshot({snapshot:game.serialize(),savedAt:new Date().toISOString()});
   MYGO_UI.setZoom(1.6,false);
 });
 await page.locator('[data-party-id="xueyue"]').click();
 const start=await page.evaluate(()=>MYGO_UI.origin);
 const east=(await mapSelection(page)).filter(c=>c.x>start.x).sort((a,b)=>b.x-a.x)[0];
 assert(east,'Xueyue can reach a tile toward the bridges');
 await page.mouse.move(east.px,east.py);
 await preview('chapter5-move');
 await page.mouse.click(east.px,east.py);
 await page.waitForFunction(()=>MYGO_UI.mode==='action'&&!MYGO_UI.busy);
 await bounded(page);
 await preview('chapter5-actions');
 await page.keyboard.press('Escape');
 const own=(await mapSelection(page)).find(c=>c.x===start.x&&c.y===start.y);
 assert(own,'the original tile is visible after undo');
 await page.mouse.click(own.px,own.py);
 await page.waitForFunction(()=>MYGO_UI.mode==='action'&&!MYGO_UI.moved);
 await page.evaluate(()=>{
   const ui=MYGO_UI;
   ui.resetSelection();
   const reports=['tomori','xueyue'].map(id=>{
     const u=ui.game.getUnit(id);
     return MyGO.Growth.award(u,MyGO.Growth.required(u.level));
   });
   ui.setBusy(true);
   void ui.showGrowthResults(reports).then(()=>ui.setBusy(false));
 });
 const growth=page.locator('.growth-map-scene');
 await growth.waitFor();
 assert(await page.locator('#board').isVisible());
 assert.equal(await growth.locator('.growth-map-stats dt').count(),8);
 assert(await growth.locator('.growth-map-stats .is-up').count()>=2);
 const growthLayout=await growth.evaluate(scene=>{
   const bounds=selector=>scene.querySelector(selector).getBoundingClientRect();
   const portrait=bounds('[data-growth-portrait]'), halo=bounds('.growth-halo'), quote=bounds('blockquote');
   const stats=[...scene.querySelectorAll('.growth-after')];
   return {
     separate:portrait.right<halo.left,
     quoteBelow:quote.top>portrait.bottom&&quote.top>innerHeight*.8,
     delays:stats.map(value=>parseFloat(getComputedStyle(value).animationDelay))
   };
 });
 assert(growthLayout.separate&&growthLayout.quoteBelow,'the portrait, halo and bottom dialogue do not overlap');
 assert(growthLayout.delays.every((delay,index,all)=>delay>0&&(index===0||delay>all[index-1])));
 await page.waitForFunction(()=>[...document.querySelectorAll('.growth-after')].every(stat=>getComputedStyle(stat).opacity==='1'));
 assert.equal(await growth.locator('.is-up .growth-after').first().evaluate(node=>getComputedStyle(node).color),'rgb(255, 209, 135)');
 await preview('level-up');
 await page.emulateMedia({reducedMotion:'reduce'});
 await growth.getByRole('button',{name:'下一页'}).click();
 assert((await growth.locator('.growth-map-data header').innerText()).includes('雪月'));
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>document.getElementById('game-shell').dataset.rotated==='true');
 assert(await growth.evaluate(scene=>{
   const portrait=scene.querySelector('[data-growth-portrait]').getBoundingClientRect();
   const halo=scene.querySelector('.growth-halo').getBoundingClientRect();
   const footer=scene.querySelector('.growth-map-footer').getBoundingClientRect();
   return portrait.bottom<halo.top&&footer.left>=0&&footer.top>=0&&footer.bottom<=innerHeight&&
     footer.right<=innerWidth&&scene.getAnimations({subtree:true}).length===0&&
     [...scene.querySelectorAll('.growth-after')].every(value=>getComputedStyle(value).opacity==='1');
 }),'the rotated scene fits and reduced motion reveals the values immediately');
 await growth.getByRole('button',{name:'继续'}).click();
 await page.waitForFunction(()=>!MYGO_UI.busy&&MYGO_UI.dom.overlayRoot.hidden);

 await page.setViewportSize({width:1360,height:768});
 await page.evaluate(()=>{
   const ui=MYGO_UI,game=new MyGO.Game({seed:42,stage:1});
   ui.loadSnapshot({snapshot:game.serialize(),savedAt:new Date().toISOString()});
   const caster=ui.game.getUnit('soyo'),target=ui.game.getUnit('shadow_axe');
   Object.assign(caster,{x:7,y:13,hp:9,mag:17,spd:0});
   Object.assign(target,{x:9,y:13,hp:31,maxHp:31,spd:0,res:1});
   caster.learnedSpells.push('nosferatu');
   caster.spellUses.nosferatu=8;
   ui.renderer.snapUnit(caster);
   ui.renderer.snapUnit(target);
   ui.selectUnit(caster);
   ui.enterActionMode();
   ui.enterAttackMode('nosferatu');
   ui.showHoverForecast(target);
 });
 const casterRow=page.locator('.forecast-row[data-side="player"]');
 const targetRow=page.locator('.forecast-row[data-side="enemy"]');
 await casterRow.waitFor();
 const prediction=await page.evaluate(()=>{
   const ui=MYGO_UI,caster=ui.getAttackUnit(),target=ui.game.getUnit('shadow_axe');
   const plan=ui.game.previewCombat(caster,target);
   const heal=Math.min(caster.maxHp-caster.hp,Math.floor(plan.damage/2));
   return {heal,casterHp:caster.hp+heal,targetHp:target.hp-plan.damage};
 });
 assert(prediction.heal>0&&prediction.targetHp>0);
 const drainStep=page.locator('.forecast-step[data-side="player"] .forecast-drain');
 assert.equal(await drainStep.innerText(),'＋'+prediction.heal);
 assert.equal(await drainStep.evaluate(value=>getComputedStyle(value).color),'rgb(161, 239, 169)');
 assert.equal(await casterRow.locator('.forecast-drain').count(),0);
 assert.equal(await casterRow.locator('[data-projected-hp]').innerText(),String(prediction.casterHp));
 assert.equal(await targetRow.locator('[data-projected-hp]').innerText(),String(prediction.targetHp));
 assert(await casterRow.locator('.forecast-meter-change.is-gain').isVisible());
 assert(await targetRow.locator('.forecast-meter-change.is-loss').evaluate(segment=>
   getComputedStyle(segment).backgroundImage.includes('repeating-linear-gradient')&&
   getComputedStyle(segment.previousElementSibling).backgroundColor==='rgb(218, 80, 126)'));
 assert.deepEqual(await page.evaluate(()=>{
   const g=MYGO_UI.game;
   return [g.getUnit('soyo').hp,g.getUnit('shadow_axe').hp,g.getUnit('soyo').spellUses.nosferatu];
 }),[9,31,8]);
 await preview('drain-forecast');
 await page.evaluate(()=>{
   const ui=MYGO_UI,caster=ui.game.getUnit('soyo'),target=ui.game.getUnit('shadow_axe');
   caster.hp=caster.maxHp-1;target.hp=5;
   ui.showHoverForecast(target);
 });
 assert.equal(await drainStep.innerText(),'＋1');
 assert.equal(await targetRow.locator('[data-projected-hp]').innerText(),'0');
 await page.evaluate(()=>{
   const ui=MYGO_UI,caster=ui.game.getUnit('soyo'),target=ui.game.getUnit('shadow_axe');
   caster.hp=9;
   ui.showHoverForecast(target);
 });
 assert.equal(await drainStep.innerText(),'＋2');
 assert.equal(await casterRow.locator('[data-projected-hp]').innerText(),'11');
 await page.evaluate(()=>{
   const ui=MYGO_UI,caster=ui.game.getUnit('soyo'),target=ui.game.getUnit('shadow_axe');
   caster.hp=caster.maxHp;
   ui.showHoverForecast(target);
 });
 assert.equal(await drainStep.count(),0);

 assert.deepEqual(errors,[]);console.log(name+': movement hit testing, path preview, weapons, targeting, warp, undo, zoom, portrait, status and console passed');await page.close();
}}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
