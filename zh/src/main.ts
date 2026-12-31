import './style.css';
import { h } from '../../src/lib/dom';
import { cancelListening } from '../../src/shared/listen-core';
import { lessons, levels, readings, situations, sounds, talks, type Lesson } from './content';
import { fetchLines, hush, saved, say } from './audio';
import { dictScreen } from './dict';
import { levelScreen } from './level';
import { freeScreen, hardScreen } from './free';
import { paintTheme } from './theme';
import { addDays, backup, dayKey, due, get, grade, hard, reset, restore, save, type Theme } from './store';
import { btn, cover, han, icon, iconBtn, melody, poster, quiz, tell } from './ui';
import { groundOf, picture } from './art';
import { examList, examScreen } from './exam';
import { hearScreen } from './hear';
import { listScreen, readingScreen, situationScreen, typingScreen } from './more';
import { lessonScreen, reviewQuestions } from './lesson';
import { soundScreen } from './sounds';

const app = document.getElementById('app')!;
/** A page that opens with its own title needs no second one in the bar. */
const bare = () => h('div', { class: 'top bare' }, iconBtn('back', 'Về trang đầu', () => { location.hash = '#/'; }));
const link = (href: string, t: string, cls = 'main') => h('a', { class: `btn ${cls}`, href }, t);

/** This week, Monday to Sunday: a filled box for every day with some study. */
function week(days: Record<string, number>): HTMLElement | null {
  const now = new Date(), from = -((now.getDay() + 6) % 7);
  const row = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((t, i) => ({ t, on: !!days[addDays(from + i)], now: from + i === 0 }));
  const n = row.filter((x) => x.on).length;
  if (!Object.keys(days).length) return null;
  return h('div', { class: 'week' }, h('p', {}, n ? `Tuần này bạn học ${n} ngày` : 'Tuần này chưa học ngày nào'), h('div', { class: 'days', 'aria-hidden': 'true' }, row.map((x) => h('span', { class: `${x.on ? 'on' : ''}${x.now ? ' now' : ''}` }, x.t))));
}

