/**
 * 🗺️ Adventures by voice: English is the key. Something is in the way; the child tells Bix what to do
 * (one word is enough, or a picture to touch), Bix does it and the journey goes on. Other commands are
 * never "wrong": Bix does them too, for fun, and the door is still closed.
 */
import type { Move } from '../art/moves';
import { getState, update } from './storage';

export type Order = { say: string; short: string; icon: string; words: string[] };
export type QuestStep = { pic: string; line: string; go: Order; move?: Move; then: string; after: string; /** another sentence that is understood but does not help here */ alt: { say: string; icon: string; words: string[] } };
export type Quest = { id: string; title: string; icon: string; sky: string; ground: string; prize: string; steps: QuestStep[] };

const o = (say: string, short: string, icon: string, ...words: string[]): Order => ({ say, short, icon, words });
const a = (say: string, icon: string, ...words: string[]) => ({ say, icon, words });

export const QUESTS: Quest[] = [
  {
    id: 'moon', title: 'To the Moon!', icon: '🚀', sky: '#1b2358', ground: '#8f97c4', prize: '⭐',
    steps: [
      { pic: '🚀🔒', line: 'Look, a rocket! But the door is closed.', go: o('Open the door, please!', 'Open!', '🚪', 'open'), then: "The door is open! Let's go in!", after: '🚀', alt: a('Wash the rocket!', '🧽', 'wash') },
      { pic: '🚀', line: 'We are in the rocket. Are you ready?', go: o('Three, two, one, go!', 'Go!', '🔥', 'go', 'three', 'one', 'ready'), move: 'stretch', then: 'Whoosh! We are flying!', after: '🚀☁️', alt: a('Stop the rocket!', '🛑', 'stop') },
      { pic: '🚀⭐', line: 'Oh! A big star is in front of us!', go: o('Turn left!', 'Left!', '⬅️', 'left', 'turn'), then: 'We turn left. Bye-bye, star!', after: '🌙', alt: a('Eat the star!', '🍽️', 'eat') },
      { pic: '🌙', line: 'We are on the moon! But I cannot walk here.', go: o('Jump on the moon!', 'Jump!', '⬆️', 'jump'), move: 'jump', then: 'Boing, boing! I can jump on the moon!', after: '🌙', alt: a('Ride a bike!', '🚲', 'ride', 'bike') },
      { pic: '👽', line: 'Who is this? A little alien! It looks sad.', go: o("Hello! Let's be friends!", 'Hello!', '👋', 'hello', 'hi', 'friend', 'friends'), move: 'wave', then: 'The alien is happy! It gives you a star!', after: '👽⭐', alt: a('Close the door!', '🚪', 'close') },
    ],
  },
  {
    id: 'castle', title: 'The Old Castle', icon: '🏰', sky: '#ffd9a8', ground: '#8fbf6a', prize: '👑',
    steps: [
      { pic: '🏰🌊', line: 'I see a castle! But there is water in front of it.', go: o('Swim to the castle!', 'Swim!', '🏊', 'swim'), move: 'swim', then: 'Splash, splash! Here we are!', after: '🏰', alt: a('Drink the water!', '🥤', 'drink') },
      { pic: '🚪🔒', line: 'The door is closed. I need a key.', go: o('Give me the key, please!', 'The key!', '🔑', 'key', 'keys'), move: 'hold', then: 'Here is the key! Click! The door is open!', after: '🚪🔑', alt: a('Give me the cake, please!', '🎂', 'cake') },
      { pic: '🌑', line: 'It is very dark in here. I cannot see!', go: o('Turn on the light!', 'Light!', '💡', 'light', 'lights', 'turn on'), then: 'Now I can see! What a big room!', after: '💡🛋️', alt: a('Close your eyes!', '😌', 'close', 'eyes') },
      { pic: '🐉', line: 'Oh no! A dragon! It is very hungry.', go: o('Eat this apple, please!', 'Apple!', '🍎', 'apple', 'eat'), then: 'Yum, yum! The dragon likes apples!', after: '🐉🍎', alt: a('Give the dragon a hat!', '🎩', 'hat') },
      { pic: '🎁', line: 'Look! A big box! What is in it?', go: o('Open the box!', 'Open!', '📦', 'open'), then: 'Wow! A gold crown! It is for you!', after: '👑', alt: a('Kick the box!', '🦶', 'kick') },
    ],
  },
  {
    id: 'jungle', title: 'Jungle Walk', icon: '🌴', sky: '#c9f2c7', ground: '#4f9d4a', prize: '🍌',
    steps: [
      { pic: '🐍', line: 'Shh! A snake is sleeping here.', go: o('Be quiet, please!', 'Quiet!', '🤫', 'quiet', 'be quiet'), move: 'shh', then: 'We walk very quietly. Good!', after: '🐍💤', alt: a('Sing a song!', '🎵', 'sing', 'song') },
      { pic: '🌊🐊', line: 'A river! And a crocodile is in the water.', go: o('Walk on the bridge!', 'Walk!', '🌉', 'walk', 'bridge'), then: 'One step, two steps. We did it!', after: '🌉', alt: a('Swim in the river!', '🏊', 'swim') },
      { pic: '🐘', line: 'A big elephant is on the road!', go: o('Excuse me, please!', 'Please!', '🙏', 'excuse', 'please', 'sorry'), move: 'hug', then: 'The elephant says: of course! Thank you, elephant!', after: '🐘👍', alt: a('Push the elephant!', '💪', 'push') },
      { pic: '🌧️', line: 'Oh dear! It is raining!', go: o('Open the umbrella!', 'Umbrella!', '☂️', 'umbrella', 'open'), move: 'hold', then: 'Now we are dry!', after: '☂️', alt: a('Put on your pyjamas!', '🛌', 'pyjamas', 'pajamas') },
      { pic: '🐵🌴', line: 'A monkey is up in the tree. It has bananas!', go: o('Can I have a banana, please?', 'Banana!', '🍌', 'banana', 'bananas'), then: 'Here you are! A banana for you!', after: '🐵🍌', alt: a('Can I have a fish, please?', '🐟', 'fish') },
    ],
  },
  {
    id: 'sea', title: 'Under the Sea', icon: '🐠', sky: '#8fdcf5', ground: '#2b86c5', prize: '🐚',
    steps: [
      { pic: '⛵', line: 'We are on a boat. The sea is so blue!', go: o('Jump into the water!', 'Jump!', '🌊', 'jump', 'water'), move: 'jump', then: 'Splash! We are in the sea!', after: '🌊', alt: a('Go to school!', '🏫', 'school') },
      { pic: '🐠🐟', line: 'So many fish! They want to play with us.', go: o('Swim with the fish!', 'Swim!', '🏊', 'swim'), move: 'swim', then: 'We are swimming with the fish!', after: '🐠🐟', alt: a('Cook the fish!', '🍳', 'cook') },
      { pic: '🐙', line: 'An octopus! It wants to dance.', go: o('Dance with the octopus!', 'Dance!', '🎶', 'dance'), move: 'dance', then: 'La la la! It has eight arms!', after: '🐙🎶', alt: a('Count to three!', '🔢', 'count') },
      { pic: '🐢', line: 'This turtle is lost. Where is its home?', go: o('Come with me!', 'Come!', '🤝', 'come', 'with me'), then: 'The turtle comes with us. Look, its family!', after: '🐢🐢', alt: a('Go away!', '👋', 'away') },
      { pic: '📦', line: 'There is an old box on the sand.', go: o('Open the box!', 'Open!', '📦', 'open'), then: 'A beautiful shell! It is for you!', after: '🐚', alt: a('Sleep in the box!', '💤', 'sleep') },
    ],
  },
  {
    id: 'snow', title: 'Snow Mountain', icon: '🏔️', sky: '#cfe6ff', ground: '#f4f9ff', prize: '⛄',
    steps: [
      { pic: '❄️', line: 'Brrr! It is very cold here.', go: o('Put on your coat!', 'Coat!', '🧥', 'coat', 'jacket', 'put on'), move: 'hug', then: 'Ah! Now I am warm!', after: '🧥', alt: a('Eat an ice cream!', '🍦', 'ice cream') },
      { pic: '🏔️', line: 'The mountain is so high!', go: o('Climb the mountain!', 'Climb!', '🧗', 'climb', 'up', 'go up'), move: 'stamp', then: 'Up, up, up! We are at the top!', after: '🏔️☁️', alt: a('Sit down!', '🪑', 'sit') },
      { pic: '🐧', line: 'A baby penguin! It is crying. It is hungry.', go: o('Give it a fish!', 'Fish!', '🐟', 'fish'), then: 'Yum! The penguin is happy now!', after: '🐧🐟', alt: a('Give it a book!', '📖', 'book') },
      { pic: '🛷', line: 'Look, a sledge! We can go down very fast!', go: o('Sit down and hold on!', 'Sit down!', '🛷', 'sit', 'hold'), move: 'fly', then: 'Wheee! That was fun!', after: '🛷💨', alt: a('Stand up and dance!', '💃', 'stand', 'dance') },
      { pic: '⚪⚪', line: 'Two big snowballs! What can we make?', go: o("Let's make a snowman!", 'A snowman!', '⛄', 'snowman', 'snow man'), move: 'clap', then: 'What a lovely snowman! It is yours!', after: '⛄', alt: a("Let's make a cake!", '🎂', 'cake') },
    ],
  },
  {
    id: 'farm', title: 'The Lost Chick', icon: '🐥', sky: '#bfe8ff', ground: '#8ecb52', prize: '🐥',
    steps: [
      { pic: '🐔', line: 'The hen is sad. Her little chick is lost!', go: o("Let's find the chick!", "Let's go!", '🔍', 'find', 'go', 'look', 'chick'), move: 'run', then: "Good idea! Let's go!", after: '🐔👍', alt: a("Let's watch TV!", '📺', 'tv', 'watch') },
      { pic: '🐶', line: 'The dog is at the gate. Woof, woof!', go: o('Good dog! Sit!', 'Sit!', '🐾', 'sit', 'good dog', 'good'), then: 'The dog sits down. What a good dog!', after: '🐶👍', alt: a('Drive the dog!', '🚗', 'drive') },
      { pic: '🐮', line: 'The cow knows something. Ask the cow!', go: o('Where is the chick, please?', 'Where?', '❓', 'where'), then: 'Moo! It is behind the tree!', after: '🐮🌳', alt: a('What time is it?', '🕐', 'time') },
      { pic: '🌳🐥', line: 'I can hear it! It is up in the tree.', go: o('Fly up, Bix!', 'Fly!', '🕊️', 'fly', 'up'), move: 'fly', then: 'I have got it! Come here, little chick!', after: '🐥', alt: a('Cut the tree!', '✂️', 'cut') },
      { pic: '🐔🐥', line: 'Mum and baby are together again!', go: o('Good night, little chick!', 'Good night!', '🌙', 'good night', 'night', 'bye', 'goodbye'), move: 'wave', then: 'The hen says: thank you, my friend!', after: '🐔🐥', alt: a('Wake up!', '⏰', 'wake') },
    ],
  },
];

export const questById = (id: string) => QUESTS.find((q) => q.id === id);
export const questsDone = () => QUESTS.filter((q) => getState().quests?.[q.id]).length;
/** The next journey opens when the one before it was made. */
export const questOpen = (q: Quest) => QUESTS.indexOf(q) <= questsDone() || !!getState().quests?.[q.id];
export const questDone = (q: Quest) => update((s) => (s.quests = { ...(s.quests ?? {}), [q.id]: (s.quests?.[q.id] ?? 0) + 1 }));

export function questLines(): string[] {
  return QUESTS.flatMap((q) => [`${q.title.replace(/[!.]$/, '')}!`, ...q.steps.flatMap((s) => [s.line, s.go.say, s.go.short, s.then, s.alt.say])]);
}
