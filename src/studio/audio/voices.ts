/** Ara's own voices (Supertonic 3, free, made on the visitor's device): five women's and five men's. */
export const ARA_VOICE_IDS = ['F1', 'F2', 'F3', 'F4', 'F5', 'M1', 'M2', 'M3', 'M4', 'M5'] as const;
export type AraVoice = typeof ARA_VOICE_IDS[number];
/** The pattern of an Ara voice's ID, for voice patterns that also take provider voices. */
export const ARA_VOICE_SOURCE = '[FM][1-5]';
export const isAraVoice = (id: string): id is AraVoice => /^[FM][1-5]$/.test(id);
/** Ara's voices in a sentence, for guides and messages. */
export const ARA_VOICE_TEXT = 'F1 to F5 (women) and M1 to M5 (men)';
/** The browser cache Ara's voice model is kept in once downloaded, and how much the first download is, as messages say it. */
export const VOICE_CACHE = 'ara-voices-v2';
export const VOICE_DOWNLOAD = 'about 195 MB';

/** The languages Ara's voices speak (Supertonic 3's): code, English name and own name. */
export const VOICE_LANGUAGES = [
  ['en', 'English', 'English'], ['ar', 'Arabic', 'العربية'], ['bg', 'Bulgarian', 'Български'], ['hr', 'Croatian', 'Hrvatski'], ['cs', 'Czech', 'Čeština'],
  ['da', 'Danish', 'Dansk'], ['nl', 'Dutch', 'Nederlands'], ['et', 'Estonian', 'Eesti'], ['fi', 'Finnish', 'Suomi'], ['fr', 'French', 'Français'],
  ['de', 'German', 'Deutsch'], ['el', 'Greek', 'Ελληνικά'], ['hi', 'Hindi', 'हिन्दी'], ['hu', 'Hungarian', 'Magyar'], ['id', 'Indonesian', 'Bahasa Indonesia'],
  ['it', 'Italian', 'Italiano'], ['ja', 'Japanese', '日本語'], ['ko', 'Korean', '한국어'], ['lv', 'Latvian', 'Latviešu'], ['lt', 'Lithuanian', 'Lietuvių'],
  ['pl', 'Polish', 'Polski'], ['pt', 'Portuguese', 'Português'], ['ro', 'Romanian', 'Română'], ['ru', 'Russian', 'Русский'], ['sk', 'Slovak', 'Slovenčina'],
  ['sl', 'Slovenian', 'Slovenščina'], ['es', 'Spanish', 'Español'], ['sv', 'Swedish', 'Svenska'], ['tr', 'Turkish', 'Türkçe'], ['uk', 'Ukrainian', 'Українська'],
  ['vi', 'Vietnamese', 'Tiếng Việt'],
] as const;
export type VoiceLanguage = typeof VOICE_LANGUAGES[number][0];
export const isVoiceLanguage = (v: unknown): v is VoiceLanguage => typeof v === 'string' && VOICE_LANGUAGES.some(([code]) => code === v);
