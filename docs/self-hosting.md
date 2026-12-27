# Self-hosting

Ara 3D Gen runs entirely on your machine: in the browser, or headless from the command line. It works on **Windows, macOS and Linux**, and needs **Node 20+** and **git**. The app runs in any current Chrome, Edge, Firefox or Safari.

## Install

```bash
git clone --depth 1 https://github.com/olatunde85/3d-gen.git
cd 3d-gen
npm install
npm run setup-assets   # one-time: downloads CC0 MakeHuman data (~420 MB), builds public/assets (~50 MB), fetches Ara Style's wardrobe (~360 MB) and the site videos
npm run dev            # open http://localhost:5173 (landing page; the app is at /app/)
```

`--depth 1` downloads only the current files (about 50 MB) instead of the full history; drop it if you want every past commit, or run `git fetch --unshallow` later.

To set up without Ara Style's wardrobe, run `npm run setup-assets -- --no-style` (or set `ARA_SKIP_STYLE=1`). The builder then lists only the other clothes, and Ara Style says how to add its wardrobe: `npm run style:fetch` downloads it at any time.

On Windows, run the same commands in PowerShell, Command Prompt or Git Bash.

## Update an existing clone

```bash
git pull
npm install            # picks up any new or updated dependencies
npm run setup-assets   # rebuilds public/assets; reuses the data already downloaded, so it takes about a minute
npm run dev
```

