import './style.css';
import { h } from '../../src/lib/dom';
import { cancelListening } from '../../src/shared/listen-core';
import { lessons, sounds, toneOf, words } from './content';
import { hush, say } from './audio';
import { addDays, BOXES, dayKey, due, get, grade, reset, save } from './store';
import { btn, contour, han, hanzi, icon, iconBtn, quiz } from './ui';
import { lessonScreen, reviewQuestions } from './lesson';
import { soundScreen } from './sounds';

const app = document.getElementById('app')!;
const top = (title: string) => h('div', { class: 'top' }, iconBtn('back', 'Về trang đầu', () => { location.hash = '#/'; }), h('span', { class: 'stepname' }, title));

function home(): void {
  const s = get(), n = due().length;
  const next = lessons.find((l) => !s.done[`bai-${l.id}`]);
  const heard = sounds.filter((x) => s.done[`am-${x.id}`]).length;
  const row = (href: string, lead: Node, title: string, sub: Node | string, done: boolean, now = false) =>
    h('li', {}, h('a', { href, class: `item${done ? ' done' : ''}${now ? ' now' : ''}` }, lead, h('span', { class: 'txt' }, h('strong', {}, title), h('span', { class: 'sub' }, sub)), done ? h('span', { class: 'tick' }, 'Đã học') : null));
  const cta = n
    ? { href: '#/on', t: `Ôn ${n} từ đến hạn`, d: 'Vài phút trước khi học bài mới.' }
    : !heard && !Object.keys(s.done).length
      ? { href: `#/am/${sounds[0].id}`, t: 'Bắt đầu với 4 thanh', d: 'Mười phút nghe quen tai, rồi vào bài 1.' }
      : next ? { href: `#/bai/${next.id}`, t: `Học bài ${next.id}: ${next.titleVi}`, d: next.goal }
        : { href: '#/tu', t: 'Xem lại sổ từ', d: 'Bạn đã học hết 5 bài của bản thử.' };
  app.replaceChildren(
    h('main', { class: 'home' },
      h('header', { class: 'hero' },
        h('div', { class: 'brand' }, h('span', {}, 'Tiếng Trung mỗi ngày'), h('a', { class: 'ibtn', href: '#/cai-dat', 'aria-label': 'Cài đặt' }, icon('gear'))),
        h('a', { class: 'cta', href: cta.href }, h('strong', {}, cta.t), h('span', {}, cta.d))),
      h('h2', {}, 'Phát âm'),
      h('ul', { class: 'list' }, sounds.map((x) => row(`#/am/${x.id}`, h('span', { class: 'lead', lang: 'zh-Latn' }, x.icon), x.title, x.sub, !!s.done[`am-${x.id}`]))),
      h('h2', {}, 'Bài học HSK 1'),
      h('ul', { class: 'list lessons' }, lessons.map((l) => h('li', {}, h('a', { href: `#/bai/${l.id}`, class: `lesson${s.done[`bai-${l.id}`] ? ' done' : ''}${next === l ? ' now' : ''}` },
        contour(l.titlePy.split(' ').map(toneOf), 'title'), han(l.title, 'mid'), h('strong', {}, `${l.id}. ${l.titleVi}`), h('span', { class: 'sub' }, `${l.words.length} từ`, s.done[`bai-${l.id}`] ? ' · đã học' : ''))))),
      h('p', { class: 'links' }, h('a', { href: '#/tu' }, 'Sổ từ'), h('a', { href: '#/cai-dat' }, 'Cài đặt và giới thiệu')),
      h('p', { class: 'small' }, 'Bản thử: 5 bài phát âm và 5 bài đầu của HSK 1.')));
}

