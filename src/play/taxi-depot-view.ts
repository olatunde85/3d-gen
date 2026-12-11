/**
 * Drawing Ara Cabs (see taxi-depot.ts): a chequered band and the name across the office, a sign gantry over the yard's
 * mouth, the office door under a canopy, and painted bays for the cabs.
 */
import * as T from 'three';
import {SetBuilder} from '../studio/sets/builder';
import {DEPOT_FRONT,DEPOT_YARD,type TaxiDepot} from './taxi-depot';

export function depotDressing(d:TaxiDepot){
 const b=new SetBuilder(),group=new T.Group(),face=DEPOT_YARD+.06,z=d.z;
 // The office front: a yellow band with black checks, the name above, a door with a canopy over it.
 b.box([.12,.7,34],[face+.02,5.2,z],'#f2c230',.6);
 for(let i=0;i<17;i++)b.box([.13,.35,1],[face+.03,i%2?5.03:5.37,z-16+i*2],'#16181b',.6);
 const name=b.label('ARA CABS',[face+.1,6.25,z],9,'#16181b','#f2c230');name.rotation.y=Math.PI/2;
 b.box([.14,2.3,1.6],[face+.04,1.15,z],'#1d2124',.4,.3);b.box([.16,.1,1.7],[face+.05,2.35,z],'#f2c230',.5);
 b.box([1.6,.12,3],[face+.8,2.75,z],'#16181b',.5,.3);for(const k of [-1,1])b.box([.08,2.7,.08],[face+1.5,1.35,z+k*1.4],'#8a8f93',.3,.7);
 const office=b.label('OFFICE',[face+.1,3.35,z],2.4,'#f4efe3','#2a2f33');office.rotation.y=Math.PI/2;
 // A gantry over the yard's mouth with the name on both faces.
 const gx=DEPOT_FRONT-.6;for(const k of [-1,1])b.box([.35,5.2,.35],[gx,2.6,z+k*16.4],'#2a2f33',.4,.4);
 b.box([.4,1.1,33.2],[gx,5.4,z],'#f2c230',.5);
 for(const [yaw,dx] of [[-Math.PI/2,-.22],[Math.PI/2,.22]] as const){const s=b.label('ARA CABS · TAXI DEPOT',[gx+dx,5.4,z],14,'#16181b','#f2c230');s.rotation.y=yaw;}
 // Painted bays: white lines between the cabs, a yellow strip where each nose waits.
 for(let i=0;i<5;i++)b.box([6.5,.02,.14],[-35.4,.03,z-14+i*7],'#efece4',.9);
 for(const bay of d.bays)b.box([.3,.025,2.6],[bay.x+3.4,.035,bay.z],'#f2c230',.9);
 b.compact();group.add(b.group);return group;
}
