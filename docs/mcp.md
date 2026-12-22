# AI assistants (MCP)

`ara3d mcp` lets AI assistants make Ara characters, Studio films, Educate lessons and Play games for you: Claude, Cursor, VS Code's Copilot and any other app that supports the [Model Context Protocol](https://modelcontextprotocol.io). Ask in plain words, and the assistant designs the character, builds it on your machine and writes the 3D files.

> *Make a cyberpunk hacker with a rifle, walking and running, as a GLB for my Godot game.*
>
> *Give me five random townsfolk at low detail with just idle and walk.*
>
> *Make The Female Executive in a navy suit without her bag, as FBX for Unity.*
>
> *Write a 20-second film of two agents arguing in the warehouse, with a slow push-in.*
>
> *Make a three-scene film: she rides the bus, takes the train, then flies home.*
>
> *Write a 3-minute lesson for beginners on what a fraction is, with pizza as the example.*
>
> *Make a rescue mission at the military base with three guards and a pickup getaway.*

Everything runs on your computer. The first character downloads the character data (about 50 MB, once), and the files land in `ara3d-characters` in your home folder unless you ask for another place. Each answer includes a link that opens the character in the [Ara builder](https://ara3dgen.com/app/), so you can see it and keep editing. It needs [Node.js](https://nodejs.org) 20 or newer.

## Setup

**Claude Code:**

```bash
claude mcp add ara3d -- npx -y ara3d mcp
```

**Claude Desktop:** open *Settings → Developer → Edit Config* and add to `claude_desktop_config.json`, then restart Claude:

```json
{
  "mcpServers": {
    "ara3d": { "command": "npx", "args": ["-y", "ara3d", "mcp"] }
  }
}
```

**Cursor:** add the same `mcpServers` entry to `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project).

**VS Code:** add to `.vscode/mcp.json` in your project:

```json
{
  "servers": {
    "ara3d": { "command": "npx", "args": ["-y", "ara3d", "mcp"] }
  }
}
```

Other apps take the same command: `npx -y ara3d mcp`.

## What the assistant can do

| Tool | |
|---|---|
| `create_character` | Builds a character and returns its height and a link that opens it in the builder, which also works as a film character. It writes GLB, FBX, OBJ or ZIP files only when you ask for them; the assistant asks whether you want a file and in which format. Starts from a preset, a random seed, a builder share link, a character the assistant designs, or a model from another tool on your computer (a GLB, glTF, VRM or FBX path, with its textures in its folder), which keeps its own look. A humanlike model without a skeleton is rigged with Ara's as it's read, as in [Rig your character](https://ara3dgen.com/tools/rig-a-character/): the assistant gets the points Ara used and can move any that are off and rig it again. Takes a new face (the same character with a different face, from a number), a height in centimetres, animations, [content packs](packs.md), detail, root motion, one file per clip, a weapon, something to carry, a vehicle and colours |
| `retarget_animations` | Puts animation files on your computer (FBX such as Mixamo downloads, GLB, glTF or BVH motion capture) onto your own rigged character or an Ara preset, retargeted to its skeleton, and writes GLB, FBX or ZIP files. Takes one file per animation (skeleton and motion only), root motion, and a [content pack](packs.md) of the animations to use again |
| `convert_character` | Writes your rigged character (a GLB, glTF, VRM or FBX path) in the other format, FBX for a GLB and GLB for an FBX, with its own animations, as [GLB ↔ FBX](https://ara3dgen.com/tools/convert-glb-fbx/) does. It's read as any model from another tool is: its look, skin and face shapes are kept, it stands upright in metres and its skeleton takes the standard (Mixamo) bone names. Takes the formats, one file per animation and root motion |
| `text_to_speech` | Speaks words in one of Ara's own voices on your computer and writes an MP3 or WAV: narration, a game line, a voice-over for a lesson. Takes the voice, the language, the format and a file name. The voices download once (about 220 MB), so the first call takes a few minutes |
| `list_presets` | The 78 preset characters |
| `list_animations` | The 261 animation clips, searchable, such as "dance" or "rifle", and those of any content packs given |
| `list_props` | Weapons, carried items, vehicles and expressions |
| `character_schema` | Every field of a character, so the assistant can design one: body, face, hair, clothes, colours and rig. It comes in parts |
| `create_film` | Checks an [Ara Studio](studio.md) film of one scene, or up to five scenes in different sets, as Studio does, saves it as `.ara-studio.json` and returns a link that opens it in Studio, to watch, edit and record as a video. It also runs Studio's staging check on every scene and lists any place a character or vehicle walks or drives through something, so the assistant can fix the route. A film in a [set made in Blender](studio-sets.md) is checked against that set when its file is given in `set_files`, and the answer says to import the file in Studio |
| `film_guide` | How to write a film. Its first answer is a short quickstart: the format, a worked example, the sets, the presets and the everyday animations, with the chosen set's staging map. Most films need nothing more. Further topics come on request: the core rules (including films of several scenes), the full animation catalogue, sounds and the full format. Set files given in `set_files` (paths or https addresses) join the sets, with their staging notes and maps |
| `create_lesson` | Checks an [Ara Educate](educate.md) lesson as Educate does (every step, the writing and graphs, the 10-minute limit), lists anything worth a look (writing that goes over earlier writing, long speeches, steps where the teacher says nothing), saves it as `.ara-lesson.json` and returns a link that opens it in Educate, to hear it, change it and export the video |
| `create_clip` | Checks a code animation for [Code animations](https://ara3dgen.com/tools/code-animations/): code that types itself out, then lines highlighted, a bug marked and fixed, a change and a terminal's output; or writing, maths and diagrams on a whiteboard or chalkboard; with a voice-over line per step if wanted. It saves it as `.ara-clip.json` and returns a link that opens it on the page, to play and download as an MP4, GIF or transparent video. See [Code animations](cli.md#code-animations) for the format |
| `lesson_guide` | How to write a lesson: the format, every kind of step, how to teach well and an example. Given a lesson, it asks to revise that one |
| `create_game` | Checks an [Ara Play](play.md) game as Play does, including where everything goes on the map, saves it as `.ara-play.json` and returns a link that opens it in Play, to play, edit, download or publish |
| `game_guide` | How to write a game: the core rules, then topics on request (game modes, the map library, appearance rules) |

Assistants usually ask before running a tool, and show what they're about to make.

Films, lessons, clips and games are small files, so they are written straight away; there is nothing to build until Studio, Educate, Code animations or Play opens them. A lesson's voices are made in Educate, and a clip's voice-over in Code animations. No answer is longer than 20,000 characters, which every assistant accepts in one go: the guides come as topics, and a long topic, a big set's map or the character schema comes in numbered parts. Chapters of a game can come in any order of modes, such as a runner, then a race, then a rescue mission, and `create_game` describes each chapter. Film, lesson, clip and game links carry the file after the `#` in the address, which stays in the browser, so opening one sends nothing to ara3dgen.com.

## Options

- **Where files go:** set `ARA3D_OUT` to change the default folder, for example `"env": { "ARA3D_OUT": "/Users/me/game/characters" }` beside `args` in the config. The assistant can also name a folder for each character.
- **Offline or a fixed copy of the data:** the same `ARA3D_DATA`, `ARA3D_DATA_URL` and `ARA3D_CACHE` settings as the [command line](cli.md).
- **Updates:** `npx -y ara3d mcp` runs the newest published `ara3d` whenever the assistant starts it (npm may reuse a copy it fetched a short while before). Assistants read the list of tools when they start the server, so restart the assistant app to pick up new tools; in Claude Code, `/mcp` can reconnect it.
- **Usage counts:** the server counts which tools ran, whether they worked and which assistant app started it, never files, names or prompts. Add `"ARA3D_TELEMETRY": "0"` to its `env` to turn that off; see [Usage counts](usage-counts.md).
- **A fixed version:** `npx -y ara3d@0.9.0 mcp` instead of `ara3d`.

## Good to know

- **Smaller, faster files:** ask for only the animations you need. Every clip makes the file bigger and the build slower; a character with all 261 is about 28 MB.
- **Licence:** characters are built from CC0 MakeHuman data, with animations from the CMU Graphics Lab Motion Capture Database, so you can use them in commercial projects.
