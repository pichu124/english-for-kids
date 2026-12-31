#!/usr/bin/env python3
"""Lessons 6 and up of the Chinese app: zh/content/src/*.txt → zh/content/lessons/<n>.json.

  python3 scripts/zh-lessons.py            build and report problems
  python3 scripts/zh-lessons.py --check    also compare every pinyin with pypinyin (pip install pypinyin)

(Lessons 1 to 5 are written by hand as JSON.) One line per item, fields separated by "|":
  # id|title|name in Vietnamese|goal|scene|speaker A,voice|speaker B,voice[|level]
  D who|Chinese|Vietnamese                      dialogue
  W word|pinyin|Han-Viet|meaning|example|its meaning|note      new word (from the example on: optional)
  X word|pinyin|Han-Viet|meaning                helper word, explained under the dialogue, taught later or never
  G title · B paragraph · E Chinese|Vietnamese  grammar
  Q question|meaning|right,wrong,wrong[|plain]  O pieces in order|meaning|other right order
  S 1,3,4  dialogue lines to say                H character|hint for writing
Pinyin of sentences comes from the words of the course (longest match) and the rules for 不 and 一.
Readings, situations and listening: zh/content/src/more/{doc,noi,nghe}.txt → zh/content/more/*.json.
  # id|title|name in Vietnamese|after lesson|voice               T Chinese|Vietnamese   Q question|right;wrong;wrong
  # id|name in Vietnamese|title|after lesson|scene|who,voice     T they say   Y what to say, in Vietnamese|line|meaning
  # id|name in Vietnamese|after lesson|A,voice|B,voice         T A|Chinese|Vietnamese   Q as in readings
  N an unsuitable line|why (two after each Y)                    X helper word, as above
A sentence that needs another reading: write it in braces after the character, 长{zhǎng}.
"""
import glob, json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'zh', 'content')
HAN = re.compile('[\u4e00-\u9fff]')
TONE4 = re.compile('[àèìòùǜ]')
NAMES = {'阿兰': 'ā lán', '王明': 'wáng míng', '王': 'wáng', '李': 'lǐ', '小美': 'xiǎo měi', '您': 'nín', '了': 'le', '没': 'méi', '过': 'guo', '儿': 'r', '跳': 'tiào', '不同意': 'bù tóng yì', '扫地': 'sǎo dì', '假': 'jià', '做客户': 'zuò kè hù', '过马路': 'guò mǎ lù', '十分钟': 'shí fēn zhōng', '不了解': 'bù liǎo jiě', '今晚': 'jīn wǎn', '写作文': 'xiě zuò wén', '全校': 'quán xiào'}
problems = []

def load(f): return json.load(open(f, encoding='utf8'))
def han(s): return HAN.findall(s)

class Book:
    def __init__(self): self.d = dict(NAMES)
    def add(self, zh, py): self.d.setdefault(zh, py)
    def read(self, text, where):
        """(clean text, pinyin)"""
        forced = {}
        clean = ''
        for m in re.finditer(r'(.)(?:\{([^}]*)\})?', text):
            if m[2]: forced[len(clean)] = m[2]
            clean += m[1]
        out, i = [], 0  # [char, syllable, from a word of 2+ characters]
        while i < len(clean):
            if not HAN.match(clean[i]): out.append(None); i += 1; continue
            for n in range(min(6, len(clean) - i), 0, -1):
                w = clean[i:i + n]
                if w in self.d: break
            else: problems.append(f'{where}: chưa có pinyin cho {clean[i]} trong {clean}'); out.append([clean[i], '?', False]); i += 1; continue
            for c, s in zip(w, self.d[w].split(' ')): out.append([c, s, n > 1])
            i += n
        for k, v in forced.items(): out[k][1] = v
        for k, x in enumerate(out):
            if not x or k in forced: continue
            nxt = out[k + 1] if k + 1 < len(out) else None
            prev = out[k - 1] if k else None
            if x[0] == '不' and nxt and x[1] in ('bù', 'bú'): x[1] = 'bú' if TONE4.search(nxt[1]) else 'bù'
            if x[0] == '一' and not x[2]:
                ordinal = (prev and prev[0] in '第十期零百') or not nxt or nxt[0] in '月号日二三四五六七八九'
                x[1] = 'yī' if ordinal else 'yí' if TONE4.search(nxt[1]) or nxt[0] == '个' else 'yì'
        return clean, ' '.join(x[1] for x in out if x)

def parse():
    lessons = []
    for f in sorted(glob.glob(ROOT + '/src/*.txt')):
        for n, raw in enumerate(open(f, encoding='utf8'), 1):
            raw = raw.rstrip('\n')
            if not raw.strip(): continue
            k, rest = raw[0], raw[2:].split('|')
            at = f'{os.path.basename(f)}:{n}'
            if k == '#': lessons.append(dict(head=rest, rows=[], level=int(re.search(r'\d', os.path.basename(f))[0])))
            else: lessons[-1]['rows'].append((k, rest, at))
    return sorted(lessons, key=lambda l: int(l['head'][0]))

