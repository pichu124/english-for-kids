/** Bix English's one-shot listening: quiets the app, then uses the shared recognizer (src/shared/listen-core.ts). */
import { recognizeOnce, recognitionSupported, type ListenOutcome } from '../shared/listen-core';
import { sfx } from './sfx';
import { getState, SR_MODE_LABEL, type SrMode } from './storage';
import { stopSpeaking } from './tts';

export { cancelListening, recognitionSupported, type ListenOutcome, type ListenTrace } from '../shared/listen-core';

export function listenOnce(opts: {
  timeoutMs?: number;
  /** Sees every interim and final transcript; return true to stop early (the target word was heard). */
  onTranscript?: (alternatives: string[]) => boolean;
  onSpeechStart?: () => void;
  /** Called with every recognizer event (for live diagnostics). */
  onEvent?: (line: string) => void;
  /** Override the saved recognizer mode (the mic test tries both). */
  mode?: SrMode;
  /** Recognition language; '' = device default. Diagnostics only. */
  lang?: string;
}): Promise<ListenOutcome> {
  if (recognitionSupported()) {
    stopSpeaking();
    sfx.pause();
  }
  const mode = opts.mode ?? getState().settings.srMode ?? 'full';
  return recognizeOnce({ ...opts, mode, modeLabel: SR_MODE_LABEL[mode], lang: opts.lang ?? 'en-US' });
}
