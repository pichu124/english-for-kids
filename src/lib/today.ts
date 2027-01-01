/**
 * "Today": one guided path of about ten minutes, so a child never wonders where
 * to start — review (if words are due) → the next lesson → a story or a game → a
 * prize for the day. The plan is kept per child and per day.
 */
import phonics from '../../content/phonics.json';
import talk from '../../content/talk.json';
import { hasPart2, LEVELS, levelById, seasonalUnits, storiesOfLevel, topicsOfLevel, type StepType, type Topic } from '../content';
import { actsFor, isLabGame, playedAs } from './lab';
import { growDay } from './grow';
import { currentLevel } from './level';
import { buildReview } from './review';
import { getState, today, update } from './storage';

/** 3–5 years: one unit is three short visits on different days — listen, then play, then say. */
export type Visit = 1 | 2 | 3;
export const VISIT_STEPS: Record<Visit, StepType[]> = { 1: ['listen', 'do-it', 'chant'], 2: ['peek', 'tap-picture', 'do-it'], 3: ['say', 'tap-picture', 'chant'] };
export const inVisits = (levelId: string) => levelId === 'L0' || levelId === 'L1';

export type TodayStep = { kind: 'hello' | 'review' | 'lesson' | 'talk' | 'grow' | 'fun'; id?: string; part?: 1 | 2; visit?: Visit; done?: boolean };
export type TodayPlan = { day: string; steps: TodayStep[]; finished?: boolean };

/** First unit not done yet, else the one practised least. */
export function suggestedTopic(levelId: string): Topic | undefined {
  const s = getState();
  const list = topicsOfLevel(levelId);
  // Tết is here: its unit comes first, once
  const now = seasonalUnits(levelId).find((t) => !s.topics[t.id]?.completed);
  if (now) return now;
  return list.find((t) => !s.topics[t.id]?.completed) ?? [...list].sort((a, b) => (s.topics[a.id]?.completed ?? 0) - (s.topics[b.id]?.completed ?? 0))[0];
}

const daysSince = (d?: string) => (d ? Math.round((Date.parse(today()) - Date.parse(d)) / 86400000) : 99);

/**
 * The visit for today at the two youngest levels. A unit begun comes back the next day to play and
 * two days or more after that to say; a new unit starts in between, so there is always something
 * new and nothing is rushed (about three days a unit). All done: the least practised, in full.
 */
export function nextVisit(levelId: string): { topic: Topic; visit?: Visit } | undefined {
  const s = getState();
  const of = (t: Topic) => s.topics[t.id];
  const all = [...seasonalUnits(levelId), ...topicsOfLevel(levelId)];
  const due = all
    .filter((t) => (of(t)?.completed === 1 && daysSince(of(t)?.lastDone) >= 1) || (of(t)?.completed === 2 && daysSince(of(t)?.lastDone) >= 2))
    .sort((a, b) => (of(a)?.lastDone ?? '').localeCompare(of(b)?.lastDone ?? ''))[0];
  if (due) return { topic: due, visit: of(due)!.completed === 1 ? 2 : 3 };
  const t = suggestedTopic(levelId);
  return t && { topic: t, visit: of(t)?.completed ? undefined : 1 };
}

/** The map of the youngest: units already begun and the next two, so it grows with the child. */
export function growingMap(list: Topic[]): Topic[] {
  const s = getState();
  let fresh = 0;
  return list.filter((t) => s.topics[t.id]?.completed || fresh++ < 2);
}