/** Words in one review. */
const ROUND = 20;
let drawn = '';
const stamp = () => dayKey() + JSON.stringify([get().done, get().cards]);
function home(): void {
  drawn = stamp();
  const s = get(), n = due().length, start = !Object.keys(s.done).length;
  const next = lessons.find((l) => !s.done[`bai-${l.id}`]);
  const heard = sounds.filter((x) => s.done[`am-${x.id}`]).length;
  const review = n ? link('#/on', n > ROUND ? `Ôn ${ROUND} trong ${n} từ` : `Ôn ${n} từ đến hạn`) : null;
  if (next) void fetchLines([next.title]);
  const hero = start ? 'hello' : next ? next.id : 'medal';
  const today = start
    ? [h('h1', {}, 'Bắt đầu với 4 thanh'), h('p', {}, 'Bấm vào hình dưới để nghe. Mười phút cho quen tai, rồi vào bài 1.'), melody('妈麻马骂', 'mā má mǎ mà'),
      h('div', { class: 'acts' }, review, link(`#/am/${sounds[0].id}`, 'Học 4 thanh', n ? 'ghost' : 'main'), link('#/bai/1', 'Vào luôn bài 1', 'ghost'))]
    : next
      ? [h('h1', {}, next.titleVi), h('p', {}, `Bài ${next.id}. ${next.goal}`), melody(next.title, next.titlePy), h('div', { class: 'acts' }, review, link(`#/bai/${next.id}`, s.at?.lesson === next.id ? `Học tiếp bài ${next.id}: ${s.at.step}` : `Học bài ${next.id}`, n ? 'ghost' : 'main'))]
      : [h('h1', {}, `Bạn đã học hết ${lessons.length} bài`), h('p', {}, 'Giữ từ bằng ôn tập, rồi thử sức với đề HSK 4.'), h('div', { class: 'acts' }, review, link('#/thi/4', 'Thi thử HSK 4', n ? 'ghost' : 'main'), link('#/tu', 'Xem sổ từ', 'ghost'))];
  const people = (start ? [['Lan', 'f'], ['Vương Minh', 'm']] : next ? Object.values(next.cast).map((c) => [c.name, c.v]) : []) as [string, 'm' | 'f'][];
  const tick = () => h('span', {}, icon('check'), h('span', { class: 'sr' }, 'Đã học'));
  const lesson = (l: Lesson) => { const done = s.done[`bai-${l.id}`]; return cover(`#/bai/${l.id}`, l.id, `${l.id}. ${l.titleVi}`, han(l.title), done ? ' done' : next === l ? ' now' : '', done ? tick() : next === l ? 'Học tiếp' : undefined); };
  const fold = (title: string, done: number, total: number, open: boolean, list: Node) => h('details', { class: 'fold', open }, h('summary', {}, h('h3', {}, title), h('span', { class: 'meter', style: `--p:${done / total}` }), h('small', {}, `${done}/${total} bài`)), list);
  // in the level being studied, finished lessons step aside so that the next one is on top
  const list = (all: Lesson[]) => {
    const old = all.filter((l) => s.done[`bai-${l.id}`]), rest = all.filter((l) => !s.done[`bai-${l.id}`]);
    return old.length > 1 && rest.length
      ? h('div', {}, h('ul', { class: 'covers' }, rest.map(lesson)), h('details', { class: 'old' }, h('summary', {}, `Xem lại ${old.length} bài đã học`), h('ul', { class: 'covers' }, old.map(lesson))))
      : h('ul', { class: 'covers' }, all.map(lesson));
  };
  const lab = sounds.find((x) => x.blocks.some((b) => b.type === 'tonelab')) ?? sounds[0];
  const tools: [string, string, string][] = [['#/nghe', 'music', 'Nghe tốc độ thật'], ['#/doc', 'book', 'Đọc truyện ngắn'], ['#/noi', 'hello', 'Tình huống'], ['#/go', 'keys', 'Gõ pinyin'], ['#/thi', 'exam', 'Thi thử'], [`#/am/${lab.id}`, 'mic', 'Soi giọng'], ['#/ranh', 'tea', 'Nghe rảnh tay'], ['#/quen', 'key', 'Từ hay quên'], ['#/tu', 'books', 'Sổ từ']];
  const forgot = hard().length;
  // a beginner first needs the lessons; the extra practice asks for words of later ones
  const early = lessons.filter((l) => s.done[`bai-${l.id}`]).length < 5;
  const extra = [h('h2', {}, 'Luyện thêm'),
        h('nav', { class: 'tools', 'aria-label': 'Luyện thêm' }, tools.map(([href, c, t]) => h('a', { href, style: `--g:${groundOf(c)}` }, h('span', { class: 'art' }, picture(c), href === '#/quen' && forgot ? h('span', { class: 'badge' }, `${forgot} từ`) : null), h('span', {}, t))))];
  const course = [h('h2', {}, 'Bài học'),
        fold('Phát âm', heard, sounds.length, heard < sounds.length && !s.done['bai-5'], h('ul', { class: 'covers' }, sounds.map((x, i) => cover(`#/am/${x.id}`, ['tones', 'tones', 'letters', 'letters', 'mic'][i % 5], x.title, x.sub, s.done[`am-${x.id}`] ? ' done' : '', s.done[`am-${x.id}`] ? tick() : undefined)))),
        ...levels.map((v) => fold(`HSK ${v.n}`, v.lessons.filter((l) => s.done[`bai-${l.id}`]).length, v.lessons.length, next ? v.lessons.includes(next) : false, list(v.lessons)))];
  app.replaceChildren(
    h('main', { class: 'home' },
      h('header', { class: 'brand' }, h('span', {}, 'Tiếng Trung mỗi ngày'), h('a', { class: 'ibtn', href: '#/tu', 'aria-label': 'Sổ từ' }, icon('search')), h('a', { class: 'ibtn', href: '#/cai-dat', 'aria-label': 'Cài đặt' }, icon('gear'))),
      h('div', { class: 'side' },
        h('section', { class: 'today' }, poster(hero, people), h('div', { class: 'body' }, today)),
        start ? h('p', { class: 'already' }, 'Đã học tiếng Trung rồi? ', h('a', { href: '#/trinh-do' }, 'Kiểm tra trình độ')) : week(s.days)),
      h('div', { class: 'rest' },
...(early ? [...course, ...extra] : [...extra, ...course]),
        h('p', { class: 'links' }, h('a', { href: '#/trinh-do' }, 'Kiểm tra trình độ'), h('a', { href: '#/tu' }, 'Sổ từ'), h('a', { href: '#/cai-dat' }, 'Cài đặt và giới thiệu')))));
}

function review(): void {
  const list = due().slice(0, ROUND);
  void fetchLines(list);
  const host = h('main', { class: 'step' });
  const bar = h('i', {});
  app.replaceChildren(h('div', { class: 'top' }, iconBtn('close', 'Thoát', () => { location.hash = '#/'; }), h('div', { class: 'segs' }, h('span', { class: 'seg now' }, bar)), h('span', { class: 'stepname' }, 'Ôn')), host);
  const end = (t: string, d: string, pic = 'moon', left = 0) => host.replaceChildren(poster(pic, [], 'done'), h('header', { class: 'steph' }, h('h1', {}, t), h('p', {}, d)), h('div', { class: 'foot two' }, h('a', { class: `btn ${left ? 'ghost' : 'main'}`, href: '#/' }, 'Về trang đầu'), left ? btn(`Ôn tiếp ${Math.min(left, ROUND)} từ`, review, 'main') : null));
  if (!list.length) return end('Hôm nay không có từ nào đến hạn', Object.keys(get().cards).length ? 'Quay lại ngày mai, hoặc học bài tiếp theo.' : 'Học xong một bài, từ mới sẽ vào đây và quay lại đúng lúc sắp quên.');
  quiz(host, reviewQuestions(list), (r) => {
    save((s) => { s.days[dayKey()] = (s.days[dayKey()] ?? 0) + 1; });
    const left = due().length;
    end(`Nhớ ngay ${r.right}/${r.total} từ`, left ? `Còn ${left} từ đến hạn, ôn tiếp nếu bạn còn sức.` : 'Từ nhớ rồi sẽ giãn ra, từ quên quay lại vào ngày mai.', 'medal', left);
  }, (p) => bar.style.setProperty('--p', String(p)), false, grade);
}

