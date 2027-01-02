# Lantern · Dawn

[Download the Lantern pack](lantern.ara-pack.json?raw=1) and import it in Ara. One style, `lantern/dawn`, has a feminine and a masculine face, three hair cuts and two face styles for each, and colours you can change. Both faces use a painted 1024 × 1024 atlas, unlit materials and the same set of facial controls.

![Dawn rendered from the front, three-quarter view and profile. The feminine variant has a swept mauve bob and jade drops. The masculine variant has an indigo crop and a single hoop.](dawn.webp)

## Try it

1. [Run the builder](../../CONTRIBUTING.md#getting-set-up) and open **Detailed → Body → Head style**. Choose **Try an example head style** if no head styles are installed, or choose **Import head style…**, drop `lantern.ara-pack.json` into Packs and close the window.
2. Choose **Detailed → Body → Head style → Dawn · Lantern** and enable **Face close-up**.
3. Under **Head style**, choose a **Hair cut** (Layered bob, Windswept or Short crop) and a **Face style** (Classic or Soft). Pick a **Hair colour**, **Skin tone** and **Eye colour** from the ready swatches or the picker at the end of each row; the brows follow the hair colour. **Use painted colours** returns to Dawn's own.
4. Move **Gender** between the two ends. The feminine face starts with Windswept and Soft, the masculine one with Short crop and Classic; a cut or face style you chose stays with the other body.
5. Open **Face details**. Try **Eye size**, **Chin width** and **Mouth corners**. Change **Expression** or play an animation to inspect the eyelids and mouth.
6. Choose **Human** to restore the original head. The illustrated hair and jewellery belong to Dawn and move with the head.

![Every hair cut with each face style on both bodies: on the left as painted, on the right with chosen hair, skin and eye colours (chestnut, platinum, black, auburn, honey and silver hair on light to dark skin).](choices.webp)

## Geometry and animation

| Variant | Face | Jewellery | Layered bob | Windswept | Short crop | Most with one cut |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Feminine | 7,948 | 752 | 9,504 | 10,730 | 9,936 | 19,430 |
| Masculine | 9,288 | 264 | 9,504 | 10,096 | 9,936 | 19,648 |

The file holds each face once. Each cut adds only its own strands, and Layered bob and Short crop are shared by both bodies. Classic and Soft are the same face mesh moved into another shape: Soft has heavier upper lashes, rounder eyes and mouth corners that turn up, Classic lighter lashes and a straighter mouth. Both keep the ten shape sliders, from −1 to 1 with zero as the authored shape, and the 34 expression and speech targets. The renders below combine those targets with the sliders at their defaults, maximum and minimum, from left to right.

![Both variants smiling with closed eyes, winking with an O mouth and raising their eyelids.](expressions.webp)

## Check the pack

After [setting up the assets](../../CONTRIBUTING.md#getting-set-up), run `npx tsx scripts/lantern-check.ts` from the repository root. It imports the JSON and builds every hair cut with every face style on both bodies. It checks the triangle counts against the 20,000 limit, all ten sliders and all 34 expression and speech targets for each face style, the defaults, and that each colour repaints only its own area.

## Credit

Original mesh, painted textures and previews by nglmercer, 2026. The hair cuts and face styles are baked from nglmercer's head generator. Distributed under the [MIT license](../../LICENSE).
