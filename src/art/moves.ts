/** Bix's real movements (CSS in styles/moves.css): what Bix does when a command is said. */
export type Move = 'clap' | 'jump' | 'nose' | 'ears' | 'eyes' | 'mouth' | 'eat' | 'shh' | 'stamp' | 'wave' | 'hug' | 'stretch' | 'sleep' | 'dance' | 'run' | 'swim' | 'fly' | 'kick' | 'hold' | 'spin' | 'shiver' | 'sad' | 'angry' | 'happy';

// first match wins: "Stretch and yawn", "Drink your milk", "Touch your nose"…
const RULES: [RegExp, Move][] = [
  [/\bnose\b|\bsmell\b|\bsniff\b/i, 'nose'],
  [/\bclose your eyes\b|\bpoint to your eyes?\b|\btouch your eyes?\b/i, 'eyes'],
  [/\btouch your ears?\b|\bon your head\b|\btouch your (head|hair)\b/i, 'ears'],
  [/\bopen your mouth\b/i, 'mouth'],
  [/\bblow\b/i, 'mouth'],
  [/\bunder your chin\b/i, 'hold'],
  [/\bshh\b/i, 'shh'],
  [/\beat\b|\bdrink\b|\bbite\b|\btummy\b/i, 'eat'],
  [/\bsad face\b/i, 'sad'],
  [/\bangry face\b/i, 'angry'],
  [/\bhappy face\b/i, 'happy'],
  [/\bstretch\b|\bstar with your body\b|\btall\b|\bbig like\b|\bup high like a kite\b/i, 'stretch'],
  [/\bclap\b/i, 'clap'],
  [/\bstamp\b/i, 'stamp'],
  [/\bkick\b/i, 'kick'],
  [/\bjump\b|\bhop\b/i, 'jump'],
  [/\bwave\b/i, 'wave'],
  [/\bhug\b|\brock the baby\b|\bheart with your hands\b/i, 'hug'],
  [/\bsleep\b/i, 'sleep'],
  [/\bdance\b/i, 'dance'],
  [/\bswim\b|\brow\b/i, 'swim'],
  [/\bfly\b|\bplane\b|\bhelicopter\b/i, 'fly'],
  [/\bopen your arms\b/i, 'fly'],
  [/\brun\b|\bgallop\b|\bride\b/i, 'run'],
  [/\bturn around\b|\bspin\b/i, 'spin'],
  [/\bshake\b|\bbrr\b/i, 'shiver'],
  [/\bfingers\b.*!|\bhold up\b|\bput on\b|\btake off\b|\bzip\b|\bdrive\b|\bgive\b|\bcarry\b|\bpull\b|\bpeel\b|\bopen your book\b|\btouch something\b|\bdraw\b|\bplay the\b|\bthrow\b|\bhit\b|\bstomp\b/i, 'hold'],
  [/\bgood night\b|\bgo to bed\b/i, 'sleep'],
  [/\bthank you\b/i, 'happy'],
  [/\bwake up\b|\barms up\b|\bbe big\b|\bbig circle\b/i, 'stretch'],
  [/\bbe small\b/i, 'hug'],
  [/\bcold\b/i, 'shiver'],
  [/\bsplash\b/i, 'swim'],
  [/\blick\b/i, 'eat'],
  [/\bwash your face\b/i, 'eyes'],
  [/\bteeth\b/i, 'mouth'],
  [/\bwalk slowly\b/i, 'stamp'],
  [/\b(wash|pick|crack|knock|sit|open|ring|put up|make|find|paint|cook|dig)\b/i, 'hold'],
];

/** The movement for a command; a little dance when there is none of its own ("Moo like a cow!"). */
export const moveFor = (say: string): Move => RULES.find(([re]) => re.test(say))?.[1] ?? 'dance';
