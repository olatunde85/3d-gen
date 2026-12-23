# Tools

Ara's tools each do one job, free and with no account. They run in your browser, so your files, code and words aren't uploaded anywhere. Each one is also an `ara3d` command and a tool for AI assistants, so the same job works in a script, a build or a chat (see [Command line](cli.md) and [AI assistants (MCP)](mcp.md)).

| Tool | What it does |
| --- | --- |
| [Rig your character](#rig-your-character) | Gives a humanlike model without a skeleton Ara's own, so it can move |
| [Animate your character](#animate-your-character) | Puts Ara's 261 animations and props on your rigged character |
| [Retarget animations](#retarget-animations) | Puts your own animation files on your character or one of Ara's |
| [GLB ↔ FBX](#glb--fbx) | Writes your rigged character in the other format, with its animations |
| [Text to speech](#text-to-speech) | Speaks a line in one of Ara's voices, as MP3 or WAV |
| [Code animations](#code-animations) | Code, handwriting, maths and diagrams as MP4, GIF or transparent video |

The four character tools read models the way the builder does: see [Your own characters](import-characters.md) for what a model needs. In the browser a model can be up to 50 MB; the command line takes models up to 200 MB.

## Rig your character

[Rig your character](https://ara3dgen.com/tools/rig-a-character/) gives a humanlike model a skeleton so it can move: a game character, a scan, or a model made by an AI generator.

- **Takes:** a GLB, glTF or FBX model standing in a T-pose or A-pose, with its textures if they're separate. **Turn** buttons face it towards you if it stands sideways.
- **You check eight points:** Ara guesses the chin, the groin, both elbows, both wrists and both knees from the model's shape. Drag any that are off: the chin to the bottom of the chin, the groin to where the legs meet, the others to the middle of the joint. Left and right are the character's own.
- **How it works:** Ara places its own skeleton by the points, bends and stretches its own body onto that skeleton, and each part of the model takes the skin weights of the body under it, as Ara's clothing and hair do. Hair, pads and other separate pieces follow the part they sit on. Something long held in a hand, such as a sword or a staff, moves with the hand as one piece.
- **You get:** a rigged GLB, or **Animate it**, which opens the model in Animate your character.
- **Limits:** long skirts, capes, tails and very big hair move less well, fingers modelled together move as one, and there are no face shapes for expressions or lip-sync.
- **Command line:** `npx ara3d rig model.glb --formats glb,fbx` writes GLB or FBX and saves the points it used to check and move (see [Rigging a model](cli.md#rigging-a-model)). AI assistants rig a model with `create_character` and a model path.

## Animate your character

[Animate your character](https://ara3dgen.com/tools/animate-your-character/) puts Ara's animations and props on your own rigged character.

- **Takes:** a rigged humanlike character as GLB, glTF, VRM or FBX, with its textures if they're separate. Rigs from Mixamo, Ready Player Me, VRoid, Character Creator, Daz, Unreal and others work. Until you drop one, The Explorer stands in.
- **You pick:** any of Ara's 261 [animations](animations.md) (click a name to preview it, tick the ones to download), a weapon for the right hand, something to carry, and the vehicles, ladders, walls, cover and football that go with the animations that use them. The props are fitted to your character's own hands and body (see [Props](import-characters.md#props)).
- **How it works:** Ara's animations are retargeted from its own rig to your character's skeleton, so they fit its proportions with its feet on the floor. The character keeps its own look.
- **You get:** GLB (web, Godot, Blender) or FBX (Unity, Unreal), as one file with every animation inside or one skeleton-only file per animation in a zip. Walks and runs can move forward (root motion). Vehicles and scenery are separate files, lined up with the character.
- **Command line:** `npx ara3d export --model hero.fbx --animations idle,walk,run --weapon pistol --formats fbx` (see [Export options](cli.md#export-options)). AI assistants use `create_character` with a model path.

## Retarget animations

[Retarget animations](https://ara3dgen.com/tools/retarget-animations/) puts your own animation files on your rigged character, or on one of Ara's.

- **Takes:** animation files or a whole folder of them: FBX (such as Mixamo downloads), GLB, glTF, or BVH motion capture, such as the free CMU library. Then your own rigged character (GLB, glTF, VRM or FBX), or one of Ara's ready-made characters, picked by its portrait.
- **How it works:** each animation is retargeted from its own skeleton to the character's, so motion made for one body plays on another of any proportions. Feet stay on the floor, and a motion capture calibration pose at the start is left out. Names, loops and copies are worked out from the files, as for [content packs](packs.md#import-animations).
- **You get:** GLB or FBX, as one file with every animation or one skeleton-only file per animation in a zip (Unity's `model@clip` layout), with root motion if you want it.
- **Command line:** `npx ara3d retarget ./mixamo --model hero.fbx --formats fbx`, or `--preset` for an Ara character. AI assistants use `retarget_animations`. To use the animations across the builder, Studio and Play instead, make them a [content pack](packs.md).

## GLB ↔ FBX

[GLB ↔ FBX](https://ara3dgen.com/tools/convert-glb-fbx/) writes a rigged humanlike character from GLB into FBX, or from FBX into GLB, for Unity, Unreal, Godot or Blender.

- **Takes:** a rigged character as GLB, glTF, VRM or FBX, with its textures if they're separate.
- **What changes:** Ara reads it the way it reads any model you bring. It keeps its look, skin and face shapes, stands it upright in metres, and gives its skeleton the standard (Mixamo) bone names engines expect. Its own animations come along, moving the body and fingers.
- **You get:** FBX for a GLB and GLB for an FBX, as one file or one file per animation, with root motion if you want it.
- **Limits:** humanlike rigged characters only; props and models that aren't humanlike aren't converted.
- **Command line:** `npx ara3d convert hero.glb --formats fbx`. AI assistants use `convert_character`.

## Text to speech

[Text to speech](https://ara3dgen.com/tools/text-to-speech/) speaks a line in one of Ara's 10 voices, the same voices as Ara Studio and Ara Educate.

- **Takes:** up to 600 characters (about 40 seconds), in any of 31 languages. Numbers and sums are read out in words. `<laugh>` at the start of a line adds a laugh and `<breath>` a breath, in the voices that make them well.
- **Voices:** five women (F1 to F5) and five men (M1 to M5). ▶ plays a ready-made sample of each, so you can choose before anything downloads.
- **How it works:** the voices are the Supertonic 3 speech model, run on your device. Your browser downloads the model the first time you speak and keeps it, so later lines start at once and work offline.
- **You get:** an MP3 (small, plays anywhere) or a WAV (uncompressed, for editing).
- **Command line:** `npx ara3d speak "Welcome to the lab." --voice F3 --out welcome.mp3` runs the same model on your computer (see [Speech](cli.md#speech)). AI assistants use `text_to_speech`.

## Code animations

[Code animations](https://ara3dgen.com/tools/code-animations/) makes short clips for tutorials, YouTube, Shorts and posts.

- **Code:** paste code and it types itself out at about 25 characters a second, in colours for JavaScript, Python, HTML, CSS or SQL. Steps after it highlight lines, mark a bug and fix it, change the code (lines going out in red, new ones typed in green), show a terminal's output, or start new code. The editor is dark or light, over one of six backdrops.
- **Whiteboard:** handwriting on a whiteboard or chalkboard, a line at a time. Maths is written by hand (`3/8` as a fraction, `x^2` a power, `x_1` a subscript, `√x` a root); marks underline, box, circle, tick or cross what came before; arrays, stacks, queues, lists and trees change step by step, their values sliding to new places; a wipe starts a new page.
- **Voice-over:** pick a voice and each step gets a line to say, up to 300 characters, spoken on your device in one of Ara's voices. Each step waits until its line is said. The captions download as an `.srt`.
- **Sizes and speed:** 16:9 (YouTube), 9:16 (Shorts, Reels) or 1:1 (posts), at 1080p or 720p, typed slow, normal or fast.
- **You get:** an MP4, a GIF (15 frames a second, at most 720p, no sound), a transparent WebM, or transparent PNG frames in a zip with the voice-over as a WAV. The transparent files have no backdrop or board behind the code, writing and diagrams, so they go over other footage in a video editor. Videos are drawn and encoded on your device at 30 frames a second.
- **Limits:** a clip has up to 40 steps and lasts up to 3 minutes; code is up to 60 lines of up to 160 characters. Under 20 lines of 60 characters reads best on a phone.
- **Command line:** `npx ara3d clip app.py` prints a link that opens the code on the page, typing itself out. A clip file (`.ara-clip.json`) adds the steps, the board and the voice-over; see [Code animations](cli.md#code-animations) for the format. AI assistants write one with `create_clip`. A whole lesson, with a teacher who explains the code and the board, is made in [Ara Educate](educate.md).
