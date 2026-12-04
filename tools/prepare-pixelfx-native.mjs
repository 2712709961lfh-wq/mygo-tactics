// Preserve PixelFX's native pixels, authored timing, palettes and layer ordering.
// Each frame is shelf-packed at 1:1 resolution; no square crop or resampling.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createFrame,clearFrame,createFx,composite} from '../assets/effects/combat/pixelfx/src/core/index.js';
import {encodePNG} from '../assets/effects/combat/pixelfx/tools/lib/png.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dest=path.join(root,'assets/effects/combat/native'),vendor=path.join(root,'assets/effects/combat/pixelfx');
fs.mkdirSync(dest,{recursive:true});
const emptyActor={x:0,y:0,w:0,h:0,pixels:[],mask:{w:0,h:0,data:[]}};
const gold=['#261426','#513146','#956048','#c88b51','#eac17b','#ffe5a5','#fff6d2','#ffffff'];
const blood=['#230d22','#49152c','#842337','#bd3650','#e7687b','#ffadb6','#fff0e4','#ffffff'];
const violet=['#100b2a','#2c194f','#50317e','#8950b4','#b882dc','#e1b7f6','#f8e6ff','#ffffff'];
const specs=[];
const add=(name,id,contact=0,options={},end)=>specs.push({name,id,contact,options,end});
add('sword','melee/sword-slash',.06);
add('double','melee/double-slash',.16);
add('dagger','melee/dagger-flurry',.42);
add('spin','melee/spin-slash',.17);
add('reap','melee/scythe-reap',.14);
add('cleave','melee/heavy-cleave',.335);
add('hammer','melee/hammer-smash',.15);
add('sweep','melee/spear-sweep',.13);
add('thrust','melee/thrust',.10);
add('punch','melee/uppercut',.13);
add('blood','melee/heavy-cleave',.335,{palette:blood});
add('royal','melee/double-slash',.16,{palette:gold});
add('rift','melee/scythe-reap',.14,{palette:violet});
add('dance','melee/spin-slash',.17,{palette:violet});
add('stars','arcane/star-fall',.35);
add('slam','impacts/ground-slam',.10);
add('charge_fire','arcane/spell-charge',0,{palette:['#4a1712','#8a1f17','#c9281f','#f2561d','#ff8a2a','#ffc23d','#ffe26b','#ffffff']},1.6);
add('charge_ice','arcane/spell-charge',0,{palette:['#151a3d','#212f6b','#2c58aa','#3a8bd8','#62c8f4','#a6ecff','#dcfbff','#ffffff']},1.6);
add('charge_light','arcane/spell-charge',0,{palette:gold},1.6);
add('charge_dark','arcane/spell-charge',0,{palette:violet},1.6);
add('beam','arcane/arcane-beam',0,{},1.2);
add('thunder_beam','arcane/arcane-beam',0,{palette:['#120a33','#2a1b78','#4630c0','#5a62f0','#58a6ff','#9ed8ff','#e4f6ff','#ffffff']},1.2);
add('missiles','arcane/arcane-missiles',.78);
add('fireball','fire/fireball',0,{},1.2);
add('blast','explosions/small-explosion',.025,{size:.65});
add('pillar','fire/flame-pillar',.55);
add('meteor','fire/meteor',.62);
add('inferno','fire/fire-tornado',0,{},2);
add('lance','ice/ice-lance',0,{},.8);
add('spikes','ice/ice-spikes',.12);
add('icicle','ice/icicle-fall',1.0);
add('shatter','ice/ice-shatter',.2);
add('blizzard','ice/blizzard-vortex',0,{},2);
add('arc','lightning/spark-arc',0,{},2);
add('lightning','lightning/lightning-strike',.76);
add('zap','lightning/zap-hit',0);
add('clap','lightning/thunderclap',.12);
add('storm','lightning/storm-cloud',0,{},3);
add('poison','nature/poison-cloud',0,{},2);
add('puddle','nature/toxic-puddle',0,{},2);
add('spores','nature/spore-burst',.35);
add('earth','nature/earth-spike',.24,{palette:violet,glow:violet});
add('tornado','nature/tornado',0,{},2);
add('curse','shadow/curse',.4);
add('hands','shadow/grasping-hands',.4);
add('skulls','shadow/necro-skulls',0,{},3);
add('eclipse','shadow/eclipse',0,{},4);
add('tendrils','shadow/shadow-tendrils',.34);
add('darkblast','shadow/dark-explosion',.55);
add('void','shadow/void-orb',0,{},2);
add('holy','holy/holy-pillar',.66);
add('sun','holy/sunburst',0,{},4);
add('feathers','holy/feather-burst',.1);
add('smite','holy/smite',.55);
add('disc','projectiles/energy-disc',0,{},1.2);
add('windcut','melee/sword-slash',.06,{palette:['#102b29','#1c5048','#358b72','#68b896','#a5ddba','#d9f3dd','#ffffff']});
add('light_lance','ice/ice-lance',0,{palette:gold},.8);
add('laser','projectiles/laser-bolt',0,{palette:['#120a33','#2a1b78','#4630c0','#5a62f0','#58a6ff','#9ed8ff','#e4f6ff','#ffffff']},.8);
add('dark_feathers','holy/feather-burst',.1,{palette:violet,glow:'#a082d0'});
add('moth','critters/butterfly',0,{palette:violet,spots:['#241431','#644078','#a07aa4','#e7c5d5']},2.4);
add('bat','critters/bat',0,{},2.4);
add('banshee_hex','shadow/hex-sigil',2.6);
add('banshee_flames','shadow/shadow-flames',0,{},2.4);
const edge=4096,padding=12,fps=30,pages=[],effects={};
let pixels=new Uint8ClampedArray(edge*edge*4),cursorX=0,cursorY=0,rowH=0,page=0,usedH=0;
function flush(){
  if(!usedH)return;
  const file=`page-${page}.png`,png=encodePNG(edge,usedH,pixels.subarray(0,edge*usedH*4));
  fs.writeFileSync(path.join(dest,file),png);pages.push('assets/effects/combat/native/'+file);
  console.log(`${file}: ${edge}x${usedH}, ${(png.length/1048576).toFixed(2)} MiB`);
  page++;pixels=new Uint8ClampedArray(edge*edge*4);cursorX=cursorY=rowH=usedH=0;
}
function pack(data,w,h){
  let left=w,top=h,right=-1,bottom=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  if(right<0)return null;
  left=Math.max(0,left-2);top=Math.max(0,top-2);right=Math.min(w-1,right+2);bottom=Math.min(h-1,bottom+2);
  const fullW=w;w=right-left+1;h=bottom-top+1;
  if(cursorX+w>edge){cursorX=0;cursorY+=rowH;rowH=0;}
  if(cursorY+h>edge)flush();
  const out=[page,cursorX,cursorY,w,h,left,top];
  for(let y=0;y<h;y++)pixels.set(data.subarray(((y+top)*fullW+left)*4,((y+top)*fullW+left+w)*4),((cursorY+y)*edge+cursorX)*4);
  cursorX+=w;rowH=Math.max(rowH,h);usedH=Math.max(usedH,cursorY+h);return out;
}
for(const s of specs.filter(s=>!['spin','slam','beam','arc','spores','bat'].includes(s.name))){
  const mod=await import(pathToFileURL(path.join(vendor,'src/fx',s.id+'.js')).href),m=mod.meta;
  const duration=s.end??m.duration,w=m.size[0]+padding*2,h=m.size[1]+padding*2,origin=m.origin.map(v=>v+padding);
  const inst=createFx(mod,{x:origin[0],y:origin[1],actor:emptyActor,...s.options});
  const frame=createFrame(w,h),out=new Uint8ClampedArray(w*h*4),count=Math.ceil(duration*fps)+1,frames=[];
  for(let f=0;f<count;f++){
    const t=Math.min(duration,f/fps);if(t>inst.t)inst.update(t-inst.t);
    const layers=[];
    for(const layer of ['back','front']){
      clearFrame(frame);inst.draw(frame,layer);composite(frame,out);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const boundary=Math.min(x,y,w-1-x,h-1-y),fade=Math.min(1,boundary/3);
        out[(y*w+x)*4+3]*=fade;
      }
      // Authored one-shots can leave dust at their final frame; a short export
      // fade makes the hand-off invisible. Loops are faded by the runtime.
      if(!m.loop&&t>duration-.12)for(let i=3;i<out.length;i+=4)out[i]*=Math.max(0,(duration-t)/.12);
      layers.push(pack(out,w,h));
    }
    frames.push(layers);
  }
  const major=mod.act?.hits?.reduce((best,hit)=>(hit.stop||0)>(best?.stop||0)?hit:best,null);
  const contact=s.id.startsWith('melee/')&&major?major.t:s.id==='ice/icicle-fall'?.64+Math.sqrt(88/950):s.contact;
  effects[s.name]={id:s.id,w,h,origin,fps,count,duration,contact,loop:!!m.loop,options:s.options,frames};
  console.log(s.name+' <- '+s.id+' ('+count+' native frames)');
}
flush();
const inputs={};
function hash(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,e.name);if(e.isDirectory())hash(file);else inputs[path.relative(vendor,file).replaceAll('\\','/')]=createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}
hash(vendor);
const data={revision:'5294518ce7c72e48b6100a744596e0acf57f2826',license:'MIT',padding,fps,pages,effects};
fs.writeFileSync(path.join(dest,'library.json'),JSON.stringify({...data,inputs},null,2)+'\n');
const runtime=path.join(root,'src/combat-vfx.js');
let code=fs.readFileSync(runtime,'utf8');
code=code.replace(/\/\* PIXELFX_LIBRARY_BEGIN \*\/[\s\S]*?\/\* PIXELFX_LIBRARY_END \*\//,'/* PIXELFX_LIBRARY_BEGIN */'+JSON.stringify(data)+'/* PIXELFX_LIBRARY_END */');
fs.writeFileSync(runtime,code);
console.log(`${Object.keys(effects).length} native effects, ${pages.length} pages; original dimensions, palettes and separate back/front layers.`);
