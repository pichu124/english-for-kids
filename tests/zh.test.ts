/** The Chinese app: content, speaking check, reviews, pitch. */
// @ts-expect-error node types are not part of the app's setup
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allLines, bestMatch, confusable, digitsToHan, hanOf, lessons, matchSpoken, plainPy, readings, search, situations, sounds, talks, toneOf, toneSets, withTone, wordOf, words } from '../zh/src/content';
import { curve, pitchTrack, shapeOf } from '../zh/src/pitch';
import { isRight, marks, paper } from '../zh/src/exam';
import { candidates, codeOf } from '../zh/src/typing';
import { pick, reviewQuestions, wordQuestion } from '../zh/src/lesson';
import { groupQuestions, GROUPS, NEED } from '../zh/src/level';
import { drawn, motifs } from '../zh/src/art';
import { tracks } from '../zh/src/free';
import { addDays, backup, due, finish, get, grade, hard, known, note, reset, restore, sanitize } from '../zh/src/store';
// @ts-expect-error a plain script without types
import { address, fileFor, wanted } from '../scripts/zh-voice.mjs';

const SYL = /^(b|p|m|f|d|t|n|l|g|k|h|j|q|x|zh|ch|sh|r|z|c|s|y|w)?(a|o|e|i|u|ü|ai|ei|ao|ou|an|en|ang|eng|er|ong|ia|ie|iao|iu|ian|in|iang|ing|iong|ua|uo|uai|ui|uan|un|uang|ue|üe)$|^r$/;

describe('content', () => {
  it('has one pinyin syllable per character, spelled as real syllables', () => {
    for (const l of allLines) {
      const s = l.py.split(' ');
      expect(s.length, `${l.zh} · ${l.py}`).toBe(hanOf(l.zh).length);
      for (const x of s) expect(plainPy(x), l.zh).toMatch(SYL);
    }
  });
  it('writes the sound changes: 不 → bú before tone 4, 一 → yí / yì', () => {
    for (const l of allLines) {
      const c = hanOf(l.zh), s = l.py.split(' ');
      c.forEach((x, i) => {
        if (x === '不' && c[i + 1] && l.zh.includes(x + c[i + 1]) && toneOf(s[i + 1]) === 4) expect(s[i], l.zh).toBe('bú');
        if (x === '一' && c[i + 1] === '点' && c[i - 1] !== '十') expect(s[i], l.zh).toBe('yì');
        if (x === '一' && c[i + 1] === '个' && c[i - 1] !== '十') expect(s[i], l.zh).toBe('yí');
      });
    }
  });
  it('uses only characters already taught', () => {
    const seen = new Set('您阿兰王明没李小美了');
    for (const l of lessons) {
      [...l.words, ...(l.extra ?? [])].forEach((w) => hanOf(w.zh).forEach((c) => seen.add(c)));
      const lines = [...l.dialogue.map((d) => d.zh), ...l.words.flatMap((w) => (w.ex ? [w.ex.zh] : [])), ...l.grammar.examples.map((e) => e.zh), ...l.speak.map((e) => e.zh), ...l.order.map((o) => o.parts.join('')), ...l.grammar.quiz.flatMap((q) => q.options)];
      for (const x of lines) for (const c of hanOf(x)) expect(seen.has(c), `bài ${l.id}: ${c} trong ${x}`).toBe(true);
    }
  });
  it('has complete exercises', () => {
    expect(new Set(words.map((w) => w.zh)).size).toBe(words.length);
    for (const l of lessons) {
      for (const q of l.grammar.quiz) { expect(q.options).toContain(q.answer); expect(new Set(q.options).size).toBe(q.options.length); }
      for (const o of l.order) expect(o.parts.length).toBeGreaterThan(2);
      for (const d of l.dialogue) expect(l.cast[d.who]).toBeTruthy();
    }
    for (const c of Object.values(toneSets)) expect([...c].length).toBe(4);
    for (const s of sounds) for (const b of s.blocks) if (b.type === 'pairs') for (const [x, y] of b.pairs) expect(x.py).not.toBe(y.py);
  });
  it('ships the strokes and the font characters it needs', () => {
    for (const l of lessons) for (const w of l.write) expect(existsSync(`zh/public/strokes/${w.zh.codePointAt(0)!.toString(16)}.json`), w.zh).toBe(true);
    expect(existsSync('zh/public/strokes/ARPHICPL.TXT')).toBe(true);
  });
  it('has a recording for every line, and no stray files', () => {
    const lines = JSON.parse(readFileSync('zh/public/audio/manifest.json', 'utf8')).lines;
    const missing = (wanted() as { key: string }[]).filter((w) => !existsSync(`zh/public/audio/${fileFor(w.key)}`) || lines[w.key] !== address(w.key));
    expect(missing.map((w) => w.key)).toEqual([]);
    expect(readdirSync('zh/public/audio').filter((f: string) => f.endsWith('.mp3')).length).toBe(Object.keys(lines).length);
  });
});

