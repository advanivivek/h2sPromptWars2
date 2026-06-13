export const WAKE_PHRASES = ["hey ori", "hi ori"] as const;

export function findWakePhrase(transcript: string, customPhrase?: string) {
  const normalized = normalizeSpeech(transcript);
  const phrases = [customPhrase, ...WAKE_PHRASES]
    .filter((phrase): phrase is string => Boolean(phrase))
    .map((phrase) => normalizeSpeech(phrase));

  return phrases.find((phrase) => phrase && containsPhrase(normalized, phrase)) || "";
}

function normalizeSpeech(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(transcript: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)${escaped}(?=\\s|$)`).test(transcript);
}
