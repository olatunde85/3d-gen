/**
 * A laugh or a breath written into a line, as `<laugh>` or `<breath>`. Only some of Ara's own voices make them well,
 * so each is kept for those voices and left out for the others (and for provider voices); what's shown on screen
 * (captions, subtitles) never includes them.
 */
export const EXPRESSIONS = { laugh: ['F2', 'F5', 'M3'], breath: ['M2', 'M5'] } as const;
export type Expression = keyof typeof EXPRESSIONS;

const TAG = /<\s*(laugh|breath|sigh)\s*>/gi;

/** The line as it's shown: without its laughs and breaths. */
export const shownText = (text: string) => text.replace(TAG, ' ').replace(/[ \t]{2,}/g, ' ').replace(/ ([,.!?;:])/g, '$1').trim();

/** The line as a voice speaks it: the laughs and breaths that voice makes well, and none it doesn't. */
export function spokenText(text: string, voice: string) {
  return text.replace(TAG, (_, name: string) => {
    const kind = name.toLowerCase() as Expression;
    return (EXPRESSIONS[kind] as readonly string[] | undefined)?.includes(voice) ? `<${kind}>` : ' ';
  }).replace(/[ \t]{2,}/g, ' ').trim();
}

/** For guides: which voices make which sounds. */
export const expressionGuide = () => `Write <laugh> at the start of a line for a laugh (voices ${EXPRESSIONS.laugh.join(', ')}), or <breath> for a breath (voices ${EXPRESSIONS.breath.join(', ')}); other voices leave them out, and captions never show them.`;
