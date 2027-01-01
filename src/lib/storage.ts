/**
 * Progress lives only in this browser (localStorage). Every access is wrapped in
 * try/catch: in a private window or with storage blocked the app still runs,
 * it just forgets progress when closed.
 */

const KEY = 'efk.v1';

export type WordStatus = {
  /** Child said it successfully at least once (recognizer or parent). */
  said: boolean;
  /** How the last success was judged. */
  by?: 'auto' | 'parent';
  tries: number;
  /** Last day the child said it alone, from the picture only ("What's this?"). */
  alone?: string;
  /** Picked the right picture first time in a tap game. */
  known?: boolean;
  /** Spelled it with letter tiles without a slip. */
  spelled?: boolean;
  /** Day it first became a sticker (said or known) — for the weekly report. */
  firstAt?: string;
  /** Rounds that needed more than one try, and the last such day (weekly report: words to practise). */
  slips?: number;
  slipAt?: string;
  /** Last thing the recognizer heard (text only — never audio). */
  heard?: string;
  last?: string; // ISO date
};

/**
 * Recognizer configurations, most lenient first:
 *  full   = live partial results + 5 alternatives
 *  alts   = final result only + 5 alternatives
 *  simple = final result only + 1 alternative
 * Some Android speech services hear the voice but answer "nomatch" in the richer modes.
 */
export const SR_MODES = ['full', 'alts', 'simple'] as const;
export type SrMode = (typeof SR_MODES)[number];
export const SR_MODE_LABEL: Record<SrMode, string> = { full: 'đầy đủ', alts: 'không kết quả tạm, 5 phương án', simple: 'đơn giản' };

export type PlacedBlock = { id: string; type: string; x: number; y: number };

export type DayLog = {
  seconds: number;
  lessons: number;
  /** Speaking attempts and how they were judged. */
  auto: number;
  parent: number;
  miss: number;
  noVoice: number;
  /** Phonics sets finished, pages read aloud by the child, chats / speaking practice finished. */
  sounds?: number;
  read?: number;
  talk?: number;
  /** Play Together games finished (two players on one device), worksheets printed. */
  duo?: number;
  sheets?: number;
  /** Letters traced with a finger (✏️ Write). */
  letters?: number;
  /** Units whose worksheet was printed that day (a reprint is the same sheet). */
  sheetUnits?: string[];
  /** Other activities finished (stories, games, chats, Tell Bix!…): they make a day of learning too. */
  acts?: number;
  /** Brain Lab activities finished (also counted in acts). */
  lab?: number;
  /** Hello! (first step of Today): the weather and the feeling the child picked. */
  circle?: { weather?: string; feel?: string };
};

/** step: harder (+) or easier (−) than the child's level `lv`; up: good plays in a row (src/lib/labstep.ts). */
export type LabResult = { right: number; asked: number; lv?: number; step?: number; up?: number };

