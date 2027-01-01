/**
 * 🎬 Bix Films: short cartoons the app draws itself (pictures that move, no video files). Twice in
 * each film the story stops and the child says what happens next, so every film has four endings.
 *
 * A film is made of parts; a part is a few shots and then a question, or the end. A shot is a place,
 * who is in it, and what is told. `cast` is written short: "🥚@70,14>40,14*30:shake" =
 * the egg stands at 70% from the left and 14% from the bottom, goes to 40%,14%, is 30% of the
 * picture high, and shakes. "bix" is Bix, whose action is one of his moves (src/art/moves.ts).
 */
import { getState, update } from './storage';

export type Actor = { e: string; x: number; y: number; toX: number; toY: number; k: number; act: string };
export type Shot = { set: SetId; cast: string; say: string };
export type Option = { say: string; short: string; icon: string; words: string[]; to: string };
export type Part = { shots: Shot[]; ask?: { line: string; options: [Option, Option] }; end?: string };
export type Film = { id: string; title: string; icon: string; color: string; parts: Record<string, Part> };

/** Places: sky, ground, how high the ground is, and things that stand there (written like a cast). */
export const SETS = {
  forest: { sky: '#a9e2ff', ground: '#7cc257', line: 30, deco: '🌳@8,24*46 🌲@93,26*50 🌳@76,30*26 ☁️@30,76*16' },
  night: { sky: '#1f2a63', ground: '#3f6a52', line: 30, deco: '🌳@8,24*46 🌲@93,26*50 🌙@80,68*18 ⭐@30,80*7 ⭐@55,72*5' },
  kitchen: { sky: '#ffeccb', ground: '#d9a777', line: 26, deco: '🖼️@20,62*16 🪟@80,52*26' },
  street: { sky: '#bfe8ff', ground: '#9aa3b5', line: 26, deco: '🏠@10,24*36 🏫@90,24*40 🏠@70,26*24 ☁️@40,78*14' },
  lake: { sky: '#bfe8ff', ground: '#4fb0e6', line: 44, deco: '🌳@6,42*34 🌲@94,42*34 ☁️@60,78*14' },
  party: { sky: '#ffd6e8', ground: '#c99be0', line: 26, deco: '🎈@10,58*20 🎈@90,62*20 🎉@28,70*12 🎉@72,72*12' },
  bedroom: { sky: '#2b3470', ground: '#54477d', line: 26, deco: '🪟@82,50*28 🖼️@18,62*14' },
  darkroom: { sky: '#3a3560', ground: '#55466e', line: 26, deco: '🪟@82,50*28 🪑@10,16*24' },
  sky: { sky: '#8fd3ff', ground: '#d9f1ff', line: 14, deco: '☁️@14,16*22 ☁️@86,24*26 ☁️@60,74*14' },
  park: { sky: '#a9e2ff', ground: '#8fd06a', line: 32, deco: '🌳@6,28*42 🌷@90,8*12 🌷@80,20*9' },
  rain: { sky: '#8ea3bd', ground: '#79b05f', line: 32, deco: '🌳@6,28*42 🌷@90,8*12' },
  flood: { sky: '#8ea3bd', ground: '#4f9fd0', line: 40, deco: '🌳@6,34*40' },
  snow: { sky: '#cfe0f2', ground: '#f7fbff', line: 34, deco: '🌲@7,28*42 🌲@93,28*36' },
} as const;
export type SetId = keyof typeof SETS;

const CAST = /^(.+?)@(-?\d+),(-?\d+)(?:>(-?\d+),(-?\d+))?(?:\*(\d+))?(?::([a-z]+))?$/u;
export function readCast(s: string): Actor[] {
  return s.split(' ').filter(Boolean).map((t) => {
    const m = CAST.exec(t);
    if (!m) throw new Error(`film: cannot read "${t}"`);
    const [, e, x, y, toX, toY, k, act] = m;
    return { e, x: +x, y: +y, toX: +(toX ?? x), toY: +(toY ?? y), k: +(k ?? (e === 'bix' ? 46 : 26)), act: act ?? '' };
  });
}

