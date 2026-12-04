// Bake selected MIT PixelFX effects, without actors, into the game's offline atlas.
// Run: node tools/prepare-pixelfx.mjs (no external packages or network required).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createFrame, clearFrame, createFx, composite} from '../assets/effects/combat/pixelfx/src/core/index.js';
import {encodePNG} from '../assets/effects/combat/pixelfx/tools/lib/png.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dest = path.join(root, 'assets/effects/combat'), vendor = path.join(dest, 'pixelfx');
const palettes = {
  fire: ['#49131b','#8a2026','#d33e22','#f97928','#ffb642','#ffe891','#fff4d0','#ffffff'],
  ice: ['#152343','#25417c','#347cba','#52bde7','#8be4fa','#b6f5ff','#e4ffff','#ffffff'],
  wind: ['#123c3a','#176655','#249a78','#55ce9c','#8ce5ad','#bbf4d4','#e5ffe9','#ffffff'],
  thunder: ['#39304f','#6d4c69','#b87d38','#eeb846','#ffe178','#fff2ad','#ffffdc','#ffffff'],
  dark: ['#1d1136','#3e1d65','#6736a4','#9853d5','#c58aef','#e2bcff','#f4e4ff','#ffffff'],
  light: ['#4b3346','#816044','#b28c52','#d8b96e','#f5d994','#fff0c7','#ffffe7','#ffffff'],
  arcane: ['#20163e','#443171','#7250ae','#a576d7','#caa2ed','#e6caff','#f8eaff','#ffffff']
};
let specs = [];
function add(name, id, start, end, center, view = 160, options = {}, tail = true) {
  specs.push({name, id, start, end, center, view, options, tail});
}
add('sword','impacts/hit-spark',0,.48,[0,-20],128,{palette:palettes.ice});
add('axe','impacts/blunt-hit',0,.8,[0,-22],160);
// Keep the tip at x=100/128 in the square frame; the runtime stretches the wake.
add('lance','melee/thrust',0,.46,[39,-20],160,{palette:palettes.ice});
add('spark','impacts/hit-spark',0,.48,[0,-20],128,{palette:palettes.light});
for (const [element,palette] of Object.entries(palettes))
  add('bolt_'+element,'fire/fireball',.1,1.2,[-28,0],128,{palette},false);
add('hit_fire','explosions/small-explosion',.025,1.65,[0,-24],224,{size:.65});
add('hit_ice','ice/snowflake-burst',.17,1.8,[0,-48],160);
add('hit_wind','arcane/mana-burst',.23,1.25,[0,-28],192,{palette:palettes.wind});
add('hit_thunder','explosions/plasma-explosion',0,1.3,[0,0],224,{palette:palettes.thunder,accent:palettes.thunder.slice(1,6)});
add('hit_dark','shadow/dark-explosion',.53,2.35,[0,-54],224);
add('hit_light','holy/smite',.55,1.75,[0,-20],192);
add('hit_arcane','arcane/mana-burst',.23,1.45,[0,-28],192);
add('dust','explosions/dirt-explosion',.18,1.4,[0,-16],224);
add('crit','impacts/crit-hit',0,.8,[0,-26],192);
add('arrow','projectiles/arrow',0,.6,[-28,0],128,{},false);
add('gauntlet','impacts/blunt-hit',0,.65,[0,-22],128,{warm:'#ffc0a2'});
add('drain_ring','@adapted/drain-ring',0,3.9,[0,0],128,{palette:palettes.light});
// An empty actor mask prevents on-body stock art from entering the exported flow.
const emptyActor={x:0,y:0,w:0,h:0,pixels:[],mask:{w:0,h:0,data:[]}};
add('drain_flow','shadow/life-steal',.025,1.65,[52.5,-22],208,
  {palette:palettes.light,dark:'#95722c',actor:emptyActor});
add('drain_heal','holy/heal-aoe',.32,2.25,[0,-22],128,
  {reach:36,palette:['#103c2e','#186442','#299f62','#43ce79','#73f3a1','#b2ffd0','#e3fff0','#ffffff']});
