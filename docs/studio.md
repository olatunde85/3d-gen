# Ara Studio

Studio turns Ara characters into short films with dialogue, sound and music. Open **Studio** in the character builder's bottom toolbar, or go to `/studio/`. It's an early preview: a film has up to five scenes, each up to 60 seconds long with up to five characters.

## First visit

An animated **Quick tour of Studio** opens once the first set is ready. It highlights the real controls and demonstrates selecting, dragging, keyboard movement, turning, elevation and orbiting, then covers the timeline, cameras, sound, text, Assist and export. Use **Back / Next** or **Left / Right** to move through the guide; **Skip tour** or **Escape** closes it. The illustrations leave your film and Undo history untouched. The guide adapts to small screens and respects reduced-motion settings.

Replay it from **Quick tour of Studio** in the left panel, or press **?** with the preview focused. Dismissal is remembered in this browser. A recovered text, sound or Assist dialog stays open; the first-use tour waits until you close it.

## The workspace

- **Left:** locations, the cast, their equipment and the quick tour.
- **Centre:** the film preview, the film's scenes, and the open scene's timeline.
- **Right:** the selected action, placement and camera settings.
- **More room for the picture:** **Expand** (or **F**) hides the side panels and the timeline rows. Drag the bar between the preview and the timeline to resize them; double-click it to reset. Both are remembered.

Use the top-bar **Undo** for any edit, including moves, camera changes and the title. **Space** plays or pauses.

To start afresh, click **New** in the top bar. Choose **Save & start new** to download the current project (including attached speech), or **Start new** to replace it immediately. **Cancel** keeps your film. A new project has one idle character, one wide camera shot and no text or sound; it saves on this device as usual. **Undo** brings the previous film back, including after a reload.

## Find a location

Search **75 sets**, or filter by **Studios**, **Workplaces**, **Homes**, **Leisure**, **City**, **Outdoors** and **Travel**. They include executive and open-plan offices, a boardroom, a classroom, a newsroom, bedrooms, a living room, a kitchen, beaches, pools, a hotel lobby, a roadside diner with booths and a counter, a street café with a terrace under its awning, a beach at sunset with a driftwood bar, a fire pit and a boardwalk, a distribution warehouse with racking and loading docks, a forest trail, an office tower's rooftop high over the city with a clear run and a duct to vault, a working harbour with a pier, fish market and container yard, a walled mansion, a city bank, and the five locations of Ara Play's missions: a military base, a desert compound, a freight depot, a market street and a city block.

There are also hospital and police rooms, a military base, a prison cell and yard, public and private bathrooms, a multi-storey car park, a motorway with an overpass and sign gantries, a neon-lit street, a neon alley, a brick service alley with fire escapes, a football stadium, a gym with racks, a lifting platform, cardio machines and a sled lane, fine dining, a nightclub, an elevator and a church.

The **Gym** has an open training floor with exercise mats in the middle for the Fitness animations, a mirror wall with a dumbbell rack, a squat rack, treadmills, two weight benches with real seats and a row of kettlebells. The lifts need a gym weight under **Carry**: Dumbbells, Kettlebell, Barbell, or Gym weights (all), which the Gym Instructor carries.

**Travel** has four vehicle interiors: a train carriage, a city bus, a private jet and an airliner cabin. The camera looks from the front of the vehicle towards the back, so seated passengers face it, and every seat is a real seat. Each has an open area for standing scenes: the train's vestibule, the bus's standing area by the middle door, and the jet's and airliner's entry areas by the door. The views through the windows are painted, and the vehicles stand still.

Each location has its own layout, with clear acting space, and its chairs, pews and benches are real seats. The highway and base have long driving routes; outdoor sets extend across a 360 m area with paths, landscaping and waterfronts (the rooftop ends at its parapet, with a 70 m drop beyond), and characters can be placed up to ±200 m on X/Z. The stadium has a 68 × 105 m association-football pitch without crowd or players. Doors, toilets, taps and lift controls are scenery. Assist includes the layouts and staging notes; plan movement around obstacles yourself.

Use **Check staging & location map** in the left panel for a top-down map and a review of the open scene. It checks land/water and conservative obstacle envelopes using the loaded characters’ scales and fitted vehicle bounds. Findings link to their time in the film. Save a location map and a staging report containing every action’s world start/end position and facing. Checks are advisory; they do not change the film or add collision response.

In **Assist**, choose **Location for this film** before copying the guide. Locations are grouped into seven categories, with all 75 real set thumbnails in a horizontal scrolling strip. Filter by category or search, swipe/scroll or use the arrow buttons, then click a thumbnail for a larger preview. **Use this location** selects it; closing the preview keeps your previous choice. The selected location is shown above the strip. Use Left/Right to browse focused thumbnail cards and Enter to expand. Every guide enumerates the sets’ terrain, paths and seats and includes the selected set’s full map. **Save map .json** exports that contract; **All location maps** exports all 72. Reference lanes, starts and harbour boarding anchors are checked at reference scale; custom sizes and tight dock contacts require **Check staging** after building. See [Location staging maps](studio-location-maps.md) for coordinates, centring and boarding rules.

Changing the set of a scene keeps its cast, performances, camera shots and the film's title. Studio's own sets are original, built in the browser, with no downloads. **Import a set…** under the search adds sets made in Blender: see [Your own sets](studio-sets.md).

### Time of day

