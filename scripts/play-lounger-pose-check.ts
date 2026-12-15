/** A character lying on a penthouse lounger lies on its cushion, head on the headrest, whatever their height. */
import assert from 'node:assert/strict';
import {nodeLibrary} from './node-assets';
import {buildHuman} from '../src/core/human';
import {DEFAULT_PARAMS,PRESETS} from '../src/core/params';
import {Animator} from '../src/core/anim/evaluate';
import {clipById} from '../src/core/anim/clips';
import {LOUNGER_HEADREST,LOUNGE_HEAD} from '../src/play/penthouse';

// The lounger as drawn (penthouse-view.ts): a 2.3 m cushion centred on its spot, a 0.36 m headrest.
const CUSHION=1.15,HEADREST=LOUNGER_HEADREST;
const lib=await nodeLibrary();
for(const patch of [PRESETS['The Prison Escapee'],{...PRESETS['The Female Executive'],height:.2},{...PRESETS['The Soldier'],height:.9,weight:.8}]){
 const ch=await buildHuman(lib,{...DEFAULT_PARAMS,...patch,detail:'low',rig:'game',faceShapes:false,weapon:'none',carry:'none'}),rig=ch.rig!,animator=new Animator(rig);
 const at=(name:string)=>rig.bones.findIndex(b=>b.name===name),root=HEADREST+LOUNGE_HEAD*ch.height;
 for(const id of ['lie_down','sleep']){
  const clip=clipById.get(id)!,p=animator.positions(animator.frame(clip,clip.duration,{rootMotion:false})),z=(i:number)=>root+p[i][2];
  const head=z(at('Head')),zs=p.map((_,i)=>z(i));
  assert.ok(Math.abs(head-HEADREST)<.15,`${ch.height.toFixed(2)} m ${id}: head on the headrest (${head.toFixed(2)})`);
  // The head end stays on the lounger; the feet do too, except for characters over 2.1 m, whose feet pass its end.
  const top=Math.min(...zs),feet=Math.max(...zs);
  assert.ok(top>-CUSHION-.05&&(ch.height>2.1||feet<CUSHION+.1),`${ch.height.toFixed(2)} m ${id}: body along the cushion (${top.toFixed(2)} to ${feet.toFixed(2)})`);
  assert.ok(Math.min(...p.map(v=>v[1]))>0&&p[at('Hips')][1]<.25,`${ch.height.toFixed(2)} m ${id}: lying on the cushion top, not under or above it`);
 }
}
console.log('OK lounger: short, average and tall characters lie on the cushion with their head on the headrest');
