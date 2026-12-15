import assert from 'node:assert/strict';
import {defaultProject,chapterSettings} from '../src/play/project';
import {cueVoice,generateImportedVoices,unvoicedLines,voicePlan,voiceQuestion} from '../src/play/voice-import';
import type {StoryCue} from '../src/play/story';

const project=defaultProject(),cue=(id:string,speaker:string,voice=true):StoryCue=>({id,trigger:'start',text:`Line ${id}`,duration:5,speaker,style:'subtitle',voice});
project.character.gender=0;project.enemies[0].character.gender=1;
project.story={cues:[cue('hero','player'),cue('guard','enemy-1'),{...cue('recorded','radio'),audio:{id:'a'.repeat(64),name:'Recording',mime:'audio/wav',duration:2}},cue('text','radio',false)]};
const later=structuredClone(project);later.story={cues:[{...cue('radio','radio'),voiceId:'M2'}]};project.chapters=[chapterSettings(later,'chapter-2')];
assert.equal(cueVoice(project.story.cues[0],project),'F1');assert.equal(cueVoice(project.story.cues[1],project),'M1');
const calls:string[]=[],result=await generateImportedVoices(project,()=>{},async(text,voice)=>{calls.push(`${text}/${voice}`);return {id:String(calls.length).repeat(64),name:text,duration:1.5};});
assert.deepEqual(result,{generated:3,failed:0,skipped:0,error:''});assert.deepEqual(calls,['Line hero/F1','Line guard/M1','Line radio/M2']);assert.equal(project.story.cues[2].audio?.name,'Recording');assert.equal(project.story.cues[3].audio,undefined);assert.equal(project.chapters[0].story?.cues[0].audio?.mime,'audio/wav');
assert.deepEqual(await generateImportedVoices(project,()=>{},async()=>{throw Error('Existing lines should not regenerate.');}),{generated:0,failed:0,skipped:0,error:''});
assert.equal(unvoicedLines(project).length,0);
console.log('OK imported voiced lines select female or male voices, preserve recordings, and generate once');

// Before voicing, the player is told how many lines, whose voices, and whether Ara's voices download first.
const fresh=defaultProject();fresh.story={cues:[cue('a','player'),{...cue('b','radio'),voiceId:'gemini/Kore'},{...cue('c','radio'),voiceId:'M3'}]};
const first=await voicePlan(fresh,async()=>false),again=await voicePlan(fresh,async()=>true);
assert.deepEqual(first,{lines:3,ara:2,providers:['Gemini'],download:true});assert.equal(again.download,false);
const ask=voiceQuestion(first);assert.match(ask.title,/Download/);assert.match(ask.text,/3 spoken lines/);assert.match(ask.text,/about 195 MB/);assert.match(ask.text,/Gemini key/);assert.match(ask.voice,/Download and voice 3 lines/);assert.match(ask.skip,/device/);
assert.doesNotMatch(voiceQuestion(again).text,/MB/);assert.equal(voiceQuestion(again).voice,'Voice 3 lines');
const cloudOnly=defaultProject();cloudOnly.story={cues:[{...cue('x','radio'),voiceId:'elevenlabs/abcdefgh12'}]};assert.equal((await voicePlan(cloudOnly,async()=>{throw Error('A provider voice needs no download check.');})).download,false);
// Skipping part-way keeps the lines already voiced and leaves the rest to the device's voice.
const stop=new AbortController();let made=0;const partial=await generateImportedVoices(fresh,()=>{},async()=>{if(++made===1)stop.abort();return {id:'f'.repeat(64),name:'line',duration:1};},stop.signal);
assert.deepEqual(partial,{generated:1,failed:0,skipped:2,error:''});assert.equal(unvoicedLines(fresh).length,2);
console.log('OK the voices heads-up names the lines, the first download and provider keys; skipping keeps voiced lines');
