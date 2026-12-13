/**
 * Renders the character builder's README clip, docs/media/demo.gif: a motion-captured walk and run, a face that changes expression
 * and talks (the Covert Spy with light makeup), then the Clown on a motorcycle that turns into an SUV and then a jet. Each part is captioned in the frame.
 * Needs the library built (npx vite build --config packages/cli/vite.lib.config.ts), the character data in public/assets
 * and ffmpeg.
 *   npx tsx scripts/builder-clip.ts
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import type { Readable, Writable } from 'node:stream';

const root = resolve(import.meta.dirname, '..'), gif = join(root, 'docs/media/demo.gif');
const W = 1280, H = 720, FPS = 30;

/** A face's performance: [seconds, expression] steps, then talking from `talk` seconds on. */
type Face = { moods: [number, string][]; talk: number };
type Shot = { kind: 'body' | 'face'; seconds: number; cast: [string | object, object, string]; chapter: number; title: string; sub: string; face?: Face };
const MOTION = { title: 'A real walk and run', sub: 'Motion-captured, on every body' };
const RIDE = { title: 'Ride, drive and fly', sub: 'Vehicles fitted to every rider' };
const FACES = { title: 'Faces that come alive', sub: 'Expressions, blinking and talking' };
const SHOTS: Shot[] = [
  { kind: 'body', seconds: 2.4, cast: ['The Adventurer', {}, 'walk'], chapter: 1, ...MOTION },
  { kind: 'body', seconds: 1.8, cast: ['The Adventurer', {}, 'run'], chapter: 1, ...MOTION },
  { kind: 'face', seconds: 3.8, cast: [{ preset: 'The Covert Spy', params: { makeup: .6 } }, {}, 'idle'], chapter: 2, ...FACES, face: { moods: [[.3, 'happy'], [1.4, 'surprised']], talk: 2.3 } },
  { kind: 'body', seconds: 1.5, cast: ['The Clown', { vehicle: 'motorcycle' }, 'ride_motorcycle'], chapter: 3, ...RIDE },
  { kind: 'body', seconds: 1.3, cast: ['The Clown', { vehicle: 'suv' }, 'drive_suv'], chapter: 3, ...RIDE },
  { kind: 'body', seconds: 1.8, cast: ['The Clown', { vehicle: 'jet' }, 'fly_jet'], chapter: 3, ...RIDE },
];