/** Today's plan for the current child (made on first use each day). */
export function todayPlan(): TodayPlan {
  const s = getState();
  if (s.today?.day === today()) return s.today;
  const level = currentLevel().id;
  // Hello! first: day, weather, how are you (about 30 seconds)
  const steps: TodayStep[] = [{ kind: 'hello' }];
  if (buildReview(level)) steps.push({ kind: 'review' });
  // Starters: a unit already heard but not yet read & written comes first (so days
  // alternate: new unit → its Read & Write → next unit …); otherwise the next unit.
  const st = getState();
  const toRead = topicsOfLevel(level).find((u) => hasPart2(u) && (st.topics[u.id]?.completed ?? 0) > 0 && !st.topics[u.id]?.readDone);
  const little = inVisits(level) ? nextVisit(level) : undefined;
  const t = suggestedTopic(level);
  if (little) steps.push({ kind: 'lesson', id: little.topic.id, ...(little.visit ? { visit: little.visit } : {}) });
  else if (toRead) steps.push({ kind: 'lesson', id: toRead.id, part: 2 });
  else if (t) steps.push({ kind: 'lesson', id: t.id });
  // every third day the speaking moment is growing sentences (src/lib/grow.ts), so the day is no longer
  const speak = speakingStep(level);
  if (growDay()) steps.push({ kind: 'grow' });
  else if (speak) steps.push({ kind: 'talk', id: speak });
  steps.push({ kind: 'fun' });
  const plan = { day: today(), steps };
  update((st) => (st.today = plan));
  return plan;
}

/**
 * A speaking/reading moment for the day: the next phonics set for young readers (until all
 * sets are done), otherwise a chat with Bix not yet done, or the level's speaking practice.
 * Returns 'phonics:p2', 'chat:food', 'tell', 'teach' or 'practice'; nothing for pre-readers (level 0).
 */
export function speakingStep(levelId: string): string | undefined {
  const level = levelById(levelId);
  if (!level || levelId === 'L0') return undefined;
  // Thursday: the child teaches Bix the words of these weeks
  if (new Date().getDay() === 4) return 'teach';
  const s = getState();
  const idx = LEVELS.findIndex((l) => l.id === levelId);
  // Sunday: "Tell Bix!" — the child gives the commands and Bix does them
  if (new Date().getDay() === 0 && levelId !== 'L4') return 'tell';
  if (levelId === 'L1' || levelId === 'L2') {
    const next = phonics.sets.find((st) => !s.phonics?.[st.id]);
    if (next) return `phonics:${next.id}`;
  }
  const chats = talk.chats.filter((c) => LEVELS.findIndex((l) => l.id === c.level) <= idx);
  const practice = levelId in talk.practice;
  // the speaking test practice twice a week (Tuesday, Friday), a chat on the other days
  const wd = new Date().getDay();
  if (practice && (wd === 2 || wd === 5 || !chats.length)) return 'practice';
  const fresh = chats.find((c) => !s.talk?.[`chat-${c.id}`]);
  // all done once: the one not done for longest
  const pick = fresh ?? [...chats].sort((a, b) => String(s.talkLast?.[`chat-${a.id}`] ?? '').localeCompare(String(s.talkLast?.[`chat-${b.id}`] ?? '')))[0];
  return pick ? `chat:${pick.id}` : practice ? 'practice' : undefined;
}

export const currentStep = (p: TodayPlan) => p.steps.findIndex((x) => !x.done);
export const todayFinished = () => getState().today?.day === today() && !!getState().today?.finished;

/** A story read once or twice, last time 2 days ago or more: the most recent one first (still in mind). */
export function storyToReread(): string | undefined {
  const s = getState();
  const last = (id: string) => String(s.storyLast?.[id] ?? '2000-01-01'); // read before the app kept the day
  const ago = (d: string) => Math.round((Date.parse(today()) - Date.parse(d)) / 86400000);
  return storiesOfLevel(currentLevel().id)
    .filter((st) => (s.storiesRead?.[st.id] ?? 0) > 0 && (s.storiesRead?.[st.id] ?? 0) < 3 && ago(last(st.id)) >= 2)
    .sort((a, b) => last(b.id).localeCompare(last(a.id)))[0]?.id;
}