export type State = {
  childName: string;
  settings: {
    /** 0 = no limit */
    dailyLimitMin: number;
    rate: number;
    voiceURI?: string;
    /** Speech-recognizer configuration that works on this device (see SR_MODES). */
    srMode?: SrMode;
    /** Bix's accent: British ('en-GB', like Cambridge) or American ('en-US', default). */
    accent?: 'en-GB' | 'en-US';
    /** Use real recordings when the app has them (src/lib/voice.ts); default on. */
    recorded?: boolean;
    /** Level shown on the home map (L0…L4). */
    level?: string;
    /** Music: 'off', 'chant' (default: only during chants) or 'all' (also soft background music). */
    music?: 'off' | 'chant' | 'all';
    /** Home with few buttons: undefined = on for the two youngest levels. */
    simpleHome?: boolean;
    /** Magic cards may use the camera (off until a parent turns it on). */
    camera?: boolean;
  };
  topics: Record<string, { completed: number; lastDone?: string; /** times part 2 (Read & Write) was finished */ readDone?: number }>;
  words: Record<string, WordStatus>;
  blocks: {
    /** Earned blocks not yet placed, by type. */
    inventory: Record<string, number>;
    placed: PlacedBlock[];
    totalEarned: number;
  };
  days: Record<string, DayLog>;
  /** Extra minutes a parent granted today, keyed by date. */
  bonus: Record<string, number>;
  /** Spaced review: per word key, its box (1–7) and next due date. */
  review: Record<string, { box: number; due: string }>;
  /** Bix's clothes: item id per slot (hat, neck, hand, color). */
  outfit?: Record<string, string>;
  /** How many wardrobe items the child has already seen (for the "new!" glow). */
  outfitSeen?: number;
  /** Bix's memory: when each unit's chat question was last asked, the child's answers, levels celebrated. */
  chats?: Record<string, string>;
  chatAnswers?: Record<string, 'yes' | 'no'>;
  celebrated?: string[];
  celebratedOn?: Record<string, string>;
  /** Adaptive difficulty: first-try results of recent picture rounds. */
  adapt?: { recent: boolean[] };
  /** Today's guided plan, and how many days it was finished. */
  today?: { day: string; steps: { kind: 'hello' | 'review' | 'lesson' | 'talk' | 'grow' | 'fun'; id?: string; part?: 1 | 2; visit?: 1 | 2 | 3; done?: boolean }[]; finished?: boolean };
  todayDays?: number;
  /** Starters practice tests: day and [right, asked] per part. */
  tests?: { day: string; level?: string; score: Partial<Record<'listening' | 'spelling' | 'writing' | 'reading', [number, number]>> }[];
  /** Letters found right first time in the letter game (⭐ on the ABC board). */
  letters?: Record<string, boolean>;
  /** Stories read to the end, by story id. */
/** Day each story was last read to the end; what the free slot of Today was last time without a new story. */
  storyLast?: Record<string, string>;
  /** Day each game / chat was last played (Today picks the one not seen for longest). */
  gameLast?: Record<string, string>;
  talkLast?: Record<string, string>;
  lastFree?: 'story' | 'game';
  /** The next free slot of Today is a Brain Lab activity (every other time). */
  labTurn?: boolean;
  /** Brain Lab: rounds right at the first try / rounds played lately, by activity, and how hard it is now. */
  lab?: Record<string, LabResult>;
  /** Pictures made with Magic Words (src/lib/magic.ts). */
  pics?: { id: string; day: string; scene: import('./magic').Scene }[];
  /** Words taught to Bix: how often, and the day he forgets (src/lib/teach.ts). */
  taught?: Record<string, { n: number; due: string }>;
  /** Adventures finished, by id (src/lib/quest.ts). */
  quests?: Record<string, number>;
  /** Good days in each shop, by id (src/lib/shop.ts). */
  shops?: Record<string, number>;
  /** Endings found in each film (src/lib/film.ts). */
  films?: Record<string, string[]>;
  /** Growing sentences: the next length of each, its day, and how often it was said in full (src/lib/grow.ts). */
  grow?: Record<string, { size: number; due: string; full?: number }>;
  /** Stories the child made: only the choices are kept (src/lib/mystory.ts). */
  mine?: { id: string; who: string; where: string; what: string; end: string; long?: boolean; day: string }[];
  /** The picture of the last speaking practice (never the same one twice in a row). */
  lastScene?: string;
  storiesRead?: Record<string, number>;
  /** Last day the child looked at the garden (for the "new flower" glow). */
  gardenSeen?: string;
  /** Phonics: times each sound set was finished, and readers read aloud. */
  phonics?: Record<string, number>;
  /** Phonics set left halfway: the step to come back to (1 find … 4 read). */
  phonicsStep?: Record<string, number>;
  /** The lesson left half-way today: it goes on from this step. */
  lessonAt?: { key: string; step: number; day: string };
  /** Pages the child read aloud by themselves (story id or phonics reader → count). */
  readAloud?: Record<string, number>;
  /** Games finished, by game id (pairs, clock, tower …), for the four skills. */
  gamesPlayed?: Record<string, number>;
  /** ✏️ Write: times each letter was traced ('a' small, 'A' big). */
  traced?: Record<string, number>;
  /** Placement quiz (parent area): the day, the level it suggests and the score per level tried. */
  /** Parent area: the level-up hint the parent put off ("L2>L3"). */
  levelHintHidden?: string;
  placement?: { day: string; level: string; score: Record<string, [number, number]> };
  /** Talk with Bix: finished chats and speaking practice parts. */
  talk?: Record<string, number>;
};

