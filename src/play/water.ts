/**
 * Open water for the waterfront basin: one shader, no reflection pass. The surface heaves in slow crossing swells and
 * carries layers of drifting ripples from a noise field, so it never shows a repeat. Looking across it picks up the
 * sky (Fresnel), looking down shows deep blue-green, the sun leaves a glint, and a broken foam line laps the quay wall.
 * It follows the scene's sky, sun and fog, so dusk and night water match the rest of the district.
 */
import * as T from 'three';

const uniforms={
 waveTime:{value:0},sunDir:{value:new T.Vector3(-.4,.8,.35).normalize()},sunColor:{value:new T.Color('#ffe2ad')},
 skyColor:{value:new T.Color('#b6c8d1')},light:{value:1},
};
const VERTEX=`
uniform float waveTime;uniform float shoreZ;
varying vec3 vWorld;varying float vShore;
#include <fog_pars_vertex>
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 // Swell stays off the quay wall, so the water meets the stone cleanly.
 float shore=smoothstep(shoreZ,shoreZ+10.,w.z);
 w.y+=shore*(.1+sin(w.x*.21+waveTime*1.3)*.045+sin(w.z*.33+w.x*.12-waveTime*1.7)*.035+sin((w.x+w.z)*.55+waveTime*2.3)*.015);
 vWorld=w.xyz;vShore=w.z-shoreZ;
 vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const FRAGMENT=`
uniform float waveTime;uniform vec3 sunDir;uniform vec3 sunColor;uniform vec3 skyColor;uniform float light;
varying vec3 vWorld;varying float vShore;
#include <fog_pars_fragment>
vec2 hash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
 return mix(mix(dot(hash(i),f),dot(hash(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(hash(i+vec2(0,1)),f-vec2(0,1)),dot(hash(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
// Ripple height: four layers at different scales, each drifting its own way, so the pattern never lines up.
float ripples(vec2 p,float t){
 return noise(p*.18+t*vec2(.05,.03))+.55*noise(p*.41-t*vec2(.06,-.08))+.3*noise(p*.93+t*vec2(-.12,.1))+.16*noise(p*2.1+t*vec2(.2,.17));
}
void main(){
 vec2 p=vWorld.xz;float t=waveTime,e=.08;
 float h=ripples(p,t),hx=ripples(p+vec2(e,0),t),hz=ripples(p+vec2(0,e),t);
 vec3 view=cameraPosition-vWorld;float dist=length(view);view/=dist;
 // Ripples flatten with distance, as real water reads glassier towards the horizon.
 float strength=mix(.55,.2,smoothstep(15.,90.,dist));
 vec3 n=normalize(vec3(-(hx-h)/e*strength,1.,-(hz-h)/e*strength));
 float facing=max(dot(n,view),0.),fresnel=.03+.97*pow(1.-facing,5.);
 vec3 deep=vec3(.012,.07,.1),shallow=vec3(.03,.16,.19);
 vec3 body=mix(deep,shallow,clamp(.45+h*.6,0.,1.))*(.35+.65*max(dot(n,sunDir),0.));
 vec3 r=reflect(-view,n);vec3 sky=mix(skyColor*.92,skyColor*.6+vec3(.0,.02,.06),clamp(r.y,0.,1.));
 vec3 col=mix(body,sky,clamp(fresnel,0.,1.))*light;
 col+=sunColor*pow(max(dot(reflect(-sunDir,n),view),0.),220.)*2.4*light;
 // Foam laps the quay wall in a broken, moving band.
 float foam=smoothstep(1.6,0.,vShore+noise(p*.7+t*.4)*.9)*smoothstep(-.25,.35,noise(p*1.6-t*.3));
 col=mix(col,vec3(.86,.9,.9)*light,foam*.75);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`;

export function waterMaterial(shoreZ:number){
 return new T.ShaderMaterial({uniforms:{...T.UniformsLib.fog,...uniforms,shoreZ:{value:shoreZ}},vertexShader:VERTEX,fragmentShader:FRAGMENT,fog:true});
}
/** Moves every waterfront: one shared clock, and the light taken from the scene's sun and sky. */
export function animateWater(time:number,sun:T.DirectionalLight,sky:T.Color|undefined){
 uniforms.waveTime.value=time;
 uniforms.sunDir.value.subVectors(sun.position,sun.target.position).normalize();
 uniforms.sunColor.value.copy(sun.color);uniforms.light.value=Math.max(.18,Math.min(1,sun.intensity/3.1));
 if(sky)uniforms.skyColor.value.copy(sky);
}