const PAGE = `<!doctype html><html><body style="margin:0;background:#000">
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/examples/jsm/":"/three/examples/jsm/","ara3d":"/ara3d/index.js"}}</script>
<script type="module">
import * as THREE from 'three';
import { createCharacter, EXPRESSIONS, MOUTH_SHAPES, PROPS } from 'ara3d';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(${W}, ${H});renderer.setPixelRatio(1);renderer.toneMapping = THREE.ACESFilmicToneMapping;renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const out = document.createElement('canvas');out.width = ${W};out.height = ${H};const ctx = out.getContext('2d');
// A slate studio: a soft gradient wall and a floor that fades into it.
const bg = document.createElement('canvas');bg.width = 1024;bg.height = 576;
{ const g = bg.getContext('2d'), f = g.createRadialGradient(420, 230, 0, 512, 288, 720);f.addColorStop(0, '#4a505c');f.addColorStop(1, '#1e2128');g.fillStyle = f;g.fillRect(0, 0, 1024, 576); }
const background = new THREE.CanvasTexture(bg);background.colorSpace = THREE.SRGBColorSpace;
const cache = new Map();
let shot;
window.info = () => ({ expressions: EXPRESSIONS, mouths: MOUTH_SHAPES, weapons: PROPS.weapons });
window.load = async (kind, [input, options, clipId], face) => {
  const key0 = JSON.stringify([input, options, clipId]);
  if (!cache.has(key0)) cache.set(key0, await createCharacter(input, { assetsUrl: '/assets/', animations: [clipId], detail: 'high', ...options }));
  const h = cache.get(key0);
  const scene = new THREE.Scene();scene.background = background;
  scene.add(new THREE.HemisphereLight(0xe6ecff, 0x30343e, 1.5));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.6);key.position.set(2.5, 5, 3.5);key.castShadow = true;key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });key.shadow.bias = -0.0004;scene.add(key);
  const rim = new THREE.DirectionalLight(0xa9c4ff, 1.6);rim.position.set(-3, 2.5, -3);scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: '#3a3f49', roughness: .9 }));floor.rotation.x = -Math.PI / 2;floor.receiveShadow = true;scene.add(floor);
  const nodes = [h.scene, ...h.props.map((p) => p.scene)];
  for (const n of nodes) { n.traverse((o) => { if (o.isMesh) { o.castShadow = true;o.frustumCulled = false; } });scene.add(n); }
  const clip = h.clip(clipId), mixers = [new THREE.AnimationMixer(h.scene)];mixers[0].clipAction(clip).play();
  for (const p of h.props) { const m = new THREE.AnimationMixer(p.scene);for (const c of p.animations) m.clipAction(c).play();mixers.push(m); }
  h.setExpression('neutral', 0);h.setMouth(null);
  const camera = new THREE.PerspectiveCamera(kind === 'face' ? 22 : 30, ${W} / ${H}, 0.05, 100);
  const box = new THREE.Box3();
  for (const at of [0, .25, .5, .75]) { for (const m of mixers) m.setTime(clip.duration * at);for (const n of nodes) { n.updateMatrixWorld(true);box.union(new THREE.Box3().setFromObject(n, true)); } }
  let head = null;h.scene.traverse((o) => { if (!head && o.isBone && /head$/i.test(o.name)) head = o; });
  shot = { kind, scene, camera, h, nodes, mixers, clip, box, head, face };
};
const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const SPEECH = ['viseme_aa', 'viseme_O', 'viseme_E', 'viseme_PP', 'viseme_I', 'viseme_U', 'viseme_FF', 'viseme_aa', 'viseme_DD', 'viseme_E', 'viseme_nn'];
// Draws the frame at shot time t (of length) and the caption over it.
window.frame = (t, length, caption, swing, pop) => {
  const { kind, scene, camera, h, nodes, mixers, clip, box, face } = shot, u = t / length;
  // A vehicle that turns into the next shrinks away at the end of its shot and the next pops up with a slight overshoot.
  const grow = pop.in ? Math.min(1, t / .16) : 1, shrink = pop.out ? Math.min(1, (length - t) / .12) : 1;
  const k = Math.max(.001, Math.min(grow < 1 ? 1 - Math.pow(1 - grow, 3) + Math.sin(grow * Math.PI) * .12 : 1, shrink < 1 ? shrink * shrink : 1));
  for (const n of nodes) n.scale.setScalar(k);
  for (const m of mixers) m.setTime(t % clip.duration);for (const n of nodes) n.updateMatrixWorld(true);
  if (kind === 'face') {
    // Each mood eases in at its time; talking keeps half of the last one.
    let mood = null;for (const [at, name] of face.moods) if (t >= at) mood = [at, name];
    if (mood) h.setExpression(mood[1], (t >= face.talk ? .55 : 1) * ease((t - mood[0]) / .4));
    if (t >= face.talk) { const k = Math.floor((t - face.talk) * 7);h.setMouth(SPEECH[k % SPEECH.length], .55 + .45 * Math.abs(Math.sin((t - face.talk) * 22))); } else h.setMouth(null);
    h.update?.(1 / ${FPS});
    const p = new THREE.Vector3();shot.head.getWorldPosition(p);p.y += .06;
    const a = .45 - u * .3;camera.position.set(p.x + Math.sin(a) * .95, p.y + .02, p.z + Math.cos(a) * .95);camera.lookAt(p.x, p.y - .04, p.z);
    camera.setViewOffset(${W}, ${H}, -${W * .16}, 0, ${W}, ${H});
  } else {
    const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    const d = (Math.max(size.y, size.x * ${H / W}, size.z * ${H / W}) / (2 * Math.tan(camera.fov * Math.PI / 360))) * (nodes.length > 1 ? 1.6 : 1.15);
    // Swings from the side round to the front three-quarter, the subject right of centre and clear of the caption; a rider
    // and vehicle are framed wider than someone on foot.
    const a = 1.25 - swing * .45;
    camera.position.set(center.x + Math.sin(a) * d, center.y + .2, center.z + Math.cos(a) * d);camera.lookAt(center);
    camera.setViewOffset(${W}, ${H}, -${W * .17}, 0, ${W}, ${H});
  }
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, 0, 0);
  // A white flash over each change.
  const flash = Math.max(pop.in ? 1 - t / .2 : 0, pop.out ? 1 - (length - t) / .1 : 0);
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (flash * .7).toFixed(3) + ')';ctx.fillRect(0, 0, ${W}, ${H}); }
  // The caption, bottom left: chapter number, title and line.
  const { chapter, title, sub, fade } = caption;
  ctx.save();ctx.globalAlpha = fade;
  const shade = ctx.createLinearGradient(0, ${H * .55}, 0, ${H});shade.addColorStop(0, 'rgba(0,0,0,0)');shade.addColorStop(1, 'rgba(0,0,0,.35)');ctx.fillStyle = shade;ctx.fillRect(0, ${H * .55}, ${W}, ${H * .45});
  ctx.fillStyle = 'rgba(255,255,255,.6)';ctx.font = '600 22px "Helvetica Neue", Helvetica, Arial, sans-serif';ctx.fillText(String(chapter).padStart(2, '0'), 64, ${H - 150});
  ctx.fillStyle = '#fff';ctx.font = 'bold 64px "Helvetica Neue", Helvetica, Arial, sans-serif';ctx.fillText(title, 60, ${H - 88});
  ctx.fillStyle = 'rgba(255,255,255,.78)';ctx.font = '500 28px "Helvetica Neue", Helvetica, Arial, sans-serif';ctx.fillText(sub, 64, ${H - 48});
  ctx.restore();
  return out.toDataURL('image/jpeg', .95);
};
window.ready = true;
</script></body></html>`;

