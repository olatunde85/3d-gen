/**
 * The reflection environment for cars in Play's outdoor worlds: a sky that brightens to a hazy horizon over a soft
 * distant skyline, a darker ground, a sun and a few soft clouds. Car paint, glass and chrome show a horizon line and the
 * sky, as they do outdoors, while characters and the world keep the studio room's crisper light (see `reflectSky`).
 */
import * as T from 'three';

/** Direction of Play's sun (see PlayScene), so its highlight sits where the shadows say it is. */
const SUN=new T.Vector3(-12,22,10).normalize();
/** Scales the whole sky so its diffuse light matches RoomEnvironment's. */
const GAIN=2.6;

function skyScene(){
 const scene=new T.Scene(),geo=new T.SphereGeometry(40,160,80),P=geo.getAttribute('position'),colors:number[]=[];
 const zenith=new T.Color('#5d86b8'),high=new T.Color('#a9c4dd'),horizon=new T.Color('#f2efe8'),skyline=new T.Color('#6b7075'),ground=new T.Color('#4d4a46'),under=new T.Color('#3a3835');
 const clouds:[number,number,number,number,number][]=[[.6,.5,.2,.07,.9],[2.3,.36,.26,.07,.7],[3.9,.58,.18,.06,.9],[5.1,.28,.3,.06,.6],[1.4,.75,.22,.1,.5]];
 const c=new T.Color(),dir=new T.Vector3();
 for(let i=0;i<P.count;i++){
  dir.fromBufferAttribute(P,i).normalize();const y=dir.y,az=Math.atan2(dir.z,dir.x);
  if(y>=0){
   const t=Math.pow(y,.55);c.copy(horizon).lerp(high,Math.min(1,t*1.6));if(t>.6)c.lerp(zenith,(t-.6)/.4);
   // A distant skyline: a soft darker band above the horizon whose height drifts gently round the circle.
   const top=.06+.035*(Math.sin(az*3+1)*.5+Math.sin(az*7+.4)*.3+Math.sin(az*13)*.2);
   c.lerp(skyline,.85*(1-T.MathUtils.smoothstep(y,top*.7,top)));
   // Soft clouds: bright patches with no hard edges.
   for(const [ca,ce,w,h,b]of clouds){const da=Math.atan2(Math.sin(az-ca),Math.cos(az-ca)),k=Math.exp(-((da/w)**2)-(((Math.asin(y)-ce)/h)**2));c.lerp(new T.Color(1.9,1.9,1.9),k*b);}
  }else c.copy(ground).lerp(under,Math.min(1,-y*3));
  colors.push(c.r*GAIN,c.g*GAIN,c.b*GAIN);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false})));
 // The sun: a small, very bright disc that gives gloss its sharp highlight.
 const sun=new T.Mesh(new T.SphereGeometry(1.4,16,8),new T.MeshBasicMaterial({color:new T.Color(1,.93,.8).multiplyScalar(60*GAIN)}));sun.position.copy(SUN).multiplyScalar(36);scene.add(sun);
 return scene;
}

const cache=new WeakMap<T.WebGLRenderer,T.Texture>();
/** The prefiltered outdoor environment for this renderer, made once. */
export function outdoorEnvironment(renderer:T.WebGLRenderer){
 let texture=cache.get(renderer);if(texture)return texture;
 const pmrem=new T.PMREMGenerator(renderer),scene=skyScene();
 texture=pmrem.fromScene(scene,.02).texture;pmrem.dispose();
 scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});
 cache.set(renderer,texture);return texture;
}

let carSky:T.Texture|undefined;
/** How strongly cars reflect the sky: below the scenes' 0.5 room light, since the open sky is brighter overhead. */
const CAR_SKY=.26;
/** Makes this renderer's outdoor sky the one cars reflect; scenes call it once their renderer exists. */
export function useCarSky(renderer:T.WebGLRenderer){carSky=outdoorEnvironment(renderer);}
/**
 * Gives a car's own materials the outdoor sky as their reflection (at CAR_SKY strength). Everything
 * else keeps the scene's environment. Unnamed materials (the simple traffic drivers) are left alone.
 */
export function reflectSky(root:T.Object3D){
 if(!carSky)return;const sky=carSky;
 root.traverse(o=>{const m=(o as T.Mesh).material;for(const mat of Array.isArray(m)?m:m?[m]:[])if(mat instanceof T.MeshStandardMaterial&&mat.name&&mat.envMap!==sky){mat.envMap=sky;mat.envMapIntensity=CAR_SKY;mat.needsUpdate=true;}});
}
