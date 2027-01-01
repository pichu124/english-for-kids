/** Which level the child is on, and deep links (?unit=… / ?level=…) from casa-mamnon. */
import { DEFAULT_LEVEL, levelById, levelsWithContent, topicById, type Level } from '../content';
import { getState, update } from './storage';

export function currentLevel(): Level {
  const want = levelById(getState().settings.level ?? DEFAULT_LEVEL);
  const withContent = levelsWithContent();
  if (want && withContent.some((l) => l.id === want.id)) return want;
  return withContent.find((l) => l.id === DEFAULT_LEVEL) ?? withContent[0] ?? levelById(DEFAULT_LEVEL)!;
}

/** The youngest levels get a home with few buttons, unless the parent asked for all of them. */
export const canSimpleHome = (levelId: string): boolean => levelId === 'L0' || levelId === 'L1';
export const simpleHome = (): boolean => canSimpleHome(currentLevel().id) && getState().settings.simpleHome !== false;

export function setLevel(id: string): void {
  if (levelById(id)) update((s) => (s.settings.level = id));
}

/**
 * A link like https://…/?unit=l1-body opens that unit right after the child taps
 * Play (audio needs that first tap). Read once at start-up, then removed from the
 * address bar so a reload goes back to the normal home screen.
 */
let pendingUnit: string | null = null;
let pendingPart: string | null = null;
let pendingLevel: string | null = null;
/** ?level=… chooses the level on purpose; ?unit=… only opens one lesson. */
let levelChosen = false;

/** The address as it was opened (a teacher's link), for "open it in Chrome". */
let opened = '';
export const openedAddress = () => opened || location.origin + '/';

export function readDeepLink(): void {
  try {
    opened = location.origin + location.pathname + location.search;
    const q = new URLSearchParams(location.search);
    const unit = q.get('unit');
    const level = q.get('level');
    if (unit && topicById(unit)) {
      pendingUnit = unit;
      pendingPart = q.get('part') === '2' ? '2' : null;
      pendingLevel = topicById(unit)!.level;
    } else if (level && levelById(level)) {
      pendingLevel = level;
      levelChosen = true;
    }
    if (unit || level) history.replaceState(null, '', location.pathname);
  } catch {
    /* ignore malformed links */
  }
}

/** A link opened a unit or a level (a teacher's link): the welcome is one short card. */
export const hasPendingLink = (): boolean => !!(pendingUnit || pendingLevel);
export const pendingLinkUnit = () => (pendingUnit ? topicById(pendingUnit) : undefined);
/** ?level=…: the teacher chose the level, whatever the child's age. */
export const linkChoosesLevel = () => levelChosen;

/**
 * The level a link asked for, applied when a child taps Play — on several-children
 * devices that is after they picked their animal, so it lands on the right child.
 */
export function applyPendingLevel(): void {
  // ?level=… sets the level; a link to one unit only sets it for a child who has none yet (a new device):
  // it must not move a child's whole map to another level for good (the linked lesson opens either way)
  if (pendingLevel && (levelChosen || !getState().settings.level)) setLevel(pendingLevel);
  pendingLevel = null;
  levelChosen = false;
}

/** The unit (and part, for ?part=2) a link asked for (once). */
export function takePendingUnit(): string | null {
  const u = pendingUnit;
  pendingUnit = null;
  return u;
}
export function takePendingPart(): string | null {
  const p = pendingPart;
  pendingPart = null;
  return p;
}