export function defaultState(): State {
  return {
    childName: '',
    settings: { dailyLimitMin: 0, rate: 0.8 },
    topics: {},
    words: {},
    blocks: { inventory: {}, placed: [], totalEarned: 0 },
    days: {},
    bonus: {},
    review: {},
  };
}

// ---------------------------------------------------------------- child profiles
// Up to 4 children per device. The first child keeps the original key, so
// progress from before profiles existed is kept as-is.
const INDEX_KEY = 'efk.profiles';
export const MAX_PROFILES = 4;
type ProfileIndex = { active: string; ids: string[] };
const keyFor = (id: string) => (id === 'p1' ? KEY : `${KEY}.${id}`);

function readIndex(): ProfileIndex {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    const p = raw ? (JSON.parse(raw) as ProfileIndex) : null;
    if (p && Array.isArray(p.ids) && p.ids.length && p.ids.includes(p.active)) return p;
  } catch {
    /* fall through */
  }
  return { active: 'p1', ids: ['p1'] };
}
function writeIndex(): void {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    /* keep in memory */
  }
}

// A device that has never saved progress gets the parents' welcome first (src/screens/welcome.ts).
const WELCOME_KEY = 'efk.welcome';
let firstRun = (() => {
  try {
    return !localStorage.getItem(KEY) && !localStorage.getItem(INDEX_KEY) && !localStorage.getItem(WELCOME_KEY);
  } catch {
    return false;
  }
})();
export const needsWelcome = (): boolean => firstRun;
export function markWelcomed(): void {
  firstRun = false;
  try {
    localStorage.setItem(WELCOME_KEY, '1');
  } catch {
    /* keep going */
  }
  save();
}

let index: ProfileIndex = readIndex();
/** What this page last read or wrote: anything else in storage was written by another tab (or the installed app). */
let raw: string | null = null;
let state: State = load();

/** Take over what another tab saved since, so that two open tabs never overwrite each other's progress. */
function sync(): void {
  try {
    const now = localStorage.getItem(keyFor(index.active));
    if (now !== null && now !== raw) state = load();
  } catch {
    /* storage blocked: this page's memory is all there is */
  }
}
/** The list of children as it is now; this page stays with its own child while that child exists. */
function syncIndex(): void {
  const now = readIndex();
  index = { active: now.ids.includes(index.active) ? index.active : now.active, ids: now.ids };
}
if (typeof window !== 'undefined') window.addEventListener?.('storage', sync);

export type Profile = { id: string; name: string; active: boolean };
/** Each child gets an animal, so pre-readers can find their own button. */
export const PROFILE_ANIMALS = ['🦊', '🐼', '🐯', '🐸', '🐨', '🦁'];
export const profileAnimal = (id: string) => PROFILE_ANIMALS[(Number(id.slice(1)) - 1) % PROFILE_ANIMALS.length];

export function profiles(): Profile[] {
  return index.ids.map((id) => {
    if (id === index.active) return { id, name: state.childName, active: true };
    let name = '';
    try {
      name = sanitizeState(JSON.parse(localStorage.getItem(keyFor(id)) ?? '{}')).childName;
    } catch {
      /* unreadable — show as unnamed */
    }
    return { id, name, active: false };
  });
}

export function switchProfile(id: string): void {
  syncIndex();
  if (!index.ids.includes(id) || id === index.active) return;
  sync();
  save();
  index.active = id;
  writeIndex();
  state = load();
}