/** A story the child can read now and has not read yet (the lesson's own story first), else a game. */
export function resolveFun(p: TodayPlan): string {
  const s = getState();
  // every other time: maths, thinking or science in the Brain Lab, a different strand from last time
  if (s.labTurn) {
    const at = (a: { id: string; game?: boolean }) => s.gameLast?.[playedAs(a as never)] ?? '';
    const acts = actsFor(Math.max(0, LEVELS.findIndex((l) => l.id === currentLevel().id))).filter((a) => a.strand !== 'home'); // those need a grown-up
    const seen = (strand: string) => acts.filter((a) => a.strand === strand).reduce((m, a) => (at(a) > m ? at(a) : m), '');
    const next = acts.reduce((a, b) => ((seen(b.strand) < seen(a.strand) || (b.strand === a.strand && at(b) < at(a))) ? b : a));
    return next.game ? `game:${next.id}` : `lab:${next.id}`;
  }
  const lesson = p.steps.find((x) => x.kind === 'lesson')?.id;
  const open = storiesOfLevel(currentLevel().id).filter((st) => (s.topics[st.unit]?.completed ?? 0) > 0 && !s.storiesRead?.[st.id]);
  const story = open.find((st) => st.unit === lesson) ?? open[0];
  if (story) return `story:${story.id}`;
  // no new story: a story from some days ago comes back (heard → followed → read by the child),
  // twice at most, taking turns with a game
  const back = s.lastFree === 'story' ? undefined : storyToReread();
  if (back) return `story:${back}`;
  const lv = currentLevel().id;
  const games = ['game:magic', 'game:quest', 'game:film', 'game:shop', 'game:memory', 'game:balloons', 'game:colour'];
  if (lv === 'L0') games.push('game:tell', 'game:teach');
  if (lv !== 'L0') games.push('game:pairs'); // words that sound alike (ship / sheep)
  if (!['L0', 'L1'].includes(lv)) games.push('game:who');
  // the spelling game only once the child has done some Read & Write (not on day 1)
  if (!['L0', 'L1'].includes(lv) && (lv !== 'L2' || Object.values(s.topics).some((t) => (t.readDone ?? 0) > 0))) games.push('game:tower');
  if (lv === 'L4') games.push('game:riddle'); // Flyers words have definitions
  if (!['L0', 'L1'].includes(lv)) games.push('game:grammar');
  // the one not played for longest (never played first), so the days are not all the same
  const last = (g: string) => s.gameLast?.[g.slice(5)] ?? '';
  return games.reduce((a, b) => (last(b) < last(a) ? b : a));
}

// The step being played right now (only while the child came from the Today screen).
let running: number | null = null;
export const startTodayStep = (i: number) => (running = i);
export const todayRunning = () => running !== null && getState().today?.day === today();
export const stopTodayRun = () => (running = null);

/** The activity launched from Today is over: tick it off. */
export function completeTodayStep(): void {
  const i = running;
  running = null;
  if (i === null) return;
  update((s) => {
    if (s.today?.day !== today() || !s.today.steps[i]) return;
    const st = s.today.steps[i];
    st.done = true;
    if (st.kind === 'fun' && st.id) {
      const [kind, id] = st.id.split(':');
      s.labTurn = kind !== 'lab' && !isLabGame(id);
      if (s.labTurn) s.lastFree = kind === 'story' ? 'story' : 'game';
    }
  });
  countDay();
}

/** All steps ticked: the day is done (counted once, as soon as the last activity ends: the time limit may
 *  show the rest screen before the child is back on Today). */
let celebrate = false;
function countDay(): void {
  const p = getState().today;
  if (!p || p.day !== today() || p.finished || p.steps.some((x) => !x.done)) return;
  update((s) => {
    s.today!.finished = true;
    s.todayDays = (s.todayDays ?? 0) + 1;
  });
  celebrate = true;
}
/** Just finished? True once: the Today screen celebrates. */
export function finishToday(): boolean {
  countDay();
  const now = celebrate;
  celebrate = false;
  return now;
}
