/** French voice of the phone. Works offline with the voices iOS already has. */

const synth = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

let french: SpeechSynthesisVoice | null = null;

function findVoice(): SpeechSynthesisVoice | null {
  if (french) return french;
  const voices = synth()?.getVoices() ?? [];
  french = voices.find((v) => v.lang === 'fr-FR' && v.localService) ?? voices.find((v) => v.lang.startsWith('fr')) ?? null;
  return french;
}

/** iOS only lets a page speak after it spoke once inside a tap */
export function unlockVoice(): void {
  const engine = synth();
  if (!engine) return;
  findVoice();
  const silent = new SpeechSynthesisUtterance(' ');
  silent.volume = 0;
  silent.lang = 'fr-FR';
  engine.speak(silent);
}

/** An urgent text replaces what is being said; the others are skipped rather than said too late */
export function speak(text: string, urgent: boolean): void {
  const engine = synth();
  if (!engine) return;
  if (engine.speaking || engine.pending) {
    if (!urgent) return;
    engine.cancel();
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.voice = findVoice();
  utterance.rate = 1.1;
  engine.speak(utterance);
}

export const stopVoice = (): void => synth()?.cancel();
