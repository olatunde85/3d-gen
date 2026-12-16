import {gameProjects,type PlayProject} from './project';
import {voiceName,voiceProvider} from '../app/keys/voices';
import {VOICE_DOWNLOAD} from '../studio/audio/voices';
import type {MediaRef,StoryCue} from './story';

type VoiceId=NonNullable<StoryCue['voiceId']>;
type Synthesize=(text:string,voice:VoiceId,progress:(message:string)=>void,signal?:AbortSignal)=>Promise<Pick<MediaRef,'id'|'name'|'duration'>>;

export function cueVoice(cue:StoryCue,chapter:PlayProject):VoiceId{
 if(cue.voiceId)return cue.voiceId;
 const gender=cue.speaker==='player'?chapter.character.gender:cue.speaker==='companion'?chapter.companion.character.gender:chapter.enemies.find(enemy=>enemy.id===cue.speaker)?.character.gender;
 return gender!==undefined&&gender>=.5?'M1':'F1';
}

/** The spoken lines in a game that have no recording yet. */
export const unvoicedLines=(project:PlayProject)=>gameProjects(project).flatMap(chapter=>(chapter.story?.cues??[]).filter(cue=>cue.voice&&cue.text.trim()&&!cue.audio).map(cue=>({cue,chapter})));

/** What voicing a game's lines involves: how many, in whose voices, and whether Ara's voices must download first. */
export interface VoicePlan {lines:number;ara:number;providers:string[];download:boolean}
export async function voicePlan(project:PlayProject,saved:()=>Promise<boolean>=async()=>(await import('../studio/audio/tts')).araVoicesSaved()):Promise<VoicePlan>{
 const voices=unvoicedLines(project).map(({cue,chapter})=>cueVoice(cue,chapter)),ara=voices.filter(v=>!voiceProvider(v)).length;
 const providers=[...new Set(voices.map(v=>voiceProvider(v)).filter((p):p is NonNullable<typeof p>=>!!p))].map(p=>p==='gemini'?'Gemini':'ElevenLabs');
 return {lines:voices.length,ara,providers,download:ara>0&&!await saved()};
}
/** The heads-up shown before a game's lines are voiced. */
export function voiceQuestion(plan:VoicePlan){
 const lines=`${plan.lines} spoken line${plan.lines===1?'':'s'}`,how=[plan.ara?'Ara’s voices make them on this device, free':'',plan.providers.length?`your ${plan.providers.join(' and ')} key voices ${plan.ara?'the rest':'them'}`:''].filter(Boolean).join('; ');
 return {
  title:plan.download?'Download Ara’s voices?':'Voice the dialogue?',
  text:`This game has ${lines} without recordings. ${how[0].toUpperCase()+how.slice(1)}.`+(plan.download?` The first time, that downloads ${VOICE_DOWNLOAD}; it’s kept for next time.`:''),
  skip:'Skipped lines are spoken by your device’s built-in voice. You can voice them later in Story.',
  voice:plan.download?`Download and voice ${plan.lines===1?'the line':`${plan.lines} lines`}`:`Voice ${plan.lines===1?'the line':`${plan.lines} lines`}`,
 };
}

export interface VoiceResult {generated:number;failed:number;skipped:number;error:string}
/**
 * Prepare portable dialogue after a JSON import; recorded or attached audio is preserved. Progress reports the line
 * being voiced and how far along the lines are (0–1). Aborting stops after the line being made and skips the rest.
 */
export async function generateImportedVoices(project:PlayProject,progress:(message:string,fraction?:number)=>void,synthesize?:Synthesize,signal?:AbortSignal):Promise<VoiceResult>{
 const lines=unvoicedLines(project);
 if(!lines.length)return {generated:0,failed:0,skipped:0,error:''};
 let release:()=>void=()=>{},generated=0;
 const skipped=():VoiceResult=>({generated,failed:0,skipped:lines.length-generated,error:''});
 try{
  if(!synthesize){const speech=await import('../studio/audio/tts');synthesize=(text,voice,report,stop)=>speech.generateSpeech(text,voice,report,stop);release=speech.releaseSpeechEngine;}
  for(const {cue,chapter}of lines){
   if(signal?.aborted)return skipped();
   const voice=cueVoice(cue,chapter),line=`Voicing line ${generated+1} of ${lines.length} · ${voiceName(voice)}`;progress(line+'…',generated?generated/lines.length:undefined);
   // The first line may wait on Ara's voices downloading: the bar runs without a measure until a line is done.
   const report=(detail:string)=>progress(detail.startsWith('Downloading ')?`Downloading Ara’s voices (first time only) · ${detail.slice(12)}`:`${line} · ${detail}`,generated?generated/lines.length:undefined);
   try{const audio=await synthesize(cue.text,voice,report,signal);cue.voiceId=voice;cue.audio={id:audio.id,name:audio.name,mime:'audio/wav',duration:audio.duration};generated++;}
   catch(error){if(signal?.aborted)return skipped();return {generated,failed:lines.length-generated,skipped:0,error:(error as Error).message};}
  }
  progress(`Voiced ${generated} line${generated===1?'':'s'}.`,1);
  return {generated,failed:0,skipped:0,error:''};
 }catch(error){return {generated:0,failed:lines.length,skipped:0,error:(error as Error).message};}
 finally{release();}
}