/** Add a child; device settings (voice, microphone mode, level, time limit) are copied from the current one. */
export function addProfile(name: string): string | null {
  syncIndex();
  if (index.ids.length >= MAX_PROFILES) return null;
  let n = 2;
  while (index.ids.includes(`p${n}`)) n++;
  const id = `p${n}`;
  const fresh = defaultState();
  fresh.childName = name.trim();
  fresh.settings = { ...state.settings };
  try {
    localStorage.setItem(keyFor(id), JSON.stringify(fresh));
  } catch {
    return null;
  }
  index.ids.push(id);
  writeIndex();
  return id;
}

export function removeProfile(id: string): void {
  syncIndex();
  if (index.ids.length <= 1 || !index.ids.includes(id)) return;
  if (id === index.active) switchProfile(index.ids.find((x) => x !== id)!);
  index.ids = index.ids.filter((x) => x !== id);
  writeIndex();
  try {
    localStorage.removeItem(keyFor(id));
  } catch {
    /* ignore */
  }
}

function load(): State {
  const base = defaultState();
  try {
    raw = localStorage.getItem(keyFor(index.active));
    if (!raw) return base;
    return sanitizeState(JSON.parse(raw));
  } catch {
    // unreadable: a copy is kept aside before it is written over (a person may still save something from it)
    try {
      if (raw && !localStorage.getItem('efk.damaged')) localStorage.setItem('efk.damaged', raw);
    } catch {
      /* no room */
    }
    return base;
  }
}

// function declarations (hoisted): load() runs while this module is still initialising
function isObj(v: unknown): v is Record<string, any> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function num(v: unknown, d = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : d;
}
/** Entries of an object that pass a check (anything else, e.g. null, is dropped). */
function entries<T>(v: unknown, ok: (x: any) => boolean): Record<string, T> {
  const out: Record<string, T> = {};
  if (isObj(v)) for (const [k, x] of Object.entries(v)) if (ok(x)) out[k] = x as T;
  return out;
}

/**
 * Keep only well-formed parts of saved progress — data from an older version or a
 * damaged backup file must never stop the app from opening.
 */
