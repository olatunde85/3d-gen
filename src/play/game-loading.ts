/**
 * The loading panel for a game opened or previewed from Game setup: what is being loaded, its steps, a progress bar,
 * a question when dialogue would be voiced, and Cancel. It sits above Game setup until the game is ready.
 */
export type StepState='waiting'|'active'|'done'|'skipped';
export interface LoadingQuestion {title:string;text:string;skip:string;voice:string}

export function gameLoading(){
 const dialog=document.createElement('dialog');dialog.id='game-loading';dialog.className='game-loading';dialog.setAttribute('aria-labelledby','game-loading-title');
 dialog.innerHTML=`<div class="gl-card" aria-busy="true">
  <span class="eyebrow" id="game-loading-kicker">LOADING GAME</span>
  <h2 id="game-loading-title"></h2><p class="gl-from" id="game-loading-from"></p>
  <ol class="gl-steps" id="game-loading-steps"></ol>
  <div class="gl-question" id="game-loading-question" hidden><h3 id="game-loading-question-title"></h3><p id="game-loading-question-text"></p><p class="gl-hint" id="game-loading-question-hint"></p>
   <div class="gl-row"><button type="button" class="primary" id="game-loading-voice"></button><button type="button" class="gl-secondary" id="game-loading-skip-audio">Skip voices</button></div></div>
  <div class="gl-progress" id="game-loading-progress"><div class="gl-meter unknown" id="game-loading-meter" role="progressbar" aria-label="Loading progress" aria-valuemin="0" aria-valuemax="100"><span></span></div><p class="gl-stage" id="game-loading-stage" role="status" aria-live="polite"></p></div>
  <div class="gl-actions"><button type="button" class="gl-secondary" id="game-loading-skip" hidden>Skip remaining voices</button><button type="button" class="gl-secondary" id="game-loading-cancel">Cancel</button></div>
 </div>`;
 document.body.append(dialog);
 const $=<T extends HTMLElement=HTMLElement>(id:string)=>dialog.querySelector<T>('#game-loading-'+id)!;
 const meter=$('meter'),bar=meter.querySelector('span')!,cancel=$<HTMLButtonElement>('cancel'),skip=$<HTMLButtonElement>('skip');
 let showing=0,control=new AbortController(),skipping:AbortController|undefined,steps:{label:string;state:StepState;detail:string}[]=[],answer:((voice:boolean)=>void)|undefined;
 const paintSteps=()=>{$('steps').replaceChildren(...steps.map(s=>{const li=document.createElement('li'),mark=document.createElement('span'),text=document.createElement('span'),detail=document.createElement('small');li.className=s.state;mark.className='gl-state';mark.setAttribute('aria-hidden','true');text.textContent=s.label;detail.textContent=s.detail;li.append(mark,text,detail);return li;}));};
 const stop=()=>{if(control.signal.aborted)return;control.abort();skipping?.abort();cancel.disabled=true;cancel.textContent='Cancelling…';answer?.(false);};
 cancel.onclick=stop;
 // Escape cancels, as the Cancel button does, rather than hiding a load that is still running.
 dialog.addEventListener('cancel',e=>{e.preventDefault();stop();});
 skip.onclick=()=>{skipping?.abort();skip.disabled=true;skip.textContent='Skipping…';};
 $('voice').onclick=()=>answer?.(true);$('skip-audio').onclick=()=>answer?.(false);
 const api={
  dialog,
  /** Shows the panel for a game and returns the signal Cancel aborts. */
  start(title:string,from:string,labels:string[],delay=0){
   clearTimeout(showing);control=new AbortController();skipping=undefined;steps=labels.map(label=>({label,state:'waiting' as StepState,detail:''}));
   $('title').textContent=title||'Your game';$('from').textContent=from;$('question').hidden=true;$('progress').hidden=false;skip.hidden=true;
   cancel.disabled=false;cancel.textContent='Cancel';api.stage('Starting…');paintSteps();
   // A short delay keeps a quick load from flashing the panel.
   const show=()=>{if(!dialog.open)dialog.showModal();cancel.focus();};if(delay)showing=window.setTimeout(show,delay);else show();return control.signal;
  },
  step(index:number,state:StepState,detail=''){if(!steps[index])return;steps[index].state=state;steps[index].detail=detail;paintSteps();},
  stage(text:string,fraction?:number){
   $('stage').textContent=text;meter.classList.toggle('unknown',fraction===undefined);
   if(fraction===undefined)meter.removeAttribute('aria-valuenow');else{const percent=Math.round(Math.min(1,Math.max(0,fraction))*100);bar.style.width=`${percent}%`;meter.setAttribute('aria-valuenow',String(percent));}
  },
  /** Asks whether to voice the dialogue; Cancel answers no (the caller checks the signal). */
  ask(q:LoadingQuestion){
   $('question-title').textContent=q.title;$('question-text').textContent=q.text;$('question-hint').textContent=q.skip;$('voice').textContent=q.voice;
   clearTimeout(showing);if(!dialog.open)dialog.showModal();$('question').hidden=false;$('progress').hidden=true;$('voice').focus();
   return new Promise<boolean>(resolve=>{answer=voice=>{answer=undefined;$('question').hidden=true;$('progress').hidden=false;resolve(voice);};});
  },
  /** Offers Skip remaining voices while lines are voiced; its signal also aborts on Cancel. */
  skippable(){skipping=new AbortController();if(control.signal.aborted)skipping.abort();skip.hidden=false;skip.disabled=false;skip.textContent='Skip remaining voices';return skipping.signal;},
  endSkippable(){skip.hidden=true;},
  get cancelled(){return control.signal.aborted;},
  finish(){clearTimeout(showing);answer?.(false);skip.hidden=true;if(dialog.open)dialog.close();},
 };
 return api;
}
/** The error a cancelled load stops with. */
export const cancelledLoad=()=>new DOMException('Loading cancelled','AbortError');
export const isCancelled=(error:unknown)=>error instanceof DOMException&&error.name==='AbortError';