describe('beside the lessons', () => {
  it('has readings and role plays with clear answers, each after a real lesson', () => {
    for (const x of [...readings, ...situations, ...talks]) expect(lessons.some((l) => l.id === String(x.after)), x.id).toBe(true);
    for (const r of [...readings, ...talks]) for (const q of r.quiz) expect(new Set(q.options).size, q.q).toBe(3);
    for (const s of situations) for (const t of s.turns) if (!t.they) { expect(t.no!.length).toBe(2); expect(new Set([t.say!.zh, ...t.no!.map((n) => n.zh)]).size).toBe(3); expect(t.no!.every((n) => n.why)).toBe(true); }
  });
  it('types every word: no tones, v for ü, first letters too', () => {
    expect([codeOf('nǚ ér'), codeOf('nǐ hǎo'), codeOf('yì diǎn r')]).toEqual(['nver', 'nihao', 'yidianr']);
    for (const w of words) expect(candidates(codeOf(w.py), words).map((x) => x.zh), w.zh).toContain(w.zh);
    expect(candidates('zg', words).map((w) => w.zh)).toContain('中国');
    expect([candidates('', words), candidates('zzz', words)]).toEqual([[], []]);
  });
});

describe('pictures', () => {
  it('has a drawn picture for every lesson, reading, role play and talk', () => {
    const ids = [...lessons, ...readings, ...situations, ...talks].map((x) => x.id);
    expect(ids.filter((id) => !motifs.includes(drawn(id) ?? ''))).toEqual([]);
  });
});

describe('mock test', () => {
  it('makes a full paper for every level, every question answerable', () => {
    for (const level of [1, 2, 3, 4]) for (let i = 0; i < 15; i++) {
      const items = paper(level);
      expect(items.length, `HSK ${level}`).toBeGreaterThan(20);
      expect(new Set(items.map((q) => q.part))).toEqual(new Set(['Nghe', 'Đọc', 'Viết']));
      for (const q of items) {
        expect(isRight(q, q.answer), q.answer).toBe(true);
        expect(isRight(q, undefined)).toBe(false);
        if (q.options) { const v = q.options.map((o) => o.value); expect(new Set(v).size, v.join(' | ')).toBe(v.length); expect(v).toContain(q.answer); }
      }
      expect(marks(items, items.map((q) => q.answer)).score).toBe(100);
      expect(marks(items, items.map(() => undefined)).score).toBe(0);
    }
  });
  it('counts the parts equally', () => {
    const items = paper(1);
    expect(marks(items, items.map((q) => (q.part === 'Nghe' ? q.answer : undefined))).score).toBe(33);
  });
});

describe('dictionary', () => {
  const first = (q: string) => search(q).words[0]?.zh;
  it('finds a word by characters, pinyin, Vietnamese and Hán Việt, accents or not', () => {
    expect(first('医院')).toBe('医院');
    for (const q of ['yīyuàn', 'yi yuan', 'yiyuan', 'bệnh viện', 'benh vien', 'y viện']) expect(search(q).words.slice(0, 3).map((w) => w.zh), q).toContain('医院');
    expect(first('mua')).toBe('买');
    expect(first('bán')).toBe('卖');
    expect(first('đường')).toBe('路');
    expect(search('nǚ').words.map((w) => w.zh)).toContain('女');
  });
  it('shows sentences, and nothing for nonsense', () => {
    expect(search('医院').lines.length).toBeGreaterThan(1);
    expect(search('医院').lines.every((l) => l.zh.includes('医院'))).toBe(true);
    for (const q of ['', '  ', 'zzzz', '(', '\\']) expect(search(q)).toEqual({ words: [], lines: [] });
  });
  it('keeps look-alike answers out of one question', () => {
    const w = (zh: string) => wordOf(zh)!;
    // two words for "if": both may be wrong answers to a third word, but never side by side
    for (let i = 0; i < 50; i++) expect(pick(w('名字'), ['如果', '要是', '猫', '狗'].map(w)).filter((x) => /nếu/.test(x.vi)).length).toBeLessThan(2);
    for (const x of words.filter((_, i) => i % 7 === 0)) { const o = [x, ...pick(x, words)]; expect(o.length, x.zh).toBe(4); expect(new Set(o.map((y) => y.vi)).size, x.zh).toBe(4); }
    expect([confusable(w('这儿'), w('这里')), confusable(w('他'), w('她')), confusable(w('外边'), w('外面')), confusable(w('猫'), w('狗'))]).toEqual([true, true, true, false]);
  });
});

