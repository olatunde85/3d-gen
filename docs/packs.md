# Content packs

A content pack adds animations made anywhere, such as Mixamo, Blender, another 3D tool or a motion capture session, to the builder, Ara Studio, Ara Play, the [library](library.md), the [embed](embed.md), the [command line](cli.md) and the [MCP server](mcp.md). Ara retargets each animation onto its own rig, so it plays on every character like the built-in clips: in the viewer, in films and in GLB and FBX exports.

A pack can also add garments made or simulated in Blender or another tool on Ara's body: whole outfits, separate tops, bottoms, outer layers and dresses, shoes, and accessories (hats, glasses, earrings, watches and bracelets, belts and bags). Ara fits each one to every body it builds, as it fits its own clothes, so they work in the builder, in films and in exports (see [Make garments](#make-garments)).

A pack can include [head styles](head-packs.md) with separate meshes for each supported body type. In the builder, open **Detailed → Body → Head style → Import head style…**. In Studio, select an Ara character under **The Cast** and choose **Import head style…**. Both open the same Packs window used for animations. Drop in a pack, close the window and choose its style. With no styles installed, **Try an example head style** loads the [example pack](../examples/head-packs/README.md).

To play Ara's animations on a character made elsewhere instead, see [Your own characters](import-characters.md).

A pack is one `.ara-pack.json` file holding data only, never code. Every app checks a pack before using it, so opening anyone's pack is safe.

Everything a pack adds is named `<pack>/<item>`, such as `salsa/basic` or `street/tee_and_jeans`. Pack names never clash with Ara's own clips and outfits or with other packs, and a film or game that uses a pack's animations or outfits lists the pack, so it can load the pack wherever it opens.

## Import animations

**In the builder, Studio or Play:** open **Add animations…** and drop animation files, or a whole folder of them, into the Packs window, or choose them with **Choose files…**. They are converted in the browser in a few seconds and appear straight away. A dropped folder becomes a pack named after it; other files go into the pack chosen under **Into** (a new one is called "My animations").

**On the command line:** one command turns a folder (or a list of files) into a pack:

```sh
npx ara3d pack salsa
```

This writes `salsa.ara-pack.json` next to the folder and lists each animation with its group and whether it loops. `--name` names the pack and `--out` chooses where it goes. Add the file in the Packs window (drop it in like an animation), give it to the library, or pass it to `ara3d export --pack`.