**Day**, **Dusk** and **Night**, under the set picker, choose the time of day of the scene's set. Each set has its own time, shown on its card (a sunset set's is dusk), and a new scene starts at it. Another time relights the set: the sky, the sun and the fill light take that time's colours. At night outdoors the sky is dark, lit windows, signs and lamp heads glow brighter, shop windows are lit from inside, and the lamp posts nearest the cast light it in warm pools; where no lamp post stands near, lamps just out of shot light the cast. Indoors at night the room's lights stay on and the windows look out on the dark. A place built at several times, such as the bedroom, switches to the version built for that time. Imported sets keep the light they were baked with.

The time shows in the preview, in stills and in the exported film. In film JSON it's a scene's `time`: `"day"`, `"dusk"` or `"night"`; left out, the set's own.

### Weather

**Clear**, **Rain** and **Fog**, under the time of day, choose the weather on an outdoor set. Rain falls round the camera, the ground shines wet and reflects the lights above it, and the sky clouds over; fog closes the distance in. Weather works with any time of day. Indoor sets and imported sets are always clear.

Weather shows in the preview, in stills and in the exported film. In film JSON it's a scene's `weather`: `"clear"`, `"rain"` or `"fog"`; left out, clear. For the sound of rain, add the **Heavy rain** effect.

### Props in the set

**Props in the set**, under the set picker, stands a prop in the set for the whole scene. Choose one from **+ Add a prop…**: Studio places it somewhere clear of the cast and the set's furniture, towards the back of the room. Its **X** and **Z** (metres, as characters are placed) move it and **Turn°** turns it; **Remove** takes it out. Each scene of a film has its own props, up to eight.

- **Christmas tree:** a decorated fir 2.1 m tall and about 1.3 m across, with glass baubles, a satin ribbon, a gold star, warm string lights and wrapped presents on a skirt beneath it. At night its lights glow.

Props show in the preview, in stills and in the exported film, and **Check staging** treats them as obstacles. In film JSON they're a scene's `props`: `[{ "id": "tree", "kind": "christmas-tree", "x": 3.5, "z": -3.5, "yaw": 0 }]`.

## Direct the cast

- **Add characters:** **Add character**, the last card under **The cast**, opens the character picker: Ara's characters with their portraits, a search, and the groups of the [characters page](https://ara3dgen.com/characters/). Pick one to add them; the cast grows to **five**. New characters start in a free spot and the others stay where they are.
- **Swap or remove:** each character's card has a **⋯** menu. **Swap character…** opens the picker with them marked; whoever you pick takes their place and keeps their actions, position, lines and camera shots. **Remove** takes them out of the scene (so does **Delete** with them selected); Undo brings them back.
- **Your own characters:** characters imported in the builder from a model file (see [Your own characters](import-characters.md)) are listed under **Your characters** in the character picker, and the builder's **Studio** button brings the one it shows, with its props. They're opened from the browser they were imported in, so a film with one plays there. Elsewhere, such as from a film link, an Ara character stands in for it, keeping its name and props, and Studio says so. **Edit look in the builder** opens it in the builder again.
- **Select:** a film opens with nobody selected. Click a character in the picture, or their card under **The cast**. The selected character gets a blue ring and a name tag. Click the background, press **Escape** or use **Deselect** to clear it. Equipment and placement say so if you try to use them with nobody selected.
- **Move:**
  - Drag a character across the floor, or choose **Click to place** (or Shift-click the ground).
  - **Arrow keys** move the selected character 0.1 m, relative to your view. With the preview focused, hold **Ctrl** (or **Command ⌘** on Mac) with **Left/Right** to turn 5°, or **Up/Down** to raise or lower 0.05 m. **Shift** is also supported as an alternative. Selecting a character focuses the preview. Releasing the modifier completes the move even if the browser misses the arrow-key release.
  - The placement fields set the exact position, facing and height. Height goes up to 9 m, for upper floors and roofs such as the mansion's gallery (3.6 m) and roof terrace (7.2 m), or the bank's offices (4.2 m) and helipad (8.4 m).
- **Arrange the group:** **Stage the cast** on the right applies **Side by side**, **Conversation**, **Facing each other** or **Handshake** when there are exactly **two characters**; no individual selection is needed. **Handshake** stands the two within reach and ends both timelines with a handshake that starts at the same moment (the shorter timeline idles first). It is hidden for casts of three to five, which you place individually, and disabled until a second character is added. The dropdown shows a matching arrangement until you change the placement manually, and Undo or reload restores that display from the actual positions. Seated characters continue to fit the set’s seats.
- **Equipment:** under **Equipment**, give the selected character a weapon (rifle, pistol, sword or knife) or choose **Carry** for a bag or **Box / parcel**. Use Weapon: None with the parcel. Ordinary Walk, Run, backwards walk, strafes, turns, Idle, Talk and Laugh keep it in both hands automatically, at their normal speed. Pick up and the dedicated carry clips also work. Put down / drop releases it onto the ground; the actor can walk away while the box stays behind. Return to the box for a later pickup. This is preserved when seeking or reopening the project, and appears in the film.
- **Edit in the builder:** **Edit look in the builder**, in a character's **⋯** menu, opens them for editing. The builder's **Studio** button brings you back with only that character changed. Save your project first if your browser blocks session storage.

Removing a character also tidies up camera shots and captions that pointed at them. Their recordings and sound effects stay, assigned to the narrator.

## Scenes