describe('placement test', () => {
  it('covers every lesson once, with four answerable questions a group', () => {
    expect(GROUPS.flat().map((l) => l.id)).toEqual(lessons.map((l) => l.id));
    for (const g of GROUPS) for (let i = 0; i < 20; i++) {
      const qs = groupQuestions(g);
      expect(qs.length).toBe(NEED + 1);
      for (const q of qs) { const v = q.options.map((o) => o.value); expect(new Set(v).size).toBe(5); expect(v).toContain(q.answer); }
    }
  });
  it('spreads known words over the coming weeks and keeps earlier progress', () => {
    reset();
    get().cards['你'] = { box: 2, due: '2026-01-01' };
    known(['1', '2'], lessons.slice(0, 2).flatMap((l) => l.words.map((w) => w.zh)));
    expect(get().cards['你'].box).toBe(2);
    expect(get().done).toEqual({ 'bai-1': 1, 'bai-2': 1 });
    const dues = Object.values(get().cards).map((c) => c.due);
    expect(dues.filter((d) => d === addDays(3)).length).toBe(12);
    reset();
  });
});

describe('pinyin helpers', () => {
  it('reads and writes tones', () => {
    expect(['mā', 'má', 'mǎ', 'mà', 'ma', 'nǚ', 'r'].map(toneOf)).toEqual([1, 2, 3, 4, 5, 3, 5]);
    expect([withTone('xie', 4), withTone('hao', 3), withTone('gui', 4), withTone('liu', 4), withTone('kou', 3), withTone('nü', 3)]).toEqual(['xiè', 'hǎo', 'guì', 'liù', 'kǒu', 'nǚ']);
    for (const l of allLines) for (const s of l.py.split(' ')) expect(withTone(plainPy(s), toneOf(s))).toBe(s);
  });
});

describe('speaking check', () => {
  it('accepts homophones and digits', () => {
    expect(matchSpoken('他是谁？', '她是谁')).toEqual([true, true, true]);
    expect(matchSpoken('他二十八岁。', '他28岁').every(Boolean)).toBe(true);
    expect(matchSpoken('现在两点半。', '现在2点半').every(Boolean)).toBe(true);
    expect(digitsToHan('10点 12块 99')).toBe('十点 十二块 九十九');
  });
  it('marks only what was heard', () => {
    expect(matchSpoken('我是越南人。', '我是中国人')).toEqual([true, true, false, false, true]);
    expect(matchSpoken('你好！', '')).toEqual([false, false]);
    expect(bestMatch('你好', ['哈喽', '你好']).ok).toEqual([true, true]);
  });
});

describe('progress', () => {
  it('survives damaged data', () => {
    expect(sanitize(null).settings.rate).toBe(1);
    const s = sanitize({ done: { 'bai-1': 2, x: 'no' }, cards: { 你: { box: 99, due: '2026-01-02' }, 好: { box: 1, due: 'later' } }, settings: { rate: 50, pinyin: false } });
    expect(s).toMatchObject({ done: { 'bai-1': 2 }, cards: { 你: { box: 7, due: '2026-01-02' } }, settings: { rate: 1, pinyin: false } });
    expect(s.cards['好']).toBeUndefined();
  });
});

describe('forgotten words', () => {
  it('collects words missed more than once, and lets them go when they are known', () => {
    reset();
    grade('你', false);
    expect(hard()).toEqual([]);
    grade('你', true); grade('你', false); note('好', false); note('好', false);
    expect(hard()).toEqual(['好', '你']);
    note('你', true); note('好', true); note('好', true);
    expect(hard()).toEqual([]);
    expect(get().cards['好']).toBeUndefined();
    reset();
  });
});

describe('mock tests', () => {
  it('bring another talk and story while there are some left', () => {
    for (const level of [1, 2, 3, 4]) {
      const ids = () => paper(level).flatMap((q) => [q.talk?.id, q.reading?.id]).filter(Boolean);
      const a = new Set(ids()), b = ids();
      expect(b.some((x) => a.has(x)), `HSK ${level}`).toBe(false);
    }
  });
});

