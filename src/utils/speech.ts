export interface SpeechSegment {
  text: string;
  lang: 'hi-IN' | 'en-IN';
}

export interface SpeechSectionItem {
  title: string;
  body: string;
  language?: 'en' | 'hi';
}

const DEVANAGARI_CHAR_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]/;

// Light phonetic map for super-common Hinglish greetings/words so browser TTS reads them
// cleanly as words instead of spelling out single letters if a mixed prompt arrives.
const HINGLISH_FALLBACK_REWRITE: Array<[RegExp, string]> = [
  [/\bbhai\b/gi, 'भाई'],
  [/\bkesa\b/gi, 'कैसा'],
  [/\bkaise\b/gi, 'कैसे'],
  [/\bkaisi\b/gi, 'कैसी'],
  [/\bho\b/gi, 'हो'],
  [/\bhain\b/gi, 'हैं'],
  [/\bhai\b/gi, 'है'],
  [/\bkya\b/gi, 'क्या'],
  [/\bhaal\b/gi, 'हाल'],
  [/\btheek\b/gi, 'ठीक'],
  [/\bthik\b/gi, 'ठीक'],
  [/\bhoon\b/gi, 'हूँ'],
  [/\bmain\b/gi, 'मैं'],
  [/\bmera\b/gi, 'मेरा'],
  [/\bmeri\b/gi, 'मेरी'],
  [/\bdawai\b/gi, 'दवाई'],
  [/\bdawa\b/gi, 'दवा'],
  [/\bkab\b/gi, 'कब'],
  [/\blena\b/gi, 'लेना'],
  [/\bleni\b/gi, 'लेनी'],
  [/\bkhana\b/gi, 'खाना'],
  [/\bkhane\b/gi, 'खाने'],
  [/\bsubah\b/gi, 'सुबह'],
  [/\bshaam\b/gi, 'शाम'],
  [/\braat\b/gi, 'रात'],
  [/\bdard\b/gi, 'दर्द'],
  [/\bbukhar\b/gi, 'बुख़ार'],
  [/\bbukhaar\b/gi, 'बुख़ार'],
  [/\bsar\b/gi, 'सर'],
  [/\bpet\b/gi, 'पेट'],
  [/\bacha\b/gi, 'अच्छा'],
  [/\baccha\b/gi, 'अच्छा'],
  [/\bshukriya\b/gi, 'शुक्रिया'],
  [/\bdhanyawad\b/gi, 'धन्यवाद'],
  [/\bnamaste\b/gi, 'नमस्ते'],
];