A film can have up to **five scenes**, played in order, so a story can move from place to place: on a bus, then a street, then an office. Each scene has its own set, cast, actions, camera shots, text and sound, and its own timeline of up to 60 seconds. The title, frame shape (16:9 or 9:16) and title card belong to the whole film; the title card shows over the first scene.

The **Scenes** row under the play controls lists them with their lengths. Click a scene to open it; everything else in Studio then edits that scene.

- **+ Scene** adds a scene after the open one, in the same set, with the same cast standing where they were, each holding an idle pose, and one wide shot. Change its set and direct it from there.
- **Duplicate** copies the open scene, with all its actions, shots, text and sound.
- With two or more scenes, the open scene has a **name**, **Into this scene** (a **Cut**, or a **Fade through black** of 0.4 seconds each way), arrows to move it earlier or later, and **Delete scene**.
- **All scenes** beside the play button plays on from one scene into the next; with **Repeat**, the film starts again from scene 1. Without it, play and repeat stay within the open scene.

A character who appears in several scenes is built once, so moving between scenes is quick. Sound, music and text belong to each scene: music set in a scene plays in that scene only. Undo covers adding, removing, moving and renaming scenes.

## Actions and camera shots

The timeline has a **camera lane** and a **performance lane for each character**, all on the same clock. The **Select a shot or action** menu reaches very short items in longer films.