def extras(book, upto):
    """Readings and situations; returns their lines for the pinyin check."""
    lines = []
    os.makedirs(ROOT + '/more', exist_ok=True)
    for f in ('doc', 'noi', 'nghe'):
        items = []
        for n, raw in enumerate(open(f'{ROOT}/src/more/{f}.txt', encoding='utf8'), 1):
            raw = raw.rstrip('\n')
            if not raw.strip(): continue
            k, r, at = raw[0], raw[2:].split('|'), f'{f}.txt:{n}'
            if k == '#': items.append((r, [])); continue
            items[-1][1].append((k, r, at))
            if k == 'X':
                if len(r[1].split(' ')) != len(han(r[0])): problems.append(f'{at}: số âm không khớp: {r[0]} {r[1]}')
        out = []
        for head, rows in items:
            after = int(head[2 if f == 'nghe' else 3])
            local = Book(); local.d = {**book.d, **{r[0]: r[1] for k, r, _ in rows if k == 'X'}}
            seen = upto[after] | set(''.join(r[0] for k, r, _ in rows if k == 'X'))
            def line(zh, vi, at):
                t, py = local.read(zh, at)
                miss = [c for c in han(t) if c not in seen]
                if miss: problems.append(f'{at}: {"".join(miss)} chưa dạy tới bài {after}, trong {t}')
                x = dict(zh=t, py=py, vi=vi); lines.append(dict(x, id=head[0])); return x
            extra = [dict(zh=r[0], py=r[1], hv=r[2], vi=r[3]) for k, r, _ in rows if k == 'X']
            if f == 'doc':
                item = dict(id=head[0], title=head[1], titlePy=local.read(head[1], head[0])[1], titleVi=head[2], after=int(head[3]), v=head[4],
                            lines=[line(r[0], r[1], at) for k, r, at in rows if k == 'T'], quiz=[dict(q=r[0], options=r[1].split(';')) for k, r, _ in rows if k == 'Q'])
                if any(len(q['options']) != 3 for q in item['quiz']) or len(item['quiz']) < 3: problems.append(f'{head[0]}: thiếu câu hỏi')
            elif f == 'nghe':
                cast = {k: dict(name=x.split(',')[0], v=x.split(',')[1]) for k, x in (('A', head[3]), ('B', head[4]))}
                item = dict(id=head[0], titleVi=head[1], after=after, cast=cast, lines=[dict(who=r[0], **line(r[1], r[2], at)) for k, r, at in rows if k == 'T'], quiz=[dict(q=r[0], options=r[1].split(';')) for k, r, _ in rows if k == 'Q'])
                if any(len(q['options']) != 3 for q in item['quiz']) or len(item['quiz']) < 2: problems.append(f'{head[0]}: thiếu câu hỏi')
            else:
                turns = []
                for k, r, at in rows:
                    if k == 'T': turns.append(dict(they=line(r[0], r[1], at)))
                    if k == 'Y': turns.append(dict(want=r[0], say=line(r[1], r[2], at), no=[]))
                    if k == 'N': turns[-1]['no'].append(dict(zh=(x := line(r[0], '', at))['zh'], py=x['py'], why=r[1]))
                if any('no' in x and len(x['no']) != 2 for x in turns): problems.append(f'{head[0]}: mỗi lượt cần hai câu không hợp')
                item = dict(id=head[0], titleVi=head[1], title=head[2], titlePy=local.read(head[2], head[0])[1], after=int(head[3]), scene=head[4], who=head[5].split(',')[0], v=head[5].split(',')[1], turns=turns)
            if extra: item['extra'] = extra
            out.append(item)
        json.dump(out, open(f'{ROOT}/more/{f}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
        print(f'{f}: {len(out)}')
    return lines

def main():
    book, seen, taught = Book(), set('阿兰王明李您没了小美'), {}
    old = sorted((load(f) for f in glob.glob(ROOT + '/lessons/*.json') if int(re.search(r'(\d+)\.json', f)[1]) <= 5), key=lambda l: int(l['id']))
    for l in old:
        for w in l['words']: book.add(w['zh'], w['py']); seen |= set(han(w['zh'])); taught[w['zh']] = l['id']
    src = parse()
    for l in src:
        for k, r, at in l['rows']:
            if k in 'WX': book.add(r[0], r[1])
    made, upto = [], {}
    for l in src:
        id_, title, name, goal, scene, a, b = l['head'][:7]
        rows = lambda k: [(r, at) for kk, r, at in l['rows'] if kk == k]
        def line(zh, vi, at):
            t, py = book.read(zh, at)
            return dict(zh=t, py=py, vi=vi)
        words, extra = [], []
        for r, at in rows('W') + rows('X'):
            r = r + [''] * (7 - len(r))
            w = dict(zh=r[0], py=r[1], hv=r[2], vi=r[3])
            if len(r[1].split(' ')) != len(han(r[0])): problems.append(f'{at}: số âm không khớp: {r[0]} {r[1]}')
            seen.update(han(r[0]))
            if (r, at) and any(r[0] == x[0][0] and at == x[1] for x in rows('X')): extra.append({k: v for k, v in w.items() if v}); continue
            if r[0] in taught: problems.append(f'{at}: {r[0]} đã dạy ở bài {taught[r[0]]}')
            taught[r[0]] = id_
            if r[4]: w['ex'] = line(r[4], r[5], at)
            if r[4] and r[0] not in r[4]: problems.append(f'{at}: ví dụ không có từ {r[0]}: {r[4]}')
            w['note'] = r[6]
            words.append({k: v for k, v in w.items() if v})
        dialogue = [dict(who=r[0], **line(r[1], r[2], at)) for r, at in rows('D')]
        S = rows('S')[0][0][0].split(',')
        quiz = []
        for r, at in rows('Q'):
            o = r[2].split(',')
            q = dict(q=r[0], options=o, answer=o[0])
            if r[1]: q['vi'] = r[1]
            if len(r) > 3: q['plain'] = True
            quiz.append(q)
        order = []
        for r, at in rows('O'):
            m = re.match(r'(.*?)([。？！])$', r[0])
            o = dict(parts=m[1].split(' '), end=m[2], vi=r[1])
            if len(r) > 2: o['alt'] = r[2:]; assert all(sorted(x) == sorted(''.join(o['parts'])) for x in r[2:]), at
            order.append(o)
        out = dict(id=id_, level=l['level'], title=title, titlePy=book.read(title, 'tên bài ' + id_)[1], titleVi=name, goal=goal, scene=scene,
                   cast={k: dict(name=x.split(',')[0], v=x.split(',')[1]) for k, x in (('A', a), ('B', b))},
                   dialogue=dialogue, words=words, **({'extra': extra} if extra else {}),
                   grammar=dict(title=rows('G')[0][0][0], body=[r[0] for r, _ in rows('B')], examples=[line(r[0], r[1], at) for r, at in rows('E')], quiz=quiz),
                   order=order, speak=[{k: v for k, v in dialogue[int(i) - 1].items() if k != 'who'} for i in S], write=[dict(zh=r[0], hint=r[1]) for r, _ in rows('H')])
        lines = [d['zh'] for d in dialogue] + [w['ex']['zh'] for w in words if 'ex' in w] + [e['zh'] for e in out['grammar']['examples']] + [''.join(o['parts']) for o in order] + [x for q in quiz for x in q['options']]
        for t in lines:
            miss = [c for c in han(t) if c not in seen]
            if miss: problems.append(f'bài {id_}: {"".join(miss)} chưa dạy, trong {t}')
        used = ''.join(d['zh'] for d in dialogue)
        if len(words) > 9 and sum(w['zh'] in used for w in words) < 5: problems.append(f'bài {id_}: hội thoại dùng quá ít từ mới')
        for w in out['write']:
            if w['zh'] not in seen: problems.append(f'bài {id_}: viết {w["zh"]} chưa dạy')
        made.append(out)
        upto[int(id_)] = set(seen)
        json.dump(out, open(f'{ROOT}/lessons/{id_}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    more = extras(book, upto)
    if '--check' in sys.argv:
        from pypinyin import pinyin, Style
        done = set()
        for l in made:
            for x in l['dialogue'] + [w['ex'] for w in l['words'] if 'ex' in w] + l['grammar']['examples'] + [dict(zh=w['zh'], py=w['py']) for w in l['words']] + (more if l is made[-1] else []):
                if x['zh'] in done: continue
                done.add(x['zh'])
                theirs = [p[0] for p in pinyin(''.join(han(x['zh'])), style=Style.TONE)]
                diff = [f'{c}:{m}/{t}' for c, m, t in zip(han(x['zh']), x['py'].split(' '), theirs) if m != t and c not in '一不' and not (c == '儿')]
                if diff: print('  ?', x.get('id', l['id']), x['zh'], ' '.join(diff))
    print(len(made), 'bài,', sum(len(l['words']) for l in made), 'từ mới, tổng', len(taught))
    for p in problems: print('LỖI', p)
    return taught

if __name__ == '__main__':
    t = main()
    if '--hsk' in sys.argv:
        for lv in (1, 2, 3, 4):
            want = [x['simplified'] for x in load(sys.argv[sys.argv.index('--hsk') + 1] + f'/{lv}.json')]
            print(f'HSK {lv} thiếu:', ' '.join(w for w in want if w not in t))
    sys.exit(bool(problems))
