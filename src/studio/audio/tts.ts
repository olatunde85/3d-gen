/**
 * Speech for a line: Ara's own voices (Supertonic 3) run on this device (on demand, in a worker); Gemini and ElevenLabs voices use the
 * visitor's own key. Either way the result is saved as a WAV in the local audio library.
 */
import { putAsset, wavBlob, type AudioAsset, type SpeechOrigin } from './assets';
import { speakCloud, voiceProvider } from '../../app/keys/voices';
import { shownText } from './expressions';
import { VOICE_CACHE } from './voices';
/** Which model voices a line, recorded with what it made (lines from an earlier model are made again). */
export const MODEL_REVISION='supertonic-3-3cadd1ee-f16';
/** Where the site serves Ara's copy of the model (public/media, from the media release), and the files it serves in
 * parts of up to 24 MiB, by how many. */
export const MODEL_PATH='media/voices/supertonic-3';
export const MODEL_PARTS:Record<string,number>={'onnx/vector_estimator.onnx':6,'onnx/vocoder.onnx':3};
let worker:Worker|undefined,busy=false;
/** Whether Ara's voice model is already saved on this device (so voicing lines needs no download). */
export async function araVoicesSaved():Promise<boolean>{
  try{
    const own=import.meta.env.VITE_STUDIO_TTS_MODEL_URL,base=(own||new URL(import.meta.env.BASE_URL+MODEL_PATH,location.href).href).replace(/\/$/,''),cache=await caches.open(VOICE_CACHE);
    const files=['duration_predictor','text_encoder','vector_estimator','vocoder'].flatMap(name=>{const path=`onnx/${name}.onnx`,count=own?0:MODEL_PARTS[path]??0;return count?Array.from({length:count},(_,i)=>`${path}.part${i}`):[path];});
    for(const file of files)if(!await cache.match(`${base}/${file}`))return false;
    return true;
  }catch{return false;}
}
/** Why Ara's voices couldn't run: these stop a batch of lines, since the next line would fail the same way. */
export const ENGINE_UNLOADED='Ara’s voices couldn’t load. Reload the page (your film is kept) and voice the lines again.';
export const ENGINE_STOPPED='Ara’s voices stopped, most likely short of memory. Close other tabs, reload the page (your film is kept) and voice the lines again.';
export function cancelSpeechGeneration(){worker?.terminate();worker=undefined;busy=false;}
export function releaseSpeechEngine(){if(!busy)cancelSpeechGeneration();}

/** Ara's own voices: speaks a line on this device. */
export async function speakLocally(text:string,voice:string,progress:(message:string)=>void,signal?:AbortSignal,lang='en'){
  signal?.throwIfAborted();if(busy)throw Error('Wait for the current line to finish.');busy=true;
  try{
    worker??=new Worker(new URL('./tts-worker.ts',import.meta.url),{type:'module'});
    return await new Promise<{samples:Float32Array;sampleRate:number}>((resolve,reject)=>{
      const abort=()=>{cancelSpeechGeneration();reject(new DOMException('Speech generation cancelled','AbortError'));};signal?.addEventListener('abort',abort,{once:true});
      worker!.onmessage=(event:MessageEvent)=>{const data=event.data;if(data.type==='progress')progress(data.message);else{signal?.removeEventListener('abort',abort);if(data.type==='result')resolve(data);else reject(Error(data.message));}};
      // A worker that can't load (the site was updated since this page opened, or the connection dropped) reports no
      // message; one that stopped while speaking (usually short of memory) does.
      worker!.onerror=(event:Event)=>{signal?.removeEventListener('abort',abort);cancelSpeechGeneration();
        reject(Error((event as ErrorEvent).message?ENGINE_STOPPED:ENGINE_UNLOADED));};
      // A test's own copy of the model comes whole; the site's own is in parts.
      const own=import.meta.env.VITE_STUDIO_TTS_MODEL_URL,base=own||new URL(import.meta.env.BASE_URL+MODEL_PATH,location.href).href;
      worker!.postMessage({text,voice,base,parts:own?{}:MODEL_PARTS,lang});
    });
  }finally{busy=false;}
}

/** Which engine voices a line, as recorded with its audio. */
export const speechModel=(voice:string,model?:string)=>voiceProvider(voice)?model??voice:MODEL_REVISION;

/** Speaks a line in a voice and saves it. `lang` is the line's language for Ara's own voices (provider voices hear it in the words). */
export async function generateSpeech(text:string,voice:string,progress:(message:string)=>void,signal?:AbortSignal,delivery?:string,lang='en'):Promise<AudioAsset>{
  signal?.throwIfAborted();
  const cloud=!!voiceProvider(voice);
  if(!cloud)progress('Loading Ara’s voices…');
  const spoken=cloud?await speakCloud(voice,shownText(text),delivery,signal):{...await speakLocally(text,voice,progress,signal,lang),model:MODEL_REVISION};
  signal?.throwIfAborted();
  const origin:SpeechOrigin={text,voice,model:cloud?spoken.model:MODEL_REVISION,...(cloud&&delivery?{delivery}:{}),...(!cloud&&lang!=='en'?{lang}:{})};
  return putAsset(wavBlob([spoken.samples],spoken.sampleRate),text.slice(0,60),spoken.samples.length/spoken.sampleRate,spoken.sampleRate,1,origin);
}

/** Whether saved speech still matches its line's words, voice and direction. */
export function speechIsCurrent(asset:Pick<AudioAsset,'speech'>,cue:{text:string;voice:string;delivery?:string;lang?:string}){
  const o=asset.speech;if(!o)return true;
  if(o.text!==cue.text||o.voice!==cue.voice||(o.delivery??'')!==(voiceProvider(cue.voice)?cue.delivery??'':''))return false;
  return voiceProvider(cue.voice)?true:o.model===MODEL_REVISION&&(o.lang??'en')===(cue.lang??'en');
}