export function sanitizeState(raw: unknown): State {
  const base = defaultState();
  if (!isObj(raw)) return base;
  const p = raw as Partial<State> & Record<string, unknown>;
  const settings: Record<string, any> = isObj(p.settings) ? p.settings : {};
  const blocks: Record<string, any> = isObj(p.blocks) ? p.blocks : {};
  const s: State = {
    ...base,
    childName: typeof p.childName === 'string' ? p.childName.slice(0, 40) : '',
    settings: {
      ...base.settings,
      ...settings,
      // in range: a damaged file must not lock the child out (negative limit) or make Bix unusable
      dailyLimitMin: Math.min(240, Math.max(0, Math.round(num(settings.dailyLimitMin, 0)))),
      rate: Math.min(1.5, Math.max(0.3, num(settings.rate, base.settings.rate))),
      level: typeof settings.level === 'string' && /^L[0-4]$/.test(settings.level) ? settings.level : undefined,
      music: ['off', 'chant', 'all'].includes(settings.music) ? settings.music : undefined,
      accent: settings.accent === 'en-GB' || settings.accent === 'en-US' ? settings.accent : undefined,
      simpleHome: typeof settings.simpleHome === 'boolean' ? settings.simpleHome : undefined,
      recorded: typeof settings.recorded === 'boolean' ? settings.recorded : undefined,
    },
    topics: entries(p.topics, (x) => isObj(x) && (x.completed === undefined || typeof x.completed === 'number')),
    words: entries(p.words, isObj),
    blocks: {
      inventory: entries(blocks.inventory, (x) => typeof x === 'number'),
      placed: Array.isArray(blocks.placed) ? blocks.placed.filter((b: unknown) => isObj(b) && typeof b.type === 'string' && typeof b.x === 'number' && typeof b.y === 'number') : [],
      totalEarned: num(blocks.totalEarned),
    },
    days: entries(p.days, isObj),
    bonus: entries(p.bonus, (x) => typeof x === 'number'),
    review: entries(p.review, (x) => isObj(x) && typeof x.box === 'number' && typeof x.due === 'string'),
  };
  for (const t of Object.values(s.topics)) t.completed = num(t.completed);
  // day logs: every counter a number (a damaged file must not print "NaN minutes")
  for (const d of Object.values(s.days) as unknown as Record<string, unknown>[]) {
    for (const k of ['seconds', 'lessons', 'auto', 'parent', 'miss', 'noVoice'] as const) d[k] = num(d[k]);
    for (const k of ['sounds', 'read', 'talk', 'duo', 'sheets', 'letters', 'lab', 'acts'] as const) if (d[k] !== undefined) d[k] = num(d[k]);
    if (d.circle !== undefined) d.circle = isObj(d.circle) ? { weather: typeof d.circle.weather === 'string' ? d.circle.weather : undefined, feel: typeof d.circle.feel === 'string' ? d.circle.feel : undefined } : undefined;
    if (d.sheetUnits !== undefined) d.sheetUnits = Array.isArray(d.sheetUnits) ? d.sheetUnits.filter((x: unknown) => typeof x === 'string') : undefined;
  }
  // Optional parts: keep them only when they have the right shape.
  const keep = (k: keyof State, ok: (x: any) => boolean) => {
    if (p[k] !== undefined && ok(p[k])) (s as Record<string, unknown>)[k] = p[k];
  };
  keep('outfit', isObj);
  keep('outfitSeen', (x) => typeof x === 'number');
  keep('chats', isObj);
  keep('chatAnswers', isObj);
  keep('celebrated', Array.isArray);
  if (isObj(p.celebratedOn)) s.celebratedOn = entries<string>(p.celebratedOn, (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x));
  keep('adapt', (x) => isObj(x) && Array.isArray(x.recent));
  keep('today', (x) => isObj(x) && typeof x.day === 'string' && Array.isArray(x.steps) && x.steps.every(isObj));
  keep('todayDays', (x) => typeof x === 'number');
  keep('tests', (x) => Array.isArray(x) && x.every((t: unknown) => isObj(t) && typeof t.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(t.day) && isObj(t.score) && Object.values(t.score).every((v) => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && n >= 0))));
  keep('letters', isObj);
  keep('storiesRead', isObj);
  keep('storyLast', isObj);
  for (const k of ['gameLast', 'talkLast'] as const) if (isObj(p[k])) s[k] = entries<string>(p[k], (d) => typeof d === 'string');
  keep('lastFree', (x) => x === 'story' || x === 'game');
  keep('labTurn', (x) => typeof x === 'boolean');
  if (isObj(p.lab)) {
    s.lab = entries<LabResult>(p.lab, (x) => isObj(x) && typeof x.right === 'number' && typeof x.asked === 'number' && x.right >= 0 && x.asked >= x.right);
    for (const r of Object.values(s.lab)) for (const k of ['lv', 'step', 'up'] as const) if (r[k] !== undefined && !Number.isInteger(r[k])) delete r[k];
  }
  if (isObj(p.grow)) s.grow = entries(p.grow, (x) => isObj(x) && Number.isInteger(x.size) && x.size >= 2 && x.size <= 4 && typeof x.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.due) && (x.full === undefined || Number.isInteger(x.full)));
  if (Array.isArray(p.pics)) s.pics = p.pics.filter((x: unknown) => isObj(x) && /^pic-\d+$/.test(String(x.id)) && typeof x.day === 'string' && isObj(x.scene) && Array.isArray(x.scene.items) && x.scene.items.every((i: unknown) => isObj(i) && Number.isInteger(i.n) && typeof i.t === 'string')).slice(-12);
  if (isObj(p.taught)) s.taught = entries(p.taught, (x) => isObj(x) && Number.isInteger(x.n) && x.n >= 1 && typeof x.due === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.due));
  if (isObj(p.quests)) s.quests = entries<number>(p.quests, (n) => typeof n === 'number' && n >= 1);
  if (isObj(p.shops)) s.shops = entries<number>(p.shops, (n) => typeof n === 'number' && n >= 1);
  if (isObj(p.films)) s.films = entries<string[]>(p.films, (x) => Array.isArray(x) && x.every((e) => typeof e === 'string'));
  if (Array.isArray(p.mine)) s.mine = p.mine.filter((x: unknown) => isObj(x) && /^mine-\d+$/.test(String(x.id)) && ['who', 'where', 'what', 'end', 'day'].every((k) => typeof x[k] === 'string')).slice(-24);
  keep('lastScene', (x) => typeof x === 'string');
  keep('gardenSeen', (x) => typeof x === 'string');
  keep('levelHintHidden', (x) => typeof x === 'string');
  keep('placement', (x) => isObj(x) && typeof x.day === 'string' && typeof x.level === 'string' && isObj(x.score));
  if (isObj(p.phonics)) s.phonics = entries<number>(p.phonics, (n) => typeof n === 'number' && n >= 0);
  if (isObj(p.lessonAt) && typeof p.lessonAt.key === 'string' && Number.isInteger(p.lessonAt.step) && typeof p.lessonAt.day === 'string') s.lessonAt = { key: p.lessonAt.key, step: p.lessonAt.step, day: p.lessonAt.day };
  if (isObj(p.phonicsStep)) s.phonicsStep = entries<number>(p.phonicsStep, (n) => typeof n === 'number' && n >= 1 && n <= 4 && Number.isInteger(n));
  if (isObj(p.readAloud)) s.readAloud = entries<number>(p.readAloud, (n) => typeof n === 'number' && n >= 0);
  if (isObj(p.gamesPlayed)) s.gamesPlayed = entries<number>(p.gamesPlayed, (n) => typeof n === 'number' && n >= 0);
  if (isObj(p.traced)) s.traced = entries<number>(p.traced, (n) => typeof n === 'number' && n >= 0);
  if (isObj(p.talk)) s.talk = entries<number>(p.talk, (n) => typeof n === 'number' && n >= 0);
  return s;
}

