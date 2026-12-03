/** Ara's own voices (Supertonic 3, free, made on the visitor's device): five women's and five men's. */
export const ARA_VOICE_IDS = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'] as const;
export type AraVoice = typeof ARA_VOICE_IDS[number];
/** The pattern of an Ara voice's ID, for voice patterns that also take provider voices. */
export const ARA_VOICE_SOURCE = '[FM][1-5]';
export const isAraVoice = (id: string): id is AraVoice => /^[FM][1-5]$/.test(id);
/** Ara's voices in a sentence, for guides and messages. */
export const ARA_VOICE_TEXT = 'F1 to F5 (women) and M1 to M5 (men)';
