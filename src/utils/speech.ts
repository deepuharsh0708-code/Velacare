export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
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

  const cleaned = text.replace(/[*#`]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleaned);
  const containsDevanagari = /[\u0900-\u097F]/.test(cleaned);
  const targetLang = language === 'hi' || containsDevanagari ? 'hi-IN' : 'en-IN';
  utterance.lang = targetLang;
  utterance.rate = 0.96;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    const exact = voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.slice(0, 2).toLowerCase()));
    if (exact) {
      utterance.voice = exact;
    }
  }

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.();

  window.speechSynthesis.speak(utterance);
}
