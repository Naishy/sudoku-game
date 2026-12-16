// The levels, today's puzzles and the scoring. No DOM.
import { PUZZLES } from './puzzles.js';
import { LEVELS } from './sudoku.js';

// Four levels, named like the stages of a painting. Par is the time (minutes) a keen
// player in the family takes (set from the pilot, Dec 2026): faster scores more, slower
// scores less, never below half.
export const LEVEL_INFO = {
  sketch: { name: 'Sketch', blurb: 'Gentle. Every number can be found by looking.', dots: 1, base: 100, par: 12 },
  study: { name: 'Study', blurb: 'A little thinking: pairs and pointing.', dots: 2, base: 200, par: 30 },
  composition: { name: 'Composition', blurb: 'Hard. Triples and X-Wings.', dots: 3, base: 350, par: 45 },
  masterpiece: { name: 'Masterpiece', blurb: 'Fiendish. XY-Wings and swordfish.', dots: 4, base: 500, par: 60 },
};
export { LEVELS };

export const CFG = {
  HINT_COST: 0.12, // each of the first four hints takes 12% off (down to 52%)
  HINT_COST_LATER: 0.06, // after that, each takes a little more off, so a whole grid worked by hints is worth little
  HINT_FREE: 4, // the hints that cost HINT_COST
  HINT_FLOOR: 0.1, // never less than a tenth
  MIN_FACTOR: 0.5, // slow is fine: never less than half the level's points
  MAX_FACTOR: 2, // twice as fast as par doubles them
};

// Day 0 is 1 November 2026, in the phone's own time zone.
const EPOCH = Date.UTC(2026, 10, 1);
export function dayNumber(now = new Date()) {
  return Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 86400000);
}
export function dateOfDay(day) {
  const d = new Date(EPOCH + day * 86400000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** A puzzle's key: the level's letter + bank index, e.g. "t12" (Study No. 12). */
export const CODE = { sketch: 's', study: 't', composition: 'c', masterpiece: 'm' };
export const keyOf = (level, index) => `${CODE[level]}${index}`;
export function fromKey(key) {
  const level = LEVELS.find((l) => CODE[l] === key[0]);
  const index = Number(key.slice(1));
  if (!level || !Number.isInteger(index) || !PUZZLES[level][index]) return null;
  return { level, index, puzzle: PUZZLES[level][index] };
}

/** Today's puzzle at a level: the same for everyone, all day. */
export function dailyIndex(level, day) {
  const n = PUZZLES[level].length;
  return ((day % n) + n) % n;
}

/** Another puzzle at this level (not a daily one for a long while), skipping any done. */
export function extraIndex(level, day, done) {
  const n = PUZZLES[level].length;
  for (let k = 1; k < n; k++) {
    const i = n - k;
    if (i === dailyIndex(level, day)) continue;
    if (!done.has(keyOf(level, i))) return i;
  }
  return (dailyIndex(level, day) + 1) % n;
}

/** What's left of the points after some hints. Up to four hints cost what they always did
 *  (12% each, so 52% at four); past that each costs 6% more, to a floor of a tenth. Before,
 *  it stopped at half, so from the fifth hint on they were free and tapping Hint all the way
 *  through a grid scored as well as a par solve. */
export function helpFactor(hints = 0) {
  const h = Math.max(0, hints);
  const early = Math.min(h, CFG.HINT_FREE);
  const late = Math.max(0, h - CFG.HINT_FREE);
  return Math.max(CFG.HINT_FLOOR, 1 - CFG.HINT_COST * early - CFG.HINT_COST_LATER * late);
}

/** Points for a solve: the level's points, scaled by speed, less a bit per hint. */
export function scoreFor(level, secs, hints = 0) {
  const info = LEVEL_INFO[level];
  const t = Math.max(30, secs);
  const speed = Math.min(CFG.MAX_FACTOR, Math.max(CFG.MIN_FACTOR, (info.par * 60) / t));
  return Math.round(info.base * speed * helpFactor(hints));
}

export function clock(secs) {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function longTime(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.round(secs % 60);
  if (m === 0) return `${s} second${s === 1 ? '' : 's'}`;
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return s ? `${m} min ${s} s` : `${m} min`;
}
