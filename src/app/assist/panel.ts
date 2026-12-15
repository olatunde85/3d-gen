/**
 * Assist: describe something, get JSON from any AI chat, review it and build.
 * Shared by the character builder, Ara Studio and Ara Play.
 */
import './panel.css';
import { extractJson, fixRequest, hadSurroundingText } from './extract';
import {referencePickerMarkup,setupReferencePicker,type ReferenceChoice} from './reference-picker';
import { writer, writeJson, estimate, money, StillWrong, type Progress as WriteProgress } from '../keys/ai';
import { openKeys } from '../keys/dialog';
import { onKeysChange } from '../keys/store';
import { ProviderError } from '../keys/http';
import { thinking } from '../keys/thinking';
import '../keys/keys.css';

/** What the build is doing, for the progress view: a stage line, how far along (0–1, or unknown) and optional parts, such as the cast. */
export interface BuildProgress { stage: string; fraction?: number; items?: { label: string; state: 'waiting' | 'active' | 'done' | 'skipped' }[] }
/** A yes-or-no question shown on the build card before an optional step, such as voicing dialogue: yes runs it. */
export interface BuildQuestion { title: string; text: string; hint?: string; yes: string; no: string }

/** A result built straight away: how to undo it, and anything that couldn't be made (voices, sounds). */
export interface Applied { undo(): Promise<void>; note?: string }

export interface AssistDraft { brief: string; json: string; context: boolean; open: boolean; guideOpen: boolean; reference?:string }

export interface AssistConfig<T> {
  /** An existing empty <dialog> to fill, or one is created. */
  dialog?: HTMLDialogElement;
  /** Prefix for element ids. */
  id: string;
  /** The panel's name: "Assist" in Studio, "LLM Assist" in the builder. */
  name: string;
  app: string;
  noun: 'film' | 'character' | 'game' | 'lesson';
  buildLabel?:string;
  recoveryNote?:string;
  maxBytes?:number;
  title: string;
  intro: string;
  placeholder: string;
  contextLabel: string;
  guideFile: string;
  /** The full guide for an AI chat, with the brief and optionally the current state embedded. */
  guide(brief: string, current: boolean, reference?:string): string;
  parse(json: string): T;
  describe(value: T): { headline: string; facts: string[]; warnings?:string[] };
  /** Optional picture for the build progress view (Studio's location). */
  picture?(value: T): string;
  /** Optional machine-readable reference beside the guide (Studio location maps). */
  reference?:{label:string;choices:ReferenceChoice[];current():string;file(id:string):{name:string;text:string};all?:{name:string;text():string}};
  revisionContext?(value:T):string;
  /** The example reply; with `examples`, the one chosen from that list (by id). */
  example(id?: string): unknown;
  /** Several examples to choose from: "Try an example" becomes a list. */
  examples?: { id: string; label: string }[];
  /** Applies the result, reporting progress as it goes; throws a readable error if it can't. `ask` is there when a
   * person is watching the build card (Build); a build for Ask Ara has none and decides for itself. */
  build(value: T, progress: (p: BuildProgress) => void, ask?: (q: BuildQuestion) => Promise<boolean>): Promise<void>;
  canOpen(): boolean | Promise<boolean>;
  /** Optional local preparation of a validated reply before building (Studio dialogue). */
  prepare?: {
    note:string;
    needed(value:T):boolean;
    /** Whether it can run without a large download, for results built straight from Ask Ara. */
    quick?(value:T):boolean;
    run(value:T,options:{signal:AbortSignal;progress(message:string):void;updated(value:T):void}):Promise<T>;
    write(value:T,json:string):string;
  };
  footnote: string;
  /** Facts about the result while it's still arriving (see keys/peek.ts), shown while the visitor waits. */
  peek?(partial: string): string[];
  /** The button that opens the panel: it shows that Assist is writing, or has finished, while the panel is closed. */
  launcher?: string;
  /** What's open now, so a result applied from Ask Ara can be undone (built again from this). */
  snapshot?(): T;
  /** Finishes a build made outside the panel, as closing the panel does after Build (Play's preview). */
  commit?(): void;
  /** The heading over the result's warnings, the button that copies a request to fix them, and that request. */
  notes?: { heading: string; fixLabel: string; fix(warnings: string[], json: string): string };
  /** Where drafts persist when the host doesn't save them itself. */
  storageKey?: string;
}

const html = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const pretty = (text: string) => { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; } };
const tokens = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n);

