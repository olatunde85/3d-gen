# Command line (ara3d)

`ara3d` generates realistic, rigged and animated characters from the command line, on your own machine. It needs **Node 20+** and works on Windows, macOS and Linux. You don't need to clone this repository.

```bash
npx ara3d export --preset "The Soldier"
```

The first run downloads the character data (about 50 MB) and caches it, so later runs start straight away and work offline. Characters are built locally in a few seconds each.

## Commands

| Command | What it does |
|---|---|
| `ara3d export [options]` | Builds characters and writes GLB, FBX, OBJ or ZIP files |
| `ara3d presets` | Lists the preset characters |
| `ara3d animations [--pack <file\|address>]` | Lists the 283 animation clips by group, and those of any packs given |
| `ara3d props` | Lists the weapons, carried items and vehicles |
| `ara3d new <name> [--preset P]` | Writes a starter character file to edit |
| `ara3d schema [character\|film\|game\|lesson\|clip\|pack\|set]` | Prints a JSON schema, for editors and AI tools |
| `ara3d retarget <files\|folders...>` | Puts animation files (FBX such as Mixamo downloads, GLB, glTF, BVH) onto your own rigged character (`--model`) or an Ara character (`--preset`, `--params`), retargeted to its skeleton, and writes GLB, FBX or ZIP files. Takes `--formats`, `--separate-clips`, `--root-motion`, `--detail`, `--name`, `--out`, and `--save-pack` to keep the animations as a [content pack](packs.md) too |
| `ara3d convert <model> [options]` | Writes your rigged character (GLB, glTF, VRM or FBX) in the other format, FBX for a GLB and GLB for an FBX, with its own animations, as [GLB ↔ FBX](https://ara3dgen.com/tools/convert-glb-fbx/) does in the browser. It's read as any [model you bring](import-characters.md) is: its look, skin and face shapes are kept, it stands upright in metres, its skeleton takes the standard (Mixamo) bone names, and its animations move the body and fingers. Takes `--formats`, `--separate-clips`, `--root-motion` and `--out` |
| `ara3d rig <model> [options]` | Gives a humanlike model without a skeleton (GLB, glTF or FBX, standing in a T- or A-pose) Ara's, and writes it as a rigged GLB, or in the `--formats` asked for. It's `ara3d export --model <model> --rig` without animations unless `--animations` is given, and takes the other export options; `--again` replaces a model's own skeleton. See [Rigging a model](#rigging-a-model) |
| `ara3d speak "<words>" [options]` | Speaks up to 600 characters in one of Ara's own voices on your computer, as [Text to speech](https://ara3dgen.com/tools/text-to-speech/) does, and writes an MP3 or WAV. See [Speech](#speech) |
| `ara3d pack <folder\|files...>` | Turns animation files (FBX such as Mixamo downloads, GLB, glTF, BVH) into a [content pack](packs.md), `<name>.ara-pack.json`, with names, groups and loops filled in |
| `ara3d pack check <file\|address>` | Checks a pack and lists its animations, and its garments with where each is worn (outfit, top, bottom, outer, dress, feet, hat, glasses, bag, belt, neck, pocket, wrist, ears or necklace) |
| `ara3d pack new <folder>`, `ara3d pack build <folder>` | Write a `pack.json` to set names, groups and other options yourself, then build the pack from it. Garments (OBJ, GLB, glTF) listed in it are fitted to Ara's bodies by their slot, which `pack new` guesses from the file names (see [Garments by slot](packs.md#garments-by-slot)) |
| `ara3d pack body [--female] [--heel <m>] [--out <file>]` | Writes the body to make garments on, as OBJ in metres; `--heel` arches its feet to stand on a heel that high, for shoes (see [Make garments](packs.md#make-garments)) |
| `ara3d set check <file\|address> [--json]` | Checks an [Ara Studio set file](studio-sets.md) as Studio does when it's imported: its details, what it costs to play against Studio's limits, and its staging map. `--json` prints the details, cost and map |
| `ara3d clip <file> [--save <file>]` | Checks a code animation (an `.ara-clip.json`, or a code file to type out) and prints a link that opens it in [Code animations](https://ara3dgen.com/tools/code-animations/), to play and download as an MP4, GIF or transparent video. See [Code animations](#code-animations) |
| `ara3d --help`, `ara3d --version` | Help and the installed version |

### Export options

| Option | Meaning |
|---|---|
| `--preset <name>` | A preset, such as `"The Soldier"`; repeat it for several |
| `--all-presets` | Every preset |
| `--random <seed\|a-b>` | Random characters from a seed, or a range such as `1-200`; the same seed always gives the same person |
| `--params <file>` | A character file; repeat it for several (see below) |
| `--new-face <seed\|a-b>` | A different face for each preset, random or `--params` character, from a seed or a range: `--preset "The Soldier" --new-face 1-5` gives five different soldiers. Everything else is kept, and the same seed always gives the same face |
| `--model <file>` | A rigged character model from another tool (GLB, glTF, VRM or FBX, such as a Mixamo, Ready Player Me or VRoid character); repeat it for several. Ara's animations and any `--pack` are baked into it, and `--weapon`, `--carry` and `--vehicle` fit props to it. See [Your own characters](import-characters.md) |
| `--rig` | Gives a `--model` without a skeleton Ara's, from points guessed from its shape; see [Rigging a model](#rigging-a-model). A model that has a skeleton keeps its own |
| `--rig-again` | The same for a rigged `--model`, replacing its own skeleton (for one whose bones Ara can't tell apart) |
| `--marks <file>` | The points to rig with, instead of the guesses: a `.marks.json` from an earlier run, edited |
| `--formats <list>` | `glb`, `fbx`, `obj` or `zip`, comma-separated; the default is `glb` |
| `--detail <level>` | `low`, `medium` or `high`: the mesh's detail. Images are full size at every level, as in the builder's downloads (the browser library uses 1024-pixel images below `high`). |
| `--animations <list>` | Only these clips or groups, comma-separated, such as `walk,run,idle` or `locomotion,shooter`; see `ara3d animations` |
| `--no-animations` | Rigged, without the animation clips |
| `--pack <file\|address>` | A [content pack](packs.md) whose animations and garments to add; repeat it for several. Its clips are `<pack>/<clip>`, and the pack's ID in `--animations` takes all of them |
| `--outfit <id>` | Dresses every character in an outfit or outfit set, or a pack's garment, `<pack>/<garment>` |
| `--wear <pack/garment>` | Puts a pack's garment on every character in place of what is worn in its slot; repeat it for several. A top, bottom, outer layer or dress is worn with the character's other clothes; shoes, a hat, glasses, earrings, a watch or bracelet, a belt or a bag go with them. After a colon, how it is worn: `--wear street/tee:halfTucked` (`tucked`, `halfTucked`, `open`, `long`, `rolled`, `cuffed`, `buttoned` or `unbuttoned`, comma-separated; tucked or half tucked, not both, and buttoned or unbuttoned, not both) |
| `--root-motion` | Walks, runs and strafes move the character forward instead of playing in place |
| `--separate-clips` | The model plus one file per clip, in a zip; clip files hold only the skeleton and animation (Unity's `model@clip` convention) |
| `--weapon <id>` | A weapon in the hand: `rifle`, `pistol`, `sword`, `knife` or `grenade` |
| `--carry <id>` | Something to carry, such as `backpack`, `briefcase`, `handbag`, `parcel`, `head_load` or `phone`. `--animations` with `texting` or `phone_call` brings the phone unless you set `--carry` |
| `--vehicle <id>` | A vehicle fitted to the rider, such as `motorcycle`, `horse`, `car` or `helicopter`; `auto` fits whichever vehicle the chosen riding clips need |
| `--separate-props` | The weapon as its own file as well; vehicles are always their own file |
| `--out <dir>` | Output folder; the default is `./ara3d-out` |
| `--debug` | Adds technical details when something fails |

Characters include all 283 animations unless you choose. Most games need far fewer, and files shrink a lot: the Soldier is about 28 MB as a GLB with every clip, 7 MB with `--animations walk,run,idle`, and 5 MB with `--no-animations`. A group name, such as `locomotion`, `combat`, `shooter`, `vehicles` or `emotes`, takes every clip in it.

Prop flags replace only the prop they name, so a character file's other props stay. A character with a vehicle or a separate prop is written as a zip holding the character, a `props/` folder and a README on how to line them up. If you pick a vehicle but none of its riding clips, `ara3d` suggests the clips to add.

The `zip` format is the same bundle as the builder's Export panel: GLB and FBX, the rig description, a README, the licence and the character's `params.json`. See [Exporting](exporting.md) for what each format contains.

## Rigging a model

`ara3d rig` and `--rig` do what [Rig your character](https://ara3dgen.com/tools/rig-a-character/) does in the browser. Ara stands the model up facing forward, guesses eight points from its shape (chin, groin, elbows, wrists and knees), places its own skeleton by them and copies the skin weights of its own bodies across, so Ara's animations, packs and props work on it as on any rigged model.

The points it used are written beside the output as `<name>.marks.json`: the chin at the bottom of the chin, the groin where the legs meet (on the body, under loose clothes), and the elbows, wrists and knees at the middle of each joint. Each is `[x, y, z]` in the model's own units, with the model standing as Ara stands it (Y up, feet on the floor, centred, facing +Z, its left towards +X). If a part moves wrongly, an elbow bending in the wrong place or a knee too high, move that point in the file and rig again with `--marks`. The page shows the same points to drag, which is the easier way to check them.

Something long held in a hand, such as a sword, a staff or a rifle, moves with the hand as one piece, whether it is an object of its own or part of the same surface as the body. It keeps the angle it was modelled at to the forearm in every animation. Where a model made in one piece has the item's surface joined to the body beside it (a blade to a robe), those joining faces are left out of the rigged model.

```bash
npx ara3d rig statue.glb --formats glb,fbx
npx ara3d rig statue.glb --marks ara3d-out/statue.marks.json --animations walk,run,idle
```

## Speech

`ara3d speak` uses the voices of [Text to speech](https://ara3dgen.com/tools/text-to-speech/) and Ara Studio: the Supertonic 3 model, run on your computer. The first time, it downloads the model and its runtime (about 220 MB) and keeps them in the cache folder (see [Settings](#settings)), so later lines start in a few seconds and need no connection.

| Option | Meaning |
|---|---|
| `--voice <id>` | `F1` to `F5` (women) or `M1` to `M5` (men); the default is `F3` |
| `--lang <code>` | The language of the words, such as `en` (the default), `fr`, `es`, `de`, `ja` or `hi`; `ara3d --help` lists all 31 |
| `--out <file>` | `.mp3` (128 kbps) or `.wav`; the default is an MP3 named after the first words |
| `--text-file <file>` | Read the words from a file instead |

Numbers and sums are read out in words in English. Write `<laugh>` at the start of a line for a laugh (voices F2, F5 and M3) or `<breath>` for a breath (M2 and M5); other voices leave them out. A line is at most 600 characters, about 40 seconds: split longer scripts into lines.

```bash
npx ara3d speak "Welcome to the lab. Today we mix the blue one with the red one." --voice M2 --out welcome.mp3
npx ara3d speak --text-file intro.txt --lang fr --voice F1 --out intro.wav
```

`ARA3D_VOICES` points at a folder holding the model instead of downloading it (its `supertonic-3` and `runtime` folders).

## Code animations

`ara3d clip` checks a clip for [Code animations](https://ara3dgen.com/tools/code-animations/) and prints a link that opens it there, where it plays and downloads as an MP4, a GIF, a transparent WebM or PNG frames. The clip is drawn and encoded in the browser; the link carries it after the `#`, which stays in the browser.

Give it a code file, and the clip types it out, in colours for its language (JavaScript, Python, HTML, CSS or SQL, from the file's extension):

```bash
npx ara3d clip greet.py
npx ara3d clip greet.py --save greet.ara-clip.json
```

`--save` writes the clip as an `.ara-clip.json` to add steps to. A clip file lists its steps and its look:

```json
{
  "$schema": "https://ara3dgen.com/schemas/clip.v1.json",
  "kind": "ara-clip", "version": 1, "title": "Off by one",
  "theme": "light", "aspect": "9:16", "voice": "F3",
  "steps": [
    { "type": "code", "lang": "python", "title": "count.py", "text": "for i in range(1, 10):\n    print(i)", "say": "Let's count to ten." },
    { "type": "error", "line": 1, "message": "stops at nine", "fix": "for i in range(1, 11):", "say": "But range stops before its end." },
    { "type": "terminal", "text": "$ python count.py\n1\n2\n…\n10" }
  ]
}
```

| Field | Meaning |
|---|---|
| `style` | `code` (an editor window), `whiteboard` or `chalkboard`; from the first step if left out |
| `theme`, `backdrop` | For code: `dark` (the default) or `light`, and `night`, `dusk`, `ocean`, `forest`, `sunrise` or `plain` behind it |
| `font` | For a board: the handwriting, such as `kalam` (the default) or `caveat` |
| `aspect` | `16:9` (the default), `9:16` or `1:1` |
| `speed`, `pause` | Typing and writing speed, 0.25 to 3 (1 is about 25 characters a second), and seconds after each step, 0 to 5 (1) |
| `voice`, `language` | The voice-over for the steps' `say` lines: `F1` to `F5` or `M1` to `M5`, and a language such as `en` (the default). The lines are spoken in the browser, and each step lasts until its line is said |

Code steps are `code` (typed out; later, a new snippet), `change` (the code becomes this), `highlight` (`from` and `to` lines), `error` (a `line`, a `message` and a `fix`) and `terminal` (`$ ` lines are commands, the lines under one its output). Board steps are `write` (writing and maths, such as `3/8`, `x^2` or `√x`), `mark` (`underline`, `box`, `circle`, `tick` or `cross` on what came before), `diagram` (an `array`, `stack`, `queue`, `list` or `tree` that changes when another of its kind follows) and `wipe`. `ara3d schema clip` prints every field. A mistake is named by its step and field.

## Progress and output

In a terminal, one status line shows what's happening (downloading with speed and time left, building, writing each format), and each finished character stays on screen. Logs and CI get each step as a plain line instead. Results go to standard output and progress to standard error, so `ara3d export ... > list.txt` saves only the results. The run ends with a summary of files, size, time and the full output path.

## When something goes wrong

- **Network:** the first-run download retries up to four times, with growing waits, when the connection drops, stalls (no data for 30 seconds) or the server is busy. It resumes where it stopped instead of starting again. If it still fails, `ara3d` prints the direct link: download and unzip the file yourself, then set `ARA3D_DATA` to that folder. That also works behind proxies and on offline machines.
- **Disk space:** `ara3d` checks free space before downloading (about 85 MB) and before writing each file, and says how much is needed and how much is free.
- **Permissions:** a folder it can't write to is named, with the setting that changes it (`--out`, or `ARA3D_CACHE` for the character data).
- **Batches:** a character that fails is reported and skipped, and the rest are still made. The run ends with how many were written and which failed, and exits with an error code so scripts and CI notice. Problems that would repeat for every character, such as a full disk, stop the run straight away.
- **Stopping:** Ctrl+C stops at once. Files are written under a temporary name and renamed only when complete, so a stopped run, a crash or a full disk never leaves a broken model. Temporary files are tidied up on the next run.
- **Details:** messages are written for people. Add `--debug` for the technical detail behind one.

## Character files

`--params` accepts two kinds of file:

- **An `ara-character` file:** a preset plus the changes you want. `ara3d new hero --preset "The Soldier"` writes one:
  ```json
  {
    "$schema": "https://ara3dgen.com/schemas/character.v1.json",
    "kind": "ara-character",
    "version": 1,
    "preset": "The Soldier",
    "params": { "name": "hero" }
  }
  ```
  Editors such as VS Code read the `$schema` line and offer every field, ID and range as you type. It's the same format that the builder's LLM Assist uses, so an AI assistant can write these files too.
- **A `params.json`** from any export: the character's complete settings, so an exported character can be rebuilt or changed later.

## Examples

```bash
# 200 different townsfolk, light enough for a crowd
npx ara3d export --random 1-200 --detail low --no-animations --out Assets/Townsfolk

# Only the clips a shooter needs, moving forward, for Unity
npx ara3d export --preset "The Soldier" --animations locomotion,shooter,jump --root-motion --separate-clips

# A rider: rifle in hand, backpack on, a motorcycle and its riding clips
npx ara3d export --preset "The Soldier" --weapon rifle --carry backpack --vehicle motorcycle --animations locomotion,vehicles

# A hero for PC and for phones, from one character file
npx ara3d export --params hero.json --detail high --formats glb,fbx --out build/pc
npx ara3d export --params hero.json --detail low --out build/mobile

# Mixamo downloads onto your own character, one FBX per animation for Unity
npx ara3d retarget ~/Downloads/mixamo --model hero.fbx --formats fbx --separate-clips

# A GLB character, with its own animations, as FBX for Unity
npx ara3d convert hero.glb

# A sculpted figure without a skeleton, rigged and walking, for Unity
npx ara3d export --model figure.glb --rig --animations locomotion --formats fbx

# Every preset, for a quick look in Blender
npx ara3d export --all-presets --out presets
```

Keep the small character files in version control and rebuild the models when needed. A change to a character is a one-line change that's easy to review.

## Building characters in CI

A build server can make the models from the character files, so the repository holds a few hundred bytes per character instead of megabytes of 3D files. [`.github/workflows/characters.yml`](https://github.com/olatunde85/3d-gen/blob/main/.github/workflows/characters.yml) is a GitHub Actions workflow to copy: it builds every file in [`examples/ci-characters/characters/`](https://github.com/olatunde85/3d-gen/tree/main/examples/ci-characters) and attaches the models to the run as a download. The heart of it:

```yaml
env:
  ARA3D_VERSION: 0.9.0                          # a fixed version: the same files always build the same models
  ARA3D_CACHE: ${{ github.workspace }}/.ara3d-cache
steps:
  - uses: actions/cache@v4                      # keeps the 50 MB character data between runs
    with: { path: .ara3d-cache, key: ara3d-data-${{ env.ARA3D_VERSION }} }
  - run: npx -y "ara3d@$ARA3D_VERSION" export --params characters/hero.json --formats glb,fbx --animations idle,walk,run --out characters
```

- **When it runs:** the workflow starts by hand from the Actions tab, with a form for formats, detail and animations. Add a `push` trigger with `paths` to build whenever a character file changes.
- **Speed:** the first run downloads the character data (about 50 MB); later runs of the same version reuse the cache, and two characters take a few seconds.
- **Other CI services:** the same `npx` command runs anywhere with Node 20 or newer; cache the `ARA3D_CACHE` folder the way the service caches other downloads.

## Schemas

The schemas are published at [ara3dgen.com/schemas/](https://ara3dgen.com/schemas/index.json) and generated from the same catalogues as the apps:

- `character.v1.json`: a character, as used by `--params`, the builder's LLM Assist and Ara Play casts
- `studio-film.v2.json`: an Ara 3D Studio film
- `educate-lesson.v1.json`: an [Ara Educate](educate.md) lesson (`.ara-lesson.json`)
- `clip.v1.json`: a [code animation](#code-animations) (`.ara-clip.json`)
- `play-game.v2.json`: an Ara Play game (`.ara-play.json`)
- `pack.v1.json`: a [content pack](packs.md) (`.ara-pack.json`), and `pack-source.v1.json`: the `pack.json` that `ara3d pack build` reads
- `studio-set.v1.json`: the details inside a [Studio set file](studio-sets.md) (its GLB's `extras.ara_set`)

`ara3d schema character` (or `film`, `game`, `lesson`, `clip`, `pack` or `set`) prints the schema for the installed version, with no network needed after the first run. A file can name its schema in a `"$schema"` field, so editors check it and suggest values as you type.

## Settings

| Variable | Meaning |
|---|---|
| `ARA3D_CACHE` | Where the character data and Ara's voices are cached; by default the system's cache folder (`~/Library/Caches/ara3d`, `~/.cache/ara3d` or `%LOCALAPPDATA%\ara3d\cache`) |
| `ARA3D_DATA` | Use an assets folder instead of the download, for example `public/assets` in a clone of this repository |
| `ARA3D_DATA_URL` | Download the character data from a mirror instead of GitHub, for networks that can't reach it; the download is still checked against its checksum |
| `ARA3D_TELEMETRY` | `0` turns off [usage counts](usage-counts.md): which commands ran and whether they worked, never files, names or prompts (`DO_NOT_TRACK=1` does the same) |
| `ARA3D_VOICES` | Use a folder holding Ara's voice model (`supertonic-3` and `runtime`) instead of the download, such as `public/media/voices` in a clone of this repository |

## Licence

The tool is MIT. The characters it makes are built from CC0 MakeHuman data and the animations come from the CMU Graphics Lab Motion Capture Database, so you can use them in commercial projects. Each ZIP export includes the full licence text.

## For maintainers

The CLI lives in `packages/cli/` and shares the generator code with the website. `npm run release-cli` packs `public/assets` (without the interface thumbnails) into a zip. If the zip changed, it uploads it to the `cli-data` release and records it in `packages/cli/src/data-version.json`, which you then commit. It then builds the CLI. The zip is deterministic, so unchanged assets upload nothing. `npm run release-cli -- --publish --otp <code>` also publishes the package to npm: run `npm login` first, turn on two-factor authentication on your npm account (npm requires it to publish), and pass the current code from your authenticator app. Raise the version in `packages/cli/package.json` for each release.
