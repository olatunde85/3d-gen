# Head packs

A [content pack](packs.md) can add a head style with its own face, hair and materials. The builder keeps the human head until you select a style. A pack can also include animations and garments.

## Try a style

1. In the builder, open **Detailed → Body → Head style**. In Studio, select an Ara character under **The Cast** and look for **Head style** there.
2. Choose **Import head style…** to open Packs. Drop a `.ara-pack.json` file into the window or use **Choose files…**. Close Packs and select the style from the list.
3. To try a style without a file, choose **Try an example head style** when no head styles are installed. This downloads [Lantern](../examples/head-packs/README.md) and selects **Dawn · Lantern**. Switch bodies in the builder and try the sliders under **Face details**.
4. If the style offers choices, they appear under **Head style**: **Hair cut**, **Face style**, and **Hair colour**, **Skin tone** and **Eye colour** for the areas the style paints. Each colour row starts with the painted colour (the ringed swatch), then ready colours (natural hair shades, a range of skin tones, common eye colours), then a picker for any other colour. **Use painted colours** returns every area to the style's own colours. A list with a single entry is not shown.
5. Save the character, reload it with the same pack and export a GLB. Imported geometry is embedded in the GLB. Both `.ara-character.json` and `.params.json` store the style ID and its choices. Install the same pack on other devices to see the selected head.

Choose **Human** to restore the original eyes, hair, teeth and headwear. The pack includes its own hair. If the pack has no variant for the current body, Ara shows the human head and keeps the requested ID so switching bodies can restore the style.

## Data contract

A version 1 `ara-pack` may supply `heads` alone or with other items. Each style has an item `id`, a display `name` and a `variants` object with at least one of `female` and `male`. The same 0.5 gender threshold as the body mesh selects the variant. All coordinates are data. The reader never runs a generator.

A variant contains up to 16 `parts` and 20,000 triangles **in total**, including hair and accessories. With hair cuts (see below), the variant and one cut share that limit. Each part supplies `name`, sRGB `color` (hex), flat XYZ `positions` and zero-based triangle `indices`. Split vertices at UV seams. Optional `uvs` have one pair per vertex and use the variant’s shared base64 PNG `texture` (at most 2048 pixels on each side).

Use +Y up and +Z forward. The origin is the skull joint's X and Z at the height of the top of the head (`head____tail`). One unit is the vertical distance from `jaw____tail` to `head____tail`. The head follows the skull bone. The builder extends the exposed body rim into the skull, so the mesh must enclose the upper neck. The two surfaces overlap at the neck. Check profiles, animation and low detail for each new model.

Use `unlit: true` for painted colour in the viewer and GLB. Optional `skinColor` tints the body while keeping it lit. With both options enabled, only the added neck band shares the painted head’s unlit finish. Parts can carry `morphs` keyed by Ara expression channels such as `jawOpen`. Offsets are flat groups of `[vertex, dx, dy, dz]` in the same coordinates. A vertex may appear only once per channel.

## Choices inside a style

A style can offer hair cuts, face styles and colours. Each has a default, so a style without choices builds as it is.

- `hair` lists up to 8 cuts. Each has an item `id`, a display `name`, and `parts` worn by every body, or `variants` with its own `parts` per body, or both (a body's own variant replaces the shared parts). A body draws its variant's parts, such as the face and earrings, plus the parts of one cut. The face and each cut share the 16 parts and 20,000 triangles, and every cut is checked against the face of each body it fits, so a cut that would push a body over the limit is refused with a message naming the cut and the body.
- `faces` lists up to 8 face styles. Each has an `id`, a `name` and `variants` per body. A face variant may carry `moves`, one sparse `[vertex, dx, dy, dz]` list per variant part, which reshape the face, and `morphs`, one object per part keyed by expression channel, whose offsets add to the part's own. The face keeps its topology, so every face style has the variant's sliders and expression and speech targets. An empty face variant (`{}`) is the face as authored.
- `defaults` in a body's variant names the cut (`hair`) and face style (`face`) that body starts with. Without it the body starts with the first it has. Unknown or missing IDs in a character fall back to the default.
- `areas` in a body's variant marks the parts of its texture the character can recolour: `hair`, `skin` and `eyes`, plus `brows`, which follow the hair colour a shade darker. Each area has the sRGB `color` it is painted in and 1 to 16 `regions` and `ovals`, given as `[left, top, right, bottom]` fractions of the texture from its top-left corner. Areas need a texture that is an 8-bit RGB or RGBA PNG without interlacing. A chosen colour moves every pixel of its area from the painted colour, keeping its shading, highlights and accents; the skin colour also tints the body. Keep the areas apart: a pixel in two areas takes both changes.

```json
{"id":"mask","name":"Mask","variants":{"female":{"parts":[…],"texture":"…","defaults":{"hair":"bob"},
  "areas":{"hair":{"color":"#804020","regions":[[0.5,0,1,0.8]]},"eyes":{"color":"#4f757e","ovals":[[0.17,0.57,0.33,0.74]]}}}},
 "hair":[{"id":"bob","name":"Bob","parts":[…]},{"id":"crop","name":"Crop","parts":[…]}],
 "faces":[{"id":"classic","name":"Classic","variants":{"female":{}}},{"id":"soft","name":"Soft","variants":{"female":{"moves":[[12,0,-0.01,0.02]]}}}]}
```

Recipes store the choices in `headHair` and `headFace` (IDs within the style) and `headColors` (`{"hair":"#rrggbb","skin":…,"eyes":…}`). Changing styles clears them. A character whose pack is missing keeps them for when the pack returns.

Run `npm run test:packs` to check the reader and `npm run test:heads` for the rig, variants, fallback and export. Run `npm run test:character-assist` to verify saved character settings. The small fixtures in the tests illustrate the file layout.

## Adjustable shapes

Open **Face details** after selecting a compatible style. A variant may declare up to 32 `shapes`. Each shape has an item `id`, a display `name`, numeric `min`, `max` and `default` in the range −4 to 4, and `deltas`. Supply one sparse list per part, in part order, using an empty list for unchanged parts. For example, this moves two points on the first of two parts.

```json
{"id":"width","name":"Width","min":-1,"max":1,"default":0,"deltas":[[0,-0.05,0,0,1,0.05,0,0],[]]}
```

The authored mesh corresponds to value zero. Each slider adds its value times the listed offsets. The result becomes the base of the exported mesh. Facial expression channels remain independent. Recipes store the values in `headShapes`. A body switch applies each matching ID within the new variant's range. Changing styles clears the previous choices.
