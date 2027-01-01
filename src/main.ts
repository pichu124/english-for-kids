import '@fontsource/baloo-2/vietnamese-600.css';
import '@fontsource/baloo-2/vietnamese-800.css';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-800.css';
import './styles/emoji-font.css';
import './styles/base.css';
import './styles/screens.css';
import './styles/lesson.css';
import './styles/world.css';
import './styles/parent.css';
import './styles/extras.css';
import './styles/learn.css';
import './styles/phone.css';
import './styles/printables.css';
import './styles/duo.css';
import './styles/games3.css';
import './styles/lab.css';
import './styles/make.css';
import './styles/magic.css';
import './styles/shows.css';
import './styles/painted.css';
import './styles/moves.css';
import './styles/fit.css';
import './styles/home.css';

import { readDeepLink } from './lib/level';
import { initPWA } from './lib/pwa';
import { profiles, requestPersistence, today } from './lib/storage';
import { loadVoice, prefetchVoice } from './lib/voice';
import { startUsageClock } from './lib/usage';
import { cancelListening } from './lib/listen';
import { sfx } from './lib/sfx';
import { repeatIfWaiting, stopSpeaking } from './lib/tts';
import { sinceTouch, startWakeLock } from './lib/wake';
import { todayRunning } from './lib/today';
import { currentScreen, go, mount, onNavigate, register } from './router';
import { circleScreen } from './screens/circle';
import { placementScreen } from './screens/placement';
import { labScreen } from './screens/lab';
import { makeScreen } from './screens/make';
import { dyes } from './art/dye';
import { magicScreen } from './screens/magic';
import { dubScreen } from './screens/echo';
import { sleepScreen } from './screens/sleep';
import { setBackground } from './lib/music';
import { Bix } from './art/bix';
import { h } from './lib/dom';
import { homeScreen } from './screens/home';
import { lessonScreen } from './screens/lesson';
import { restScreen } from './screens/rest';
import { lockParent, parentScreen } from './screens/parent';
import { startScreen } from './screens/start';
import { worldScreen } from './screens/world';
import { bookScreen } from './screens/book';
import { wardrobeScreen } from './screens/wardrobe';
import { gardenScreen } from './screens/garden';
import { gamesScreen } from './screens/games';
import { storiesScreen, storyScreen } from './screens/stories';
import { certificateScreen } from './screens/certificate';
import { abcScreen } from './screens/abc';
import { todayScreen } from './screens/today';
import { reportScreen } from './screens/report';
import { testScreen } from './screens/test';
import { phonicsScreen } from './screens/phonics';
import { talkScreen } from './screens/talk';
import { worksheetScreen } from './screens/worksheet';
import { welcomeScreen } from './screens/welcome';
import { inAppScreen } from './screens/inapp';
import { inAppBrowser } from './lib/env';
import { legalFromLink, legalScreen } from './screens/legal';
import { placeOf, showPlace } from './art/scene';
import { setOutfitSource } from './art/bix';
import { getState } from './lib/storage';

register('start', startScreen);
register('home', homeScreen);
register('rest', restScreen);
register('lesson', lessonScreen);
register('world', worldScreen);
register('parent', parentScreen);
register('book', bookScreen);
register('wardrobe', wardrobeScreen);
register('garden', gardenScreen);
register('games', gamesScreen);
register('stories', storiesScreen);
register('story', storyScreen);
register('certificate', certificateScreen);
register('abc', abcScreen);
register('today', todayScreen);
register('report', reportScreen);
register('test', testScreen);
register('phonics', phonicsScreen);
register('talk', talkScreen);
register('worksheet', worksheetScreen);
register('welcome', welcomeScreen);
register('inapp', inAppScreen);
register('legal', legalScreen);
register('circle', circleScreen);
register('placement', placementScreen);
register('lab', labScreen);
register('make', makeScreen);
register('sleep', sleepScreen);
register('magic', magicScreen);
register('dub', dubScreen);
setOutfitSource(() => getState().outfit ?? {});