export function normalizeSpeechText(raw: string): string {
  return raw
    .replace(/[*#`_~]/g, ' ')
    .replace(/·/g, ', ')
    .replace(/(\d+)\s*mg\b/gi, '$1 milligrams')
    .replace(/(\d+)\s*mcg\b/gi, '$1 micrograms')
    .replace(/(\d+)\s*ml\b/gi, '$1 milliliters')
    .replace(/\bBP\b/g, 'blood pressure')
    .replace(/\bDOB\b/g, 'date of birth')
    .replace(/\s*\/\s*/g, ' or ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function looksLikeHinglish(text: string): boolean {
  const lower = text.toLowerCase();
  const hits = [
    /\bbhai\b/,
    /\bkes[aei]\b/,
    /\bkaise\b/,
    /\bkya\b/,
    /\bhaal\b/,
    /\btheek\b/,
    /\bthik\b/,
    /\bhoon\b/,
    /\bdawa(i)?\b/,
    /\bkab\b/,
    /\blen[aei]\b/,
    /\bsubah\b/,
    /\bshaam\b/,
    /\bbukh?ar\b/,
    /\bdard\b/,
    /\bbatao\b/,
    /\bbataiye\b/,
    /\bsamjha(o|iye)\b/,
    /\bmere\b/,
    /\bmeri\b/,
    /\bmera\b/,
    /\bmujhe\b/,
    /\bchahiye\b/,
    /\bachh?a\b/,
    /\bnamaste\b/,
    /\bshukriya\b/,
  ].filter((re) => re.test(lower)).length;

  return hits >= 1 && !DEVANAGARI_CHAR_RE.test(text);
}

/**
 * Splits mixed Devanagari & Latin text into cleanly routed language segments so that:
 * - Devanagari phrases speak using a Hindi voice (`hi-IN`).
 * - English / Latin medicine names or English sentences ALWAYS speak using an English voice (`en-IN`)
 *   rather than being spelled out letter-by-letter by a Hindi voice engine.
 */
export function splitSpeechSegments(
  rawText: string,
  preferredLanguage: 'en' | 'hi' = 'en',
): SpeechSegment[] {
  let cleaned = normalizeSpeechText(rawText);
  if (!cleaned) return [];

  if (looksLikeHinglish(cleaned)) {
    for (const [pattern, replacement] of HINGLISH_FALLBACK_REWRITE) {
      cleaned = cleaned.replace(pattern, replacement);
    }
  }

  const tokens = cleaned.match(/[\u0900-\u097F]+|[A-Za-z0-9.,!?;:'"()-]+|\s+/g) ?? [cleaned];
  const segments: SpeechSegment[] = [];

  for (const token of tokens) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      if (segments.length > 0) {
        segments[segments.length - 1].text += token;
      }
      continue;
    }

    const isDev = DEVANAGARI_CHAR_RE.test(token);
    const hasLatin = LATIN_WORD_RE.test(token);
    const last = segments[segments.length - 1];
    const targetLang: 'hi-IN' | 'en-IN' = isDev
      ? 'hi-IN'
      : hasLatin
        ? 'en-IN'
        : last
          ? last.lang
          : preferredLanguage === 'hi'
            ? 'hi-IN'
            : 'en-IN';

    if (last && last.lang === targetLang) {
      last.text += token;
    } else {
      segments.push({ text: token, lang: targetLang });
    }
  }

  return segments
    .map((s) => ({ ...s, text: s.text.trim() }))
    .filter((s) => Boolean(s.text));
}

let activePlaybackToken = 0;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeech(): void {
  activePlaybackToken += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function pickVoiceForLang(lang: 'hi-IN' | 'en-IN'): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return undefined;

  if (lang === 'hi-IN') {
    return (
      voices.find((v) => v.lang.toLowerCase() === 'hi-in') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('hi'))
    );
  }
  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-in') ??
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'))
  );
}

function speakSegmentQueue(params: {
  queue: SpeechSegment[];
  token: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const { queue, token, onStart, onEnd, onError } = params;
  if (queue.length === 0) {
    onEnd?.();
    return;
  }

  let started = false;
  let idx = 0;

  const speakNext = () => {
    if (token !== activePlaybackToken) return;
    if (idx >= queue.length) {
      onEnd?.();
      return;
    }

    const seg = queue[idx++];
    const utterance = new SpeechSynthesisUtterance(seg.text);
    utterance.lang = seg.lang;
    utterance.rate = seg.lang === 'hi-IN' ? 0.96 : 0.98;
    const voice = pickVoiceForLang(seg.lang);
    if (voice) {
      utterance.voice = voice;
    }

    utterance.onstart = () => {
      if (token !== activePlaybackToken) return;
      if (!started) {
        started = true;
        onStart?.();
      }
    };

    utterance.onend = () => {
      if (token !== activePlaybackToken) return;
      speakNext();
    };

    utterance.onerror = () => {
      if (token !== activePlaybackToken) return;
      onError?.();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakNext();
}

export function speakText(params: {
  text: string;
  language?: 'en' | 'hi';
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const { text, language = 'en', onStart, onEnd, onError } = params;
  if (!isSpeechSupported()) {
    onError?.();
    return;
  }

  const segments = splitSpeechSegments(text, language);
  if (segments.length === 0) {
    onEnd?.();
    return;
  }

  activePlaybackToken += 1;
  const token = activePlaybackToken;
  window.speechSynthesis.cancel();

  speakSegmentQueue({
    queue: segments,
    token,
    onStart,
    onEnd,
    onError,
  });
}

/**
 * Speaks multiple sections sequentially, clearly announcing each section heading
 * before reading its points/content.
 */
export function speakSections(params: {
  sections: SpeechSectionItem[];
  language?: 'en' | 'hi';
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): void {
  const { sections, language = 'en', onStart, onEnd, onError } = params;
  if (!isSpeechSupported()) {
    onError?.();
    return;
  }

  const queue: SpeechSegment[] = [];
  for (const section of sections) {
    const lang = section.language ?? language;
    const titleText = section.title.trim();
    const bodyText = section.body.trim();
    if (!titleText && !bodyText) continue;

    if (titleText) {
      queue.push(...splitSpeechSegments(`${titleText}.`, lang));
    }
    if (bodyText) {
      queue.push(...splitSpeechSegments(bodyText, lang));
    }
  }

  if (queue.length === 0) {
    onEnd?.();
    return;
  }

  activePlaybackToken += 1;
  const token = activePlaybackToken;
  window.speechSynthesis.cancel();

  speakSegmentQueue({
    queue,
    token,
    onStart,
    onEnd,
    onError,
  });
}
