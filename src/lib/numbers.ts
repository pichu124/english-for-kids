/** Numbers as words, so Bix says them with a recorded voice ("twelve", not "12"). */
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** 0–99 as words; 100 → "a hundred". */
export function numWord(n: number): string {
  if (n >= 100) return 'a hundred';
  if (n < 20) return NUM[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${NUM[n % 10]}` : '');
}

/** For a count Bix says aloud: words up to 99, digits above (the speech engine reads those). */
export const sayNumber = (n: number) => (n >= 0 && n < 100 ? numWord(n) : String(n));
