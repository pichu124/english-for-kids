import { describe, expect, it } from 'vitest';
import { normalizeLine, splitSentences } from '../src/lib/voice';

describe('recorded voice lines', () => {
  it('normalises text so a line finds its recording', () => {
    expect(normalizeLine("Hello, Bix! It’s HOT!")).toBe("hello bix it's hot");
    expect(normalizeLine('  This is a dog.  ')).toBe('this is a dog');
  });
  it('splits a line into sentences', () => {
    expect(splitSentences('Great job! Find the cat. Where is it?')).toEqual(['Great job!', 'Find the cat.', 'Where is it?']);
    expect(splitSentences('cat')).toEqual(['cat']);
    expect(splitSentences('… ')).toEqual([]);
  });
});

describe('playing a line with recordings', () => {
  it('plays what is recorded and leaves only the rest to the speech engine', async () => {
    const lines = { 'great job': 'great.mp3', 'how are you today': 'how.mp3', 'where is the ruler': 'ruler.mp3' };
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(JSON.stringify({ lines }))) as typeof fetch;
    const { loadVoice, voicePlan: plan } = await import('../src/lib/voice');
    // the pieces without their position in the line (checked separately below)
    const voicePlan = (t: string) => plan(t)?.map(({ at: _at, ...p }) => p) ?? null;
    await loadVoice();
    globalThis.fetch = realFetch;
    // every sentence recorded
    expect(voicePlan('Great job! Where is the ruler?')).toEqual([
      { text: 'Great job!', file: '/audio/great.mp3' },
      { text: 'Where is the ruler?', file: '/audio/ruler.mp3' },
    ]);
    // a name in the sentence: the recorded part, then the name by the engine
    expect(voicePlan('How are you today, Shin?')).toEqual([
      { text: 'How are you today', file: '/audio/how.mp3' },
      { text: 'Shin?' },
    ]);
    // a sentence with no recording is said whole by the engine, between recordings
    expect(voicePlan('Great job! Colour the ball red! Where is the ruler?')).toEqual([
      { text: 'Great job!', file: '/audio/great.mp3' },
      { text: 'Colour the ball red!' },
      { text: 'Where is the ruler?', file: '/audio/ruler.mp3' },
    ]);
    // nothing recorded: the engine says the whole line, as before
    expect(voicePlan('Colour the ball red!')).toBeNull();
    // where each piece starts in the line (to highlight the word being said)
    expect(plan('Great job! Colour the ball red! Where is the ruler?')?.map((p) => p.at)).toEqual([0, 11, 32]);
    expect(plan('How are you today, Shin?')?.map((p) => p.at)).toEqual([0, 19]);
  });
});