export function assistPanel<T>(cfg: AssistConfig<T>) {
  const id = cfg.id, noun = cfg.noun, Noun = noun[0].toUpperCase() + noun.slice(1);
  const dialog = cfg.dialog ?? document.body.appendChild(document.createElement('dialog'));
  dialog.id ||= `${id}-dialog`;
  dialog.classList.add('ai-assist');
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  dialog.innerHTML = `
    <div class="ai-top"><span class="ai-eyebrow">${html(cfg.name.toUpperCase())} · ${html(cfg.app)}</span><button class="ai-icon" id="${id}-close" data-r="close" aria-label="Close ${html(cfg.name)}">✕</button></div>
    <h2 id="${id}-title">${html(cfg.title)}</h2>
    <p class="ai-intro">${html(cfg.intro)}</p>
    <div class="ai-grid">
      <section class="ai-col" aria-labelledby="${id}-s1">
        <div class="ai-step"><span class="ai-num">1</span><h3 id="${id}-s1">Describe your ${noun}</h3></div>
        <label class="sr-only" for="${id}-brief">Describe your ${noun}</label>
        <textarea id="${id}-brief" class="ai-brief" data-r="brief" rows="4" maxlength="6000" placeholder="${html(cfg.placeholder)}"></textarea>
        <label class="ai-check"><input type="checkbox" id="${id}-context" data-r="context" /><span>${html(cfg.contextLabel)}</span></label>
        ${cfg.reference?`${referencePickerMarkup(id,cfg.reference.label,cfg.reference.choices)}<div class="ai-row"><button class="ai-btn" id="${id}-save-map" data-r="save-reference">Save map .json</button>${cfg.reference.all?'<button class="ai-link" data-r="save-all-references">All location maps</button>':''}</div><p class="ai-note">The guide includes this set’s full staging map. Choose the location you want to film.</p>`:''}

        <div class="ai-step"><span class="ai-num">2</span><h3 data-r="s2-title">Get the ${noun} JSON</h3></div>
        <div class="ai-direct" data-r="direct" hidden>
          <p class="ai-direct-model"><span data-r="direct-model"></span> <button class="ai-link" data-r="change-ai">Change</button></p>
          <p class="ai-note" data-r="direct-estimate"></p>
          <div class="ai-writing" data-r="writing" aria-live="polite" hidden></div><p class="sr-only" data-r="writing-text" role="status"></p>
          <div class="ai-direct-error" data-r="direct-error" hidden><p data-r="direct-error-text"></p><div class="ai-row"><button class="ai-btn" data-r="direct-retry">Try again</button><button class="ai-btn" data-r="direct-keys">Open Keys</button></div></div>
          <p class="ai-note ai-direct-done" data-r="direct-done"></p>
        </div>
        <div class="ai-connect" data-r="connect" hidden><p><b>Skip the copying.</b> Connect your own AI key and Assist writes the ${noun} right here, checks it and fixes mistakes for you. Google Gemini has a free allowance.</p><button class="ai-btn" data-r="connect-keys">Connect a key</button></div>
        <details class="ai-chat" data-r="chat" open><summary data-r="chat-summary">Use any AI chat instead</summary>
        <div class="ai-pane">
          <ol class="ai-howto">
            <li><b>Copy the guide.</b> It holds your description and everything the assistant needs.</li>
            <li>Paste it into ChatGPT, Claude, Gemini or another assistant. If the chat says it's too long, attach the .txt file instead.</li>
            <li>Copy the assistant's whole reply and press <b>Paste reply</b> on the right.</li>
          </ol>
          <details id="${id}-guide-details" data-r="guide-details"><summary>Preview the guide</summary><textarea class="ai-guide" id="${id}-guide" data-r="guide" rows="8" readonly spellcheck="false" aria-label="LLM guide text"></textarea></details>
          <div class="ai-row ai-chat-actions" data-r="chat-actions" hidden><button class="ai-btn" data-r="copy-alt">Copy guide</button><button class="ai-btn" data-r="save-alt">Save as .txt</button></div>
        </div></details>
      </section>
      <section class="ai-col ai-review" aria-labelledby="${id}-s3">
        <div class="ai-step"><span class="ai-num">3</span><h3 id="${id}-s3">Review and build</h3></div>
        <div class="ai-row"><button class="ai-btn" id="${id}-paste" data-r="paste">Paste reply</button><button class="ai-btn" id="${id}-open" data-r="open">Open file</button>${cfg.examples?`<label class="sr-only" for="${id}-example">Try an example</label><select class="ai-example" id="${id}-example" data-r="example"><option value="">Try an example…</option>${cfg.examples.map(e=>`<option value="${html(e.id)}">${html(e.label)}</option>`).join('')}</select>`:`<button class="ai-link" id="${id}-example" data-r="example">Try an example</button>`}</div>
        ${cfg.prepare?`<p class="ai-note">${html(cfg.prepare.note)}</p>`:''}
        <label class="sr-only" for="${id}-json">${Noun} JSON</label>
        <textarea id="${id}-json" class="ai-json" data-r="json" rows="12" spellcheck="false" aria-describedby="${id}-status" placeholder="Paste the assistant's whole reply here. Ara finds the JSON in it."></textarea>
        <div class="ai-result" id="${id}-status" data-r="result" role="status" aria-live="polite"></div>
        <div class="ai-preparation" data-r="preparation" hidden><p class="ai-note" id="${id}-speech-status" data-r="preparation-status" role="status"></p><div class="ai-row"><button class="ai-btn" id="${id}-speech-cancel" data-r="preparation-cancel">Stop generation</button><button class="ai-btn" id="${id}-speech-retry" data-r="preparation-retry" hidden>Retry speech generation</button></div></div>
        <p class="ai-note">${html(cfg.footnote)}</p>
      </section>
    </div>
    <div class="ai-actions">
      <div class="ai-actions-guide"><button class="ai-btn ai-primary" id="${id}-write" data-r="write" hidden>Write ${noun}</button><button class="ai-btn" data-r="stop-write" hidden>Stop</button><button class="ai-btn ai-primary" id="${id}-copy" data-r="copy">Copy guide</button><button class="ai-btn" id="${id}-download" data-r="save">Save as .txt</button><p class="ai-note" id="${id}-copy-status" data-r="copy-status" role="status"></p></div>
      <button class="ai-btn ai-primary ai-wide ai-build" id="${id}-create" data-r="build" disabled>${html(cfg.buildLabel??`Build ${noun}`)} <span aria-hidden="true">↗</span></button>
    </div>
    <input type="file" id="${id}-file" data-r="file" accept=".json,.txt,application/json,text/plain" hidden />
    <div class="ai-building" data-r="building" hidden>
      <div class="ai-building-card" role="status" aria-live="polite">
        <img class="ai-building-picture" data-r="building-picture" alt="" hidden />
        <span class="ai-eyebrow">${html(cfg.name.toUpperCase())} · BUILDING</span>
        <h2>Building your ${noun}</h2>
        <p class="ai-building-headline" data-r="building-headline"></p>
        <div class="ai-meter" data-r="building-meter" role="progressbar" aria-label="Build progress" aria-valuemin="0" aria-valuemax="100"><span data-r="building-bar"></span></div>
        <p class="ai-building-stage" data-r="building-stage"></p>
        <div class="ai-building-question" data-r="building-question" hidden><p class="ai-building-question-title" data-r="question-title"></p><p data-r="question-text"></p><p class="ai-note" data-r="question-hint"></p>
          <div class="ai-row"><button type="button" class="ai-btn ai-primary" id="${id}-question-yes" data-r="question-yes"></button><button type="button" class="ai-btn" id="${id}-question-no" data-r="question-no"></button></div></div>
        <ol class="ai-building-items" data-r="building-items"></ol>
        <p class="ai-note">${html(cfg.recoveryNote??'Undo brings back what you had before.')}</p>
      </div>
    </div>`;

  const $ = <E extends HTMLElement = HTMLElement>(r: string) => dialog.querySelector<E>(`[data-r="${r}"]`)!;
  const brief = $<HTMLTextAreaElement>('brief'), context = $<HTMLInputElement>('context'), guide = $<HTMLTextAreaElement>('guide');
  const draft = $<HTMLTextAreaElement>('json'), result = $('result'), build = $<HTMLButtonElement>('build'), file = $<HTMLInputElement>('file');
  const details = $<HTMLDetailsElement>('guide-details');

  let parsed: T | undefined, error = '', cleaned = false, building = false;
  let saveTimer = 0, guideStale = true;
  let preparing=false,preparationTimer=0,preparationToken=0,preparationText='',preparationRetry=false;
  let preparationController:AbortController|undefined;
  let writing:AbortController|undefined,writeTimer=0;

  // ---- Drafts ----
  const reference=cfg.reference?$<HTMLInputElement>('reference'):undefined;
  let referenceChosen=false;
  if(reference)reference.value=cfg.reference!.current();
  const renderReference=reference?setupReferencePicker(reference,cfg.reference!.choices):()=>{};
  const state = (): AssistDraft => ({ brief: brief.value, json: draft.value, context: context.checked, open: dialog.open, guideOpen: details.open,...(reference&&referenceChosen?{reference:reference.value}:{}) });
  const persist = () => {
    clearTimeout(saveTimer);
    if (cfg.storageKey) try { localStorage.setItem(cfg.storageKey, JSON.stringify(state())); } catch { /* Drafts are a convenience. */ }
  };
  const schedule = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(persist, 250); };

  // ---- Guide ----
  const refreshGuide = () => {
    if (!guideStale) return guide.value;
    guide.value = cfg.guide(brief.value, context.checked,reference?.value); guideStale = false;
    $('copy-status').textContent = `About ${tokens(Math.round(guide.value.length / 4))} tokens. Use a capable model for the best results.`;
    return guide.value;
  };
  let guideTimer = 0;
  /** The guide is large, so typing refreshes it once the user pauses. */
  const staleGuide = (wait = 0) => {
    guideStale = true; clearTimeout(guideTimer);
    if (!dialog.open) return; // Built when needed; the host's catalogue may still be loading.
    if (wait) guideTimer = window.setTimeout(refreshGuide, wait); else refreshGuide();
  };

  // ---- Checking ----
  /** The headline last shown for a reply, so the loading view opens without describing it again. */
  let described: { value: T; headline: string } | undefined;
  function showResult() {
    result.className = 'ai-result';
    if (parsed) {
      const { headline, facts, warnings=[] } = cfg.describe(parsed);described = { value: parsed, headline };
      result.classList.add('ok');
      result.innerHTML = `<p class="ai-result-title"><span aria-hidden="true">${preparing?'…':'✓'}</span> ${preparing?'Preparing dialogue voices':'Ready to build'}</p><p class="ai-headline">${html(headline)}</p>
        <ul class="ai-facts">${facts.map(f => `<li>${html(f)}</li>`).join('')}</ul>${warnings.length?`<div class="ai-staging-notes"><b>${html(cfg.notes?.heading??'Staging needs review')}</b><ul>${warnings.map(w=>`<li>${html(w)}</li>`).join('')}</ul><button class="ai-btn" data-r="fix-staging">${html(cfg.notes?.fixLabel??'Copy staging fix request')}</button></div>`:''}${cleaned ? '<p class="ai-note">Found the JSON in the reply and ignored the text around it.</p>' : ''}`;
    } else if (error) {
      result.classList.add('error');
      result.innerHTML = `<p class="ai-result-title"><span aria-hidden="true">!</span> Needs a fix</p><p class="ai-error-text"></p>
        <div class="ai-row"><button class="ai-btn" data-r="fix">Copy fix request</button></div>
        <p class="ai-note" data-r="fix-status">Send the fix request to your assistant, then paste its new reply here.</p>`;
      result.querySelector('.ai-error-text')!.textContent = error;
    } else result.innerHTML = `<p class="ai-note ai-empty">Your ${noun} appears here once there's JSON to check.</p>`;
    lock();
  }
  function check() {
    stopPreparation();
    parsed = undefined; error = ''; cleaned = false;
    const raw = draft.value;
    if (raw.trim()) {
      const json = extractJson(raw);
      cleaned = hadSurroundingText(raw, json);
      try { parsed = cfg.parse(json); } catch (e) { error = (e as Error).message; }
    }
    draft.setAttribute('aria-invalid', String(!!error));
    showResult();
  }
  /** Replace the editor with the clean JSON from a reply, then check it. */
  function setReply(text: string) {
    const json = extractJson(text);
    const clean = json.startsWith('{') ? pretty(json) : text;
    draft.value = clean; check();
    cleaned = hadSurroundingText(text, json) && clean !== text; showResult();
    schedule();queuePreparation();
  }

  /** The Write button: names the model, and steps back once there's a result to build. */
  function writeLabel() {
    const w = writer(), write = $('write');
    if (w) { write.textContent = parsed ? 'Write again' : `Write ${noun} with ${w.label}`; write.classList.toggle('ai-primary', !parsed); }
  }
  // ---- Busy state ----
  function lock() {
    for (const el of dialog.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('button,input,select,textarea')) el.disabled = building;
    build.disabled = building || preparing || !parsed || !!writing;
    if (writing) for (const r of ['brief', 'context', 'json', 'paste', 'open', 'example', 'change-ai']) { const el = dialog.querySelector<HTMLButtonElement>(`[data-r="${r}"]`); if (el) el.disabled = true; }
    $<HTMLButtonElement>('stop-write').disabled = false;
    writeLabel();
    dialog.setAttribute('aria-busy', String(building||preparing));
    renderPreparation();
  }

  // ---- Optional automatic preparation ----
  function renderPreparation(){
    if(!cfg.prepare)return;
    $('preparation').hidden=!preparationText;
    $('preparation-status').textContent=preparationText;
    $('preparation-cancel').hidden=!preparing;$('preparation-retry').hidden=!preparationRetry;
  }
  function stopPreparation(message=''){
    preparationToken++;clearTimeout(preparationTimer);preparationController?.abort();preparationController=undefined;
    preparing=false;preparationText=message;preparationRetry=!!message&&!!parsed&&!!cfg.prepare?.needed(parsed);renderPreparation();
  }
  function queuePreparation(){
    if(!cfg.prepare||!parsed||!dialog.open||!cfg.prepare.needed(parsed))return;
    const source=parsed,token=++preparationToken,control=new AbortController();preparationController=control;
    preparing=true;preparationText='Preparing dialogue voices automatically…';preparationRetry=false;showResult();
    preparationTimer=window.setTimeout(async()=>{
      const active=()=>token===preparationToken&&!control.signal.aborted;
      const update=(value:T)=>{if(!active())return;parsed=value;draft.value=cfg.prepare!.write(value,extractJson(draft.value));schedule();draft.dispatchEvent(new Event('change',{bubbles:true}));showResult();};
      try{
        const value=await cfg.prepare!.run(source,{signal:control.signal,progress:message=>{if(active()){preparationText=message;renderPreparation();}},updated:update});
        if(!active())return;update(value);preparing=false;preparationController=undefined;preparationText='Dialogue voices are ready and saved on this device.';showResult();persist();
      }catch(e){
        if(!active())return;preparing=false;preparationController=undefined;preparationRetry=true;preparationText=(e as Error).message+' Completed voices have been kept. Retry, or build the film and use Sound.';showResult();
      }
    },300);
  }
  $('preparation-cancel')?.addEventListener('click',()=>{stopPreparation('Speech generation stopped. Completed voices have been kept.');showResult();persist();});
  $('preparation-retry')?.addEventListener('click',queuePreparation);

  // ---- Chat route ----
  $('copy').addEventListener('click', async () => {
    const text = refreshGuide(), status = $('copy-status');
    try { await navigator.clipboard.writeText(text); status.textContent = 'Guide copied. Paste it into your AI assistant, then bring its reply back here.'; }
    catch { details.open = true; guide.focus(); guide.select(); status.textContent = 'Guide selected. Press Ctrl/Cmd+C to copy it.'; }
  });
  $('save').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([refreshGuide()], { type: 'text/plain;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = cfg.guideFile; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
    $('copy-status').textContent = `Saved ${cfg.guideFile}. Attach it to your assistant's chat.`;
  });
  const saveReference=(file:{name:string;text:string})=>{const url=URL.createObjectURL(new Blob([file.text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60_000);};
  reference?.addEventListener('change',()=>{referenceChosen=true;renderReference();staleGuide();schedule();});
  if(cfg.reference){$('save-reference').addEventListener('click',()=>saveReference(cfg.reference!.file(reference!.value)));if(cfg.reference.all)$('save-all-references').addEventListener('click',()=>saveReference({name:cfg.reference!.all!.name,text:cfg.reference!.all!.text()}));}
  details.addEventListener('toggle', () => { if (details.open && dialog.open) refreshGuide(); schedule(); });

  // ---- Writing here, with the visitor's own AI key ----
  /** Shows "Write here" when an AI key is connected, and the copy-and-paste route otherwise. */
  function renderMode() {
    const w = writer(), chat = $<HTMLDetailsElement>('chat');
    $('direct').hidden = !w; $('connect').hidden = !!w;
    $('write').hidden = !w || !!writing; $('stop-write').hidden = !writing;
    $('copy').hidden = !!w; $('save').hidden = !!w; $('chat-actions').hidden = !w;
    $('s2-title').textContent = w ? `Write the ${noun}` : `Get the ${noun} JSON`;
    $('chat-summary').textContent = w ? 'Or use any AI chat instead' : 'Use any AI chat';
    $('copy-status').hidden = !!w; writeLabel();
    if (w) { if (!chatTouched) chat.open = false; $('direct-model').innerHTML = `Writes with <b>${html(w.label)}</b>${w.label.includes(w.providerName) ? '' : ` · ${html(w.providerName)}`}`; }
    else if (!chatTouched) chat.open = true;
    renderEstimate();
  }
  let chatTouched = false;
  $('chat-summary').addEventListener('click', () => { chatTouched = true; });
  function renderEstimate() {
    const w = writer(); if (!w || writing) return;
    const e = estimate(refreshGuide().length, noun === 'character' ? 1200 : 6000);
    $('direct-estimate').textContent = e ? `Sends about ${tokens(e.input)} tokens of instructions with your description. ${e.free ? 'Covered by the free allowance, or about ' + (e.cost !== undefined ? money(e.cost) : 'a few cents') + ' without it.' : e.cost !== undefined ? `About ${money(e.cost)} a request, paid to ${w.providerName}.` : 'Priced by your provider.'}` : '';
  }
  /** The launcher button's state while the panel is closed: writing, or a result ready to review. */
  function launcher(state: '' | 'writing' | 'ready') {
    const el = cfg.launcher ? document.getElementById(cfg.launcher) : null;
    if (el) { if (state) el.dataset.assist = state; else delete el.dataset.assist; }
  }
  const title = document.title;
  function finished() {
    if (dialog.open && !document.hidden) { launcher(''); return; }
    launcher(dialog.open ? '' : 'ready');
    // The tab says it's ready until the visitor comes back.
    if (document.hidden || !dialog.open) { document.title = `✓ ${title}`; const back = () => { document.title = title; document.removeEventListener('visibilitychange', back); dialog.removeEventListener('close', back); }; document.addEventListener('visibilitychange', back); }
  }
  const phaseText = (p: WriteProgress, label: string) => {
    if (p.phase === 'sending') return `Sending your description to ${label}…`;
    if (p.phase === 'thinking') return `${label} is thinking…`;
    if (p.phase === 'writing') return `${label} is writing your ${noun}… ${p.chars ? `${p.chars.toLocaleString()} characters` : ''}`;
    if (p.phase === 'checking') return `Checking the ${noun}…`;
    return p.problem ? `Ara found a problem: ${p.problem} Asking ${label} to fix it (try ${p.round} of 3)…` : `${label} is fixing the ${noun} (try ${p.round} of 3)… ${p.chars ? `${p.chars.toLocaleString()} characters` : ''}`;
  };
  async function writeHere() {
    if (writing || building) return;
    const w = writer();
    if (!w) { openKeys({ focus: 'ai', then: renderMode }); return; }
    if (!brief.value.trim() && !context.checked) { brief.focus(); $('direct-done').textContent = `Describe your ${noun} first.`; return; }
    stopPreparation();
    const control = new AbortController(); writing = control;
    const started = performance.now(); let last: WriteProgress = { phase: 'sending', round: 1, chars: 0 };
    const ara = thinking(noun, $('writing'), { patience: `Large ${noun}s can take a few minutes. You can close Assist and keep working; its button shows when the ${noun} is ready.` });
    const show = () => {
      ara.phase(last.phase, last.chars ? `${tokens(last.chars)} characters` : last.phase === 'sending' ? w.label : '');
      if (last.text && cfg.peek) ara.facts(cfg.peek(last.text));
      $('writing-text').textContent = phaseText(last, w.label);
    };
    launcher('writing');
    $('writing').hidden = false; $('direct-error').hidden = true; $('direct-done').textContent = ''; $('direct-estimate').textContent = '';
    show(); renderMode(); lock();
    persist();
    try {
      const r = await writeJson({ prompt: refreshGuide(), noun, extract: extractJson, accept: json => cfg.parse(json), fix: reason => fixRequest(reason, noun), signal: control.signal, onProgress: p => { last = p; show(); } });
      if (control.signal.aborted) return;
      setReply(r.json);
      const secs = Math.round((performance.now() - started) / 1000);
      $('direct-done').textContent = `Written by ${w.label} in ${secs} s${r.rounds > 1 ? `, after ${r.rounds - 1} fix${r.rounds > 2 ? 'es' : ''}` : ''}${r.cost !== undefined ? ` · ${money(r.cost)}` : ''}. Review it, then build.`;
    } catch (error) {
      if (error instanceof StillWrong) {
        setReply(error.json);
        $('direct-done').textContent = `${w.label} couldn’t get it right after 3 tries. Try again, rephrase your description, or choose a stronger model.`;
      } else if (error instanceof ProviderError && error.problem === 'stopped') {
        $('direct-done').textContent = 'Stopped.';
      } else {
        const e = error as ProviderError;
        $('direct-error-text').textContent = e.message;
        $('direct-error').hidden = false;
        $('direct-keys').hidden = !['key', 'credit', 'permission', 'model', 'blocked', 'workspace'].includes(e.problem);
        $('direct-retry').hidden = ['key', 'blocked', 'workspace'].includes(e.problem);
      }
    } finally {
      clearInterval(writeTimer); ara.stop(); writing = undefined; finished(); $('writing').hidden = true; renderMode(); lock(); persist();
    }
  }
  $('write').addEventListener('click', () => void writeHere());
  $('direct-retry').addEventListener('click', () => void writeHere());
  $('stop-write').addEventListener('click', () => writing?.abort());
  for (const r of ['change-ai', 'connect-keys', 'direct-keys']) $(r).addEventListener('click', () => openKeys({ focus: 'ai', then: renderMode }));
  $('copy-alt').addEventListener('click', () => $('copy').click());
  $('save-alt').addEventListener('click', () => $('save').click());
  onKeysChange(() => { if (dialog.open && !writing) renderMode(); });

  // ---- Review ----
  result.addEventListener('click', async e => {
    const r = (e.target as HTMLElement).closest<HTMLElement>('[data-r]')?.dataset.r;
    if (r === 'fix') {
      const status = result.querySelector('[data-r="fix-status"]')!;
      try { await navigator.clipboard.writeText(fixRequest(error, noun)); status.textContent = 'Fix request copied. Send it in the same chat, then paste the new reply here.'; }
      catch { status.textContent = fixRequest(error, noun); }
    }
    if(r==='fix-staging'&&parsed){const warnings=cfg.describe(parsed).warnings??[],text=cfg.notes?cfg.notes.fix(warnings,draft.value):`Revise the film JSON to resolve these spatial-staging findings. Use the selected location map, calculate every transition and validate the entire path. Preserve the rest of the film. Return complete importable JSON.\n\n${warnings.join('\n')}\n\nLOCATION REFERENCE\n${cfg.revisionContext?.(parsed)??''}\n\nCURRENT JSON\n${draft.value}`;try{await navigator.clipboard.writeText(text);(e.target as HTMLElement).textContent='Fix request copied';}catch{guide.value=text;details.open=true;guide.focus();guide.select();}}
  });
  $('paste').addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw Error('empty');
      setReply(text);
    } catch { draft.focus(); result.className = 'ai-result'; result.innerHTML = '<p class="ai-note">Your browser blocked clipboard access. Press Ctrl/Cmd+V to paste here.</p>'; }
  });
  draft.addEventListener('paste', e => {
    const text = e.clipboardData?.getData('text/plain');
    const replacingAll = !draft.value.trim() || draft.selectionStart === 0 && draft.selectionEnd === draft.value.length;
    if (!text || !replacingAll) return; // Editing inside existing JSON: paste normally.
    e.preventDefault(); setReply(text);
  });
  draft.addEventListener('input', () => { check(); schedule();queuePreparation(); });
  $('open').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const chosen = file.files?.[0]; file.value = '';
    if (!chosen) return;
    if (chosen.size > (cfg.maxBytes??200_000)) { stopPreparation();draft.value = ''; error = `Use a file smaller than ${Math.round((cfg.maxBytes??200_000)/1000)} KB.`; parsed = undefined; showResult(); return; }
    setReply(await chosen.text());
  });
  if (cfg.examples) {
    const choice = $('example') as HTMLSelectElement;
    choice.addEventListener('change', () => { if (choice.value) setReply(JSON.stringify(cfg.example(choice.value))); choice.value = ''; });
  } else $('example').addEventListener('click', () => setReply(JSON.stringify(cfg.example())));
  // ---- Build progress ----
  const view = $('building'), meter = $('building-meter'), bar = $('building-bar'), items = $('building-items');
  function progress(p: BuildProgress) {
    $('building-stage').textContent = p.stage;
    meter.classList.toggle('unknown', p.fraction === undefined);
    if (p.fraction === undefined) meter.removeAttribute('aria-valuenow');
    else { const percent = Math.round(Math.min(1, Math.max(0, p.fraction)) * 100); bar.style.width = `${percent}%`; meter.setAttribute('aria-valuenow', String(percent)); }
    if (p.items) items.innerHTML = p.items.map(item => `<li class="${item.state}"><span class="ai-state" aria-hidden="true"></span><span>${html(item.label)}</span><span class="sr-only">${item.state === 'done' ? 'ready' : item.state === 'active' ? 'building' : item.state === 'skipped' ? 'skipped' : 'waiting'}</span></li>`).join('');
  }
  const question = $('building-question');
  /** Shows a question on the build card in place of the progress bar until it is answered. */
  function ask(q: BuildQuestion) {
    $('question-title').textContent = q.title; $('question-text').textContent = q.text; $('question-hint').textContent = q.hint ?? ''; $('question-hint').hidden = !q.hint;
    const yes = $<HTMLButtonElement>('question-yes'), no = $<HTMLButtonElement>('question-no');
    yes.textContent = q.yes; no.textContent = q.no;
    // The panel's controls are locked while building; the question's own buttons are the exception.
    yes.disabled = no.disabled = false; question.hidden = false; meter.hidden = true; $('building-stage').hidden = true; yes.focus();
    return new Promise<boolean>(resolve => {
      const answer = (value: boolean) => { yes.onclick = no.onclick = null; yes.disabled = no.disabled = true; question.hidden = true; meter.hidden = false; $('building-stage').hidden = false; resolve(value); };
      yes.onclick = () => answer(true); no.onclick = () => answer(false);
    });
  }
  function showBuilding(value: T) {
    dialog.scrollTop = 0; dialog.classList.add('is-building'); view.hidden = false;
    $('building-headline').textContent = described?.value === value ? described.headline : cfg.describe(value).headline;
    const picture = $<HTMLImageElement>('building-picture'), src = cfg.picture?.(value);
    // A picture that can't load (a set without one yet) is left out rather than shown broken.
    picture.hidden = !src; picture.onerror = () => { picture.hidden = true; }; if (src) picture.src = src;
    items.innerHTML = ''; bar.style.width = '0%';
    progress({ stage: `Checking your ${noun}…` });
  }
  build.addEventListener('click', async () => {
    if(building||preparing||!parsed)return;
    // The loading view shows on the click and is drawn before the reply is checked again and the build starts, since
    // both can hold the page for a moment (a long reply, a large set).
    building = true; lock(); showBuilding(parsed);
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    try {
      check();
      if (!parsed) return;
      await cfg.build(parsed, progress, ask);
      progress({ stage: `Ready. Opening your ${noun}…`, fraction: 1 });
      await new Promise(r => setTimeout(r, 300));
      dialog.close();
    }
    catch (e) { error = (e as Error).message; parsed = undefined; showResult(); }
    finally { building = false; view.hidden = true; question.hidden = true; meter.hidden = false; $('building-stage').hidden = false; dialog.classList.remove('is-building'); if(error)showResult();else check(); persist(); }
  });

  // ---- Describe ----
  brief.addEventListener('input', () => { staleGuide(300); schedule(); clearTimeout(estimateTimer); estimateTimer = window.setTimeout(renderEstimate, 400); });
  let estimateTimer = 0;
  context.addEventListener('change', () => { staleGuide(); schedule(); renderEstimate(); });
  brief.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (writer()) void writeHere(); else $('copy').click(); }
  });
  draft.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); build.click(); } });

  // ---- Open and close ----
  // Closing leaves a running write going; the launcher shows when it's done.
  $('close').addEventListener('click', () => { if (!building) dialog.close(); });
  dialog.addEventListener('cancel', e => { if (building) e.preventDefault(); });
  dialog.addEventListener('close',()=>{stopPreparation();persist();});
  window.addEventListener('pagehide',()=>{stopPreparation();persist();});

  async function open() {
    if (!await cfg.canOpen()) return;
    if (!writing) { launcher(''); document.title = title; }
    if(reference&&!referenceChosen)reference.value=cfg.reference!.current();
    renderReference();
    // A context-based guide reflects the current state, which may have changed since it was made.
    guideStale = true; check();
    if (!dialog.open) dialog.showModal();
    refreshGuide();renderMode();queuePreparation();
    (brief.value.trim() ? (parsed ? build : draft) : brief).focus();
    persist();
  }
  function restore(d: Partial<AssistDraft>) {
    brief.value = typeof d.brief === 'string' ? d.brief.slice(0, 6000) : '';
    draft.value = typeof d.json === 'string' ? d.json.slice(0, cfg.maxBytes??200_000) : '';
    context.checked = d.context === true; details.open = d.guideOpen === true;
    if(reference&&cfg.reference!.choices.some(c=>c.id===d.reference)){reference.value=d.reference!;referenceChosen=true;}
    renderReference();guideStale = true; check();
  }

  if (cfg.storageKey) try {
    const saved = JSON.parse(localStorage.getItem(cfg.storageKey) || 'null');
    restore(saved && typeof saved === 'object' ? saved : {});
    if (saved?.open === true) void open();
  } catch { restore({}); }
  else restore({});
  /**
   * Builds a reply straight away, as Build does (with dialogue voiced first when Assist would), for Ask Ara.
   * Returns a function that puts back what was open before.
   */
  async function apply(json: string, progress: (p: BuildProgress) => void = () => {}): Promise<Applied> {
    if (building || preparing) throw Error(`Assist is busy. Try again in a moment.`);
    let value = cfg.parse(json), note: string | undefined;
    const before = cfg.snapshot?.();
    building = true; lock();
    try {
      if (cfg.prepare?.needed(value) && (cfg.prepare.quick?.(value) ?? true)) {
        // Voices and sounds are extras: if a provider fails (an allowance runs out), build with what was made.
        let latest = value;
        try { value = await cfg.prepare.run(value, { signal: new AbortController().signal, progress: stage => progress({ stage }), updated: v => { latest = v; } }); }
        catch (error) { value = latest; note = (error as Error).message; }
      }
      await cfg.build(value, progress);
      cfg.commit?.();
    } finally { building = false; lock(); }
    return {
      note,
      undo: async () => {
        if (before === undefined) throw Error('This can’t be undone here. Use Undo in the app.');
        building = true; lock();
        try { await cfg.build(structuredClone(before), () => {}); cfg.commit?.(); } finally { building = false; lock(); }
      },
    };
  }
  /** Opens Assist with a reply to review, such as one written in Ask Ara. */
  async function review(text: string) { await open(); if (!dialog.open) return false; setReply(text); return true; }
  return { dialog, open, state, restore, review, apply, parse: (json: string) => cfg.parse(json), describe: (value: T) => cfg.describe(value) };
}