- **Actions:** **+ Action** opens the action picker beside the set, with **261 animations** grouped by kind, a search, a group menu, and the animations you used last under **Recent**. The one you pick goes after the selected action. To change an action's animation, double-click its block on the timeline or use **Change…** on the right. Double-clicking the **Hold** after a character's last action adds one there. Choosing a one-off animation sets the action to the animation's own length (up to 12 seconds), so it plays in full and then holds its last pose; looping actions keep their duration and repeat. **Original timing** sets any action back to its animation's own length. **Add animations…** adds [content packs](packs.md) of animations made in Mixamo, Blender or motion capture; a film lists the packs it uses, and loads them wherever it opens.
- **Walk to a spot:** select an action, choose **Walk to a spot…**, then click the floor. A walk goes in after the action, following a route round the set's furniture and walls, with the body turning into each bend. A seated character stands up first and steps out in front of the seat. Clicking inside furniture stops the walk at the nearest place to stand. The route shows as a dashed line on the floor, faint where furniture hides it. On a route walk, **Change where it goes…** plans it again; its duration sets the pace, and the earlier actions stay where they were.
- **Drive to a spot:** select the driver's boarding or driving action of a car, SUV, pickup, tank, motorbike, bicycle or horse, choose **Drive to a spot…**, then click where it should go. The vehicle pulls away the way it faces, keeps to the roads where the set has them, on the right-hand side, and goes round walls, furniture and parked props. It takes bends as curves, slowing for the tight ones, keeps its whole body clear of posts and kerbside things, goes through narrow gates down the middle, and brakes to a stop at the spot, or just short of it where the vehicle wouldn't fit. A spot behind it means a U-turn where the turning circle fits; on a narrow street the turn can brush what's at the roadside, and **Check staging** shows where. Long drives become several actions. **Change where it goes…** on one of them plans the whole drive again.
- **Move through the set:** walking, running and strafing clips can travel. Without a route they go straight in the direction the character faces. **Check staging** finds land/water and conservative static-obstacle conflicts.
- **Sitting:** seated clips use the set's own furniture. Studio moves the character onto the nearest free chair, sofa, armchair, bench, stool or log, facing the way it faces, at the right height. Drag a seated character towards another seat to switch. Sets with nowhere to sit, such as studios, beaches and streets, say so.
- **Vehicles:** choosing a riding or driving action brings its vehicle. See [Vehicles](#vehicles).
- **Custom cast:** in the builder, **Save character** downloads a small `.ara-character.json` with all editable settings; **Open character** reopens it. In Studio, **Open character settings…** at the foot of the character picker adds that file as another cast member, preserving the existing characters and film. Custom characters count toward the five-character limit, can be edited with **Edit look in the builder**, survive reload, and can be removed with Undo.

- **Camera shots:** full-body, medium or close framing, on the **whole cast** or **one character**.
- **Limits:** up to **16 actions per character**, **12 camera shots** and **60 seconds** per scene. Each item lasts 0.1–12 seconds.

Drag a timeline clip to rearrange it. Actions and camera shots reorder within their own track: the others close up around the dragged clip, and the film keeps its length. Text, speech, sound effects and music move in time with their length and source trims unchanged, within the 60-second limit. **Alt + Left/Right** on a selected clip does the same from the keyboard: one place for actions and shots, one frame (Shift: 0.1 seconds) for the others. A click without a drag selects the clip. On touch screens, drag a clip sideways to move it.

Drag either edge of a timeline clip to adjust its timing. The right edge of an action or shot changes its duration and shifts later clips; its left edge adjusts the boundary with the previous clip, keeping the selected clip’s end fixed. The first action/shot starts at zero. Text, speech, sound effects and music have independent start/end handles. Timing respects the film limits and shared-vehicle boarding constraints. **Escape** cancels; **Undo** reverses a completed drag in one step. Handles also accept Left/Right (one frame), or Shift + Left/Right (0.1 seconds). Audio edges change the playback window; source trimming remains a separate control.

## Move the camera

Each camera shot can have its own angle. Select its camera block and enable **Custom camera for this shot**, then set **Angle**, **Elevation**, **Distance** and **Movement**. Orbiting or zooming the preview edits the active custom shot. Disable the option to inherit **Film camera defaults** again. Shots without overrides use the film’s camera settings. The same cuts appear in playback, PNGs and MP4 exports.

- **Orbit:** drag the background. Alt-drag or right-drag also works over a character.
- **Zoom:** scroll, or pinch on a touch screen. With the picture focused, **+** and **−** zoom and **Home** resets.
- **Rotate with the keyboard:** the arrow keys, when no character is selected.
- **Camera movement:** locked, slow push-in or gentle orbit, on top of your chosen angle.

The angle is saved with the film, so the preview, saved frames and the exported video match. Walls cut away when you look in from outside. Choose **landscape (16:9)** or **portrait (9:16)**, and edit the film's name in the top bar; **Show title in the film** adds it as a caption. Selection rings and name tags never appear in saved images or videos.

## Subtitles, text and comic bubbles

Choose **Text & subtitles** above the timeline, then add a **Subtitle**, **Text** or **Bubble**.

- **Styles:** subtitle plates, outlined text, caption bands, title cards, speech bubbles, thought bubbles and comic bursts.
- **Caption bands and title cards** are for trailers and promos. A caption band is a heavy headline on a dark band with an accent bar; it sits against the nearer side of the frame and slides in from it, and a second line becomes a smaller detail line. A title card is a large headline with an accent rule, a tagline on the second line and small lines in the accent colour after that, over a soft dark glow; its lines rise in one after another. Both ease out at the end, and **Accent** sets their colour.
- **Placement:** **Fixed in the frame**, or **Follow** a character so the text moves with their head.
- **Timing:** set the start, duration, size and colours. Up to **64 cues** can overlap.
- **SRT:** **Import SRT** adds timed subtitles, and **Save SRT** exports them. SRT keeps text and timing only; styles are saved in the project.

Text is visual only: it doesn't create speech or lip-sync.

## Speech

Choose **Sound** above the timeline. It has three tabs: **Dialogue**, **Music** and **Sound effects**.

To voice a single line outside a film, [Text to speech](https://ara3dgen.com/tools/text-to-speech/) speaks it with the same voices and languages and downloads an MP3 or WAV.

**Voices** at the top of Dialogue lists each speaker (the narrator and every character) with the voice they use for all their lines. Change a speaker's voice and their typed lines are marked to be voiced again; recordings and uploaded audio stay as they are. **▶** plays a sample of the voice. **More voices** connects Gemini or ElevenLabs voices with your own key (see [Your own AI and voices](keys.md)).

**Script** lists the lines in time order, with who speaks, what they say and whether each has a voice. Up to **24 lines** can overlap. Click a line to open it:

- **Speaker**, **Starts at** and **What they say**.
- **How it's said** (Gemini and ElevenLabs voices): pick a preset such as **Whispered**, **Excited** or **Out of breath**, or describe it in your own words.
- **▶ Play line**, **Voice this line** (or **Voice again**), **Use a recording…** to replace the audio with a file, and **Delete line**.
- **Timing, effect and mix:** the line's name, voice effect (**Natural**, **Robotic**, **Dramatic**, **Radio**, **Telephone** or **Echo**), length, trim start, speed, volume and pan, and **Fit length to the audio**.

There are three ways to add a line, all starting at the playhead:

1. **+ Line:** type what someone says. **Voice all lines** at the foot of the tab voices every line that needs it, and says what that involves first. Ara's ten voices (F1 to F5 and M1 to M5) are free and run on your device; the first time downloads a speech model of about 195 MB, and your dialogue isn't sent anywhere. Numbers and maths are read as words. Start a line with `<laugh>` for a laugh (voices F2, F5 and M3) or `<breath>` for a breath (M2 and M5); other voices leave it out. Gemini and ElevenLabs voices use your key.
2. **Record:** allow the microphone, record and stop. Recording needs HTTPS or localhost.
3. **Upload:** a WAV, MP3, M4A, Ogg or WebM file, up to 60 seconds and 24 MB.

A voiced line is fitted to the length of its audio. Dialogue still waiting for a voice shows **Add speech audio** under the preview and in the export dialog.

**Lip sync:** a character's mouth follows their own lines, whatever they're doing: talking, walking, writing on a board. Each voiced line is read once, from its audio and its words: the jaw opens with the voice and rests in its pauses, the lips round for "oo" and spread for "ee", and they close for p, b and m and touch the teeth for f and v. A line not voiced yet follows its words over its length meanwhile. Recordings and uploaded audio work the same way. Where one character's lines overlap, the later one moves the mouth. Characters with no lines keep their animation's mouth: **Talk** babbles, for background chatter.

**Make a sound** (Sound effects tab) and **Compose music** (Music tab) use your own ElevenLabs key ([Your own AI and voices](keys.md)). Describe a sound, choose a length (or **Auto**) and whether it loops, press **Make sound**, listen, then **Add at playhead**. Describe the music and press **Compose**: it is made at the film's length, instrumental unless you untick **Instrumental only**, and **Use as background music** puts it in the film. Made sounds and composed music are saved in this browser and go into exports and **Save film with its audio**. With ElevenLabs connected, Assist and Ask Ara can also describe sounds and music in a film, and they are made before it is built. Each one uses some of your ElevenLabs allowance; some plans don't include music, and your plan decides how you may use what it makes.

**Music** holds the background track, its volume and fades, **Lower the music while someone speaks**, an optional part-of-the-film window, **Mute all film sound**, **Save soundtrack (.wav)** and **Save film with its audio (.zip)**.

## Assist

**Assist** in the top bar turns a description into an editable film. With your own AI key connected, it writes the film in Studio (see [Your own AI and voices](keys.md#writing-in-assist)); without one, it works with any AI assistant you like, such as ChatGPT, Claude or Gemini, and Studio sends nothing on its own. **Ask Ara**, in the bottom-right corner, does the same in a chat and builds the result straight away, with Undo.

1. **Describe your film,** or pick one of the **Ideas**. Tick **Start from my current film** to revise what you have.
2. **Write the film** with your connected AI, or **Get the film JSON:** **Copy guide** (or **Save as .txt**) and give it to your assistant. The guide holds your description and everything the assistant needs: the locations, character controls, animations, equipment, text, speech, sound effects, music, the JSON format, an example and Studio's limits.
3. **Review and build:** **Paste reply**, paste into the box, or **Open file**. You can paste the whole reply; Studio finds the JSON inside it. A summary card lists the location, cast, length, shots, actions, text, sound and music. If something's wrong, it says what and offers **Copy fix request** to send back. **Copy guide**, **Save as .txt** and **Build film** stay at the foot of the panel. **Build film** shows each character as it is built, then replaces the open scene (in a one-scene film, the whole film); Undo brings the old one back. To write a film of several scenes, open each scene in turn and describe it, or use the [AI assistant tools](mcp.md), which write whole films.

- **Voices are prepared for you:** typed dialogue in a valid reply is voiced while you review, with progress, **Stop generation** and retry. With Gemini or ElevenLabs connected, the guide lists their voices, so the AI can cast each character and direct their lines; **Voice new dialogue automatically** in Keys turns this off for provider voices.
- **Try an example:** choose a film to load. Nine are the scenes of the Ara 3D Studio reel on the home page: a tank and a helicopter at the military base, a jet takeoff, a skydive and parachute landing, a shootout from cover, a highway race, a street café, an alley fight, a rooftop chase and a sunset beach. Each comes with its sound effects, caption and music. Two are tours of the largest sets, cutting between five characters spread through them: the mansion (the drive, the grand hall and its double stair, the indoor pool, the pool garden, the roof terrace) and the bank (the plaza and its cash machines, the banking hall, the vault, the boardroom upstairs, the secure yard). The last, *Agents of Mild Competence: The Warehouse*, is a 30-second, five-character spy comedy with its original dialogue, a shootout with blood and a cover wall; no speech download is needed.
- **Characters out of the furniture:** a character the film places inside furniture, a banister, a staircase or a wall is moved the shortest way out, to where it can stand. Seated actions keep their seats, and riding, ladder and cover actions stay where the film puts them.
- **Shortcuts:** Ctrl/Cmd+Enter in the description writes the film (or copies the guide without a key); in the JSON box it builds. Drafts survive reloads.

The guide is built from Studio's own catalogues, so new sets, presets, animations and equipment appear in it automatically.

### Characters in film JSON

The assistant can design each character with the same controls as the [character builder](characters.md#character-llm-assist). Use `params` on its own, or with a `preset` to start from:

```json
{
  "id": "explorer",
  "preset": "The Adventurer",
  "params": {
    "name": "Maya",
    "ageYears": 34,
    "hair": "cornrows",
    "carry": "backpack",
    "garmentStyles": {
      "tank_top": { "pattern": "solid", "color": "#436b67" },
      "cargo_shorts": { "pattern": "khaki", "color": "#9c875f" }
    }
  },
  "detail": "medium",
  "x": 0, "y": 0, "z": 0, "yaw": 0,
  "beats": [{ "clip": "wave", "duration": 3, "move": false }]
}
```

- **Or embed a builder character:** put a whole character-builder reply (`"kind": "ara-character"`), a `.params.json` or a builder share link (`https://ara3dgen.com/app/#c=…`) in the actor's `character` field. Don't combine `preset` with `character`.
- **What's kept:** anything left out keeps the preset's value, or the default. Arrays and maps you supply replace the inherited ones. The actor's own `detail`, `weapon` and `carry` win over the character's.

### Routes, entrances and expressions in film JSON

Instead of `x` and `z`, a character can have a `start` point, where its first action begins. An action can then walk or run to a point:

```json
{
  "id": "mum", "preset": "Businesswoman", "detail": "medium", "start": { "x": 0, "z": 5 },
  "beats": [
    { "clip": "idle", "duration": 7, "move": false, "hidden": true },
    { "clip": "walk", "to": { "x": 0, "z": 1.5 }, "move": true, "expression": "happy" },
    { "clip": "look_around", "duration": 3, "move": false, "expression": "afraid" },
    { "clip": "phone_call", "duration": 4, "move": false, "face": 0 }
  ]
}
```

- **`to`:** walks or runs to the point: straight when nothing is in the way, otherwise round the set's furniture, ending exactly at the point (so a walk up to a chair can end in a sit). Studio works out the facing, the travel and the duration. The walk covers the same distance whatever the character's size; a smaller character takes more steps.
- **`to` on a drive:** after boarding, a driver's land-vehicle action (`drive_car`, `drive_suv`, `ride_motorcycle` and the like) with `to` drives there, as **Drive to a spot** does: along the right-hand side of the set's roads, round anything in the way, turning round when the point is behind. Several in a row keep moving through each point. From a character's first vehicle action on, Studio plans each `to` from where the character really is, so a walk or run with `to` after getting out starts at the door. Give a driver a `start` rather than `x` and `z`. A planned drive's length isn't known in advance, so give a drive with passengers a `duration` instead.
- **`path`:** the route a `to` around furniture or on a drive becomes, as `[x, z]` points in metres from where the action starts, along the set's axes. The character follows it over the action's duration, facing along it. A driver's land-vehicle action (`drive_car`, `drive_suv`, `ride_motorcycle` and the like) can follow a path too: the vehicle pulls away from a stop, slows for bends and stops at its end, unless the actions either side keep it moving.
- **`face`:** the direction the character faces from that action on, in degrees: 0 faces the front of the set, 90 faces +x and 180 faces the back. Later actions keep it, and walking goes that way.
- **`hidden`:** the character is off stage for that action. It isn't drawn or framed, and the staging check skips it. Use it before an entrance and after an exit through an open side of the set.
- **Items the actions need:** a character doing a phone call or texting gets a phone, sweeping brings a broom, the carry clips a box, the head-load clips the basin, the parachute clips the rig and the lifts their gym weights. A character carries one item, so a film that sets a different `carry` for such a character, or gives one character actions needing two different items, is rejected with the fix. In the editor, choosing such an action gives a character who carries nothing that item.
- **`expression`:** neutral, happy, laughing, angry, sad, crying, surprised, afraid or determined. It lasts until another action sets one; the face eases from one expression to the next.

A sound effect cue goes in the film's `audio` object:

```json
{"effects":[{"id":"landing","sound":"body-fall-thump","start":2.4,"volume":0.8}]}
```

The normal **Open** button accepts the same JSON. Anything invalid (unknown presets or fields, bad camera targets, out-of-range timings) is rejected before any character is built.

## Vehicles

Choosing a riding or driving action brings its vehicle, fitted to that character. The action’s **Show vehicle** checkbox controls visibility, and **Vehicle appearance** in Equipment edits colours, finish and styling. **Model** swaps in another vehicle that rides the same way, such as a danfo, van or bus for the SUV, a keke, quad bike or scooter for the motorcycle, a box truck for the pickup, or a go-kart, saloon or muscle car for the sports car. **Design** paints race car (with **Race number**), police, taxi or striped versions where the model supports them.

Enable **Move through the set** on the operator’s action and adjust **Travel speed (m/s)**: for example motorcycle 5.4 m/s, car/SUV 4.8 m/s, motorboat 4.2 m/s, helicopter 12 m/s and jet 18 m/s. The rider and vehicle travel together and the animation keeps its timing. Shared passengers follow automatically. Vehicles don’t stop at walls, furniture or other characters, so stage a clear route.

**Drive to a spot** (see [Actions and camera shots](#actions-and-camera-shots)) plans a route for the vehicle, and the front wheels steer through its bends.

Cars work their own lamps while someone drives them. At dusk and night the headlamps shine and light the road ahead. The brake lamps glow as the car slows and while it stands, the indicators flash from a couple of seconds before a turn, and the reversing lamps light when it backs up. A parked car, or one being boarded or left, has its lamps off.

### Entering and leaving vehicles

Choose **Board…**, the riding/driving action, then **Alight from…**. All fourteen vehicles have entry/exit actions, with driver and passenger roles for the convertible, sports car, SUV and pickup. Give each entry/exit its full length (1.6–2.2 seconds; jet 2.8 s, tank 4.2 s) with **Move through the set** off; they contain their own footwork. Car doors, the jet canopy, the tank hatch and the motorboat’s gate open and close with the action.

A vehicle waits at its first entry from the start of the film and stays parked after exit, even when its actor moves on to another vehicle. For **Ride motorcycle → Alight → Run → Board motorboat → Drive boat**, the boat waits at the end of the run and the motorcycle stays behind. Reusing a vehicle identity returns to that vehicle; different identities create separate vehicles of the same model.

### Share a vehicle

1. Give the operator a matching boarding/riding/alighting sequence.
2. Select another character’s matching vehicle action. In **Vehicle**, choose **Share · [operator]** and select a **Seat**. The link applies to the whole entry/ride/exit sequence.
3. Add waiting or walking beats to time the entry. Passengers follow the vehicle’s position, heading and movement automatically.
4. Keep the operator stationary while anyone boards or alights, and stagger use of a single entry such as the motorboat gate, motorcycle, canoe or rowing boat. Cars use separate front doors; the SUV and helicopter also have rear doors. Occupied seats and boarding a moving vehicle are rejected with an explanation.

| Vehicle | Occupants |
| --- | --- |
| Convertible / sports car / pickup | Driver + front passenger |
| SUV | Driver + front passenger + two rear passengers |
| Helicopter | Pilot + front passenger + two rear passengers |
| Motorboat | Helm operator + two aft passengers |
| Motorcycle / canoe / rowing boat | Rider/operator + one passenger |
| Bicycle / horse / kayak / tank / jet | One rider |

Passengers use a seated or pillion performance fitted to their own body. Exit leaves them on the ground while the vehicle can drive off.

Assist uses per-beat `vehicleId` and `vehicleSeat`. For example, the operator’s `{"clip":"drive_boat","duration":5,"move":true,"vehicleId":"launch","vehicleSeat":"operator"}` is shared by a passenger with the same `vehicleId`, `vehicleSeat:"passenger-left"` and `move:false`. Keep those fields on entry and exit too. The other aft seat is `passenger-right`; car and helicopter seats are `front-passenger`, `rear-left` and `rear-right` where supported. The operator’s character supplies the vehicle’s colours and fit.

### Armed riding

Choose a weapon in Equipment, then a riding/driving action. In that action’s inspector, **Weapon action** chooses Wield, Aim / present, Fire (pistol/rifle) or Hide weapon; Match animation wields while riding and hides during boarding/alighting. **Aim left / right (°)** sets the heading relative to the character: 0 forward, positive left, negative right. **Aim up / down (°)** adds elevation, from −45° to 60°. Both are saved per action and also work on pistol/rifle performances on foot. Canoe, kayak and rowing strokes pause while armed.

The same actor can board with free hands, ride armed and get off again:

```json
[
  {"clip":"board_motorcycle","duration":1.7,"move":false},
  {"clip":"ride_motorcycle","duration":3,"move":true,"weaponPose":"fire","weaponYaw":-60},
  {"clip":"alight_motorcycle","duration":1.7,"move":false}
]
```

Fire is a recoil performance; add gunshot sound effects at the right times yourself.

### Helicopter

Choose **Board helicopter → Pilot helicopter (fly / hover) → Alight from helicopter**. On the pilot action, **Move through the set** gives forward travel and **Flight height** sets 0–30 metres above the actor’s elevation. Leave it empty for 3 m while moving or 0 m while stationary; a positive height with movement off hovers. Consecutive pilot actions on the same helicopter take off once and land once, easing between heights. Land before alighting.

Passengers inherit travel and altitude, so set height only on the pilot. A grounded, stationary pilot action (`move:false, flightHeight:0`) can wait while passengers board. The rotors stop while boarding, waiting on the ground and parked. Leave about 4 m around the cabin for the main rotor and 6 m behind it for the tail.

### Pickup, tank and jet

The pickup has a front passenger seat and an open load bed. The tank and jet carry one operator.

- **Tank:** the driver climbs onto the hull and sits enclosed under the roof hatch. **Fire tank machine gun** stands them in the open hatch behind the shielded roof gun, firing in bursts; the tank can keep moving. Switching between driving and the gun eases the driver up or down.
- **Jet:** boarded from the pilot’s right, where the canopy opens. For a runway flight use **Board → Taxi jet on runway → Take off jet → Pilot jet → Land jet → Alight**. Taxi travels at 8 m/s on the ground. Take-off and landing (6 s each) always travel forward, about 80–85 m at 18 m/s. Take-off climbs to its Flight height (default: the following flight’s height, else 8 m); landing starts from the previous flight’s height and touches down at 3.6 seconds. In the air the jet pitches with its climb, banks gently, folds its gear and shows exhaust glow. Use a long, wide, clear runway.

### Stunt rolls and crashes

`tumble_MODEL` actions roll the vehicle and rider together through a full 360° over three seconds and return upright. Use movement off and a wide clear area. Aircraft rolls take a Flight height (default 3 m); place a roll between flights at the same height to stay airborne.

**Crash and roll out** (each road vehicle) has the driver dive clear while the vehicle rolls over; following on-foot actions start where the driver stood up. **Crash and fall down** throws the driver clear onto their back; follow it with **Get up (from back)** or leave them lying. The wreck stays upside down where it came to rest.

## Aerial, swimming and stunts on foot

### Parachuting

Choose **Parachute / skydiving rig** under Carry, then use the **Aerial** category:

1. **Skydive** — free-fall pose.
2. **Activate parachute (deploy)** — the full 2.4 seconds to pull the handle, inflate the canopy and take the risers.
3. **Use parachute (glide)** — repeats with the canopy open; optional forward movement is 2 m/s.
4. **Land parachute** — the full three seconds for touchdown, impact and upright recovery.

The inspector’s **Start height** is the height above the actor’s elevation. Each aerial action descends toward the next one’s start height; the defaults are 20, 12, 8 and 2 metres. Landing reaches the ground at touchdown. Keep actor elevation 0 for a ground landing. Check the landing surface and the whole canopy path.

To jump from an aircraft, use **Bail out of jet with parachute** or **Jump from helicopter with parachute** (pilot or passenger) during a flight about 20–30 m up, then Skydive → Activate parachute → glide → land. Free fall starts just below the aircraft where the occupant left it, later aerial heights shrink to fit, and the empty aircraft flies on out of the shot. The jet bail-out travels with the jet.

Try the [parachute descent example](examples/parachute-descent.ara-studio.json) with Assist → Open JSON.

### Grenade

Choose **Grenade (prop)** under Weapon for **Throw grenade** (2.2 seconds). The grenade leaves the hand at 0.82 seconds, follows an arc and lands on the ground with a metal clink, then explodes where it comes to rest 2.2 seconds after the throw begins: a flash, sparks, a ring of dust and rising smoke, with a blast in the film's sound (in playback and in the exported movie; **Mute** silences it). The blast is for show: nobody is hurt, so add a reaction action for anyone caught in it. A later throw uses a fresh grenade.

### Swimming

Place swimmers inside a set’s water (beach, pools, spa, lake, harbour, campsite); Studio water hides the body below the surface. Start **Dive into water** at the edge facing the water, and **Climb out of water** within half a metre of the bank, facing it, with movement on for both. **Check staging** flags strokes that leave the water.

### Climbing

Climbing actions bring a prop: a ladder for **Climb ladder up / down**, an obstacle for **Vault over obstacle**, and a wall with a ledge for **Ledge hang** and **Climb up ledge**. It is placed where each climb starts and stays in the set for the whole film, so later actions continue from the top of a ledge or ladder. Consecutive ladder actions share one ladder, and a hang shares its wall with the climb up. Untick **Show ladder** (or obstacle, or ledge wall) on a climbing action to hide the prop for that climb; the motion stays the same. Climbs always travel. Start each climb clear of the set's own walls and furniture, facing the way it should go: the vault needs about 3 m ahead.

Football actions (the shot, the passes, the slide tackle, the goalkeeper catch and dives, and picking up, bouncing and throwing the ball) bring their own football. It sits at the foot, in the hands or arrives at the keeper's hands as each action starts, and flies off on the kick or throw. Untick **Show football** to hide it.

### Combat and cover

**Fighting stance**, **Punch combo**, **Front kick**, **Roundhouse kick** and **Block** chain through the stance; **Sword combo** and **Sword thrust** chain through Sword idle with a sword equipped. Strikes don't make contact on their own: time a hit reaction or a block on the other character to match, and stand them about a metre apart.

With a rifle equipped, **Take cover** steps forward and crouches behind a 1.1 m cover wall that Studio places ahead of it and keeps in the set. Follow it with **Cover idle** and **Cover fire**, which use the same wall. Untick **Show cover wall** to use the set's own cover instead. **Rifle hit from front / back** and **Rifle death (fall forward / backward)** keep hold of the rifle; the deaths lay it beside the body and are followed by the matching Get up.

### Gunshots

**Shot in the head**, **chest**, **back**, **stomach**, **leg** and **arm** are reactions to a bullet that lands 0.05 s in. Pistol fire and Rifle fire fire 0.04 s in, so start the reaction with the shot; Cover fire fires at 0.75, 1.05 and 1.35 s. Face the shooter at the victim, and shoot Shot in the back from behind. Blood sprays from the wound, lands on the floor and, after the deaths, pools under the body. It stays in the set for the rest of the film, even if the character gets up and moves on. Untick **Show blood** on the action to play it without blood. The deaths end where Death (fall backward / forward) end, so Get up follows. The **Bullet hit** and **Bullet hit and fall** sound effects go with them.

### Rolls and dodges

**Forward roll** and **Side dodge left/right** travel when movement is on.

## Save and export

- **Automatic:** Studio saves on this device as you work. A reload brings back the film, the view, your selection, the playhead, open editors, Assist drafts and your Undo history.
- **Save project:** downloads an editable `.ara-studio.json`. Films with recorded or generated voices save as a `.ara-studio.zip` bundle with the audio included (up to 128 MB). **Open** loads either one, on any device.
- **Save frame:** the current picture as a PNG.
- **Film links:** a link can open Studio with a film loaded, as a builder share link does with a character. `https://ara3dgen.com/studio/#film=…` carries the film in the link, packed the way share links are; `https://ara3dgen.com/studio/#src=https://…/film.json` opens a film file hosted elsewhere, on a host that lets other sites read it, such as GitHub's raw files or a gist. The film after `#` stays in the browser, and it goes through the same checks as a file opened from disk; Undo returns to the film you had. The [AI assistant tools](mcp.md) return these links.
- **Set links:** `https://ara3dgen.com/studio/#set=church` opens Studio in a set, using the set's id. Without a film on the device it starts a new film there; with one, it adds a scene in that set after the open scene. Every set on the [Sets page](https://ara3dgen.com/sets/) has its own page with this link as Open in Studio.
- **Export film:** a 30 fps MP4 at 720p or 1080p, with sound, playing every scene in order. **Save soundtrack WAV** exports the open scene's audio on its own.

Recordings and generated voices are stored in your browser, which can clear them; save a project bundle to keep them safe. Projects point to Ara's built-in characters, sets and sounds rather than copying them, so keep the same Ara version to reopen them exactly.

**Video export** needs HTTPS or localhost, and a browser that can encode MP4 video (current Chrome, Edge or Safari). If sound can't be encoded, save the WAV separately or use another browser. Rendering can take longer than playback; keep the tab open. Five detailed characters in a long film need more memory and time.

## What Studio doesn't do yet

- Lip-sync for dialogue
- Characters touching or holding each other, or handing over props
- Characters stepping round each other
- Vehicles finding their way round obstacles
- Importing your own models

Each character's performance is directed on its own, on a shared clock.

## Assets and licences

- **Sets:** original geometry and textures in the source code.
- **Music and sound effects:** supplied for Ara. Credits ship in `media/music/CREDITS.txt` and `media/effects/CREDITS.txt`. The recordings keep their own rights and aren't covered by the MIT code licence.
- **Speech:** the Supertonic 3 model and voices are **OpenRAIL-M**, including its use restrictions, and are downloaded only when you generate speech. Ara serves its own copy, with its weights stored at half precision. ONNX Runtime Web is MIT. Notices ship in `third-party/speech/` and are linked from the sound editor.
- **Video:** [Mediabunny](https://mediabunny.dev/) (MPL 2.0) encodes the MP4. Every build includes its licence and source in `third-party/mediabunny/`, linked from the export dialog.

Character assets and motion capture keep their usual terms. Hosting, the speech model and the Studio tests are covered in [Self-hosting](self-hosting.md#studio).