function review(): void {
  const list = due().slice(0, 20);
  const host = h('main', { class: 'step' });
  const bar = h('i', {});
  app.replaceChildren(h('div', { class: 'top' }, iconBtn('close', 'Thoát', () => { location.hash = '#/'; }), h('div', { class: 'segs' }, h('span', { class: 'seg now' }, bar)), h('span', { class: 'stepname' }, 'Ôn')), host);
  const end = (t: string, d: string) => host.replaceChildren(h('header', { class: 'steph' }, h('h1', {}, t), h('p', {}, d)), h('div', { class: 'foot' }, h('a', { class: 'btn main', href: '#/' }, 'Về trang đầu')));
  if (!list.length) return end('Hôm nay không có từ nào đến hạn', Object.keys(get().cards).length ? 'Quay lại ngày mai, hoặc học bài tiếp theo.' : 'Học xong một bài, từ mới sẽ vào đây và quay lại đúng lúc sắp quên.');
  quiz(host, reviewQuestions(list), (r) => {
    for (const [k, ok] of Object.entries(r.byKey)) grade(k, ok);
    save((s) => { s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
    const left = due().length;
    end(`Nhớ ngay ${r.right}/${r.total} từ`, left ? `Còn ${left} từ đến hạn, ôn tiếp nếu bạn còn sức.` : 'Từ nhớ rồi sẽ giãn ra, từ quên quay lại vào ngày mai.');
  }, (p) => bar.style.setProperty('--p', String(p)));
}

function notebook(): void {
  const cards = get().cards, today = dayKey();
  const when = (zh: string) => { const c = cards[zh]; return !c ? 'chưa học' : c.due <= today ? 'ôn hôm nay' : c.due === addDays(1) ? 'ôn ngày mai' : `ôn ${c.due.slice(8)}/${c.due.slice(5, 7)}`; };
  app.replaceChildren(top('Sổ từ'), h('main', { class: 'step page' }, h('header', { class: 'steph' }, h('h1', {}, `Đã học ${Object.keys(cards).length}/${words.length} từ`), h('p', {}, `Trả lời đúng thì từ quay lại sau ${BOXES.slice(1).join(', ')} ngày.`)),
    lessons.map((l) => h('section', {}, h('h2', {}, `Bài ${l.id}. ${l.titleVi}`), h('ul', { class: 'wordlist' }, l.words.map((w) => h('li', { class: cards[w.zh] ? '' : 'new' }, hanzi(w.zh, w.py), h('span', { class: 'vi' }, w.vi, w.hv ? h('small', {}, `Hán Việt: ${w.hv}`) : null, h('small', {}, when(w.zh))), iconBtn('play', `Nghe ${w.zh}`, () => void say(w.zh)))))))));
}

function settings(): void {
  const s = get().settings;
  const box = (k: 'pinyin' | 'vi' | 'write', t: string) => h('label', { class: 'set' }, h('input', { type: 'checkbox', checked: s[k], onchange: (e: Event) => save((x) => { x.settings[k] = (e.target as HTMLInputElement).checked; }) }), t);
  const rates: [number, string][] = [[0.8, 'Chậm'], [1, 'Vừa'], [1.15, 'Nhanh']];
  let sure = false;
  const wipe = btn('Xoá tiến độ trên máy này', () => { if (!sure) { sure = true; wipe.textContent = 'Bấm lần nữa để xoá hẳn'; return; } reset(); location.hash = '#/'; }, 'ghost');
  app.replaceChildren(top('Cài đặt'), h('main', { class: 'step page' }, h('header', { class: 'steph' }, h('h1', {}, 'Cài đặt')),
    h('fieldset', {}, h('legend', {}, 'Tốc độ đọc'), rates.map(([v, t]) => h('label', { class: 'set' }, h('input', { type: 'radio', name: 'rate', checked: Math.abs(s.rate - v) < 0.01, onchange: () => { save((x) => { x.settings.rate = v; }); void say('很高兴认识你。'); } }), t))),
    h('fieldset', {}, h('legend', {}, 'Bài học'), box('pinyin', 'Hiện pinyin trong hội thoại'), box('vi', 'Hiện nghĩa tiếng Việt trong hội thoại'), box('write', 'Có phần viết chữ')),
    h('h2', {}, 'Riêng tư'),
    h('div', { class: 'prose' }, h('p', {}, 'Tiến độ chỉ lưu trên máy này. App không có quảng cáo, không theo dõi, không cần đăng ký.'),
      h('p', {}, 'Phần Soi giọng tính ngay trên máy, bản thu mất khi bạn rời trang. Phần Nói dùng nhận dạng giọng nói của trình duyệt: trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó (Google hoặc Apple) để nhận dạng, app không giữ lại gì.')),
    h('h2', {}, 'Nguồn'),
    h('div', { class: 'prose small' }, h('p', {}, 'Danh sách từ bám theo HSK 1 (chuẩn mới). Âm Hán Việt và ghi chú soạn riêng cho người Việt, đang chờ người giỏi tiếng Trung đọc lại.'),
      h('p', {}, 'Giọng đọc do máy tạo. Chữ Hán: LXGW WenKai (', h('a', { href: './licences/OFL-LXGW-WenKai.txt' }, 'SIL OFL 1.1'), '). Chữ Latin: Source Sans 3 (', h('a', { href: './licences/OFL-Source-Sans-3.txt' }, 'SIL OFL 1.1'), '). Dữ liệu nét chữ: Arphic Technology qua Make Me a Hanzi (', h('a', { href: './strokes/ARPHICPL.TXT' }, 'Arphic Public License'), '). Viết chữ: Hanzi Writer (', h('a', { href: './licences/MIT-Hanzi-Writer.txt' }, 'MIT'), ').')),
    h('div', { class: 'foot' }, wipe)));
}

function route(): void {
  hush();
  cancelListening();
  const [, a, b] = location.hash.split('/');
  const l = a === 'bai' && lessons.find((x) => x.id === b), s = a === 'am' && sounds.find((x) => x.id === b);
  if (l) lessonScreen(l, app);
  else if (s) soundScreen(s, app);
  else if (a === 'on') review();
  else if (a === 'tu') notebook();
  else if (a === 'cai-dat') settings();
  else home();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => undefined));