const s = (set: SetId, cast: string, say: string): Shot => ({ set, cast, say });
const o = (to: string, say: string, short: string, icon: string, ...words: string[]): Option => ({ to, say, short, icon, words });

export const FILMS: Film[] = [
  {
    id: 'egg', title: 'The Big Egg', icon: '🥚', color: '#c9f0b8',
    parts: {
      start: {
        shots: [
          s('forest', 'bix@-10,12>40,12:stamp 🦋@70,50>60,60*10:bob', 'Bix walks in the forest. What a nice day!'),
          s('forest', 'bix@28,12:clap 🥚@62,12*38', 'Oh! What is this? A big, big egg!'),
          s('forest', 'bix@24,12:ears 🥚@58,10*52:shake', 'Knock, knock! Something is moving inside!'),
        ],
        ask: { line: 'The egg is cold. How can we help?', options: [o('sing', 'Sing a song!', 'Sing!', '🎵', 'sing', 'song'), o('hug', 'Give it a hug!', 'A hug!', '🤗', 'hug')] },
      },
      sing: {
        shots: [
          s('forest', 'bix@28,12:dance 🥚@62,12*38:bob 🎵@42,62*14:bob 🎶@56,70*12:bob', 'La la la! Bix sings to the egg.'),
          s('forest', 'bix@24,12:clap 🥚@60,12*44:shake 💥@60,44*22:grow', 'Crack, crack! The egg is opening!'),
          s('forest', 'bix@26,12:happy 🦖@62,12*30:hop 🎵@76,44*12:bob', 'Hello! A baby dinosaur! It can sing, too!'),
        ],
        ask: { line: 'The little dinosaur is hungry.', options: [o('big', 'Give it a banana!', 'A banana!', '🍌', 'banana'), o('cake', 'Give it a cake!', 'A cake!', '🎂', 'cake')] },
      },
      hug: {
        shots: [
          s('forest', 'bix@46,12:hug 🥚@60,10*36', 'Bix hugs the egg. It is warm now.'),
          s('forest', 'bix@24,12:clap 🥚@60,12*44:shake 💥@60,44*22:grow', 'Crack, crack! The egg is opening!'),
          s('forest', 'bix@26,12:happy 🐥@62,12*18:hop', 'Hello! A little bird! It is so small!'),
        ],
        ask: { line: 'The little bird wants to fly.', options: [o('fly', 'Fly, little bird!', 'Fly!', '🕊️', 'fly'), o('sleep', "Let's sleep first!", 'Sleep!', '💤', 'sleep')] },
      },
      big: {
        shots: [
          s('forest', 'bix@22,12:happy 🦖@58,12*30:hop 🍌@74,12*14 🍌@82,12*14 🍌@90,12*14', 'Yum, yum! It eats one, two, three bananas.'),
          s('forest', 'bix@16,12:stretch 🦖@60,8*74:grow', 'Look! It is growing! Now it is very big!'),
          s('night', '🦖@20,10>62,10*62:hop bix@24,50>66,50*34:wave', 'Bix rides home on the dinosaur. Good night, big friend!'),
        ],
        end: '🦖',
      },
      cake: {
        shots: [
          s('forest', 'bix@22,12:eat 🎂@46,12*28 🦖@72,12*32:hop', 'Yum! Cake for everybody!'),
          s('party', '🐻@14,10*28:hop 🐰@32,8*26:hop bix@52,10:dance 🦖@72,10*32:hop 🐸@90,8*22:hop', 'All the animals come. They dance and dance!'),
          s('party', 'bix@34,10:hug 🦖@56,10*36:bob ❤️@46,66*18:grow', 'What a party! The dinosaur is happy.'),
        ],
        end: '🎂',
      },
      fly: {
        shots: [
          s('forest', 'bix@22,12:fly 🐥@52,12>60,40*18:hop', 'Jump, little bird! Up, up, up!'),
          s('sky', '🐦@10,30>80,62*26:bob', 'It can fly! It flies over the trees!'),
          s('forest', 'bix@30,12:wave 🐦@60,50>96,84*18:bob ❤️@48,60*12:grow', 'Bye-bye, little bird! Come back soon!'),
        ],
        end: '🐦',
      },
      sleep: {
        shots: [
          s('night', 'bix@28,12:shh 🐥@62,12*18 💤@70,32*14:bob', 'Shh! The little bird is sleeping.'),
          s('forest', '☀️@50,66*24:grow bix@22,12:stretch 🦅@64,12*56:grow', 'Good morning! Now it is big and strong!'),
          s('sky', '🦅@12,24>76,40*50:bob bix@12,56>76,72*30:wave', 'Bix flies home on its back. Wow!'),
        ],
        end: '🦅',
      },
    },
  },
  {
    id: 'cake', title: 'Stop That Cake!', icon: '🎂', color: '#ffd6e8',
    parts: {
      start: {
        shots: [
          s('kitchen', 'bix@28,10:hold 🎂@62,10*40', "It is Grandma's birthday. Bix makes a big cake."),
          s('kitchen', 'bix@18,10:ears 🎂@50,14>108,14*36:hop 👟@47,6>105,6*10:hop 👟@54,6>112,6*10:hop', 'Oh no! The cake has legs! It runs away!'),
          s('street', '🎂@40,12>104,12*28:hop bix@-12,10>50,10:run 💨@-24,16>36,16*14', 'Run, Bix, run! The cake is so fast!'),
        ],
        ask: { line: 'We must stop the cake! What do we do?', options: [o('stop', 'Stop, little cake!', 'Stop!', '✋', 'stop'), o('bus', 'Get on the bus!', 'The bus!', '🚌', 'bus')] },
      },
      stop: {
        shots: [
          s('street', 'bix@26,10:stretch 🎂@66,12*34', 'The cake stops. It looks at Bix.'),
          s('street', '🎂@50,12*58:shake 💧@66,56*12:bob', 'The cake says: Please do not eat me!'),
          s('street', 'bix@28,10:sad 🎂@64,12*30:shake', 'Oh! The little cake is scared.'),
        ],
        ask: { line: 'What can we say to the cake?', options: [o('friend', "Let's be friends!", 'Friends!', '🤝', 'friend', 'friends'), o('dance', 'Come to the party!', 'A party!', '🎉', 'party', 'come')] },
      },
      bus: {
        shots: [
          s('street', '🚌@10,10>74,10*48:bob bix@12,34>76,34*26:wave', 'Bix is on the bus. Beep, beep!'),
          s('lake', '🎂@30,66>62,26*28:spin 💦@62,24*26:grow', 'The cake jumps into the lake. Splash!'),
          s('lake', '🎂@56,20*28:bob 💦@42,16*14:bob 💦@70,16*14:bob bix@16,40*34:ears', 'Oh no! The cake cannot swim!'),
        ],
        ask: { line: 'Help! What can we do?', options: [o('boat', 'Take the boat!', 'The boat!', '⛵', 'boat'), o('swim', 'Swim, Bix, swim!', 'Swim!', '🏊', 'swim')] },
      },
      friend: {
        shots: [
          s('street', 'bix@38,10:hug 🎂@60,12*32:hop ❤️@50,64*16:grow', 'The cake is happy. It has a friend now!'),
          s('kitchen', 'bix@20,10:hold 🎂@48,10*26:hop 🍰@76,10*34:grow', 'They make a new cake for Grandma. This one has no legs!'),
          s('party', '👵@50,10*46 bix@20,10:clap 🎂@78,10*26:hop 🍰@50,2*18', 'Happy birthday, Grandma!'),
        ],
        end: '👵',
      },
      dance: {
        shots: [
          s('party', '🎂@50,10*40:hop 🎶@70,62*14:bob bix@20,10:dance', 'The cake comes to the party. It can dance!'),
          s('party', '👵@34,10*48:hop 😂@58,62*16:bob 🎂@74,10*30:spin', 'Grandma laughs and laughs. What a funny cake!'),
          s('party', 'bix@18,10:eat 👵@42,10*42 🍦@60,24*16 🎂@80,10*28:hop 🍦@28,30*14', 'Nobody eats the cake. They eat ice cream!'),
        ],
        end: '🍦',
      },
      boat: {
        shots: [
          s('lake', '⛵@10,18>46,18*46:bob bix@14,30>50,30*28:hold 🎂@80,18*24:bob', 'Row, row! Bix is in the boat.'),
          s('lake', '⛵@46,16*52:bob bix@36,30*28:hug 🎂@56,32*20:hop', 'Come here, little cake! You are safe now.'),
          s('party', '👵@40,10*46 🎂@68,10*32 💧@64,40*9:bob 💧@76,36*9:bob ❤️@50,66*14:grow', 'Grandma says: It is a very wet cake! I love it!'),
        ],
        end: '⛵',
      },
      swim: {
        shots: [
          s('lake', 'bix@10,8>52,8*40:swim 🎂@80,18*24:bob', 'Bix swims very fast. Splash, splash!'),
          s('lake', '🐳@52,8*56:bob 🎂@52,56>52,74*22:hop bix@16,12*34:clap', 'A big whale helps, too. Up you go!'),
          s('party', '👵@28,10*46 🎂@90,84>62,12*30:spin bix@86,10*40:clap', 'The cake flies home. Happy birthday, Grandma!'),
        ],
        end: '🐳',
      },
    },
  },
  {
    id: 'noise', title: 'A Noise at Night', icon: '🌙', color: '#c8d0ff',
    parts: {
      start: {
        shots: [
          s('bedroom', '🛏️@50,8*50 bix@48,18*32:sleep 🌙@82,60*12', 'It is night. Bix is in bed.'),
          s('bedroom', 'bix@34,10:ears 💥@76,16*30:grow', 'Boom! Boom! What is that noise?'),
          s('bedroom', '🚪@76,10*54 bix@28,10:shiver', 'It comes from the kitchen. Bix is a little scared.'),
        ],
        ask: { line: 'What do we do?', options: [o('light', 'Turn on the light!', 'The light!', '💡', 'light', 'turn on'), o('hide', 'Hide under the bed!', 'Hide!', '🙈', 'hide', 'under')] },
      },
      light: {
        shots: [
          s('kitchen', '💡@50,62*24:grow bix@28,10:stretch', 'Click! The light is on.'),
          s('kitchen', 'bix@24,10:ears 📦@64,10*36:hop', 'Boom! The box is jumping!'),
          s('kitchen', 'bix@34,10:hold 📦@66,8*46:shake ❓@66,64*16:bob', 'Something is in the box.'),
        ],
        ask: { line: 'Who is in the box?', options: [o('open', 'Open the box!', 'Open!', '📦', 'open'), o('knock', "Knock, knock! Who's there?", 'Knock, knock!', '✊', 'knock', 'who', 'whos', "who's")] },
      },
      hide: {
        shots: [
          s('darkroom', '🛏️@50,30*56 bix@46,4*30:shiver', 'Bix is under the bed. It is very dark here.'),
          s('darkroom', '🛏️@50,30*56 bix@32,4*30:ears 👀@64,12*16:grow', 'Oh! Two big eyes! Who is it?'),
          s('darkroom', '🛏️@50,30*56 bix@34,4*30:happy 🐱@62,6*22:bob', 'It is a cat! The cat is scared, too.'),
        ],
        ask: { line: 'What do we say to the cat?', options: [o('hello', 'Hello, little cat!', 'Hello!', '👋', 'hello', 'hi'), o('look', "Let's go and look!", "Let's go!", '🔦', 'go', 'look')] },
      },
      open: {
        shots: [
          s('kitchen', '📦@50,8*34 🐭@50,30>66,46*20:hop 🥁@80,10*22 bix@20,10:stretch', 'A little mouse jumps out. It has a drum!'),
          s('kitchen', '🐭@44,20*26:hop 🥁@58,10*28:bob 🎵@72,60*14:bob', 'Boom, boom! The mouse is playing a song.'),
          s('party', 'bix@34,10:dance 🐭@58,10*24:hop 🥁@74,10*22:bob', 'Bix dances with the mouse. Good night? Not yet!'),
        ],
        end: '🥁',
      },
      knock: {
        shots: [
          s('kitchen', 'bix@30,10:ears 📦@64,8*44:shake', "A little voice says: It's me! I can't get out!"),
          s('kitchen', 'bix@24,10:clap 📦@62,6*34 🦉@62,34*28:grow', 'Bix opens the box. It is a baby owl!'),
          s('night', 'bix@24,12:wave 🦉@46,30>78,64*18:bob', 'The owl flies to the moon. Good night, little owl!'),
        ],
        end: '🦉',
      },
      hello: {
        shots: [
          s('bedroom', 'bix@38,10:hug 🐱@58,10*28:bob ❤️@50,62*14:grow', 'The cat says: Meow! It sits next to Bix.'),
          s('bedroom', 'bix@30,10:clap 🐱@48,10*24 🌧️@80,54*24:bob', 'Boom! It is only the rain. Look outside!'),
          s('bedroom', '🛏️@50,8*54 bix@44,20*30:sleep 🐱@60,22*16 💤@74,58*12:bob', 'Bix and the cat go back to bed. Good night!'),
        ],
        end: '🐱',
      },
      look: {
        shots: [
          s('darkroom', 'bix@10,10>56,10:shh 🐱@-6,10>38,10*22:hop 🔦@22,22>68,22*12', 'Bix and the cat walk to the kitchen. Tip, toe, tip, toe!'),
          s('kitchen', '👴@56,10*48 🍳@74,24*22:bob bix@20,10:ears', 'It is Grandpa! He is making pancakes at night!'),
          s('kitchen', 'bix@18,10:eat 👴@42,10*42 🥞@62,10*28:grow 🐱@84,10*24:hop', 'Pancakes for everybody! Yum!'),
        ],
        end: '🥞',
      },
    },
  },
  {
    id: 'cloud', title: 'The Little Cloud', icon: '🌧️', color: '#cfe6f5',
    parts: {
      start: {
        shots: [
          s('park', '☀️@70,66*26:spin bix@34,12:kick ⚽@48,12>70,12*12:spin', 'The sun is shining. Bix is playing in the park.'),
          s('rain', 'bix@40,12:ears 🌧️@90,60>44,64*28:bob', 'A little grey cloud comes. Drip, drip, drip!'),
          s('rain', 'bix@24,12>66,12:run 🌧️@24,64>66,64*28:bob', 'Bix is wet! The cloud goes where Bix goes.'),
        ],
        ask: { line: 'What do we tell the cloud?', options: [o('away', 'Go away, cloud!', 'Go away!', '👉', 'away', 'go'), o('hi', 'Hello, little cloud!', 'Hello!', '👋', 'hello', 'hi')] },
      },
      away: {
        shots: [
          s('rain', '🌧️@50,40*56:shake 💧@36,20*12:bob 💧@62,16*12:bob', 'The cloud is very sad. It cries and cries.'),
          s('flood', 'bix@40,24*38:ears 💦@22,22*16:bob 💦@64,18*18:bob 🌧️@74,62*26:shake', 'Now there is water everywhere!'),
          s('flood', 'bix@44,22*40:sad 🌧️@74,62*26:shake', 'Oh dear. Bix wants to help.'),
        ],
        ask: { line: 'What do we say now?', options: [o('sorry', "I'm sorry, cloud!", 'Sorry!', '🙏', 'sorry'), o('splash', 'Jump in the water!', 'Jump!', '💦', 'jump', 'water')] },
      },
      hi: {
        shots: [
          s('park', '☁️@60,52*44:bob 😊@60,60*18:bob bix@24,12:wave', 'The cloud smiles. It only wants to play!'),
          s('park', 'bix@24,12:kick ⚽@36,14>66,50*12:spin ☁️@74,54*30:bob', 'They play ball. They run and run.'),
          s('park', '🥀@40,10*24 🥀@56,10*24 🥀@72,10*24 bix@18,12:sad', 'But the flowers are thirsty. They need water.'),
        ],
        ask: { line: 'The cloud can help. What do we say?', options: [o('flowers', 'Rain, please!', 'Rain!', '🌧️', 'rain'), o('snow', "Let's make snow!", 'Snow!', '❄️', 'snow')] },
      },
      sorry: {
        shots: [
          s('rain', 'bix@28,12:hug ☁️@58,46*40:bob ❤️@44,64*16:grow', 'The cloud stops crying. Thank you, Bix!'),
          s('park', '🌈@56,34*62:grow ☀️@84,70*20 bix@22,12:stretch', 'The sun comes out. Look, a rainbow!'),
          s('park', '☁️@56,54*44:hop bix@24,12:dance 🌈@84,40*30', 'The cloud is white now. It is so happy!'),
        ],
        end: '🌈',
      },
      splash: {
        shots: [
          s('flood', 'bix@44,18*42:jump 💦@28,18*22:grow 💦@62,18*22:grow', 'Splash! Splash! This is fun!'),
          s('flood', '🦆@24,22>34,22*20:bob 🦆@50,14>60,14*24:bob 🦆@76,24>86,24*18:bob', 'All the ducks come and swim.'),
          s('flood', 'bix@28,20*40:swim 🦆@56,16*20:bob ☁️@74,56*36:hop', 'The cloud laughs. Come again tomorrow!'),
        ],
        end: '🦆',
      },
      flowers: {
        shots: [
          s('rain', '🌧️@54,62*32:bob 🌷@38,10*22:bob 🌷@54,10*22:bob 🌷@70,10*22:bob bix@16,12:clap', 'Drip, drip! The flowers drink the water.'),
          s('park', '🌻@40,8*62:grow 🌻@60,8*72:grow 🌻@78,8*56:grow bix@16,12:stretch', 'They grow and grow, up to the sky!'),
          s('sky', '☁️@50,20*62:bob bix@50,48*40:wave 🌻@82,4*40', 'Bix climbs up and sits on the cloud!'),
        ],
        end: '🌻',
      },
      snow: {
        shots: [
          s('snow', '🌨️@60,62*30:bob ❄️@30,50*10:bob ❄️@78,44*10:bob bix@28,12:clap', 'Snow! Snow in the park!'),
          s('snow', 'bix@24,12:hold ⛄@62,10*56:grow', 'They make a big snowman.'),
          s('snow', '⛄@74,10*40 ☁️@46,50*34:hop 🧣@46,46*14 bix@18,12:wave', 'The cloud wears a scarf. Bye-bye, little cloud!'),
        ],
        end: '⛄',
      },
    },
  },
];

export const filmById = (id: string) => FILMS.find((f) => f.id === id);
export const endingsOf = (f: Film) => Object.entries(f.parts).filter(([, p]) => p.end).map(([id, p]) => ({ id, icon: p.end! }));
/** Endings the child has already found. */
export const seenEndings = (f: Film): string[] => (getState().films?.[f.id] ?? []).filter((x) => f.parts[x]?.end);
export const sawEnding = (f: Film, part: string) => update((st) => (st.films = { ...(st.films ?? {}), [f.id]: [...new Set([...(st.films?.[f.id] ?? []), part])] }));

export function filmLines(): string[] {
  return FILMS.flatMap((f) => [`${f.title.replace(/!$/, '')}!`, ...Object.values(f.parts).flatMap((p) => [...p.shots.map((x) => x.say), ...(p.ask ? [p.ask.line, ...p.ask.options.flatMap((x) => [x.say, x.short])] : [])])]);
}