export function getState(): State {
  return state;
}

let saveFailed = false;
/** True when the last save did not work (storage full or blocked): progress is only in memory. */
export const storageProblem = () => saveFailed;

export function save(): void {
  try {
    const now = JSON.stringify(state);
    localStorage.setItem(keyFor(index.active), now);
    raw = now;
    saveFailed = false;
  } catch {
    // storage full or blocked — keep going in memory, and tell the parents (parent area, start screen)
    saveFailed = true;
  }
}

export function update(fn: (s: State) => void): void {
  sync();
  fn(state);
  save();
}

export function resetProgress(keepSettings = true): void {
  const fresh = defaultState();
  if (keepSettings) {
    fresh.childName = state.childName;
    fresh.settings = state.settings;
  }
  state = fresh;
  save();
}

export function today(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function dayLog(date = today()): DayLog {
  sync();
  if (!state.days[date]) {
    state.days[date] = { seconds: 0, lessons: 0, auto: 0, parent: 0, miss: 0, noVoice: 0 };
  }
  return state.days[date];
}

export const wordKey = (topicId: string, wordId: string) => `${topicId}/${wordId}`;

/** Change another child's saved progress on this device (Play Together: both children get it). */
export function updateProfile(id: string, fn: (s: State, day: DayLog) => void): void {
  if (id === index.active) {
    update((s) => fn(s, dayLog()));
    return;
  }
  if (!index.ids.includes(id)) return;
  try {
    const s = sanitizeState(JSON.parse(localStorage.getItem(keyFor(id)) ?? '{}'));
    const d = (s.days[today()] ??= { seconds: 0, lessons: 0, auto: 0, parent: 0, miss: 0, noVoice: 0 });
    fn(s, d);
    localStorage.setItem(keyFor(id), JSON.stringify(s));
  } catch {
    /* unreadable or storage full: skip */
  }
}

/** Ask the browser not to evict our storage (best effort). */
export function requestPersistence(): void {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- backup & restore
// Everything stays on this device; a backup is a small JSON file the parent keeps
// (Files, Drive, Zalo…) and can load back on this or another device.

const BACKUP_KEY = 'efk.backup';
export const BACKUP_APP = 'bix-english';

export type Backup = {
  app: typeof BACKUP_APP;
  version: 1;
  exportedAt: string;
  index: { active: string; ids: string[] };
  profiles: Record<string, State>;
};

export function exportBackup(): Backup {
  syncIndex();
  sync();
  save();
  const profiles: Record<string, State> = {};
  for (const id of index.ids) {
    if (id === index.active) profiles[id] = state;
    else {
      try {
        profiles[id] = sanitizeState(JSON.parse(localStorage.getItem(keyFor(id)) ?? '{}'));
      } catch {
        profiles[id] = defaultState();
      }
    }
  }
  return { app: BACKUP_APP, version: 1, exportedAt: new Date().toISOString(), index: { ...index, ids: [...index.ids] }, profiles };
}

/** Check a parsed backup file. Returns a Vietnamese reason when it cannot be used. */
export function checkBackup(b: unknown): string | null {
  const x = b as Partial<Backup> | null;
  if (!x || typeof x !== 'object' || x.app !== BACKUP_APP) return 'Đây không phải file sao lưu của Bix English.';
  if (x.version !== 1) return 'File sao lưu này từ phiên bản khác, chưa đọc được.';
  const ids = x.index?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_PROFILES || ids.some((id) => typeof id !== 'string' || !/^p\d+$/.test(id))) return 'File sao lưu bị hỏng (danh sách bé).';
  if (!x.index || !ids.includes(x.index.active)) return 'File sao lưu bị hỏng (bé đang dùng).';
  for (const id of ids) {
    const p = x.profiles?.[id] as Partial<State> | undefined;
    if (!isObj(p) || !isObj(p.topics) || !isObj(p.words) || !isObj(p.settings) || (p.childName !== undefined && typeof p.childName !== 'string')) return `File sao lưu bị hỏng (dữ liệu của bé ${id}).`;
  }
  return null;
}

/** Replace everything on this device with the backup (after checkBackup passed). */
export function restoreBackup(b: Backup): boolean {
  const undo = JSON.stringify(exportBackup());
  const before = index.ids.map((id) => [id, localStorage.getItem(keyFor(id))] as const);
  try {
    localStorage.removeItem(UNDO_KEY);
    for (const id of index.ids) if (!b.index.ids.includes(id)) localStorage.removeItem(keyFor(id));
    // cleaned before it is written: a damaged or hand-edited file keeps only well-formed progress
    for (const id of b.index.ids) localStorage.setItem(keyFor(id), JSON.stringify(sanitizeState(b.profiles[id])));
  } catch {
    // no room: everything back as it was, and the parent is told
    for (const id of b.index.ids) localStorage.removeItem(keyFor(id));
    for (const [id, v] of before) if (v !== null) localStorage.setItem(keyFor(id), v);
    return false;
  }
  index = { active: b.index.active, ids: [...b.index.ids] };
  writeIndex();
  state = load();
  try {
    localStorage.setItem(UNDO_KEY, undo); // "↩ Lấy lại" in the parent area; left out when there is no room
  } catch {
    /* no room for the spare copy */
  }
  return true;
}
/** The progress this device had before the last restore, if it was kept. */
const UNDO_KEY = 'efk.undo';
export function undoCopy(): Backup | null {
  try {
    const b = JSON.parse(localStorage.getItem(UNDO_KEY) ?? 'null');
    return b && checkBackup(b) === null ? b : null;
  } catch {
    return null;
  }
}
/** Lessons finished in a saved progress (to compare a file with this device). */
export const lessonsIn = (p: Pick<State, 'topics'>) => Object.values(p.topics).reduce((n, t) => n + (typeof t?.completed === 'number' ? t.completed : 0), 0);

export function lastBackup(): string | null {
  try {
    return localStorage.getItem(BACKUP_KEY);
  } catch {
    return null;
  }
}
export function markBackedUp(): void {
  try {
    localStorage.setItem(BACKUP_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}
/** Remind after a week without a backup, once there is progress worth keeping. */
export function backupDue(): boolean {
  const any = Object.keys(state.topics).length > 0;
  const last = lastBackup();
  return any && (!last || Date.now() - Date.parse(last) > 7 * 86400000);
}