To go straight from animation files to a character file, [Retarget animations](https://ara3dgen.com/tools/retarget-animations/) does it in the browser: drop the animations and your rigged character (or pick one of Ara's), watch them play, and download GLB or FBX. On the command line, `ara3d retarget` does both steps: `npx ara3d retarget salsa --model hero.fbx --formats fbx` puts the animations on your own rigged character (or, with `--preset`, an Ara character) and writes the model. See [the command line](cli.md).

Either way there's nothing to fill in:

- **Names** come from the files: `goalkeeper body block (2).fbx` becomes "Goalkeeper body block 2". Mixamo names every animation "mixamo.com", so the file's name is used instead.
- **Groups** are guessed from the names: jogs and strafes go to Locomotion, kicks, headers and goalkeeping to Sports, punches to Combat, dances to Emotes, idles to Idle & stance. Anything else goes to Actions.
- **Loops** are found from the motion: a walk, jog, idle or dance that ends in the pose it starts with repeats; one-off moves such as a catch or a kick play once and hold their last pose.
- **Poses:** a file with a single still frame, such as a pose downloaded from Mixamo, becomes a stance that holds for as long as you play it.
- **Copies** are skipped: a file identical to another (Mixamo's `walk (2).fbx` downloaded twice) is imported once. Files that only stand in their rest pose, such as a character in a T-pose, are left out, and the Packs window and the command say why.
- **Clashes** are told apart: a pack named like one of Ara's groups or another pack is listed as, for example, "Sports (import)", and an animation named like another shows its pack's name, such as "Idle (Soccer)".

In the Packs window, **Edit** on an imported pack renames it, renames and regroups its animations, and removes any. **Download** saves the pack file, to host it or share it.

### Set everything yourself

For a pack to share, or a skeleton Ara doesn't recognise, list the animations in a `pack.json` and build from it:

```sh
npx ara3d pack new salsa      # writes salsa/pack.json, filled in as above
npx ara3d pack build salsa    # or: npx ara3d pack salsa (a folder with a pack.json is built from it)
```

`npx ara3d pack check salsa.ara-pack.json` lists what a pack holds.

### Where animations come from

- **Mixamo:** download each animation as **FBX Binary**, with or without the skin. Ara reads Mixamo's skeleton by its bone names, fingers included. Tick **In Place** for clips that should stay on the spot; otherwise Ara keeps the forward travel as root motion, like its own walks and runs.
- **Blender and other tools:** export glTF or GLB (or FBX) with the armature. Ara finds the bones by their names and the skeleton's shape: Mixamo's and Ara's names, Character Creator, Unreal's mannequin, Daz, VRoid and Blender's, with any prefix. For a skeleton it can't work out, add a `bones` map to the animation in `pack.json`.
- **Motion capture:** BVH files. The CMU skeleton is recognised, and Ara applies the same corrections as its own CMU clips.

The skeleton can face any way and lie along any axis: Ara turns it upright and forwards from its rest pose before converting.

### pack.json

| Field | Meaning |
|---|---|
| `id` | The pack's ID: 2 to 40 lower-case letters, digits and hyphens, such as `salsa-moves` |
| `name` | The name shown in the apps, such as `Salsa moves` |
| `author`, `license`, `homepage`, `description` | Shown under the pack in the Packs window. `license` is an SPDX ID such as `CC-BY-4.0`, or a short licence name |
| `animations` | The animations, below |

Each animation:

| Field | Meaning |
|---|---|
| `file` | The file, next to `pack.json` |
| `clip` | Which animation in the file, by name, when it holds several (the default is the first) |
| `id` | Its ID in the pack: lower-case letters, digits and underscores (the default comes from the file name) |
| `name` | The name shown in the apps |
| `category` | The group it joins: `Idle & stance`, `Locomotion`, `Turns`, `Actions`, `Emotes`, `Reactions`, `Sitting & lying`, `Interaction`, `Everyday`, `Combat`, `Sports` or `Fitness` |
| `loop` | Whether it repeats. Without it, Ara checks whether the last pose matches the first |
| `start`, `end` | Seconds into the recording to start and end |
| `fps` | Frames a second to keep, 24 to 60 (the default is the file's own rate) |
| `hands` | `"fist"` closes the hands of a recording without fingers (the default is relaxed hands) |
| `ground` | `true` keeps the lowest foot on the floor in every frame, for seated and lying clips |
| `mirror` | BVH only: plays the recording mirrored left to right |
| `armSpread`, `legSpread` | Degrees to turn the arms or legs out from the body, for recordings whose limbs press into Ara's bodies |
| `bones` | A map from the file's joint names to Ara's bone names, such as `{ "pelvis": "Hips", "thigh_l": "LeftUpLeg" }`, for skeletons Ara doesn't recognise |

Editors check `pack.json` against [pack-source.v1.json](https://ara3dgen.com/schemas/pack-source.v1.json), named in its `$schema` field.

The other categories (aerial, climbing, swimming, vehicles and shooter) bring props, water and seats that only Ara's own clips are made for, so pack animations can't join them.

### How the conversion works

Ara reads the skeleton's rest pose and each frame's rotations, then retargets them onto its rig the way it retargets its own motion capture. Each bone keeps its motion relative to the rest pose, so skeletons of other proportions play correctly on Ara's bodies, from children to tall adults. The hips keep their height in leg lengths, and the clip rests on the floor where the body comes down, not where a toe dips through it for a moment. A recording whose floor slowly rises or falls (a capture floor that isn't level) is levelled, and a motion capture calibration frame at the start, where the actor stands in the rest pose before the motion jumps in, is left out. Fingers are kept when the file has them, including fingertips without end bones. A file whose fingers stay in the rig's rest pose throughout (motion capture saved on a rig with fingers) gets relaxed hands, as recordings without fingers do.

The motion is stored as 16-bit rotations per bone and frame. A one-second clip at 30 frames a second with fingers is about 16 KB, and an animation decodes the first time it plays, so a large pack opens quickly.

## Make garments

A garment is a mesh with UVs and a texture, worn by Ara's reference body. Write the body, then make the garment on it in any tool, by hand or with cloth simulation:

```sh
npx ara3d pack body            # ara-body-male.obj
npx ara3d pack body --female   # ara-body-female.obj
npx ara3d pack body --female --heel 0.06   # ara-body-female-heel6.obj, for shoes with a 6 cm heel
```

The body is in metres, standing with its feet on the floor at height 0 and facing +z, with its UVs. With `--heel`, its feet are arched to stand on a heel that high (in metres, 0.01 to 0.15): the toes flat on the floor and the underside of the heel that far above it. Make heeled shoes on that body, the heel itself reaching down to the floor, and give them the same `heel` in `pack.json`. Export the garment in the same place, as OBJ, GLB or glTF, with a PNG or JPEG texture (and a normal map, if it has one). Put them in a folder and list them:

```sh
npx ara3d pack new street      # lists street/*.obj with the texture of the same name
npx ara3d pack build street    # street.ara-pack.json
```

`pack new` lists each OBJ file with the image of the same name (`tee.obj` with `tee.png`, `tee_diffuse.png` or `tee_color.png`, and `tee_normal.png`), and guesses its slot from the file name (`denim_jeans.obj` is a bottom with legs, `pleated_skirt.obj` a skirt, `wool_beanie.obj` a hat). GLB and glTF files are read as animations by `pack new`; list a garment in one under `garments` yourself.

Each garment in `pack.json`:

| Field | Meaning |
|---|---|
| `file` | The garment, next to `pack.json`: OBJ, GLB or glTF, with UVs |
| `texture` | Its colour texture: PNG or JPEG |
| `normal` | Its normal map: PNG or JPEG |
| `id` | Its ID in the pack: lower-case letters, digits and underscores (the default comes from the file name) |
| `name` | The name shown in the builder |
| `tags` | Any of `Male`, `Female`, `Casual`, `Elegant`, `Sport`, `Work`, `Uniform`, `Historical`, `Dress`, `Swimwear`, `Sleepwear` |
| `slot` | Where it is worn: `outfit` (the default), `top`, `bottom`, `outer`, `dress`, `feet`, `hat`, `glasses`, `bag`, `belt`, `neck`, `pocket`, `wrist`, `ears` or `necklace` (see [Garments by slot](#garments-by-slot)) |
| `legs` | `true` for trousers and shorts: the crotch follows the groin as the legs part, and the legs are never held together like a skirt |
| `skirt` | `true` for a bottom that is a skirt |
| `hold` | For a bag: `"hand"` (the default) or `"body"` |
| `heel` | For shoes with a heel: its height in metres (0.01 to 0.15), as made on `ara3d pack body --heel` |
| `roughness` | How rough its surface is, 0.05 (glossy, like patent leather) to 1 (dull, like felt); 0.9 when left out. Silk is about 0.7 |
| `metalness` | How far its reflections take its own colour, 0 (cloth) to 1 (metal); 0 when left out. Silk is about 0.6, so its sheen is its own colour rather than grey |
| `clear` | `true` for glasses with clear lenses: the texture is a PNG with an alpha channel, the frame's pixels solid and each lens as clear as its alpha (0.1 to 0.2 reads as clear glass with a faint tint). The frame still hides what is behind it |
| `body` | `"female"` for a garment made on the female body (the default is `"male"`) |

Several pieces can be one garment, such as a tee over jeans: each separate piece of cloth is fitted on its own. A piece that lies mostly on the legs follows the legs and hips; any other piece follows the torso, neck and arms, so a tee's hem stays on the hips as the legs stride under it. List the outer piece's cloth clear of the inner one's where they overlap, as it would be worn.

### Garments by slot

An outfit dresses the whole character, as Ara's full outfits do. The other slots are worn with the character's other clothes. A top, bottom, outer layer or dress put on a character in a full outfit takes the outfit off: an outfit set's own pieces stay with it, and in place of a ready-made outfit a plain tee and plain charcoal straight trousers fill whichever half has nothing chosen (no trousers under a dress).

| Slot | Worn | How it is fitted |
|---|---|---|
| `top` | as the top, with any bottom; tucked in when the character wears it so | follows the torso, neck and arms, and is set outside the bottom's waistband |
| `bottom` | as the bottom, with any top | follows the legs and hips; trouser hems lie over the shoes |
| `outer` | as the jacket, over the top and the bottom (a hoodie, a coat, an open shirt) | set outside everything under it; the top under it is cut away where it would show through |
| `dress` | as the top, in place of both the top and the bottom | as a top above the waist; a skirt past the knees as below |
| `feet` | as the shoes | follows the feet and shins, and hides the feet; trouser hems lie over it. With a `heel`, the wearer's feet arch to stand on it, as on Ara's own high heels: the character is lifted onto the heels, toes flat, and keeps that foot through every animation |
| `hat` | as the hat | rigid on the head; hair under its brim is trimmed |
| `glasses` | with the accessories | rigid on the head, at the eyes |
| `ears` | with the accessories | earrings for both ears as one piece, rigid on the head |
| `wrist` | with the accessories | a watch or bracelet made on the left wrist, rigid on the forearm there |
| `necklace` | with the accessories, with or without a tie | a chain, a pendant or a collar, made resting round the neck of the reference body. Each of its small separate pieces (a link, a bead, a stone in its setting, a pendant) keeps its shape and moves with the skin under it; a larger piece (a collar) keeps its shape too, moving evenly from where it was made, and moves as one with the chest. Over a top or a dress it lies on the cloth, round the neck over the neckband, and over an outer layer closed at the front (a sweater); round the neck under a shirt's collar (cloth folded over, standing 2 cm or more off the skin) it stays on the skin, close round the neck, coming out onto the shirt below the collar; a collar sits round a high neckline or a turtleneck whole. Under a shirt worn with a tie, and under an outer layer open at the front (a jacket), it is hidden where the cloth covers it |
| `belt` | with the accessories | in the bottom's waistband, moving with it: raised or lowered round the waist so its top edge lies just under the waistband's, and laid round the bottom's outline there, over a tucked-in top and under one worn out. Without a bottom (an outfit, a dress), it goes round the cloth where it was made |
| `neck` | with the accessories, over a top | a tie, made over a buttoned shirt with its collar closed, the knot under the collar's points and the blade on the shirt's front. It goes with the top worn, moving as the shirt's cloth round it moves, so the knot stays under the points on every body; with no sewn top on (a tee from the builder, an outfit, a dress), it isn't worn |
| `pocket` | with the accessories, in an outer layer | a pocket square, made in a tailored jacket's chest pocket, its fold showing above the welt. It lies on the jacket's front where it was made and moves with the jacket; with no jacket on, or one whose front isn't there (an open or a short one), it isn't worn |
| `bag` | with the accessories | `"hold": "hand"`: held in the left hand as Ara's own bags are, in place of a carried bag the character came with; `"hold": "body"` (a backpack, a shoulder bag): rigid on the trunk, over everything |

Make every garment on the reference body where it is worn, except a bag held in the hand: make that on its own, in metres, with the grip of its handle at the origin, hanging down (−y) and its front toward +z.

A skirt (`"slot": "bottom", "skirt": true`) hangs free of the shoes, and past the knees it moves as one round both legs, shared between the hips and the thighs, so it never splits between the legs as they stride. In the apps its cloth is kept off the legs as they move: a knee stepping forward or a calf kicking back carries the cloth with it instead of coming through (exported files carry the skin weights, not this). A top tucked into it goes inside its waistband.

```json
{
  "$schema": "https://ara3dgen.com/schemas/pack-source.v1.json",
  "id": "street", "name": "Street", "author": "Me", "license": "CC-BY-4.0",
  "garments": [
    { "file": "linen_shirt.obj", "texture": "linen_shirt.png", "name": "Linen shirt", "tags": ["Male", "Female"], "slot": "top" },
    { "file": "midi_skirt.obj", "texture": "midi_skirt.png", "name": "Midi skirt", "tags": ["Female"], "slot": "bottom", "skirt": true, "body": "female" },
    { "file": "canvas_shoes.obj", "texture": "canvas_shoes.png", "name": "Canvas shoes", "slot": "feet" },
    { "file": "tote.obj", "texture": "tote.png", "name": "Tote", "slot": "bag" }
  ]
}
```

### How the fitting works

Ara fits garments the way MakeHuman fits its clothes. Each point of the garment follows a triangle of MakeHuman's tights helper, a smooth suit over the skin, by three weights plus an offset, so it takes the shape of any body Ara builds, from children to heavy adults. Points that lie together, such as a turned hem and its facing, follow the same spot, so the layers keep their order. Trouser hems follow the ankle, not the foot. The skin under the garment, away from its open edges, is hidden. On a moving character, the garment's skinning is smoothed so collars and seams don't tear, and its hems ride over the shoes. A hat follows the skin of the head instead of the tights, and hides no skin. Glasses keep their shape: on each head they are moved, turned and stretched as one piece, by the single stretch nearest to how the head differs from the one they were made on, so the front stays flat and the lenses smooth; they hide no skin. Shoes follow three points of each foot (the back of the heel, the tip of the toes and the top of the instep), so a shoe stretches as one piece to the foot's length, height and width and keeps its shape on every foot; they hide the foot inside them, including the sole of the foot sunk in a thick sole: in the front half up to a little below their top edge, behind it up to about 4.5 cm below, so the ankle seen down the collar stays whole. Skin with none of the shoe over it, as down the mouth of a slip-on or between a sandal's straps, stays. The inside of the cloth, seen through a hem, a cuff or a hood, is drawn in shade.

`pack build` prints, for each garment, its slot, how many points it has, how much of the body it hides and how far it reaches from the skin (for a bag held in the hand, how far it reaches from its handle). A garment that reaches far (more than about 10 cm) was probably not made on the reference body, or is in centimetres.

## Host a pack

Put the `.ara-pack.json` file anywhere that lets other sites read it (CORS), such as:

- a GitHub repository, through jsDelivr: `https://cdn.jsdelivr.net/gh/<user>/<repo>@<tag>/salsa.ara-pack.json`
- your own site, with the `Access-Control-Allow-Origin: *` header

Pack addresses start with `https://`. A pack can be up to 32 MB and hold up to 400 animations of up to 120 seconds each, and up to 40 garments of up to 120,000 points each. A garment with a 2048-pixel JPEG texture and normal map is about 3 MB.

Read the source's terms before sharing a pack: some services let you use their animations in your own work but not pass the files on. Packs you only use yourself can stay on your computer.

## Use a pack

### In the builder, Studio and Play

**Add animations…** (at the top of the builder's animation browser, and under Studio's performance picker) opens the Packs window. Drop animation files or pack files into it, or open **Add a pack by its address** and paste one. Its animations then appear under the pack's name in the builder's animation browser and Export panel, and in Studio's performance picker and category menu. Its outfits appear in the builder's **Clothing** section, under "From" and the pack's name; **Outfit colour** tints them. Its tops, outer layers, bottoms and dresses join the **Top**, **Jacket** and **Bottom** lists, its shoes and hats follow Ara's own under **Footwear** and **Hat**, and its glasses, earrings, wristwear, belts, bags and necklaces are ticked on under **Accessories**, "From packs".

Packs stay in the browser, shared by the builder, Studio and Play, and work offline. Importing asks the browser to keep them when space runs low; clearing the site's data removes them, so **Download** keeps a copy of an imported pack. The Packs window lists each pack's author, licence and source, and removes packs. A pack that your Studio film uses can't be removed until its animations and outfits are taken out of the film. Adding a pack again, or a new version of it, replaces the one there.

### In films and games

A Studio film that uses a pack's animations, or has a character wearing a pack's garment, lists the pack when it is saved, shared as a link or downloaded:

```json
"packs": [{ "id": "salsa", "name": "Salsa", "url": "https://cdn.jsdelivr.net/gh/me/moves@1.0/salsa.ara-pack.json" }]
```

Opening the film loads any listed pack the browser doesn't have yet, and keeps it. A pack added from a file has no address, so a film that uses it opens only where the pack has been added; host the pack to share such films. Play renders an attached film's animations into its video, so a published game plays without the pack.

### In the library and the embed

```js
const hero = await createCharacter('The Soldier', {
  packs: ['https://cdn.jsdelivr.net/gh/me/moves@1.0/salsa.ara-pack.json'],
  animations: ['idle', 'salsa/basic'],
});
new THREE.AnimationMixer(hero.scene).clipAction(hero.clip('salsa/basic')).play();
```

`packs` takes addresses (relative ones are read against the page) or packs already read. In `animations`, a pack's ID takes all its animations, and `'all'` takes Ara's clips and those of the packs given. `readPack(address)` lists a pack's animations with their IDs, groups, lengths and whether they loop.

The embed takes the same addresses in its `packs` attribute:

```html
<ara-character preset="The Soldier" packs="https://…/salsa.ara-pack.json" animation="salsa/basic"></ara-character>
```

### On the command line and with AI assistants

```sh
npx ara3d export --preset "The Soldier" --pack salsa.ara-pack.json --animations idle,salsa
npx ara3d animations --pack salsa.ara-pack.json
```

`--pack` takes a file or an address, and can be repeated. `--outfit <pack>/<garment>` dresses the characters in a pack's outfit, and `--wear <pack>/<garment>` (repeatable) puts on a garment of any other slot in place of what is worn there: a top, bottom, outer layer or dress with the character's other pieces (an outfit set's own, or the separate pieces in place of a full outfit), shoes, a hat, glasses, earrings, a watch or bracelet, a belt or a bag:

```sh
npx ara3d export --preset "The Adventurer" --pack street.ara-pack.json --outfit street/tee_and_jeans
npx ara3d export --preset "The Female Executive" --pack street.ara-pack.json --wear street/midi_skirt --wear street/tote
```

After a colon, `--wear` says how a piece is worn: `--wear street/tee:halfTucked` tucks only the wearer's left front tail of the tee into the bottom, `:tucked` all of it.

In exported files, an animation named like another (a pack's "Walk" beside Ara's) carries the pack's name too, such as `Walk (Salsa)`.

The MCP tools `create_character`, `list_animations` and `create_film` take a `packs` list of files or addresses, and films can list their packs as above. A character wears a pack's garment through the param its slot names: `outfit`, `top` (a top or a dress), `jacket` (an outer layer), `bottom`, `shoes`, `hat`, or `accessories` (glasses, earrings, a watch or bracelet, a belt, a bag or a necklace). How a top is worn goes in `garmentStyles`: `{ "street/tee": { "wear": ["halfTucked"] } }`.

## The pack file

`ara3d pack build` writes the file; [pack.v1.json](https://ara3dgen.com/schemas/pack.v1.json) describes it. `kind` is `"ara-pack"` and `version` is `1`. Each animation holds its `id`, `name`, `category` and its `motion`: the length, whether it loops, its root-motion travel, the frame count, the bones it moves, the rotations and hips positions as base64, and each limb's rest direction. Each garment holds its `id`, `name`, `tags`, its `slot` (left out for an outfit), `skirt`, `hold`, `heel`, `roughness`, `metalness` and `clear` where they apply, its fitted `mesh` (each point's body triangle, weights and offset, its faces and UVs, the skin it hides and, optionally, its points as made on the body it was made on (`rest`, which its fit on each body is measured from), in Ara's proxy format, base64; a bag held in the hand keeps its points as made, around its handle) and its `texture` and `normal` images as base64. The apps check every field, including that the data matches the frame and bone counts and that every garment point follows points of the body, before a pack's animations and outfits join the lists.
