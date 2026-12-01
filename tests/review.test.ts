import { describe, expect, it } from 'vitest';
import { topics, topicsOfLevel, type LevelId, type Word } from '../src/content';
import { buildTest, distractors } from '../src/lib/mocktest';
import { buildPrep, buildReview, onePerWordAndPicture, pictureKey } from '../src/lib/review';
import { update, wordKey } from '../src/lib/storage';

const LEVELS: LevelId[] = ['L0', 'L1', 'L2', 'L3', 'L4'];
const distinct = (ws: Word[]) => new Set(ws.map(pictureKey)).size === ws.length && new Set(ws.map((w) => w.text)).size === ws.length;

describe('picture rounds never show two options that look the same', () => {
  it('drops a second word with the same picture or spelling', () => {
    const w = (id: string, text: string, emoji: string): Word => ({ id, text, sentence: text, image: { emoji } });
    const out = onePerWordAndPicture([w('mum', 'mum', '👩'), w('woman', 'woman', '👩'), w('dad', 'dad', '👨'), w('dad2', 'dad', '🧔')], (x) => x);
    expect(out.map((x) => x.id)).toEqual(['mum', 'dad']);
  });

  it('review and practice rounds use different pictures', () => {
    for (const level of LEVELS) {
      // only words whose picture another word of the level also uses (mum / woman 👩)
      const all = topicsOfLevel(level).flatMap((t) => t.words.map((w) => ({ key: wordKey(t.id, w.id), w })));
      const shared = all.filter((x) => all.some((y) => y.w.text !== x.w.text && pictureKey(y.w) === pictureKey(x.w)));
      update((s) => {
        s.review = {};
        s.words = {};
        for (const x of shared) {
          s.review[x.key] = { box: 1, due: '2000-01-01' };
          s.words[x.key] = { said: false, tries: 1, slips: 1 };
        }
      });
      const review = buildReview(level);
      if (review) expect(distinct(review.topic.words), level).toBe(true);
      const prep = buildPrep(level);
      if (prep) expect(distinct(prep.topic.words), level).toBe(true);
    }
  });

  it('test distractors skip words with the same picture as the answer', () => {
    const w = (id: string, emoji: string): Word => ({ id, text: id, sentence: id, image: { emoji } });
    const topic = { ...topics[0], words: [w('mum', '👩'), w('woman', '👩'), w('lady', '👩'), w('dad', '👨'), w('man', '👨'), w('cat', '🐱')] };
    const it0 = { topic, word: topic.words[0] };
    for (let i = 0; i < 20; i++) {
      const out = distractors(it0, [], 3);
      expect(distinct([it0.word, ...out])).toBe(true);
      expect(out.map((x) => x.id)).toContain('cat');
      expect(out).toHaveLength(2);
    }
  });

  it('practice test options use different pictures', () => {
    for (const level of ['L2', 'L3', 'L4']) {
      for (let i = 0; i < 30; i++) {
        for (const q of buildTest(level)) {
          if ('options' in q && Array.isArray(q.options)) expect(distinct(q.options as Word[]), `${level} ${q.kind}`).toBe(true);
        }
      }
    }
  });
});
