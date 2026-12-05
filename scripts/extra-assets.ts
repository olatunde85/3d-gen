/**
 * Clothes and hairstyles from MakeHuman community asset packs, chosen for the range they give Ara: tailored suits,
 * evening wear, a robe, dresses, bobs, braids and buns. Only CC0 assets, so a character exported from Ara still needs
 * no attribution. `npm run setup-assets` downloads each pack and copies just these into vendor/sys (clothes/ or
 * hair/); the asset build names them here.
 */
export const EXTRA_PACKS: Record<string, { folder: 'clothes' | 'hair'; ids: string[] }> = {
  suits01: { folder: 'clothes', ids: ['toigo_female_double-breasted_suit', 'toigo_female_suit', 'toigo_male_double-breasted_suit', 'toigo_suit_with_dinner_jacket', 'toigo_suit_with_jacket_and_bowtie'] },
  dress01: { folder: 'clothes', ids: ['toigo_halter_dress_with_fluted_skirt', 'toigo_bodice_dress_with_lace_ruffle_skirt', 'toigo_strapless_ruffle_top_dress', 'toigo_halter_dress_midi', 'toigo_dress_with_tiered_skirt', 'aethelraed_flapper_dress', 'toigo_cut_out_dress', 'mindfront_kimono', 'wdg_mycenaean_tunic'] },
  hair01: { folder: 'hair', ids: ['culturalibre_hair_01', 'culturalibre_hair_02', 'culturalibre_hair_05', 'toigo_blunt_bob', 'toigo_blunt_bob_with_bangs', 'toigo_curled_under_bob', 'toigo_curled_under_bob_with_bangs', 'toigo_inverted_bob', 'toigo_inverted_bob_with_bangs', 'rehmanpolanski_hair_bun_brown', 'elvs_reverse_french_braid_bun', 'elvs_double_mh_braid', 'elvs_french_braid_variation'] },
};
export const packUrl = (pack: string) => `https://files.makehumancommunity.org/asset_packs/${pack}/${pack}_cc0.zip`;

/** Their names in the builder. */
export const EXTRA_NAMES: Record<string, string> = {
  'toigo_female_double-breasted_suit': 'Double-breasted suit (women)',
  toigo_female_suit: 'Skirt suit',
  'toigo_male_double-breasted_suit': 'Double-breasted suit (men)',
  toigo_suit_with_dinner_jacket: 'Dinner jacket',
  toigo_suit_with_jacket_and_bowtie: 'Suit with bow tie',
  toigo_halter_dress_with_fluted_skirt: 'Halter gown with train',
  toigo_bodice_dress_with_lace_ruffle_skirt: 'Lace bodice dress',
  toigo_strapless_ruffle_top_dress: 'Strapless ruffle dress',
  toigo_halter_dress_midi: 'Halter midi dress',
  toigo_dress_with_tiered_skirt: 'Tiered floral dress',
  aethelraed_flapper_dress: 'Flapper dress',
  toigo_cut_out_dress: 'Cut-out dress',
  mindfront_kimono: 'Kimono robe',
  wdg_mycenaean_tunic: 'Ancient tunic',
  culturalibre_hair_01: 'Long straight',
  culturalibre_hair_02: 'Short slicked back',
  culturalibre_hair_05: 'Short tousled',
  toigo_blunt_bob: 'Blunt bob',
  toigo_blunt_bob_with_bangs: 'Blunt bob with fringe',
  toigo_curled_under_bob: 'Curled-under bob',
  toigo_curled_under_bob_with_bangs: 'Curled-under bob with fringe',
  toigo_inverted_bob: 'Inverted bob',
  toigo_inverted_bob_with_bangs: 'Inverted bob with fringe',
  rehmanpolanski_hair_bun_brown: 'Low bun',
  elvs_reverse_french_braid_bun: 'Braided bun',
  elvs_double_mh_braid: 'Double braids',
  elvs_french_braid_variation: 'French braid',
};