// recorded lines (public/audio); a little later, quietly save them all for offline use
// the voice for offline use: a few minutes after opening (spread out, so a whole class does not start at once)
void loadVoice().then(() => setTimeout(() => void prefetchVoice(), 60000 + Math.random() * 240000));
readDeepLink(); // before the first screen: a teacher's link skips the parents' welcome
document.body.append(dyes());
mount(document.getElementById('app')!);
requestPersistence();
initPWA();
// free play: stopped as soon as today's time is up; activities (a lesson, a story…) finish first
const FREE_PLAY = ['home', 'world', 'book', 'wardrobe', 'garden', 'games', 'magic', 'lab', 'stories', 'abc'];
startUsageClock(
  () => {
    const s = currentScreen();
    return !!s && [...FREE_PLAY, 'lesson', 'story', 'today', 'test', 'phonics', 'talk', 'circle', 'certificate', 'make', 'dub'].includes(s);
  },
  (left) => {
    const s = currentScreen() ?? '';
    // never in the middle of today's path (the last game of Today still earns its star), and not while
    // the child is busy with a block or a card: up to a minute more
    if (left <= 0 && FREE_PLAY.includes(s) && !todayRunning() && !(left > -180 && document.querySelector('.today-next')) && (left <= -60 || sinceTouch() > 4000)) return go('rest');
  },
);
// A small child who sits and waits: after 12 quiet seconds Bix says the last line once more
// (lessons have their own help; not while a story page is open, nor a microphone).
setInterval(() => {
  const s = currentScreen() ?? '';
  if (document.hidden || !['home', 'today', 'circle', 'games', 'magic', 'lab', 'story', 'abc', 'phonics'].includes(s)) return;
  if (document.querySelector('.story-page, .mic-turn, .ec-keys, .mem-grid, .chant-line, .is-finished, .game-done, .lb-round[data-v="hunt"], .lb-try')) return;
  repeatIfWaiting(12_000);
}, 2000);
// A new day while the app is open (a tablet left on overnight): the rest screen ends, and home
// and Today show the new day.
{
  let day = today();
  const check = () => {
    if (document.hidden || day === today()) return;
    day = today();
    const s = currentScreen();
    if (s === 'rest') go('start');
    else if (s === 'home' || s === 'today') go(s);
  };
  document.addEventListener('visibilitychange', check);
  setInterval(check, 60_000);
}
// Hidden (another app, screen off): Bix stops talking and listening; the next line waits for the child
// to be back (src/lib/tts.ts), and so does the music.
document.addEventListener('visibilitychange', () => {
  if (currentScreen() === 'sleep') return; // Bedtime goes on in the dark
  if (document.hidden) {
    stopSpeaking();
    cancelListening();
    sfx.pause();
  } else sfx.resume();
});
// the screen stays on while Bix teaches
startWakeLock(() => ['lesson', 'story', 'games', 'phonics', 'talk', 'circle', 'today', 'test', 'make'].includes(currentScreen() ?? ''), () => !!document.querySelector('.sleep.is-on'));
// Soft background music (only if a parent turned it on) on the calm screens — never while
// Bix teaches, reads a story or listens to the microphone.
const MUSIC_SCREENS = ['home', 'world', 'book', 'wardrobe', 'garden', 'stories', 'games', 'magic', 'lab', 'certificate'];
// any child screen locks the parent area again (the gate asks next time)
onNavigate((name) => name !== 'parent' && name !== 'report' && name !== 'worksheet' && name !== 'legal' && lockParent());
onNavigate((name, params) => showPlace(placeOf(name, params)));
onNavigate((name) => setBackground(MUSIC_SCREENS.includes(name) && !document.hidden));
document.addEventListener('visibilitychange', () => setBackground(!document.hidden && MUSIC_SCREENS.includes(currentScreen() ?? '')));
// Several children on one device: back after 10 minutes away → "who is playing?" (the next child
// should not carry on in the previous child's progress)
{
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 10 * 60_000 && profiles().length > 1 && !['start', 'parent', 'report', 'worksheet', 'legal', 'welcome', 'inapp', 'placement'].includes(currentScreen() ?? '')) go('start');
  });
}
// Phones held upright: kid screens ask to turn the phone (they are made for landscape);
// the parent area works either way.
{
  const bix = new Bix({ size: 'md', bubble: false }).setMood('hello');
  document.body.appendChild(
    h('div', { class: 'rotate', role: 'dialog', 'aria-label': 'Turn your phone' },
      bix.el,
      h('div', { class: 'rotate-phone', 'aria-hidden': 'true' }, '📱'),
      h('p', { class: 'rotate-en' }, 'Turn me sideways!'),
      h('p', { class: 'rotate-vi', lang: 'vi' }, 'Xoay ngang điện thoại để bé học nhé. Không xoay được? Vuốt từ trên màn hình xuống rồi bật “Tự động xoay”.'),
      h('button', { class: 'p-btn rotate-parent', lang: 'vi', onclick: () => go('parent') }, '🔒 Khu bố mẹ'),
    ),
  );
  onNavigate((name) => document.body.classList.toggle('allow-portrait', name === 'parent' || name === 'certificate' || name === 'rest' || name === 'report' || name === 'worksheet' || name === 'welcome' || name === 'inapp' || name === 'legal' || name === 'sleep'));
}
// a link to the privacy policy or terms (app store listing) opens that page first
const legal = legalFromLink();
if (legal) go('legal', { doc: legal });
// opened inside Zalo or Messenger (how most links arrive): no microphone there, so offer Chrome first
else go(inAppBrowser ? 'inapp' : 'start');
