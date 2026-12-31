/** Light, dark, or like the device. */
import { get } from './store';

const dark = matchMedia('(prefers-color-scheme: dark)');
export function paintTheme(): void {
  const t = get().settings.theme, on = t === 'dark' || (t === 'auto' && dark.matches);
  document.documentElement.dataset.theme = on ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#141925' : '#ffffff');
}
dark.addEventListener('change', paintTheme);
