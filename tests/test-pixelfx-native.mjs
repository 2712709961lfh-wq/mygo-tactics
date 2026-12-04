// Compare actual packed pixels against fresh renders of the pinned PixelFX code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createFrame,clearFrame,createFx,composite} from '../assets/effects/combat/pixelfx/src/core/index.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),lib=JSON.parse(fs.readFileSync(path.join(root,'assets/effects/combat/native/library.json')));
const vendor=path.join(root,'assets/effects/combat/pixelfx');
assert.equal(lib.license,'MIT');assert.equal(lib.revision,'5294518ce7c72e48b6100a744596e0acf57f2826');
for(const [file,sha]of Object.entries(lib.inputs))assert.equal(createHash('sha256').update(fs.readFileSync(path.join(vendor,file))).digest('hex'),sha,file);
const images=lib.pages.map(file=>{const png=fs.readFileSync(path.join(root,file));return {png,w:png.readUInt32BE(16),h:png.readUInt32BE(20)};});
for(const im of images)assert(im.w<=4096&&im.h<=4096);
let totalFrames=0,backFrames=0;
for(const spec of Object.values(lib.effects)){
  const mod=await import(pathToFileURL(path.join(vendor,'src/fx',spec.id+'.js')));
  assert.deepEqual([spec.w,spec.h],mod.meta.size.map(v=>v+lib.padding*2),'native dimensions are never resampled');
  assert.deepEqual(spec.origin,mod.meta.origin.map(v=>v+lib.padding));assert.equal(spec.fps,30);assert.equal(spec.frames.length,spec.count);
  for(const layers of spec.frames){totalFrames++;if(layers[0])backFrames++;for(const r of layers)if(r){const im=images[r[0]];assert(r[1]>=0&&r[2]>=0&&r[1]+r[3]<=im.w&&r[2]+r[4]<=im.h);assert(r[5]>=0&&r[6]>=0&&r[5]+r[3]<=spec.w&&r[6]+r[4]<=spec.h);}}
}
assert(backFrames>0,'authored back layers must survive packing');
function decode(im){
  const chunks=[];for(let p=8;p<im.png.length;){const n=im.png.readUInt32BE(p);if(im.png.toString('ascii',p+4,p+8)==='IDAT')chunks.push(im.png.subarray(p+8,p+8+n));p+=n+12;}
  const raw=inflateSync(Buffer.concat(chunks)),stride=im.w*4,out=Buffer.alloc(stride*im.h);
  for(let y=0;y<im.h;y++){assert.equal(raw[y*(stride+1)],1);for(let x=0;x<stride;x++)out[y*stride+x]=(raw[y*(stride+1)+1+x]+(x>=4?out[y*stride+x-4]:0))&255;}return out;
}
const emptyActor={x:0,y:0,w:0,h:0,pixels:[],mask:{w:0,h:0,data:[]}},checks=[];
for(const name of ['sword','double','dance','rift','blood','pillar','meteor','icicle','lightning','tornado','holy','moth','banshee_hex','banshee_flames']){
  const s=lib.effects[name],mod=await import(pathToFileURL(path.join(vendor,'src/fx',s.id+'.js'))),inst=createFx(mod,{x:s.origin[0],y:s.origin[1],actor:emptyActor,...s.options});
  const target=Math.min(s.count-2,Math.ceil((s.contact||s.duration*.3)*s.fps)+2);
  for(let f=0;f<=target;f++){const t=Math.min(s.duration,f/s.fps);if(t>inst.t)inst.update(t-inst.t);}
  for(const [index,layer]of ['back','front'].entries()){
    const rect=s.frames[target][index];if(!rect)continue;
    const frame=createFrame(s.w,s.h),out=new Uint8ClampedArray(s.w*s.h*4);clearFrame(frame);inst.draw(frame,layer);composite(frame,out);
    for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++)out[(y*s.w+x)*4+3]*=Math.min(1,Math.min(x,y,s.w-1-x,s.h-1-y)/3);
    checks.push({name,s,rect,out});
  }
}
let compared=0;
for(let page=0;page<images.length;page++){
  const batch=checks.filter(c=>c.rect[0]===page);if(!batch.length)continue;const pixels=decode(images[page]);
  for(const {name,s,rect:r,out}of batch){
    for(let y=0;y<r[4];y++){
      const actual=pixels.subarray(((r[2]+y)*images[page].w+r[1])*4,((r[2]+y)*images[page].w+r[1]+r[3])*4);
      const expected=out.subarray(((r[6]+y)*s.w+r[5])*4,((r[6]+y)*s.w+r[5]+r[3])*4);
      assert.deepEqual(actual,Buffer.from(expected),name+' preserves original RGB/alpha pixels');compared+=r[3];
    }
  }
}
const code=fs.readFileSync(path.join(root,'src/combat-vfx.js'),'utf8'),w={};w.window=w;vm.runInNewContext(code,w);
assert.deepEqual(JSON.parse(JSON.stringify(w.MyGO.CombatVfx.library)),Object.fromEntries(Object.entries(lib).filter(([key])=>key!=='inputs')));
assert(!/function (blade|electric|motes|ball)\(/.test(code),'hand-drawn opaque overlays must not return');
console.log(`Native PixelFX: ${Object.keys(lib.effects).length} effects, ${totalFrames} frames, ${lib.pages.length} texture pages; ${compared} original pixels matched, separate layers and exact runtime metadata verified.`);