Re-run `setup-assets` after every update. New versions can add or change generated assets (for example new eye colours), and the app falls back to the old ones until you do. If you have local changes, commit or stash them before `git pull`. Each [release](https://github.com/olatunde85/3d-gen/releases) lists what changed.

## Build and deploy

```bash
npm run build          # -> dist/: landing page at /, the app at /app/, Studio at /studio/, Play at /play/, Ara Style at /style/, the developers page at /developers/, Terms at /terms/, Privacy at /privacy/, these docs at /docs/, videos at /media/
```

Set `BASE_PATH=/sub/path/` when hosting under a sub-path, such as GitHub Pages.

**Site videos** (the film in the home page's hero, `media/a-world-of-stories.mp4`, with its looping excerpt `media/hero/loop.mp4`, plus `media/ara-play-promo.mp4`, `media/ara-studio-reel.mp4` and `media/ara-educate-lesson.mp4`) are kept out of git, in the repository's [`media` release](https://github.com/olatunde85/3d-gen/releases/tag/media), so re-rendering them never grows the repository. `scripts/media.json` records which version the site uses, and the build downloads any missing video into `public/media/` and checks it (`npm run media:fetch`). Set `ARA_SKIP_MEDIA=1` to build without them; the pages then show the posters.

**Ara Style's wardrobe** (its clothes, shoes, belts, bags and looks, with their pictures) is kept out of git too, in the repository's [`ara-style` release](https://github.com/olatunde85/3d-gen/releases/tag/ara-style). `scripts/style-data.json` records which version the site uses; `npm run style:fetch` (part of `setup-assets`) downloads it into `vendor/style/` and checks it. The dev server and the build add it to the asset folder (`scripts/style-assets.ts`): its pieces join `catalog.json` and its files sit beside the others in `assets/`. `public/assets` never holds them, so the `ara3d-data` package doesn't carry them. The deploy check refuses a build whose wardrobe isn't the published one. `npm run style:publish` packs the finished pieces from `vendor/sewn/` (the garment tools' output), uploads them and updates `style-data.json`.

The Terms (`terms/index.html`) and Privacy Policy (`privacy/index.html`) name the operator of ara3dgen.com and its contact address. If you host your own copy, put your own details in them.

The whole site is static files, and all the character work runs in each visitor's browser, so free static hosting scales with traffic. ara3dgen.com runs as a Cloudflare Worker that serves `dist/` as static files, and static-file requests are free and unmetered. `wrangler.site.jsonc` sets it up: change its `name` and `routes` to your own Worker and domain, run `npx wrangler login` once, then `npm run deploy:site`, which builds the whole site, checks that `dist/` has every part of it (pages, docs, schemas, media) and only then deploys. `dist/` holds about 1,700 files, more than the dashboard's 1,000-file upload accepts, so it deploys with Wrangler. Any other static host works too. Cache headers come with the build (`_headers`). A first visit to the builder downloads about 7 MB (the body shapes its first character uses, its clothes and full-size images), and the browser caches it after that.

### Bigger character models

The builder opens [imported characters](import-characters.md) up to 50 MB, since it converts them in the visitor's browser. On a copy of Ara for yourself or a team with roomier computers, `VITE_MAX_MODEL_MB` raises it, up to 200:

- for `npm run dev` on your computer only, put `VITE_MAX_MODEL_MB=200` in `.env.development.local` (git ignores `*.local` files, and builds for deployment don't read it);
- for a deployed copy, set it in the environment of `npm run build`.

## Command line

Generate characters without opening a browser, for batch jobs, CI or asset pipelines. Outside this repository, use [`npx ara3d`](cli.md), which needs no clone. Inside it:

```bash
npm run export -- --preset "The Soldier" --detail high --out out
npm run export -- --random 42 --formats glb,fbx
npm run export -- --params my.params.json          # regenerate from a saved params.json
npm run export -- --all-presets --out out
```

Every exported zip includes the character's `params.json`, so any character can be regenerated or tweaked later.

## Tests

```bash
npm test            # builds 259 characters and validates every export format
npm run test:gltf   # exports GLBs, loads them with three.js in headless Chrome, checks every bone of every clip
npm run test:studio:model # validates Studio recipes and timeline continuity
npm run test:studio # Studio browser flows and real MP4 encoding
npm run test:ui     # drives the app in headless Chrome: build, slider, preset, animation browser, export
```

`test:gltf`, `test:ui` and `test:studio` need Chrome, Chromium or Edge (set `CHROME=/path/to/browser` if it isn't found). The `scripts/blender_*.py` scripts import exports into Blender and render previews; Blender is optional.

## Motion capture data

The motion-captured clips are baked into `src/core/anim/clips/mocap-data.ts`, which is committed, so you don't need the source recordings. To change them, edit `scripts/mocap-takes.ts`, run `npm run setup-assets` (it downloads the takes into `vendor/mocap/cmu`), then `npm run build-mocap`. See [Animations](animations.md#motion-capture).

## Studio

Studio needs no server API or API key: sets, music, sound effects, recording and voice effects all run in the browser. Microphone recording and video export need HTTPS or localhost.

**Serving it:** the build ships the compressed music in `media/music/` and the sound effects in `media/effects/`, each with its credits. Serve `.mp3` as `audio/mpeg`, `.wasm` as `application/wasm` and `.mjs` as JavaScript. Every file is under Cloudflare Pages' 25 MiB limit.

**The speech model:** typed dialogue downloads Ara's copy of the Supertonic 3 model (about 195 MB) the first time it's used, from `media/voices/supertonic-3/`. `npm run media:fetch` (part of the build) puts it there from the media release. Its weights are stored at half precision, and its two largest files are split into parts of 24 MiB, under Cloudflare's 25 MiB limit, which the browser joins. To serve a whole-file copy from another host instead, run `npm run setup:studio-speech`, copy `out/studio-speech-model` to a CORS-enabled host with its licence, and set `VITE_STUDIO_TTS_MODEL_URL` before building. That directory has:

- `onnx/tts.json` and `onnx/unicode_indexer.json`
- `onnx/duration_predictor.onnx`, `text_encoder.onnx`, `vector_estimator.onnx` and `vocoder.onnx`
- `voice_styles/F1.json` to `F5.json` and `M1.json` to `M5.json`

The speech runtime (about 14 MiB, single-threaded, no cross-origin isolation headers needed) loads only when speech is generated. The character builder and normal Studio playback never load it.

**Rebuilding music and sound effects:** the compressed files are committed, so a normal build doesn't need the originals or FFmpeg. To regenerate them, install FFmpeg, put the original recordings in `music-for-ara/` and `sound-for-ara/` at the project root (they aren't kept in the repository), then run `npm run build:studio-music` or `npm run build:studio-effects`. Music is loudness-matched (about −20 LUFS) and compressed to MP3; effects are compressed without trimming.

**Studio tests:**

```bash
npm run test:studio:model         # project format, validation, timelines and seating
npm run test:parcel               # ordinary held-parcel movement, two-hand contact, unchanged gait, clearance and release state
npm run test:animations           # animation poses, recovered landings, recorded gait layers and parcels on 18 bodies/rigs/binds
npm run test:studio               # every set, the editor, Assist, recovery, MP4 export and the builder round trip
npm run test:studio -- --new-project # fresh projects, save-first downloads, recordings, Undo and mobile controls
npm run test:studio -- --cast     # five characters, arrangements, framing and an MP4 with music
npm run test:studio -- --sfx      # sound-effect timing, mixing, editing and export
npm run setup:studio-speech       # caches the speech model once, for the next suite
npm run test:studio -- --audio    # voice effects, music, real speech generation, recording and bundles
npm run test:keys                 # your own AI and voice keys: every provider and error, against a local stand-in
npm run test:keys:browser         # Keys, Assist writing, Ask Ara and Sound voices in a real browser, against the stand-in
```

Screenshots and videos from the browser suites are saved in `out/studio-expansion/`. `--audio` uses a simulated microphone; set `STUDIO_TTS_FIXTURE` to use a model directory you already have.

## Rebuild the Studio reel

The README links `media/ara-studio-reel.mp4` and shows it as a GIF. Both are cut from the films in `src/studio/examples/reel.ts` (the same films Studio's Assist offers as examples). To regenerate them after changing a film, install FFmpeg and a supported browser, then run:

```bash
npm run test:studio -- --reel
npm run build:studio-reel
```

The first command renders each film with Studio's MP4 export, plus a screenshot of the editor, to `out/studio-expansion/`; `REEL_SCENES=2,5` renders only those films. The second keeps the part of each film listed in `REEL`, speeds it up slightly, joins the films with short crossfades and the music, and ends by zooming out into the editor. It writes the MP4 and its poster to `public/media/`, and a silent GIF of it for the README to `docs/media/ara-studio-reel.gif`. Run `npm run media:publish` to upload the new video to the `media` release and record it in `scripts/media.json`, then commit that file.

The Ara Play section plays `media/ara-play-promo.mp4`, about a minute of Dead Drop, a demo campaign kept in `scripts/promo/dead-drop.json`: two missions, then free roam (a street race, a food delivery, a paramedic pickup, the speedboat race and a getaway from the police), the runner and a race, then the builder. To regenerate it:

```sh
ARA_TEST_NATIVE_GPU=1 npx tsx scripts/play-browser-check.ts --promo
npm run build:play-promo
```

The first command plays each shot in the real game in Chrome, with bots driving the hero, and records it at 4K to `out/promo/`; `PROMO_SHOTS=rescue,roam-race` records only those shots. The second cuts them to the timeline in `scripts/build-play-promo.ts`, with captions, transitions, the game's own music and an end card, and writes a 1080p video and its poster to `public/media/`, plus a 1440p master for uploading to video sites at `out/play/ara-play-promo-master.mp4`. Publish the new video with `npm run media:publish` and commit `scripts/media.json`.

Vehicle validation: `npm run test:vehicles` checks fitting across body shapes, rigs and bind poses and loads animated GLB/FBX props through real importers. `npm run test:studio -- --vehicles` exercises vehicle controls, recovery, deterministic scrubbing and GPU disposal, and writes visual reviews under `out/vehicles/`. Vehicles use local procedural geometry; they require no external downloads.

Additional sound-effect originals can be kept in `new-sound-effects/` and `newer-sound-effects/`. Run `npm run build:studio-effects` to create the optimized MP3 assets declared in `src/studio/audio/effects-catalog.ts`. Existing shipped effects are retained when their original WAVs are absent. Only the optimized files under `public/media/effects` are deployed.
