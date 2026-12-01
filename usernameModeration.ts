export interface UsernameValidationResult {
  ok: boolean;
  cleaned: string;
  reason?: string;
}

/**
 * Unambiguous severe terms checked across separator-stripped & leetspeak-decoded text.
 * Carefully chosen so normal English names do not trigger substring false positives.
 */
const STRICT_BLOCKED_TERMS: string[] = [
  'fuck',
  'fucker',
  'fucking',
  'shithead',
  'bullshit',
  'horseshit',
  'dipshit',
  'bitch',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'retard',
  'retarded',
  'whore',
  'slut',
  'porn',
  'porno',
  'hentai',
  'dildo',
  'blowjob',
  'handjob',
  'rimjob',
  'jackoff',
  'jerkoff',
  'cumshot',
  'creampie',
  'bukkake',
  'cocksucker',
  'dickhead',
  'asshole',
  'dumbass',
  'jackass',
  'fatass',
  'smartass',
  'pedophile',
  'pedo',
  'rapist',
  'molest',
  'incest',
  'bestiality',
  'penis',
  'vagina',
  'clitoris',
  'testicle',
  'scrotum',
  'masturbat',
  'ejaculat',
  'orgasm',
  'hitler',
  'nazi',
  'swastika',
  'killyourself',
  'killurself',
  'kkk',
];

/**
 * Shorter or ambiguous terms checked only on token boundaries (including collapsed single-letter spacing).
 */
const TOKEN_BLOCKED_TERMS = new Set<string>([
  'shit',
  'ass',
  'asses',
  'cock',
  'cocks',
  'dick',
  'dicks',
  'fag',
  'fags',
  'dyke',
  'spic',
  'chink',
  'kike',
  'wetback',
  'tranny',
  'cum',
  'cums',
  'jizz',
  'sex',
  'sexy',
  'rape',
  'raped',
  'raping',
  'anal',
  'anus',
  'boob',
  'boobs',
  'tit',
  'tits',
  'titty',
  'titties',
  'twat',
  'wank',
  'wanker',
  'prick',
  'pussy',
  'pussies',
  'slutty',
  'skank',
  'kys',
  'stfu',
  'milf',
  'dilf',
  'nsfw',
  'thot',
]);

const LEET_CHAR_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '+': 't',
  '|': 'i',
};

function decodeLeetAndDiacritics(input: string): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  let out = '';
  for (const ch of normalized) {
    out += LEET_CHAR_MAP[ch] ?? ch;
  }
  return out;
}

function collapseRuns(str: string, maxRun: number): string {
  let out = '';
  let prev = '';
  let count = 0;
  for (const ch of str) {
    if (ch === prev) {
      count++;
      if (count <= maxRun) out += ch;
    } else {
      prev = ch;
      count = 1;
      out += ch;
    }
  }
  return out;
}

export function isInappropriateUsername(raw: string): boolean {
  const decoded = decodeLeetAndDiacritics(raw);

  // 1. Check strict blocked terms on separator-stripped strings (catches f.u.c.k, sh_i_t, f u c k, fuuuuck)
  const stripped = decoded.replace(/[^a-z0-9]/g, '');
  const strippedNoDigits = decoded.replace(/[^a-z]/g, '');
  const candidates = [
    stripped,
    collapseRuns(stripped, 2),
    collapseRuns(stripped, 1),
    strippedNoDigits,
    collapseRuns(strippedNoDigits, 1),
  ];

  for (const cand of candidates) {
    for (const term of STRICT_BLOCKED_TERMS) {
      if (cand.includes(term)) {
        return true;
      }
    }
  }

  // 2. Token-level checks on normalized separators and camelCase boundaries
  const camelSplit = decoded.replace(/([a-z])([0-9])|([0-9])([a-z])/g, '$1$3 $2$4');
  const rawTokens = camelSplit.split(/[^a-z]+/).filter(Boolean);
  for (const tok of rawTokens) {
    if (
      TOKEN_BLOCKED_TERMS.has(tok) ||
      TOKEN_BLOCKED_TERMS.has(collapseRuns(tok, 2)) ||
      TOKEN_BLOCKED_TERMS.has(collapseRuns(tok, 1))
    ) {
      return true;
    }
  }

  // 3. Catch spaced-out single letters like "a s s" or "c o c k"
  let singleLetterRun = '';
  for (const tok of rawTokens) {
    if (tok.length === 1) {
      singleLetterRun += tok;
    } else {
      if (singleLetterRun.length >= 3 && TOKEN_BLOCKED_TERMS.has(singleLetterRun)) {
        return true;
      }
      singleLetterRun = '';
    }
  }
  if (singleLetterRun.length >= 3 && TOKEN_BLOCKED_TERMS.has(singleLetterRun)) {
    return true;
  }

  return false;
}

export function validateUsername(raw: string): UsernameValidationResult {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);

  if (!cleaned) {
    return { ok: false, cleaned: '', reason: 'Username required' };
  }

  if (isInappropriateUsername(cleaned)) {
    return { ok: false, cleaned, reason: 'Inappropriate username' };
  }

  return { ok: true, cleaned };
}
