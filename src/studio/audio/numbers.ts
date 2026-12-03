/**
 * Numbers and maths written in an English line, in words, so a voice reads them as a teacher would: 1,250 → one
 * thousand two hundred and fifty; 3.14 → three point one four; 2nd → second; 45% → forty-five percent; x² → x squared;
 * 3 + 4 = 7 → three plus four equals seven; 2x → two ex; 10:30 → ten thirty; in 1998 → in nineteen ninety-eight.
 */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES: [number, string][] = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];

function under100(n: number) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''); }
function under1000(n: number) {
  const h = Math.floor(n / 100), rest = n % 100;
  return [h ? `${ONES[h]} hundred` : '', rest ? (h ? `and ${under100(rest)}` : under100(rest)) : ''].filter(Boolean).join(' ');
}
/** A whole number in words (up to the trillions). */
export function cardinal(n: number): string {
  if (!Number.isFinite(n) || Math.abs(n) >= 1e15) return String(n);
  if (n < 0) return `minus ${cardinal(-n)}`;
  if (n < 1000) return n === 0 ? 'zero' : under1000(n);
  const parts: string[] = [];let rest = n;
  for (const [size, name] of SCALES) if (rest >= size) { parts.push(`${under1000(Math.floor(rest / size))} ${name}`);rest %= size; }
  if (rest) parts.push(rest < 100 ? `and ${under100(rest)}` : under1000(rest));
  return parts.join(' ');
}
const ORDINAL: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export function ordinal(n: number) {
  const words = cardinal(n), last = words.split(/[ -]/).pop()!, head = words.slice(0, words.length - last.length);
  return head + (ORDINAL[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`));
}
const digits = (s: string) => Array.from(s, (d) => ONES[Number(d)]).join(' ');
/** A year, as people say one: nineteen ninety-eight, two thousand and five, twenty twenty-six. */
function year(n: number) {
  if (n >= 2000 && n < 2010) return cardinal(n);
  const hi = Math.floor(n / 100), lo = n % 100;
  return `${under100(hi)} ${lo === 0 ? 'hundred' : lo < 10 ? `oh ${ONES[lo]}` : under100(lo)}`;
}
const number = (whole: string, fraction?: string) => cardinal(Number(whole.replace(/,/g, ''))) + (fraction ? ` point ${digits(fraction)}` : '');

/** Letters as they're said, for a letter on its own (a variable such as x, or a point A): two ex, not "tux". */
const LETTERS: Record<string, string> = { a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'eff', g: 'jee', h: 'aitch', i: 'eye', j: 'jay', k: 'kay', l: 'el', m: 'em', n: 'en', o: 'oh', p: 'pee', q: 'cue', r: 'ar', s: 'ess', t: 'tee', u: 'you', v: 'vee', w: 'double you', x: 'ex', y: 'why', z: 'zed' };
const MATHS = String.raw`[=+×÷*^²³<>≤≥≠/−-]`;
const letter = (l: string) => LETTERS[l.toLowerCase()] ?? l;
function speakLetters(text: string) {
  return text
    // A minus between numbers or letters (3y - 2), marked as one before the letters become words.
    .replace(/(?<=(?:\d|(?<![a-zA-Z'’])[a-zA-Z]))\s+[-−]\s+(?=(?:\d|[a-zA-Z](?![a-zA-Z'’])))/g, ' − ')
    // A number times a letter: 2x, 3ab → two ex, three ay bee (not 2nd or 3rd).
    .replace(/(\d)(?!(?:st|nd|rd|th)\b)([a-zA-Z]{1,3})\b/g, (_, d: string, ls: string) => `${d} ${Array.from(ls, letter).join(' ')}`)
    // A letter beside a maths sign is a variable, even "a" (a² + b² = c²).
    .replace(new RegExp(String.raw`(?<![\w'’])([a-zA-Z])(?![\w'’])(?=\s*${MATHS})|(?<=${MATHS}\s*)([a-zA-Z])(?![\w'’])`, 'g'), (_, a?: string, b?: string) => letter((a ?? b)!))
    // Any other letter on its own, except the words "a" and "I": "get x on its own", "point B".
    .replace(/(?<![\w'’.-])([b-zB-HJ-Z])(?![\w'’-]|\.\w)/g, (_, l: string) => letter(l));
}

/** The line with its numbers and maths signs in words. */
export function speakNumbers(text: string): string {
  return speakLetters(text)
    // Powers, written as ² ³ or ^2.
    .replace(/(\w)\s*(?:²|\^2)(?!\d)/g, '$1 squared').replace(/(\w)\s*(?:³|\^3)(?!\d)/g, '$1 cubed').replace(/(\w)\s*\^(\d+)/g, (_, a, p) => `${a} to the power of ${cardinal(Number(p))}`)
    // Signs between numbers or letters.
    .replace(/(\w)\s*=\s*(?=[\w(−-])/g, '$1 equals ').replace(/(\w)\s*\+\s*(?=[\w(])/g, '$1 plus ').replace(/(\w)\s*[×*]\s*(?=[\w(])/g, '$1 times ')
    .replace(/(\w)\s*÷\s*(?=[\w(])/g, '$1 divided by ').replace(/(\d)\s+[−-]\s+(?=\d)/g, '$1 minus ').replace(/(\w) − (?=\w)/g, '$1 minus ').replace(/(\d)\s*≠\s*/g, '$1 is not equal to ')
    .replace(/(\d)\s*≤\s*/g, '$1 is at most ').replace(/(\d)\s*≥\s*/g, '$1 is at least ').replace(/(\d)\s*<\s*(?=\d)/g, '$1 is less than ').replace(/(\d)\s*>\s*(?=\d)/g, '$1 is greater than ')
    // Money, percentages, times of day, years, ordinals, then any other number.
    .replace(/([$£€])(\d[\d,]*)(?:\.(\d{2}))?\b/g, (_, sign: string, whole: string, cents?: string) => {
      const [one, many, part] = sign === '$' ? ['dollar', 'dollars', 'cents'] : sign === '£' ? ['pound', 'pounds', 'pence'] : ['euro', 'euros', 'cents'];
      const n = Number(whole.replace(/,/g, ''));return `${cardinal(n)} ${n === 1 ? one : many}${cents && Number(cents) ? ` and ${cardinal(Number(cents))} ${part}` : ''}`;
    })
    .replace(/(\d[\d,]*)(?:\.(\d+))?\s*%/g, (_, w: string, f?: string) => `${number(w, f)} percent`)
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h: string, m: string) => `${cardinal(Number(h))} ${m === '00' ? "o'clock" : Number(m) < 10 ? `oh ${ONES[Number(m)]}` : under100(Number(m))}`)
    .replace(/\b(in|since|by|from|until|of|year|the|and|or)\s+(1[0-9]\d\d|20\d\d)\b(?!\s*[%,.]\d)/gi, (_, w: string, y: string) => `${w} ${year(Number(y))}`)
    .replace(/\b(\d+)(st|nd|rd|th)\b/gi, (_, n: string) => ordinal(Number(n)))
    .replace(/(^|[^\w.])[−-](\d)/g, '$1minus $2')
    .replace(/(?<![\w.])(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?!\d)/g, (_, w: string, f?: string) => `${number(w, f)} `).replace(/ +([\s,.!?;:)]|$)/g, '$1');
}