describe('reviews', () => {
  it('has a question of every kind for every word, with the answer among the options', () => {
    for (const w of words) for (const k of ['nghia', 'nghe', 'chu', 'thanh'] as const) {
      const q = wordQuestion(w, k, words), v = q.options.map((o) => o.value);
      expect(v.filter((x) => x === q.answer).length, `${w.zh} ${k}`).toBe(1);
      expect(new Set(v).size, `${w.zh} ${k}`).toBe(4);
    }
  }, 30_000); // every word × 4: several seconds on a slow computer
  it('offers only words already met as wrong answers', () => {
    reset();
    finish('bai-1'); finish('bai-2');
    const met = new Set(words.filter((w) => +w.lesson <= 2).map((w) => w.zh));
    for (const zh of ['你', '我', '是']) grade(zh, true);
    const out = reviewQuestions(['你', '我', '是']).filter((q) => q.answer in get().cards).flatMap((q) => q.options.filter((o) => !met.has(o.value)));
    expect(out).toEqual([]);
    reset();
  });
  it('puts missed words before a long queue', () => {
    reset();
    known([], ['一', '二', '三']);
    grade('你', false);
    for (const c of Object.values(get().cards)) c.due = addDays(-9);
    get().cards['你'].due = addDays(0);
    expect(due()[0]).toBe('你');
    reset();
  });
});

describe('moving to another device', () => {
  it('lets the later answer win, so an old file never brings back a forgotten word as known', () => {
    reset();
    grade('你', true); grade('你', true);
    const old = JSON.parse(backup());
    old.state.cards['你'] = { box: 6, due: addDays(50), at: addDays(-20) };
    grade('你', false);
    restore(JSON.stringify(old));
    expect(get().cards['你'].box).toBe(1);
    reset();
  });
  it('joins the progress of two devices and loses nothing', () => {
    reset();
    finish('bai-1'); finish('bai-2'); grade('你', true); grade('你', true); grade('是', true);
    const file = backup();
    reset();
    finish('bai-3'); grade('你', true); grade('是', true); grade('是', true); grade('是', true);
    expect(restore(file)).toEqual({ lessons: 3, words: 2 });
    expect([get().cards['你'].box, get().cards['是'].box]).toEqual([2, 3]);
    const before = JSON.stringify(get());
    for (const bad of ['', '{', '[]', '{"app":"bix-english","state":{}}', '{"app":"tieng-trung-moi-ngay"}']) expect(restore(bad)).toBeNull();
    expect(JSON.stringify(get())).toBe(before);
    reset();
  });
});

describe('hands-free listening', () => {
  it('plays only what was learnt, forgotten words first, and every line has a recording', () => {
    reset();
    for (const m of ['tu', 'thoai', 'truyen'] as const) expect(tracks(m).length, m).toBeGreaterThan(3);
    finish('bai-7'); finish('d1'); grade('猫', true); grade('你', true); note('猫', false); note('猫', false);
    expect(tracks('tu').map((t) => t.zh)).toEqual(['猫', '你']);
    expect(tracks('thoai').every((t) => t.from.startsWith('Bài 7.'))).toBe(true);
    const have = new Set(Object.keys(JSON.parse(readFileSync('zh/public/audio/manifest.json', 'utf8')).lines));
    for (const m of ['tu', 'thoai', 'truyen'] as const) for (const t of tracks(m)) for (const x of t.says) expect(have.has(x.v === 'm' ? `${x.zh}|m` : x.zh), x.zh).toBe(true);
    reset();
  });
});

describe('pitch', () => {
  /** A buzzy voice following a pitch line (Hz over 0…1). */
  const voice = (hz: (t: number) => number, sec = 0.5, rate = 48000) => {
    const x = new Float32Array(Math.round((sec + 0.4) * rate));
    let ph = 0;
    for (let i = 0; i < sec * rate; i++) {
      const t = i / (sec * rate);
      ph += hz(t) / rate;
      const env = Math.min(1, t * 12, (1 - t) * 12);
      x[Math.round(0.2 * rate) + i] = 0.2 * env * [1, 0.6, 0.4, 0.25, 0.15].reduce((s, a, k) => s + a * Math.sin(2 * Math.PI * ph * (k + 1)), 0);
    }
    return x;
  };
  const shape = (f: (t: number) => number, base: number, rate = 48000) => shapeOf(curve(pitchTrack(voice((t) => base * 2 ** (f(t) / 12), 0.5, rate), rate)));
  it('finds the four tones in a low and a high voice', () => {
    for (const base of [110, 240]) for (const rate of [44100, 48000]) {
      expect(shape(() => 5, base, rate)).toBe(1);
      expect(shape((t) => 7 * t, base, rate)).toBe(2);
      expect(shape((t) => (t < 0.5 ? -10 * t : -5 + 12 * (t - 0.5)), base, rate)).toBe(3);
      expect(shape((t) => 7 - 11 * t, base, rate)).toBe(4);
    }
  });
  it('says nothing about silence', () => { expect(shapeOf(curve(pitchTrack(new Float32Array(48000), 48000)))).toBe(0); });
});