function settings(): void {
  const s = get().settings;
  const box = (k: 'pinyin' | 'vi' | 'write', t: string) => h('label', { class: 'set' }, h('input', { type: 'checkbox', checked: s[k], onchange: (e: Event) => save((x) => { x.settings[k] = (e.target as HTMLInputElement).checked; }) }), t);
  const rates: [number, string][] = [[0.8, 'Chậm'], [1, 'Vừa'], [1.15, 'Nhanh']];
  let sure = false;
  const wipe = btn('Xoá tiến độ trên máy này', () => { if (!sure) { sure = true; wipe.textContent = 'Bấm lần nữa để xoá hẳn'; return; } reset(); paintTheme(); location.hash = '#/'; }, 'ghost');
  const dl = btn('Tải hết giọng đọc về máy', async () => {
    dl.disabled = true;
    const bad = await fetchLines(null, (p) => { note.textContent = `Đang tải ${Math.round(p * 100)}%. Giữ trang này mở.`; });
    dl.disabled = false;
    await count();
    if (bad < 0) note.textContent = 'Trình duyệt này không lưu được giọng đọc. Hãy mở app bằng Chrome hoặc Safari, không dùng cửa sổ ẩn danh.';
    else if (bad) note.textContent = 'Chưa tải hết. Kiểm tra mạng rồi bấm lại, app chỉ tải phần còn thiếu.';
  }, 'ghost');
  const note = h('p', { class: 'small', 'aria-live': 'polite' });
  const count = async () => { const [n, all] = await saved(); note.textContent = n >= all && all ? 'Đã có đủ giọng đọc trên máy, học được khi mất mạng.' : `Trên máy có ${n}/${all} câu.`; dl.hidden = !!all && n >= all; };
  void count();
  const themes: [Theme, string][] = [['auto', 'Theo máy'], ['light', 'Sáng'], ['dark', 'Tối']];
  const told = h('p', { class: 'small', 'aria-live': 'polite' });
  const file = () => new File([backup()], `tieng-trung-${dayKey()}.json`, { type: 'application/json' });
  const keep = btn('Lưu ra tệp', () => {
    const f = file(), url = URL.createObjectURL(f);
    h('a', { href: url, download: f.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    told.textContent = `Đã tạo tệp ${f.name}, thường nằm trong thư mục Tải xuống.`;
  }, 'ghost');
  let canShare = false;
  try { canShare = !!navigator.canShare?.({ files: [file()] }); } catch { /* not on this browser */ }
  const send = canShare ? btn('Gửi tệp qua app khác', () => { navigator.share({ files: [file()] }).then(() => { told.textContent = 'Đã gửi tệp.'; }, () => undefined); }, 'ghost') : null;
  const input = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: -1, 'aria-label': 'Chọn tệp tiến độ', onchange: async () => {
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    const r = f.size < 5e6 ? restore(await f.text()) : null;
    told.textContent = r ? `Đã gộp vào máy này. Giờ có ${r.lessons} bài đã học, ${r.words} từ trong sổ.` : 'Đây không phải tệp tiến độ của app này. Chọn tệp tên bắt đầu bằng "tieng-trung-".';
  } });
  app.replaceChildren(bare(), h('main', { class: 'step page' }, h('header', { class: 'steph' }, h('h1', {}, 'Cài đặt')),
    h('fieldset', {}, h('legend', {}, 'Tốc độ đọc'), h('div', { class: 'seg3' }, rates.map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: 'rate', checked: Math.abs(s.rate - v) < 0.01, onchange: () => { save((x) => { x.settings.rate = v; }); void say('很高兴认识你。'); } }), h('span', {}, t))))),
    h('fieldset', {}, h('legend', {}, 'Bài học'), box('pinyin', 'Hiện pinyin trong hội thoại'), box('vi', 'Hiện nghĩa tiếng Việt trong hội thoại'), box('write', 'Có phần viết chữ')),
    h('fieldset', {}, h('legend', {}, 'Màu nền'), h('div', { class: 'seg3' }, themes.map(([v, t]) => h('label', {}, h('input', { type: 'radio', name: 'theme', checked: s.theme === v, onchange: () => { save((x) => { x.settings.theme = v; }); paintTheme(); } }), h('span', {}, t))))),
    h('h2', {}, 'Chuyển tiến độ sang máy khác'),
    h('div', { class: 'prose' }, h('p', {}, 'Lưu tiến độ ra một tệp, gửi tệp sang máy mới, rồi mở ở đó. Tiến độ hai máy được gộp lại, không mất bài nào.'), keep, send, btn('Mở tệp đã lưu', () => input.click(), 'ghost'), input, told),
    h('h2', {}, 'Học khi mất mạng'),
    h('div', { class: 'prose' }, h('p', {}, 'Mở bài nào thì giọng đọc của bài đó tự lưu về máy. Sắp đi xa thì tải hết một lần (khoảng 75 MB, nên dùng Wi-Fi).'), dl, note),
    h('h2', {}, 'Riêng tư'),
    h('div', { class: 'prose' }, h('p', {}, 'Tiến độ chỉ lưu trên máy này. App không có quảng cáo, không theo dõi, không cần đăng ký.'),
      h('p', {}, 'Trên iPhone, hãy thêm app vào màn hình chính (nút Chia sẻ, Thêm vào MH chính): Safari có thể xoá dữ liệu của trang web lâu ngày không mở.'),
      h('p', {}, 'Phần Soi giọng tính ngay trên máy, bản thu mất khi bạn rời trang. Phần Nói dùng nhận dạng giọng nói của trình duyệt: trình duyệt có thể gửi âm thanh tới nhà cung cấp của nó (Google hoặc Apple) để nhận dạng, app không giữ lại gì.')),
    h('h2', {}, 'Nguồn'),
    h('div', { class: 'prose small' }, h('p', {}, 'Danh sách từ bám theo HSK 1 đến HSK 4 (chuẩn mới). Âm Hán Việt và ghi chú soạn riêng cho người Việt, đang chờ người giỏi tiếng Trung đọc lại.'),
      h('p', {}, 'Giọng đọc do máy tạo. Chữ Hán: LXGW WenKai (', h('a', { href: './licences/OFL-LXGW-WenKai.txt' }, 'SIL OFL 1.1'), '). Chữ Latin: Source Sans 3 (', h('a', { href: './licences/OFL-Source-Sans-3.txt' }, 'SIL OFL 1.1'), '). Dữ liệu nét chữ: Arphic Technology qua Make Me a Hanzi (', h('a', { href: './strokes/ARPHICPL.TXT' }, 'Arphic Public License'), '). Viết chữ: Hanzi Writer (', h('a', { href: './licences/MIT-Hanzi-Writer.txt' }, 'MIT'), ').')),
    h('h2', {}, 'Bắt đầu lại'), h('div', { class: 'prose' }, h('p', {}, 'Xoá hết bài đã học, sổ từ và điểm thi trên máy này. Không lấy lại được.'), wipe)));
}

