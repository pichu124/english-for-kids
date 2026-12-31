#!/usr/bin/env python3
"""Fonts and stroke data of the Chinese app: only the characters the course uses.

  python3 scripts/zh-assets.py <LXGWWenKai-Regular.ttf> <hanzi-writer-data dir>

Run again after adding lessons (tests fail when a character is missing). Needs fonttools + brotli.
- Font: LXGW WenKai (SIL OFL 1.1), https://github.com/lxgw/LxgwWenKai. The subset is renamed inside the app ("Chu Han").
- Strokes: hanzi-writer-data (Arphic Public License 1999). The files are copied unchanged, only named by code point.
"""
import glob, json, os, re, shutil, sys
from fontTools import subset

ttf, strokes = sys.argv[1:3]
root = os.path.join(os.path.dirname(__file__), '..', 'zh')
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(root + '/content/**/*.json', recursive=True))
text += ''.join(open(f, encoding='utf8').read() for f in glob.glob(root + '/src/*.ts'))
han = sorted(set(re.findall('[\u4e00-\u9fff]', text)))
opt = subset.Options(flavor='woff2', layout_features=['*'])
font = subset.load_font(ttf, opt)
s = subset.Subsetter(opt)
s.populate(text=''.join(han) + '，。？！、：；…“”《》 0123456789')
s.subset(font)
os.makedirs(root + '/src/fonts', exist_ok=True)
subset.save_font(font, root + '/src/fonts/chu-han.woff2', opt)
out = root + '/public/strokes'
os.makedirs(out, exist_ok=True)
write = sorted({w['zh'] for f in glob.glob(root + '/content/lessons/*.json') for w in json.load(open(f, encoding='utf8'))['write']})
for f in glob.glob(out + '/*.json'): os.remove(f)
for c in write: shutil.copyfile(f'{strokes}/{c}.json', f'{out}/{ord(c):x}.json')
shutil.copyfile(f'{strokes}/ARPHICPL.TXT', out + '/ARPHICPL.TXT')
print(len(han), 'characters in the font,', len(write), 'with strokes')
