# Changelog

Releases of the `ara3d` package (command-line tool, browser library, `<ara-character>` embed and MCP server) and of `ara3d-data`, the character data the library loads. Versions follow [semantic versioning](https://semver.org/). While the version starts with 0, a minor release (0.6 → 0.7) can change how something behaves; patch releases only fix things.

## 0.34.0 — 2026-12-23 (with ara3d-data 1.4.0)

- **Code animations:** `ara3d clip <file>` checks a clip and prints a link that opens it in the [Code animations](https://ara3dgen.com/tools/code-animations/) page, to play and download as an MP4, a GIF, a transparent WebM or PNG frames. Give it a code file (`ara3d clip app.py`) and the clip types it out in its language's colours; `--save` writes it as an `.ara-clip.json` to add steps to: highlights, an error and its fix, a change, a terminal's output, or writing, maths and diagrams on a whiteboard, with a voice-over line per step. `ara3d schema clip` prints the format.
- **MCP:** `create_clip` lets an AI assistant write a code animation: it checks the steps, saves the `.ara-clip.json` and returns the link.

## 0.33.0 — 2026-12-22 (with ara3d-data 1.4.0)

- **Usage counts:** the command line and MCP server count which commands and tools run and whether they worked, the version, and which assistant app started the MCP server, so improvements go where they help most. They never send files, names, paths, prompts or characters, and the site keeps daily totals only. A notice shows once, on stderr. Off with `ARA3D_TELEMETRY=0` or `DO_NOT_TRACK=1`, and off in CI. The library and the `<ara-character>` embed count nothing. Details: [Usage counts](https://ara3dgen.com/docs/usage-counts/).

## 0.32.0 — 2026-12-22 (with ara3d-data 1.4.0)

- **GLB ↔ FBX:** `ara3d convert <model>` writes your rigged character (GLB, glTF, VRM or FBX) in the other format, FBX for a GLB and GLB for an FBX, with its own animations, as the GLB ↔ FBX page does. It's read as any model you bring is: its look, skin and face shapes are kept, it stands upright in metres, its skeleton takes the standard (Mixamo) bone names, and its animations move the body and fingers. A model without animations is written rigged. Takes `--formats`, `--separate-clips`, `--root-motion` and `--out`. MCP: the `convert_character` tool.
- **Animation names:** an animation from a content pack or your own files keeps its own name in exported files ("Idle", not "Idle (Xbot)"). It carries its pack's name only when another animation in the same file has the same name.
- **Rigging:** something long held in a hand (a sword, a staff, a rifle) moves with the hand as one piece, whether it is an object of its own or part of the same surface as the body, and keeps the angle it was modelled at to the forearm in every animation. Where a model made in one piece has the item's surface joined to the body beside it (a blade to a robe), those joining faces are left out.
- **Sneakers:** the heel and toe are closed, a padded collar runs round the back and sides to the laces so the leg no longer shows through, and the tongue is a padded flap with a rounded top.

## 0.31.0 — 2026-12-21 (with ara3d-data 1.4.0)

- **Rigging:** `ara3d rig <model>` gives a humanlike model without a skeleton (GLB, glTF or FBX, standing in a T- or A-pose) Ara's, as the Rig your character page does: it stands the model up facing forward, guesses eight joints from its shape, places Ara's skeleton at them and copies the skin weights of Ara's own bodies across.
  - The joints it used are written beside the output as `<name>.marks.json`; move any that are off and rig again with `--marks`.
  - `ara3d export --model <file> --rig` does the same while exporting, with animations; `--rig-again` (`ara3d rig --again`) replaces a model's own skeleton, for one whose bones Ara can't tell apart.
  - MCP: `create_character` takes `rig`, `rig_again` and `marks` with `model`, and reports the joints it used.
  - A model without a skeleton, or with one Ara can't read, gets an error that names these options.
- **Speech:** `ara3d speak "<words>"` speaks up to 600 characters in one of Ara's own voices (F1 to F5, M1 to M5, in 31 languages) on your computer and writes an MP3 or WAV, as the Text to speech page does. The voice model and its runtime (about 220 MB) download once, checked against their checksums, and are cached; `ARA3D_VOICES` points at a local copy instead. MCP: the `text_to_speech` tool.
- **Men's hair** (needs `ara3d-data` 1.4.0): three new hairstyles, `hair: 'skin_cut'` (shaved clean to the skin), `'crop_taper'` (a textured crop, tapering to the skin on the sides and back) and `'waves'` (360 waves).
  - The short cuts (`'buzz'`, `'crop_taper'`, `'waves'`) take `hairSides` (`'auto'` as styled, `'full'`, `'taper'` or `'skin'` for a skin fade) and `hairline` (`'natural'` or `'straight'`, a line-up with sharp corners at the temples).
  - The skin cut and the short cuts show the scalp's own skin, without the stubble MakeHuman's skin textures paint on it. `'none'` (bald) keeps that.
- **Retargeting:** `ara3d retarget <files|folders> --model <character>` (or `--preset`) puts animation files (Mixamo FBX, Blender GLB or glTF, BVH motion capture) on your own rigged character or an Ara one and writes GLB, FBX or a zip, as the Retarget animations page does. `--separate-clips` writes Unity's `model@clip` files, `--root-motion` moves walks and runs forward, and `--save-pack` keeps the animations as a content pack. MCP: the `retarget_animations` tool.
- **Imported models:**
  - A dark colour over a pale texture is kept (dark hair painted over a light strand texture used to turn white), and so is glTF's metal and roughness texture, so a model of cloth with metal parts isn't metal all over.
  - Walks, runs and other motion-captured animations keep the stance of a model that stands with its legs closer together than Ara's bodies, and take the turn out of feet that stand turned out, so they no longer walk wide or splay-footed. Ara's own characters move as before.
- **Imported models with broad bodies:** arms that would pass through the hips in Ara's animations hang further out (up to 30°), so the hands clear the body.

## 0.30.0 — 2026-12-17 (with ara3d-data 1.3.1)

- **New face:** the same character with a different face (new face features and brows, everything else kept). The same number always gives the same face, so `newFace` 1 to 5 on one preset gives five different people.
  - Character input (library, `--params` files, the builder's Assist): a top-level `newFace` with any whole number, such as `{ preset: 'The Soldier', newFace: 3 }`. `params` still apply on top.
  - `ara3d export --new-face <seed|a-b>`: `--preset "The Soldier" --new-face 1-5` writes five different soldiers.
  - MCP: `create_character` takes `new_face`.
- **Hair colours** (needs `ara3d-data` 1.3.1): braids and mostly dark hair dye evenly in light colours, without dark patches, so `hairTint` gives every hairstyle any colour. The character guide and schema describe `hairTint` as a dye; they used to say it could only darken.
- **Animations:**
  - Push-ups and plank rest on the tips of the feet instead of folding them at the arch, which crumpled bare feet and most shoes. In lunges the back heel lifts and the foot rolls onto its toes.
  - Toes stay out of the floor: feet that sank into it turn at the ankle instead. This covers falls, deaths, slides and rolls, fighting stances, sword moves, throws, kicks and crouch-walking.

## 0.29.1 — 2026-12-15

- **Game voices:** `create_game` accepts story lines in every Ara voice, F1 to F5 and M1 to M5; it took only F1, F2, M1 and M2. A voice that doesn't exist gets an error that names the voices to choose from.
- **Game guide:** `game_guide` describes the city settings `freeRoam` (off: each chapter leads straight to the next), `penthouse` and `vice`, says the taxi rank and the Ara Cabs depot are always part of the city, and lists every city default.

## 0.29.0 — 2026-12-14

- **Drives with `"to"`:** after `board_<vehicle>`, a drive action of a land vehicle (`drive_car`, `drive_sports_car`, `drive_suv`, `drive_pickup`, `drive_tank`, `ride_motorcycle`, `ride_bicycle` or `ride_horse`) can take `"to": { x, z }`. `create_film` plans the route on the set's roads, in the right-hand lane, round walls, furniture and parked props by the vehicle's whole body. It makes U-turns where they fit, eases the speed in and out, and stops just short if the vehicle wouldn't fit at the point. The route is saved on the drive as `path`. Drives that follow each other run through each point without stopping. Use `"to"` for a driver riding alone; with passengers, give the drive a duration so their actions line up.
- **Walks after getting out:** a walk or run with `"to"` after `alight_<vehicle>` starts at the door, goes round the parked vehicle and ends exactly on its point. A walk back to a parked vehicle ends at its door, and the vehicle waits where it was left, facing the same way.
- **Time and weather:** each scene takes `time` (`"day"`, `"dusk"` or `"night"`) and, on outdoor sets, `weather` (`"clear"`, `"rain"` or `"fog"`). At night the lamp posts near the cast light up, signs and lit shop windows glow, and lamps out of shot light the cast where no lamp post is near.
- **Cars in films** work their own lamps: headlamps at dusk and night, brake lamps, indicators before a turn and reversing lamps. Front wheels steer with the route.
- **Grenades:** a character with a grenade who plays the throw clip throws it about 6.5 m ahead, where it explodes, with sound in the film's mix.
- **Vehicles:** the sports car, saloon and muscle car have new bodies and their drivers and passengers sit low in them. The SUV and pickup are refined. All five have new wheels.
- **Characters:** long dresses and gowns move in one piece, and shoes come out under the hem when walking and sitting; straps no longer show skin through them. Face paint moves with the mouth.
- **Staging:** sofa and armchair seats sit at the cushion top. Staging checks follow a vehicle's small turns instead of flagging a full circle round it.

## 0.28.0 — 2026-12-09

- **Routes round furniture:** a film action's `"to"` walks straight when the way is clear, and otherwise round the set's furniture, walls and water, ending exactly at the point (so a walk up to a chair can end in a sit). The route is saved on the action as `path`: `[x, z]` points in metres from where the action starts, along the set's axes. The character follows it over the action's duration, facing along it. `ara3d schema film` includes `path`.
- **Characters out of the furniture:** `create_film` moves a character the film places inside furniture, a banister, a staircase or a wall the shortest way out, says who moved and by how much, and saves the film and link with the new positions. Seated actions keep their seats; riding, ladder and cover actions stay where the film puts them.
- **Staging maps:** sets built from many pieces are measured piece by piece, so `film_guide` maps rooms with their stairs, banisters, desks and pianos instead of solid blocks (the mansion's grand hall among them). Floors and low platforms are walked on, not counted as obstacles. The maps given to assistants leave out small decor and anything more than 2.8 m overhead.

## 0.27.0 — 2026-12-09

- **Sets:** every remaining set rebuilt in full detail, under the same names, so all 75 are now built this way:
  - Studios: `portrait`, `runway`, `black-box`, `cyclorama`, `art-gallery`, `photo-loft`.
  - Workplaces: `office`, `open-office`, `boardroom`, `newsroom`, `recording-studio`, `classroom`, `laboratory`, `coworking`, `hospital-room`, `police-station`, `interrogation-room`.
  - Homes: `bedroom`, `bedroom-night`, `dining-room`, `apartment-loft`, `home-library`, `veranda`, `private-bathroom`.
  - Leisure: `beach`, `resort-pool`, `infinity-pool`, `hotel-lobby`, `rooftop-bar`, `spa`, `wedding-garden`, `restaurant-terrace`, `football-stadium`, `fine-dining`, `night-club`.
  - City: `alley`, `subway`, `airport-lounge`, `train-platform`, `boutique`, `prison-cell`, `public-restroom`, `neon-street`, `elevator`, `church`.
  - Outdoors: `courtyard`, `urban-park`, `forest-trail`, `campsite`, `mountain-lake`, `sports-court`, `prison-yard`.
  - Travel: `train-carriage`, `city-bus`, `private-jet`, `airliner-cabin`.
- **Staging:** `film_guide` gives each of these sets' layout in metres: where the seats, tables and paths are. Walkable decks, bridges and porches sit at ground level, so feet stay on the boards. Films placed for the old layouts may need their characters moved.

## 0.26.0 — 2026-12-08

- **Sets:** eleven sets rebuilt in full detail, under the same names:
  - `city-rooftop`: the roof of an office tower high over the city at sunset, with the stair and lift core, plant, a water tank, a staff terrace and a duct to vault.
  - `highway`: a divided motorway through open country, with three-lane carriageways, a median barrier, an overpass, sign gantries and a noise wall.
  - `warehouse`: a steel-framed distribution warehouse with pallet racking, loading docks and a lorry, a forklift and a two-storey office.
  - `street-cafe`: a café under a striped awning, with bistro tables on the terrace, the counter through the glass, and a bakery and a bookshop next door.
  - `sunset-beach`: a beach at sunset with a driftwood bar, a fire pit, a lifeguard tower, loungers, a volleyball net and a boardwalk along the dunes.
  - `back-alley`: a cobbled service alley between old brick buildings, with back doors, dumpsters, fire escapes and washing lines overhead.
  - `gym`: a fitness club's training hall with a mirror wall, power racks, a lifting platform, treadmills, bikes and rowers, and an open floor with mats.
  - `diner`: a roadside diner at night, with booths, a counter and stools, a jukebox and the car park outside.
  - `parking-garage`: one level of a car park at night, with a drive aisle, parked cars, a walkway, a lift lobby and a ramp.
  - `living-room`: sofas around a coffee table, the TV, a bookcase and windows onto the garden.
  - `kitchen`: cupboards and a range along the back, an island with bar stools and a breakfast table by the window.
- **Staging:** `film_guide` gives each of these sets' layout in metres: where the seats, tables and paths are. Films placed for the old layouts may need their characters moved.

## 0.25.0 — 2026-12-08

- **Sets:** 75 in `film_guide` and the film schema. New: `mansion` (a walled estate with a grand hall, pools, balconies and lawns), `bank` (a columned banking hall, vault, offices, roof helipad and secure yard), and Ara Play's mission locations `military-base`, `desert-outpost`, `freight-depot`, `market-street` and `city-block`, with the gate open and land past the walls. `harbour` is a working waterfront: a promenade, container yard, fish market, warehouse, harbour office, crane, trawler, pontoon and the boarding pier, with its staging map. `yacht-deck` is gone; use `harbour`.
- **Games:** `create_game` and the game schema offer the `mansion`, `bank` and `harbour` locations, and `extraction: "boat"` at the harbour: both characters board a motorboat at the pier and it speeds out to sea.

## 0.24.0

- **Presets:** Santa Claus, 78 in all, in the Father Christmas suit with white gloves and a long white beard.
- **Clothes:** the `set_santa` outfit set (a red velvet coat with white fur trim, padded round the belly, a broad black belt with a gold buckle, and matching trousers); `santa_hat`, a stocking cap with a fur brim and pom-pom; `tall_boots`, leather boots to just below the knee with turned-down tops; and a `velvet` pattern.
- **Facial hair:** `long_beard`, down to the middle of the chest in wavy locks, with a big mustache. A grey or white `beardColor` turns the eyebrows the same colour.
- **Memory:** `createCharacter()` and `<ara-character>` give each part of a character its own vertices, and only the parts the face moves carry face shapes. A character on a page takes a tenth to a twentieth of the memory it did: The Miami Dealer about 40 MB instead of about 690 MB.

## 0.23.0 — 2026-12-05

- **Characters:** five settings, in `params` and the character guide and schema:
  - `attractiveness` (0 plain, 0.5 as built, 1 striking): features eased towards the average, gender more clearly defined, rested eyes and idealised proportions; it never changes skin, ethnicity, age, weight or nose width. Adults only.
  - `makeup` (0 none to 1 full): lipstick, eyeshadow and blush in shades that suit the skin, with `lipstick` (`auto`, `red`, `nude`, `pink`, `coral`, `berry`, `plum`) and `eyeMakeup` (`soft`, `smoky`, `winged`). Adults only.
  - `browShave`: `slit` or `double-slit` through each eyebrow, or `shaved` (a faint stubble shadow).
- **Clothes and hair** (needs `ara3d-data` 1.3.0):
  - 14 outfits and 13 hairstyles from MakeHuman community asset packs (CC0): double-breasted suits, a skirt suit, a dinner jacket, a suit with a bow tie, a kimono robe, an ancient tunic, seven dresses, bobs, braids and buns.
  - `outfitTint` dyes an outfit any colour, keeping its folds and print as shading (it used to only darken), and `outfitPattern: 'solid'` replaces the print with one plain colour. `hairTint` dyes hair the same way, so dark hair can be made blonde.
  - The skin under a neckline or hem shows instead of leaving a gap at the outfit's edge.
- **Presets:** 12 new, 77 in all: The Gala Guest, The Jazz Singer, The Power Lawyer, The Newsreader, The Party Girl, The Garden Party Guest, The Gallery Owner, The Bridesmaid, The Oracle, The Sunday Lounger, The Gentleman and The Best Man. The Covert Spy wears a long black halter gown.
- **Voices:** Ara's free voices are Supertonic 3: `F1`–`F5` and `M1`–`M5` in films and lessons. A line can start with `<laugh>` (F2, F5, M3) or take a `<breath>` (M2, M5); numbers and maths are read as words in English.
- **Lessons:** `lesson_guide`, `create_lesson` and `ara3d schema lesson` know:
  - `language`: any of 31 languages the free voices speak, with writing on the board in every alphabet (Arabic right to left).
  - `music`: a track from Ara's music library under the whole lesson (`happy-education` and `playful-learning` among them), with a `volume`.
  - `room`: wall colours and posters, in every set but the plain studio.
- **Films:** a `language` for their lines, and the two education music tracks.

## 0.22.0 — 2026-11-29

- **Presets rest with a neutral face.** 40 presets carried a fixed smile, frown or determined look into everything made with them. Every preset is now neutral at rest; choose an expression with `setExpression()`, the embed's `expression` attribute or a film's beats.
- **Lessons with a student:** a lesson can have a `student` (a preset or character, and their own voice) who stands at the front beside the board. A talk step with `"by": "student"` is their line: they turn towards the class and the camera comes to them, and the teacher listens and answers. `lesson_guide`, `create_lesson` and `ara3d schema lesson` know them, and an assistant's student gets a voice that suits them and isn't the teacher's.

## 0.21.0 — 2026-11-29

- **Lessons:** `lesson_guide`, `create_lesson` and `ara3d schema lesson` know Ara Educate's new steps and fields:
  - **Quiz:** a question on the board, a countdown while the class thinks (`wait`, 2–30 seconds) and the `answer` written in green with a tick.
  - **Diagram:** an array, stack, queue, linked list or binary tree written as text, with `highlight` and `pointers`. A diagram straight after another of its kind changes the one on the board: values slide, swap, push and pop.
  - **Maths in writing:** fractions (`3/8`, `(x+1)/(x-1)`), powers (`x^2`), small numbers below (`x_1`) and roots (`√x`, `sqrt(x)`), laid out and written as on paper.
  - **Chapters:** `chapter` on a step starts a YouTube chapter there.

## 0.20.0 — 2026-11-26

- **Lessons:** `ara3d schema lesson` prints the schema of an Ara Educate lesson file (also at ara3dgen.com/schemas/educate-lesson.v1.json). The MCP server's `lesson_guide` gives assistants the lesson format and how to teach well, and `create_lesson` checks a lesson as Educate does, lists anything worth a look, saves it and returns a link that opens it in Educate.
- **Animations:** two teaching moves, writing on a board and pointing at it, bring the library to 261.

## 0.19.0 — 2026-11-26

- **Moves danced upside down:** a headspin, handstand or any move whose feet never touch the ground stood on its feet in the air, so the body sank through the floor. `ara3d pack` (and Add animations in the apps) and the library now find the floor from the lowest point of the body, the crown of the head included. Ara's own animations play exactly as before.
- **Poses:** a file with a single still frame, such as a pose downloaded from Mixamo, becomes a stance in a content pack that holds and loops. A frame that only stands in the skeleton's rest pose (a character file in a T-pose) is still left out.
- **Your own characters:** limbs aim along their own chain, so a VRoid model's skirt joints no longer cross its legs in walks and runs.
- **FBX export:** fast turns stay smooth. Rotations could flip between equivalent angles from one key to the next, and a helicopter's blades drifted up to 14 cm.
- **Old FBX files:** an FBX 6 file (2010 or earlier) says to re-export it as FBX 7 or GLB, instead of failing to read.
- **Films:** text cues take two new styles, `caption` (a headline on a dark band with an accent bar, sliding in from the nearer side, with a detail line under it) and `title` (a title card: headline, tagline and accent lines over a soft glow), and sizes up to 144. `film_guide` describes them.

## 0.18.1 — 2026-11-25

- **BVH files built lying down:** some exporters build the skeleton along Z and stand it up with the hips' rotation. `ara3d pack` (and Add animations in the apps) turned such a recording a second time, so the character lay on its back; it now plays upright, facing forward as it starts. Mixamo, CMU and other files whose skeleton stands are converted as before.

## 0.18.0 — 2026-11-25

- **Studio sets made in Blender:** `ara3d set check <file|address>` checks an Ara Studio set file as Studio does when it's imported: its details, what it costs to play against Studio's limits, and its staging map, measured from its geometry. `--json` prints them; `ara3d schema set` prints the schema of a set's details (also at ara3dgen.com/schemas/studio-set.v1.json).
- **The MCP server:** `film_guide` and `create_film` take `set_files`, set files as paths or https addresses. Their sets join the catalogue with their staging notes and maps, so an assistant plans a film in the set and `create_film` checks it against the set. Its answer says to import the file in Studio; a film whose set isn't given is checked against a plain empty room and says so.
- **Staging notes in the quickstart:** `film_guide` gives the chosen set's staging note beside its map.

## 0.17.0 — 2026-11-25

- **Your own characters in code:** `createCharacter({ model: '/models/hero.fbx' })` takes a rigged model from another tool (GLB, glTF, VRM or FBX) by its address, as a File or as bytes. It keeps its own look and gets Ara's animations, content packs, weapon, carried item and vehicle. A model given by address finds its textures beside it; a File or bytes take them in `files`. Models are converted in a second worker, `dist/assets/model-worker-*.js`, loaded only when one is used, so pages that never open a model download nothing more. `notes` says what happened on the way in (scaled, turned, textures not found).
- **The embed:** `<ara-character model="/models/hero.fbx">`.
- **The MCP server:** `create_character` takes `model`, the path of a model on your computer, with its textures in its folder.
- **Smaller, faster models:** a model's parts keep only the vertices they use (GLB parts that share one vertex list were copied whole), and FBX files' triangle corners that are alike become one vertex again. A GLB comes out the size it went in, and FBX models have about a third of the vertices, on the command line too.
- **Smaller assistant guides:** `film_guide` and `character_schema` give the animation, location, garment, sound and music lists as compact tables, and the detail sliders grouped by body part. Nothing is left out.
- **Staging maps:** vehicle sizes match the current vehicles.

## 0.16.0 — 2026-11-24

- **Your own characters:** `ara3d export --model hero.fbx` takes a rigged character made in another tool (GLB, glTF, VRM or FBX, such as a Mixamo, Ready Player Me, VRoid or Character Creator character) and bakes Ara's animations and any `--pack` into it. Its skeleton is recognised by its names and shape (Mixamo, Character Creator, Unreal, Daz, VRoid, MMD/CATS and Blender naming, hand-made rigs too), and it's stood up, turned forwards and measured in metres. Textures and Unity material colours beside it are found in its folder. Repeat `--model` for several. See [Your own characters](https://ara3dgen.com/docs/import-characters/).
- **Props on them:** `--weapon`, `--carry` and `--vehicle` fit Ara's props to a model: a weapon on a `WeaponR` socket fitted to its knuckles, a bag in its left hand, and the phone, broom, parcel, gym weights, parachute, head load and vehicles in the animations that use them.
- **Models up to 200 MB** on the command line.

## 0.15.0 — 2026-11-24

- **Content packs: your own animations.** `ara3d pack <folder>` turns animation files (FBX from Mixamo and most tools, glTF/GLB, BVH) into one `.ara-pack.json`, retargeted onto Ara's rig, fingers included. Names come from the files, groups are guessed from the names, loops are found from the motion and duplicate files are skipped. `ara3d pack check` lists a pack; `ara3d pack new` and `pack build` take a `pack.json` for setting everything yourself. See [Content packs](https://ara3dgen.com/docs/packs/).
- **Packs everywhere:** `ara3d export --pack` and `ara3d animations --pack`; the library's `packs` option and `readPack()`; the embed's `packs` attribute; and a `packs` list for the MCP tools `create_character`, `list_animations` and `create_film`. A pack's animations are named `<pack>/<animation>`, and the pack's ID picks all of them.
- **Films list their packs** and load them wherever they open, so a film link works in a browser that has never seen the pack.
- **Unique names in exports:** an animation named like another, such as a pack's "Walk" beside Ara's, carries its pack's name in GLB and FBX files.
- **Schemas** for packs (`pack.v1.json`) and for `pack.json` (`pack-source.v1.json`); `ara3d schema pack` prints the first.

## 0.14.0 — 2026-11-23

- **Faster films over MCP:** the first `film_guide` answer is a short quickstart: the format, a worked example, the sets, presets, everyday animations and music, with the chosen set's staging map when `location` is given. Most films need nothing more; the full rules are topics.
- **Routes:** a film character can have `start: { x, z }` and actions with `to: { x, z }`. Ara works out the facing, travel and duration, and the walk covers its metres at any body size.
- **Facing, off stage and expressions per action:** `face` turns a character from that action on, `hidden` keeps it off stage (not drawn, framed or staging-checked) for entrances and exits, and `expression` changes the face mid-film.
- **Characters by link:** a builder link (`https://ara3dgen.com/app/#c=…`) works as a film character.
- **Items the actions need:** phone calls and texting bring a phone, sweeping a broom, the carry clips a box, head loads the basin, parachuting the rig and the lifts their gym weights, in films and in `create_character`.
- **Link first:** `create_character` returns the builder link and writes files only when `formats` is given. `height_cm` sets the height in centimetres.
- **Clearer errors:** a wrong ID lists the allowed ones.
- **259 animations, with Fitness:** squats, lunges, high knees, push-ups, plank, sit-ups, a coach's clap and point, dumbbell curls, kettlebell swing, barbell back squat and deadlift. Carry `dumbbells`, `kettlebell`, `barbell` or `gym_weights` (all of them); each weight shows only in its lifts.
- **65 preset characters:** The Gym Instructor and The Powerlifter.
- **Pencil skirts** start as plain fabric in one colour; lace and ankara prints are still there.

## 0.13.0 — 2026-11-21

- **248 animations, with football:** shots, straight and inside-foot passes (to the left, forward and to the right), receiving, chest control, headers and jumping headers, standing and slide tackles, a defensive wall (stance and jump), goalkeeper ready, catch, punch and high and low dives, picking up, bouncing and throwing the ball (side, two-hand, low and an overhead throw-in), and the Siu celebration. These clips bring their own football prop.
- **Goalkeeper gloves:** `keeper_gloves`, padded gloves that cover the fingers.
- **MCP answers fit:** no answer is longer than 20,000 characters. Guide topics, big set maps and `character_schema` come in numbered parts.
- **MCP set maps:** `film_guide` gives any set's staging map (`topic: "location-map"` with `location`), and `create_film` runs Studio's staging check and lists anything a character or vehicle walks through.
- **MCP games:** `create_game` describes every chapter. Chapter modes come in any order, such as a mission after a runner or a race. A chapter with a different story leaves the first chapter's objective steps behind.
- **Fixed:** a briefcase or package in a night mission now has a reachable spot on every map.

## 0.12.0 — 2026-11-20

- **Fuller facial hair:** mustaches, goatees and beards are denser and even, with crisp edges, and stop just below the nostrils.
- **Mustache:** bulkier and arched, highest under the nose with the ends drooping past the corners of the mouth.
- **Goatee:** clean edges round both lips, solid sides joining the mustache to the chin, and nothing under the jaw.
- **Short and full beards:** stop a little in front of the ears.
- Dark `beardColor` values render slightly lighter, so dark facial hair looks dark brown, not black.

## 0.11.0 — 2026-11-20

- **63 preset characters:** 13 new ones: The Doctor, The Lab Scientist, The Explorer, The Chef, The Photographer, The DJ, The Basketball Player, The Footballer, The Beach Dude, The Gamer, and three teens: The Schoolboy, The Schoolgirl and The Cool Kid. See them on the [characters page](https://ara3dgen.com/characters/).
- **Numbered jerseys:** `football_shirt` and `basketball_jersey` carry a number from 0 to 99, set with `garmentStyles.<id>.number`, in plain, stripes, hoops (football), sport print or jersey knit.
- **New clothes and props:** chef jacket, chef hat, bib apron, over-ear headphones, knee-high sports socks, a uniform shirt without epaulettes (`school_shirt`), and a camera on a neck strap with its own joint.
- **Take a picture:** a new clip (`take_picture`) that lifts the camera to the eye and fires the shutter twice. 219 animations in all.
- **Fixed:** the long overcoat lies cleanly over any top, with smooth lapels and nothing showing through at the neck, shoulders or lower coat.
- **Fixed:** backpack straps run straight down the chest and curve under the arms, over the clothes at the front and back.

## 0.10.0 — 2026-11-20 (with ara3d-data 1.2.0)

- **50 preset characters:** 18 new ones: The Resort Guest, The Lifeguard, The Paramedic, The Nurse, The Flight Attendant, The Airline Pilot, The Dispatch Rider, The Road Worker, The Street Racer, The Police Officer (USA), The MMA Fighter, The Mob Boss, The Clown, The Masked Robber, The Getaway Driver, The Security Guard, The Motorcycle Cop and The Army Medic. See them all on the [characters page](https://ara3dgen.com/characters/).
- **New clothes and gear** for them: scrubs, a resort shirt, loose shorts, a singlet, a racing jacket and racer shirt, a biker vest, a fur jacket, a neck scarf, epaulettes, a hard hat and an open-face helmet.
- **Fixed:** the hi-vis vest stays on the chest over a long shirt, and the singlet keeps clean armholes when the arms rise.

## 0.9.0 — 2026-11-18

- **Handshake:** a two-person clip. Both characters play it, standing face to face 0.75 m apart, each 0.1 m to the other's right; their right hands meet, shake three times and let go. See [Two people](https://ara3dgen.com/docs/animations/) in the animations guide.
- **Laugh hard:** a new motion-captured laugh that leans back and doubles over.
- **Cheer** raises the fists to head height once every 0.8 seconds with a soft bounce, instead of fast double pumps and hops.
- **Laugh** is smoother: two bouts of rounded laughs that fade into a breath, with a slow sway.
- 218 animations in all.

## 0.8.0 — 2026-11-18

- **Films and games for AI assistants:** `ara3d mcp` gains `film_guide`, `create_film`, `game_guide` and `create_game`. An assistant writes an Ara Studio film or an Ara Play game; the tools check it as Studio and Play do, save it, and return a link that opens it. The guides come in topics, so each answer fits what assistants accept. See the [MCP guide](https://ara3dgen.com/docs/mcp/).
- **Game schema:** `ara3d schema game` prints the Ara Play game schema, also published at `ara3dgen.com/schemas/play-game.v2.json`. Game files may name it in a `$schema` field.
- **Fixed:** the hi-vis vest's reflective bands stay on the chest when an arm rises, and the vest no longer shows through them.
- **Fixed:** laughing lifts the upper lip far enough to show the upper teeth.

## 0.7.4 — 2026-11-18

- **Fixed:** the tank top, tactical vest, hi-vis vest and leather armour have clean strap edges at every detail level, and the straps stay clean when the arms rise (waving, cheering).
- **Fixed:** an open mouth no longer shows red walls at its corners. The gums split cleanly between the jaws, and the inside of the mouth is in shadow. Exported characters have a `Mouth` material for it, beside `Skin`.

## 0.7.3 — 2026-11-17 (with ara3d-data 1.1.0)

- Loads ara3d-data 1.1.0 again, now that it's on npm, so the faster loading from 0.7.0 is back: the first character usually takes 2–4 MB.

## 0.7.2 — 2026-11-17

- **Fixed:** characters build again from the default CDN. 0.7.0 and 0.7.1 ask for ara3d-data 1.1.0, which isn't available on npm yet. 0.7.2 loads ara3d-data 1.0.0, which has no web copy, so the first character downloads about 10 MB, as in 0.6.

## 0.7.1 — 2026-11-17

- **Fixed:** an expression set with `hero.setExpression()` now holds while animations play. Before, the clip's own copy of the face replaced it at the clip's first blink.
- Clips that move the face (laugh, talk, the hit reactions) add their movement on top of the expression in `hero.update(delta)`, so call it every frame after `mixer.update(delta)`. The GLB in `hero.glb` and from the command line keeps the full face animation.

## 0.7.0 — 2026-11-17 (with ara3d-data 1.1.0)

- **Faster loading:** the library downloads only the body shapes a character uses. The first character usually takes 2–4 MB instead of about 10 MB, and each different character after it adds well under 1 MB.
- Low and medium detail use textures up to 1024 pixels across. High detail keeps the full-size ones.
- ara3d-data 1.1.0 adds the web copy of the data these use (`assets/web/`). With older data, the library loads the full files instead.

## 0.6.0 — 2026-11-17

- `hero.locomotion(mixer)` blends idle, walk and run by speed, with steps that keep pace with the ground.
- `hero.lookAt(target)` turns the head and neck towards a point or an object. The embed gains `look-at="pointer"` and `look-at="camera"`.
- `hero.lipSync(source)` moves the mouth with an `<audio>` or `<video>` element, a microphone or a Web Audio node.
- Starter templates for three.js, React Three Fiber and plain HTML, each with a StackBlitz link.
- Asking for the `texting` or `phone_call` clips brings the phone, unless a carried item is chosen. This applies to the library, embed, command line and MCP server.

## 0.5.0 — 2026-11-17

- Embed: the `clips` attribute loads extra clips, `playClip()` blends between them without rebuilding, and `snapshot()` and `restart()` were added.
- Embed: a `margin` attribute for room around the character, a shade that follows a moving character, and framing based on the space the animations fill.
- Embed: while loading, it shows a wireframe of a man or a woman to match the character, styleable as `::part(figure)` and `::part(status)`.

## 0.4.0 — 2026-11-16

- `ara3d mcp`: a Model Context Protocol server, so AI assistants can list presets, animations and props and build characters to GLB, FBX, OBJ or ZIP files. See the [MCP guide](https://ara3dgen.com/docs/mcp/).

## 0.3.2 — 2026-11-16

- Embed: a loading figure and progress line, and clearer error messages.
- Data downloads that fail, stall or meet a busy server are retried up to four times.
- Pages opened straight from disk explain that they need a web server.

## 0.3.1 — 2026-11-16

- **Fixed:** at low detail, skin no longer shows through coats and jackets as the character moves.

## 0.3.0 — 2026-11-16

- The `<ara-character>` embed: one script tag and one element put a live, animated character on any web page.
- `hero.playSequence(mixer, "walk 3s, wave, cheer x2")` chains clips with blends between them. The embed's `animation` attribute takes the same lists.
- `VEHICLE_CLIPS` lists the clip that shows each vehicle in use.

## 0.2.0 — 2026-11-16 (with ara3d-data 1.0.0)

- The browser library: `createCharacter()` builds rigged, animated three.js characters in a background worker, and `createCharacterGLB()` returns the GLB bytes. Types are included.
- Accepts presets, random seeds, builder share links and character files.
- Faces: `setExpression()`, `setMouth()`, `setFace()` and blinking.
- `colors` recolours outfits, shoes, carried items and vehicles.
- `PRESET_NAMES`, `ANIMATIONS` and `PROPS` lists.
- ara3d-data 1.0.0: the character data, served by jsDelivr.

## 0.1.0 — 2026-11-15

- The `ara3d` command-line tool: `export`, `presets`, `animations`, `props`, `new` and `schema`.
  - Characters from presets, seeds or `params.json` files, in GLB, FBX and OBJ.
  - Choice of animations, root motion, per-clip files and props.
- The character data downloads once on first run and is cached for offline use.
- Published JSON schemas for character files and Studio films at `ara3dgen.com/schemas/`.