function route(): void {
  hush();
  cancelListening();
  const [, a, b] = location.hash.split('/');
  const l = a === 'bai' && lessons.find((x) => x.id === b), s = a === 'am' && sounds.find((x) => x.id === b);
  const r = a === 'doc' && readings.find((x) => x.id === b), t = a === 'noi' && situations.find((x) => x.id === b), g = a === 'nghe' && talks.find((x) => x.id === b);
  if (l) lessonScreen(l, app);
  else if (s) soundScreen(s, app);
  else if (r) readingScreen(r, app);
  else if (t) situationScreen(t, app);
  else if (g) hearScreen(g, app);
  else if (a === 'thi' && /^[1-4]$/.test(b ?? '')) examScreen(+b, app);
  else if (a === 'thi') app.replaceChildren(bare(), examList());
  else if (a === 'doc' || a === 'noi' || a === 'nghe') app.replaceChildren(bare(), listScreen(a));
  else if (a === 'go') typingScreen(app);
  else if (a === 'on') review();
  else if (a === 'ranh') freeScreen(app);
  else if (a === 'quen') hardScreen(app);
  else if (a === 'tu') app.replaceChildren(bare(), dictScreen());
  else if (a === 'trinh-do') levelScreen(app);
  else if (a === 'cai-dat') settings();
  else home();
  const top = app.querySelector('h1')?.textContent;
  document.title = a && top ? `${top} | Tiếng Trung mỗi ngày` : 'Tiếng Trung mỗi ngày';
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); tell(app.querySelector<HTMLElement>('h1') ?? app.querySelector('main')); });
// an app left open overnight, or studied in another tab
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.querySelector('.home') && drawn !== stamp()) home(); });
paintTheme();
route();

if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => undefined));