const baseSpecs=specs; specs=[];
add('slash_sword','melee/sword-slash',0,.75,[0,-20],144,{palette:palettes.ice});
add('slash_heavy','melee/heavy-cleave',.20,1.8,[22,-24],176,{palette:palettes.fire});
add('slash_double','melee/double-slash',0,.8,[34,-23],192,{palette:palettes.ice});
add('slash_spear','melee/spear-sweep',0,1,[30,-25],192,{palette:palettes.wind});
add('punch_uppercut','melee/uppercut',0,1.1,[20,-30],176,{actor:emptyActor});
add('flame_pillar','fire/flame-pillar',.55,2.4,[0,-60],256);
add('meteor','fire/meteor',0,2.9,[-15,-62],256);
add('ice_lance','ice/ice-lance',0,.8,[-45,0],176,{},false);
add('ice_spikes','ice/ice-spikes',.08,2.3,[86,-25],224);
add('icicle_fall','ice/icicle-fall',.15,2.4,[0,-40],192);
add('lightning_strike','lightning/lightning-strike',.75,2.5,[0,-85],256);
add('chain_lightning','lightning/chain-lightning',.1,1.5,[60,-30],224);
add('shadow_tendrils','shadow/shadow-tendrils',.25,2.5,[0,-35],192,{actor:emptyActor});
add('necro_skulls','shadow/necro-skulls',0,3,[0,-52],144);
add('holy_pillar','holy/holy-pillar',.65,3.2,[0,-85],256);
add('feather_burst','holy/feather-burst',0,2.8,[0,0],176);
add('wind_crescent','melee/sword-slash',0,.75,[0,-20],144,{palette:palettes.wind});
add('wind_tornado','nature/tornado',0,2,[0,-60],192,{palette:palettes.wind});
add('light_spear','ice/ice-lance',0,.8,[-45,0],176,{palette:palettes.light},false);
add('arcane_darts','projectiles/magic-missile',.2,1.3,[56,-26],176);
add('slash_blood','melee/heavy-cleave',.20,1.8,[22,-24],176,{palette:['#310e22','#60172d','#9a2038','#d8354d','#f36676','#ffa3ad','#ffffff']});
const signatureSpecs=specs;
async function bake(specs,stem){

const cell = 128, columns = 24, count = 24, rows = specs.length;
const width = cell * columns, height = cell * rows;
const rgba = new Uint8ClampedArray(width * height * 4), tracks = {};
for (const [ti, s] of specs.entries()) {
  const file = s.id.startsWith('@adapted/')
    ? path.join(vendor,'adapted',s.id.slice(9)+'.js') : path.join(vendor,'src/fx',s.id+'.js');
  const mod = await import(pathToFileURL(file).href);
  const inst = createFx(mod, {x:s.view/2-s.center[0], y:s.view/2-s.center[1], seed:17, ...s.options});
  const frame = createFrame(s.view,s.view), out = new Uint8ClampedArray(s.view*s.view*4);
  tracks[s.name] = {row:ti,count};
  for (let f=0;f<count;f++) {
    const t = s.start + (s.end-s.start)*f/(s.tail ? count-1 : count);
    if(t>inst.t)inst.update(t-inst.t);
    clearFrame(frame); inst.draw(frame); composite(frame,out);
    const dx=f%columns*cell,dy=(ti+Math.floor(f/columns))*cell;
    for(let y=0;y<cell;y++)for(let x=0;x<cell;x++) {
      const sx=Math.min(s.view-1,Math.floor((x+.5)*s.view/cell));
      const sy=Math.min(s.view-1,Math.floor((y+.5)*s.view/cell));
      const from=(sy*s.view+sx)*4,to=((dy+y)*width+dx+x)*4;
      rgba.set(out.subarray(from,from+4),to);
      // Fade all channels at the boundary: cropped light/smoke must never form a box.
      const e=Math.min(x,y,cell-1-x,cell-1-y),edge=Math.min(1,e/8);
      const fade=s.tail ? Math.min(1,(1-f/(count-1))*5) : 1;
      rgba[to+3]*=edge*edge*(3-2*edge)*fade;
    }
  }
  console.log(s.name+' <- '+s.id);
}
const inputs={};
function hashSources(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,e.name);if(e.isDirectory())hashSources(p);
  else inputs[path.relative(vendor,p).replaceAll('\\','/')]=createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}}
hashSources(vendor);
const png=encodePNG(width,height,rgba);
fs.writeFileSync(path.join(dest,stem+'.png'),png);
fs.writeFileSync(path.join(dest,stem+'.json'),JSON.stringify({
  generator:'tools/prepare-pixelfx.mjs',upstream:'https://github.com/patch-gg/pixelfx',
  revision:'5294518ce7c72e48b6100a744596e0acf57f2826',license:'MIT',
  cell,columns,width,height,tracks,inputs,animations:specs
},null,2)+'\n');
console.log(`${specs.length*count} frames, ${width}x${height}, ${(png.length/1048576).toFixed(2)} MiB`);
}
await bake(baseSpecs,'combat-atlas');
await bake(signatureSpecs,'combat-signatures');
