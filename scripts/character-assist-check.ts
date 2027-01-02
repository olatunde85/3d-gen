/** Character Assist uses installed asset IDs and rejects unsupported instructions before any build. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Catalog } from '../src/core/assets';
import { PRESETS, DEFAULT_PARAMS, ageToYears, sanitizeParams } from '../src/core/params';
import { characterExample, characterRules, characterSchema, generateCharacterGuide, parseCharacterInput } from '../src/app/character-assist';
import {VEHICLE_CHOICES} from '../src/core/props/vehicles';
import {characterSettings,readCharacterSettings} from '../src/app/character-file';
import { sewnStates, sewnVariant, setSewnPieces, WEAR_LABELS, WEAR_STATES } from '../src/core/garments/sewn';
import { HEAD_AREAS } from '../src/core/packs/format';
const cat=JSON.parse(readFileSync(new URL('../public/assets/catalog.json',import.meta.url),'utf8'))as Catalog;
const example=characterExample(),p=parseCharacterInput(JSON.stringify(example),cat);
assert.equal(p.name,'Desert explorer');assert.equal(p.hair,'cornrows');assert.equal(p.carry,'backpack');assert.equal(p.gender,0);assert.equal(p.garmentStyles.tank_top.color,'#436b67');assert.ok(Math.abs(ageToYears(p.age)-34)<1e-8);
assert.deepEqual(parseCharacterInput(JSON.stringify(p),cat),p);assert.deepEqual(parseCharacterInput('```json\n'+JSON.stringify(example)+'\n```',cat),p);
for(const preset of Object.keys(PRESETS)){
 const built=parseCharacterInput(JSON.stringify({kind:'ara-character',version:1,preset}),cat);assert.equal(built.name,preset);
 assert.deepEqual(parseCharacterInput(JSON.stringify(built),cat),built,`Existing ${preset} parameters must remain importable`);
}
const schema=characterSchema(cat),rules=characterRules(cat),guide=generateCharacterGuide(cat,'An explorer with a backpack',p);
for(const key of Object.keys(DEFAULT_PARAMS))assert.ok(rules[key],key);
function uniqueEnums(value:unknown){if(!value||typeof value!=='object')return;const record=value as Record<string,unknown>;if(Array.isArray(record.enum))assert.equal(new Set(record.enum.map(v=>JSON.stringify(v))).size,record.enum.length);for(const child of Object.values(record))uniqueEnums(child);}uniqueEnums(schema);
assert.equal(schema.properties.kind.const,'ara-character');assert.ok(guide.includes('An explorer with a backpack'));assert.ok(guide.includes('CURRENT CHARACTER'));assert.ok(guide.includes(JSON.stringify({kind:'ara-character',version:1,params:p},null,2)));
for(const item of cat.hair)assert.ok(guide.includes('"'+item.id+'"'));for(const group of cat.sliders)for(const slider of group.sliders)assert.ok(guide.includes('"'+slider.id+'"'));
for(const patch of [{height:5},{ageYears:4},{age:.5,ageYears:32},{seed:1.5},{hair:'invented'},{skin:'https://example.com/texture.png'},{outfit:'made-up'},{top:'made-up'},{accessories:['imaginary']},{accessories:['gloves','gloves']},{tattoos:['imaginary']},{modifiers:{'invented/slider':1}},{garmentStyles:{tank_top:{pattern:'invented'}}},{garmentStyles:{tank_top:{color:'red'}}},{garmentStyles:{unknown:{color:'#ffffff'}}},{faceBones:'yes'},{camera:'orbit'}])assert.throws(()=>parseCharacterInput(JSON.stringify({kind:'ara-character',version:1,params:patch}),cat),JSON.stringify(patch));
for(const input of ['{bad','null',JSON.stringify({kind:'ara-studio',version:2}),JSON.stringify({kind:'ara-character',version:1,preset:'toString'}),JSON.stringify({kind:'ara-character',version:1,actors:[]}),JSON.stringify({kind:'ara-character',version:1,params:{__unsupported:true}}),' '.repeat(100001)])assert.throws(()=>parseCharacterInput(input,cat));
// Sewn pieces by slot (served on the dev server only): a dress is a top, an outer layer a jacket, and each takes how it is worn.
{
 const piece=(id:string,slot:string,states?:Record<string,string>)=>({...cat.outfits[0],id,name:id,slot,...(states?{states}:{})});
 const sewnCat={...cat,outfits:[...cat.outfits,piece('t_tee','top'),piece('t_coat','outer',{open:'t_coat_open'}),piece('t_coat_open','outer'),piece('t_dress','dress')]}as Catalog;
 const read=(params:unknown)=>parseCharacterInput(JSON.stringify({kind:'ara-character',version:1,params}),sewnCat);
 // A piece with a longer-sleeved version: worn long, the variant goes on (rolled and tucked still apply to it).
 setSewnPieces([{id:'t_shirt',slot:'top',states:{long:'t_shirt_long'}},{id:'t_shirt_long',slot:'top',states:{rolled:'t_shirt_long_rolled'}},{id:'t_shirt_long_rolled',slot:'top'}]);
 assert.deepEqual(sewnStates('t_shirt'),['tucked','halfTucked','long','rolled']);
 assert.equal(sewnVariant('t_shirt',['long']),'t_shirt_long');assert.equal(sewnVariant('t_shirt',['long','rolled','tucked']),'t_shirt_long_rolled');assert.equal(sewnVariant('t_shirt',['rolled']),'t_shirt');
 // A shirt whose open version is an outer layer: worn as the top it stays a top; worn as the layer it is the open one.
 setSewnPieces([{id:'t_camp',slot:'top',states:{open:'t_camp_open'}},{id:'t_camp_open',slot:'outer'}]);
 assert.equal(sewnVariant('t_camp',['open']),'t_camp');assert.equal(sewnVariant('t_camp',['open'],'outer'),'t_camp_open');
 setSewnPieces(sewnCat.outfits as never);
 const worn=read({outfit:'none',top:'t_tee',jacket:'t_coat',bottom:'suit_trousers',garmentStyles:{t_tee:{wear:['tucked']},t_coat:{wear:['open']}}});
 assert.equal(worn.jacket,'t_coat');assert.deepEqual(worn.garmentStyles.t_tee.wear,['tucked']);assert.deepEqual(worn.garmentStyles.t_coat.wear,['open']);
 assert.equal(read({outfit:'none',top:'t_dress'}).top,'t_dress');
 for(const params of [{jacket:'t_dress'},{top:'t_coat'},{garmentStyles:{t_tee:{wear:['inside-out']}}},{garmentStyles:{t_tee:{wear:'tucked'}}},{garmentStyles:{t_tee:{wear:['tucked','tucked']}}},{garmentStyles:{t_tee:{wear:['tucked','halfTucked']}}}])assert.throws(()=>read(params),JSON.stringify(params));
 const styles=(characterSchema(sewnCat).properties.params.properties as Record<string,any>).garmentStyles;
 assert.ok(styles.propertyNames.enum.includes('t_coat'));assert.deepEqual(styles.additionalProperties.properties.wear.items.enum,['tucked','halfTucked','open','long','rolled','cuffed','buttoned','unbuttoned']);
 assert.equal(sanitizeParams({...DEFAULT_PARAMS,garmentStyles:{t_tee:{wear:['tucked','bogus']}}}as never).garmentStyles.t_tee.wear?.join(),'tucked');
 assert.deepEqual(read({outfit:'none',top:'t_tee',bottom:'suit_trousers',garmentStyles:{t_tee:{wear:['halfTucked']}}}).garmentStyles.t_tee.wear,['halfTucked']);
 // Tucked and half tucked are worn one at a time: saved settings with both keep the full tuck.
 assert.equal(sanitizeParams({...DEFAULT_PARAMS,garmentStyles:{t_tee:{wear:['halfTucked','tucked']}}}as never).garmentStyles.t_tee.wear?.join(),'tucked');
 // The wear states are listed alike everywhere: in the guide the assistant reads, and in the docs by their names in the app.
 const characters=readFileSync(new URL('../docs/characters.md',import.meta.url),'utf8');
 for(const w of WEAR_STATES){assert.ok(guide.includes(`"${w}"`),`the guide names the wear state ${w}`);assert.ok(characters.includes(`**${WEAR_LABELS[w]}**`),`docs/characters.md names ${WEAR_LABELS[w]}`);}
}
console.log(`Character Assist: ${Object.keys(PRESETS).length} preset/params round trips, live catalogues, body ranges, styles, schema and invalid JSON passed (${guide.length} guide characters).`);

for(const vehicle of VEHICLE_CHOICES){const p=parseCharacterInput(JSON.stringify({vehicle,vehicleStyle:{color:'#176a80',accentColor:'#e5ddd0',seatColor:'#393129',finish:'gloss',variant:'sport'}}),cat);assert.equal(p.vehicle,vehicle);assert.equal(p.vehicleStyle.color,'#176a80');assert.deepEqual(parseCharacterInput(JSON.stringify(p),cat),p);}
for(const params of [{vehicle:'invented_vehicle'},{vehicleStyle:{color:'red'}},{vehicleStyle:{finish:'mirror'}},{vehicleStyle:{variant:'racing'}},{vehicleStyle:{wheels:6}},{vehicleStyle:[]}])assert.throws(()=>parseCharacterInput(JSON.stringify(params),cat));
console.log('Vehicle Assist: all choices, strict nested colours/finish/style and parameter round trips passed.');

assert.equal(parseCharacterInput(JSON.stringify({vehicle:'sports_car'}),cat).vehicleStyle.color,'#168c9b');
assert.equal(parseCharacterInput(JSON.stringify({vehicle:'suv',vehicleStyle:{color:'#8a5535'}}),cat).vehicleStyle.color,'#8a5535');
assert.equal(parseCharacterInput(JSON.stringify({vehicle:'suv'}),cat,{...DEFAULT_PARAMS,vehicleStyle:{...DEFAULT_PARAMS.vehicleStyle,color:'#176a80'}}).vehicleStyle.color,'#176a80');

for(const preset of Object.keys(PRESETS)){const p=parseCharacterInput(JSON.stringify({kind:'ara-character',version:1,preset}),cat);assert.deepEqual(readCharacterSettings(characterSettings(p),cat),p);}
console.log('Saved character settings: all presets round-trip with complete editable body, appearance and equipment settings.');
{
 const saved={...p,headStyle:'missing-pack/portrait'};
 assert.deepEqual(readCharacterSettings(characterSettings(saved),cat),saved,'a missing pack keeps its head ID in versioned settings');
 assert.deepEqual(readCharacterSettings(JSON.stringify(saved),cat),saved,'plain params keep the head ID');
 const rule=schema.properties.params.properties.headStyle as {type:string;pattern:string;description:string};
 assert.equal(rule.type,'string');
 assert.match(saved.headStyle,new RegExp(rule.pattern));
 assert.ok(guide.includes(rule.description));
 for(const headStyle of ['../portrait','portrait','pack/face/extra','pack/Bad',42,null]){
  if(typeof headStyle==='string')assert.doesNotMatch(headStyle,new RegExp(rule.pattern));
  for(const value of [{headStyle},{kind:'ara-character',version:1,params:{headStyle}}])
   assert.throws(()=>readCharacterSettings(JSON.stringify(value),cat),/headStyle: use a pack\/item ID/);
 }
}
{
 const headStyle='missing-pack/portrait',headShapes={chin_width:-0.375,eye_size:0.5};
 const saved={...p,headStyle,headShapes};
 assert.deepEqual(readCharacterSettings(characterSettings(saved),cat),saved,'missing packs keep their style and shape values');
 assert.deepEqual(parseCharacterInput(JSON.stringify(saved),cat),saved,'plain params round-trip');
 assert.deepEqual(parseCharacterInput('{"name":"Another"}',cat,saved).headShapes,headShapes,'unrelated changes preserve shape values');
 assert.equal(parseCharacterInput('{"headStyle":"other/new"}',cat,saved).headShapes,undefined,'another style starts with its own defaults');
 assert.ok(schema.properties.params.properties.headStyle&&schema.properties.params.properties.headShapes);
 const tooMany=Object.fromEntries(Array.from({length:33},(_,i)=>['shape_'+i,1]));
 for(const bad of [{headShapes},{headStyle,headShapes:tooMany},{headStyle,headShapes:{'bad/key':0}},
   {headStyle,headShapes:{constructor:0}},{headStyle,headShapes:{chin_width:'1'}},{headStyle,headShapes:{eye_size:5}}])
   assert.throws(()=>parseCharacterInput(JSON.stringify(bad),cat),/head/i);
}
{
 // A head style's choices: its hair cut, face style and painted colours, kept for a missing pack and cleared with the style.
 const headStyle='missing-pack/portrait',choices={headHair:'bob',headFace:'soft',headColors:{hair:'#e6c27a',eyes:'#3a6fd8'}};
 const saved={...p,headStyle,...choices};
 assert.deepEqual(readCharacterSettings(characterSettings(saved),cat),saved,'missing packs keep their head choices');
 assert.deepEqual(parseCharacterInput(JSON.stringify(saved),cat),saved,'plain params keep head choices');
 assert.deepEqual(parseCharacterInput('{"headColors":{"hair":"#A8412A"}}',cat,saved).headColors,{hair:'#a8412a'},'colours are written in lower case');
 const other=parseCharacterInput('{"headStyle":"other/new"}',cat,saved);
 assert.deepEqual([other.headHair,other.headFace,other.headColors],[undefined,undefined,undefined],'another style starts with its own choices');
 const props=schema.properties.params.properties as Record<string,{description?:string;properties?:Record<string,unknown>}>;
 for(const key of ['headHair','headFace','headColors']){assert.ok(props[key]?.description&&guide.includes(props[key].description!),`the schema and guide describe ${key}`);}
 assert.deepEqual(Object.keys(props.headColors.properties!),[...HEAD_AREAS],'the schema lists every painted area');
 for(const bad of [{headHair:'bob'},{headStyle,headHair:'Bob'},{headStyle,headFace:'a'.repeat(49)},{headStyle,headColors:{hat:'#000000'}},
   {headStyle,headColors:{hair:'red'}},{headStyle,headColors:'#000000'}])
   assert.throws(()=>parseCharacterInput(JSON.stringify(bad),cat),/head/i,JSON.stringify(bad));
 console.log('Head choices (hair cut, face style, colours) round-trip, are checked and clear with the style.');
}
{const fem=(params:object)=>parseCharacterInput(JSON.stringify({kind:'ara-character',version:1,preset:'Detective',params}),cat).facialHair;
 assert.equal(fem({gender:0}),'none','a male preset turned female drops its facial hair');assert.equal(fem({gender:0,facialHair:'stubble'}),'stubble','an explicit choice is kept');assert.equal(fem({}),PRESETS.Detective.facialHair,'male presets keep theirs');
 console.log('Female characters made from male presets lose the preset facial hair unless asked for.');}
{const base={kind:'ara-character',version:1,preset:'The Soldier'},plain=parseCharacterInput(JSON.stringify(base),cat),faced=parseCharacterInput(JSON.stringify({...base,newFace:3}),cat);
 assert.notEqual(JSON.stringify(faced.modifiers),JSON.stringify(plain.modifiers),'newFace changes the face');assert.equal(faced.outfit,plain.outfit,'newFace keeps the outfit');
 assert.equal(parseCharacterInput(JSON.stringify({...base,newFace:3,params:{eyebrows:'eyebrow009'}}),cat).eyebrows,'eyebrow009','params apply on top of newFace');
 for(const bad of [-1,1.5,'3'])assert.throws(()=>parseCharacterInput(JSON.stringify({...base,newFace:bad}),cat),/newFace takes a whole number/);
 assert.ok((characterSchema(cat) as {properties:Record<string,unknown>}).properties.newFace,'the schema lists newFace');
 console.log('newFace gives a preset a different face, keeps the rest, and lets params apply on top.');}