const MOUNTS: [string, string][] = [['/three/', join(root, 'node_modules/three/')], ['/ara3d/', join(root, 'packages/cli/dist/')], ['/assets/', join(root, 'public/assets/')]];
const server = createServer((req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (path === '/') { res.setHeader('Content-Type', 'text/html');res.end(PAGE);return; }
  const mount = MOUNTS.find(([p]) => path.startsWith(p)), file = mount && resolve(mount[1], path.slice(mount[0].length));
  if (!mount || !file || !file.startsWith(mount[1]) || !existsSync(file) || statSync(file).isDirectory()) { res.statusCode = 404;res.end();return; }
  res.setHeader('Content-Type', extname(file) === '.js' ? 'text/javascript' : 'application/octet-stream');res.end(readFileSync(file));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const port = (server.address() as { port: number }).port, profile = mkdtempSync(join(tmpdir(), 'ara-builder-clip-')), frames = mkdtempSync(join(tmpdir(), 'ara-builder-frames-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--use-angle=metal', `--user-data-dir=${profile}`, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const input = chrome.stdio[3] as Writable, output = chrome.stdio[4] as Readable, pending = new Map<number, (m: any) => void>();
let seq = 0, session = '', buf = '';
output.on('data', (c: Buffer) => { buf += c;let n;while ((n = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, n));buf = buf.slice(n + 1);if (m.id) { pending.get(m.id)?.(m);pending.delete(m.id); } } });
const send = (method: string, params: object = {}, attach = true) => new Promise<any>((ok, fail) => { const id = ++seq;pending.set(id, (m) => m.error ? fail(Error(m.error.message)) : ok(m.result));input.write(JSON.stringify({ id, method, params, ...(attach && session ? { sessionId: session } : {}) }) + '\0'); });
const evaluate = async (e: string) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true });if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);return r.result.value; };
try {
  const { targetId } = await send('Target.createTarget', { url: `http://127.0.0.1:${port}/` }, false);
  session = (await send('Target.attachToTarget', { targetId, flatten: true }, false)).sessionId;
  for (let i = 0; i < 100 && !(await evaluate('!!window.ready').catch(() => false)); i++) await new Promise((r) => setTimeout(r, 100));
  if (process.argv.includes('--info')) { console.log(await evaluate('window.info()'));process.exit(0); }
  let index = 0;
  for (const [i, s] of SHOTS.entries()) {
    await evaluate(`window.load(${JSON.stringify(s.kind)}, ${JSON.stringify(s.cast)}, ${JSON.stringify(s.face ?? null)})`);
    const count = Math.round(s.seconds * FPS), first = SHOTS[i - 1]?.chapter !== s.chapter, last = SHOTS[i + 1]?.chapter !== s.chapter;
    for (let f = 0; f < count; f++) {
      const t = f / FPS, fade = Math.max(0, Math.min(1, first ? t / .35 : 1, last ? (s.seconds - t) / .3 : 1));
      // The camera keeps one swing through a chapter's shots; same-chapter body shots morph into each other.
      const before = SHOTS.slice(0, i).filter((o) => o.chapter === s.chapter), all = SHOTS.filter((o) => o.chapter === s.chapter);
      const swing = (before.reduce((n, o) => n + o.seconds, 0) + t) / all.reduce((n, o) => n + o.seconds, 0);
      const morph = (o?: Shot) => !!o && o.chapter === s.chapter && o.kind === 'body' && s.kind === 'body' && /^(ride|drive|fly)_/.test(o.cast[2]) && /^(ride|drive|fly)_/.test(s.cast[2]);
      const pop = { in: morph(SHOTS[i - 1]), out: morph(SHOTS[i + 1]) };
      const data: string = await evaluate(`window.frame(${t}, ${s.seconds}, ${JSON.stringify({ chapter: s.chapter, title: s.title, sub: s.sub, fade })}, ${swing}, ${JSON.stringify(pop)})`);
      writeFileSync(join(frames, `f-${String(index++).padStart(5, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log(`${JSON.stringify(s.cast[0])} ${s.cast[2]}: ${count} frames`);
  }
  if (process.argv.includes('--frames')) { console.log('Frames kept in ' + frames);process.exit(0); }
  // The README GIF: 560 wide at 12 frames a second, each frame with its own palette so skin, eyes and paint keep their colour.
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(frames, 'f-%05d.jpg'), '-vf', 'fps=12,scale=560:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=256:stats_mode=single[p];[b][p]paletteuse=new=1:dither=sierra2_4a', gif]);
  console.log(`${index} frames, ${(statSync(gif).size / 1024 / 1024).toFixed(2)} MB -> ${gif}`);
} finally {
  chrome.kill();server.close();await new Promise((r) => { chrome.once('exit', r);setTimeout(r, 3000); });
  for (const dir of [profile, ...(process.argv.includes('--frames') ? [] : [frames])]) try { rmSync(dir, { recursive: true, force: true }); } catch { /* A leftover temp folder is harmless. */ }
}
