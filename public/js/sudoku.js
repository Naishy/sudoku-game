// The Sudoku engine: no DOM, so it runs in the game, the tests and the puzzle generator.
//
// A grid is 81 numbers, row by row, 0 for an empty square. Candidates are bit masks
// (bit d set = d is still possible), so "every number but 3 and 7" is a single number.
//
// Two solvers:
//  - countSolutions(): fast backtracking, to check a puzzle has exactly one answer.
//  - the human solver (grade(), nextStep()): solves the way a person does, one named
//    technique at a time, always trying the easiest first. The hardest technique a
//    puzzle needs sets its level, and the same steps give the hints.

export const LEVELS = ['sketch', 'study', 'composition', 'masterpiece'];

// --- the board ---------------------------------------------------------------------------
export const rowOf = (i) => (i / 9) | 0;
export const colOf = (i) => i % 9;
export const boxOf = (i) => ((rowOf(i) / 3) | 0) * 3 + ((colOf(i) / 3) | 0);

/** The 27 units: rows 0–8, columns 9–17, boxes 18–26, each a list of 9 squares. */
export const UNITS = [];
for (let r = 0; r < 9; r++) UNITS.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
for (let c = 0; c < 9; c++) UNITS.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
for (let b = 0; b < 9; b++) {
  const r0 = ((b / 3) | 0) * 3, c0 = (b % 3) * 3;
  UNITS.push(Array.from({ length: 9 }, (_, k) => (r0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)));
}
export const unitsOf = (i) => [rowOf(i), 9 + colOf(i), 18 + boxOf(i)];
/** Every square's 20 peers: the squares sharing its row, column or box. */
export const PEERS = Array.from({ length: 81 }, (_, i) => {
  const s = new Set();
  for (const u of unitsOf(i)) for (const j of UNITS[u]) if (j !== i) s.add(j);
  return [...s];
});
const SEES = Array.from({ length: 81 }, (_, i) => { const a = new Uint8Array(81); for (const p of PEERS[i]) a[p] = 1; return a; });
export const sees = (a, b) => SEES[a][b] === 1;

export const ALL = 0b1111111110;
export const bit = (d) => 1 << d;
export const popcount = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
export const digitsOf = (m) => { const out = []; for (let d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d); return out; };
const lowDigit = (m) => { for (let d = 1; d <= 9; d++) if (m & (1 << d)) return d; return 0; };

export function parse(s) {
  const g = new Array(81);
  for (let i = 0; i < 81; i++) { const ch = s[i]; g[i] = ch >= '1' && ch <= '9' ? ch.charCodeAt(0) - 48 : 0; }
  return g;
}
export const format = (g) => g.map((v) => (v ? String(v) : '.')).join('');

/** Squares that clash: the same number twice in a row, column or box. */
export function conflicts(g) {
  const bad = new Set();
  for (const u of UNITS) {
    const seen = new Map();
    for (const i of u) {
      if (!g[i]) continue;
      if (seen.has(g[i])) { bad.add(i); bad.add(seen.get(g[i])); } else seen.set(g[i], i);
    }
  }
  return bad;
}

/** Candidates for every empty square, from the numbers placed so far. */
export function candidates(g) {
  const cand = new Int16Array(81);
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    let m = ALL;
    for (const p of PEERS[i]) if (g[p]) m &= ~bit(g[p]);
    cand[i] = m;
  }
  return cand;
}

// --- the fast solver ---------------------------------------------------------------------
/** How many answers the grid has, counting up to `limit`; and the first answer found. */
export function countSolutions(grid, limit = 2) {
  const g = grid.slice();
  const R = new Int16Array(9), C = new Int16Array(9), B = new Int16Array(9);
  for (let i = 0; i < 81; i++) {
    const d = g[i];
    if (!d) continue;
    const m = bit(d), r = rowOf(i), c = colOf(i), b = boxOf(i);
    if ((R[r] | C[c] | B[b]) & m) return { count: 0, solution: null };
    R[r] |= m; C[c] |= m; B[b] |= m;
  }
  let count = 0;
  let solution = null;
  const rec = () => {
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(R[rowOf(i)] | C[colOf(i)] | B[boxOf(i)]);
      const n = popcount(m);
      if (n === 0) return;
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n === 1) break; }
    }
    if (best < 0) { count++; if (!solution) solution = g.slice(); return; }
    const r = rowOf(best), c = colOf(best), b = boxOf(best);
    for (let d = 1; d <= 9; d++) {
      const m = bit(d);
      if (!(bestMask & m)) continue;
      g[best] = d; R[r] |= m; C[c] |= m; B[b] |= m;
      rec();
      g[best] = 0; R[r] &= ~m; C[c] &= ~m; B[b] &= ~m;
      if (count >= limit) return;
    }
  };
  rec();
  return { count, solution };
}
export const solve = (g) => countSolutions(g, 1).solution;

/** A complete random grid (rnd: a function returning 0..1). */
export function randomFull(rnd) {
  const g = new Array(81).fill(0);
  const R = new Int16Array(9), C = new Int16Array(9), B = new Int16Array(9);
  const rec = (i) => {
    if (i === 81) return true;
    const r = rowOf(i), c = colOf(i), b = boxOf(i);
    const opts = digitsOf(ALL & ~(R[r] | C[c] | B[b]));
    for (let k = opts.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [opts[k], opts[j]] = [opts[j], opts[k]]; }
    for (const d of opts) {
      const m = bit(d);
      g[i] = d; R[r] |= m; C[c] |= m; B[b] |= m;
      if (rec(i + 1)) return true;
      g[i] = 0; R[r] &= ~m; C[c] &= ~m; B[b] &= ~m;
    }
    return false;
  };
  rec(0);
  return g;
}

// --- the human solver ----------------------------------------------------------------------
// Each technique looks at the grid and its candidates and returns one step, or null:
//   { tech, place: [square, digit] }          a number that must go somewhere
//   { tech, elim: [[square, mask], …] }       candidates it rules out
// plus `cells` (the squares that prove it) and `unit`/`digit` where that helps a hint.

export const TECHNIQUES = {
  nakedSingle: { level: 1, name: 'Only one number fits' },
  hiddenSingle: { level: 1, name: 'Only one place' },
  pointing: { level: 2, name: 'Pointing' },
  claiming: { level: 2, name: 'Box and line' },
  nakedPair: { level: 2, name: 'Pair' },
  hiddenPair: { level: 2, name: 'Hidden pair' },
  nakedTriple: { level: 3, name: 'Triple' },
  hiddenTriple: { level: 3, name: 'Hidden triple' },
  xWing: { level: 3, name: 'X-Wing' },
  nakedQuad: { level: 3, name: 'Quad' },
  hiddenQuad: { level: 3, name: 'Hidden quad' },
  xyWing: { level: 4, name: 'XY-Wing' },
  swordfish: { level: 4, name: 'Swordfish' },
  xyzWing: { level: 4, name: 'XYZ-Wing' },
};

const unitName = (u) => (u < 9 ? 'row' : u < 18 ? 'column' : 'box');

function positions(cand, unit, d) {
  const m = bit(d);
  const out = [];
  for (const i of UNITS[unit]) if (cand[i] & m) out.push(i);
  return out;
}

function* combos(arr, k, start = 0, pick = []) {
  if (pick.length === k) { yield pick.slice(); return; }
  for (let i = start; i <= arr.length - (k - pick.length); i++) {
    pick.push(arr[i]);
    yield* combos(arr, k, i + 1, pick);
    pick.pop();
  }
}

function nakedSingle(g, cand) {
  for (let i = 0; i < 81; i++) {
    if (!g[i] && popcount(cand[i]) === 1) return { tech: 'nakedSingle', place: [i, lowDigit(cand[i])], cells: [i] };
  }
  return null;
}

function hiddenSingle(g, cand) {
  // boxes first: that's where people look
  for (const u of [18, 19, 20, 21, 22, 23, 24, 25, 26, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
    for (let d = 1; d <= 9; d++) {
      const p = positions(cand, u, d);
      if (p.length === 1) return { tech: 'hiddenSingle', place: [p[0], d], unit: u, digit: d, cells: [p[0]] };
    }
  }
  return null;
}

function elimStep(tech, elims, extra) {
  const e = elims.filter(([, m]) => m);
  return e.length ? { tech, elim: e, ...extra } : null;
}

// Each of these finds every place its technique works, one at a time.
function* pointing(g, cand) {
  for (let b = 18; b < 27; b++) {
    for (let d = 1; d <= 9; d++) {
      const p = positions(cand, b, d);
      if (p.length < 2) continue;
      for (const [line, of] of [[rowOf, 0], [colOf, 9]]) {
        const l = line(p[0]);
        if (!p.every((i) => line(i) === l)) continue;
        const elims = UNITS[of + l].filter((i) => !p.includes(i) && cand[i] & bit(d)).map((i) => [i, bit(d)]);
        const s = elimStep('pointing', elims, { unit: b, digit: d, cells: p });
        if (s) yield s;
      }
    }
  }
}

function* claiming(g, cand) {
  for (let u = 0; u < 18; u++) {
    for (let d = 1; d <= 9; d++) {
      const p = positions(cand, u, d);
      if (p.length < 2) continue;
      const b = boxOf(p[0]);
      if (!p.every((i) => boxOf(i) === b)) continue;
      const elims = UNITS[18 + b].filter((i) => !p.includes(i) && cand[i] & bit(d)).map((i) => [i, bit(d)]);
      const s = elimStep('claiming', elims, { unit: u, digit: d, cells: p });
      if (s) yield s;
    }
  }
}

function nakedSubset(k, tech) {
  return function* (g, cand) {
    for (let u = 0; u < 27; u++) {
      const open = UNITS[u].filter((i) => !g[i] && popcount(cand[i]) >= 2 && popcount(cand[i]) <= k);
      if (open.length < k) continue;
      for (const set of combos(open, k)) {
        let m = 0;
        for (const i of set) m |= cand[i];
        if (popcount(m) !== k) continue;
        const elims = UNITS[u].filter((i) => !g[i] && !set.includes(i) && cand[i] & m).map((i) => [i, cand[i] & m]);
        const s = elimStep(tech, elims, { unit: u, cells: set });
        if (s) yield s;
      }
    }
  };
}

function hiddenSubset(k, tech) {
  return function* (g, cand) {
    for (let u = 0; u < 27; u++) {
      const ds = [];
      for (let d = 1; d <= 9; d++) { const n = positions(cand, u, d).length; if (n >= 2 && n <= k) ds.push(d); }
      if (ds.length < k) continue;
      for (const set of combos(ds, k)) {
        const cells = new Set();
        for (const d of set) for (const i of positions(cand, u, d)) cells.add(i);
        if (cells.size !== k) continue;
        let keep = 0;
        for (const d of set) keep |= bit(d);
        const elims = [...cells].map((i) => [i, cand[i] & ~keep]);
        const s = elimStep(tech, elims, { unit: u, cells: [...cells] });
        if (s) yield s;
      }
    }
  };
}

function fish(size, tech) {
  return function* (g, cand) {
    for (let d = 1; d <= 9; d++) {
      for (const [base, cover] of [[0, 9], [9, 0]]) { // rows as base, then columns
        const lines = [];
        for (let l = 0; l < 9; l++) {
          const p = positions(cand, base + l, d);
          if (p.length >= 2 && p.length <= size) lines.push(l);
        }
        if (lines.length < size) continue;
        const crossOf = base === 0 ? colOf : rowOf;
        for (const set of combos(lines, size)) {
          const cross = new Set();
          const cells = [];
          for (const l of set) for (const i of positions(cand, base + l, d)) { cross.add(crossOf(i)); cells.push(i); }
          if (cross.size !== size) continue;
          const elims = [];
          for (const x of cross) for (const i of UNITS[cover + x]) if (!cells.includes(i) && cand[i] & bit(d)) elims.push([i, bit(d)]);
          const s = elimStep(tech, elims, { digit: d, cells });
          if (s) yield s;
        }
      }
    }
  };
}

function* xyWing(g, cand) {
  for (let p = 0; p < 81; p++) {
    if (g[p] || popcount(cand[p]) !== 2) continue;
    const [a, b] = digitsOf(cand[p]);
    const wings = PEERS[p].filter((i) => !g[i] && popcount(cand[i]) === 2 && popcount(cand[i] & cand[p]) === 1);
    for (const w1 of wings) {
      if (!(cand[w1] & bit(a))) continue;
      const c = lowDigit(cand[w1] & ~bit(a));
      for (const w2 of wings) {
        if (w2 === w1 || cand[w2] !== (bit(b) | bit(c))) continue;
        const elims = [];
        for (let i = 0; i < 81; i++) if (i !== p && i !== w1 && i !== w2 && !g[i] && cand[i] & bit(c) && sees(i, w1) && sees(i, w2)) elims.push([i, bit(c)]);
        const s = elimStep('xyWing', elims, { digit: c, cells: [p, w1, w2] });
        if (s) yield s;
      }
    }
  }
}

function* xyzWing(g, cand) {
  for (let p = 0; p < 81; p++) {
    if (g[p] || popcount(cand[p]) !== 3) continue;
    const wings = PEERS[p].filter((i) => !g[i] && popcount(cand[i]) === 2 && (cand[i] & ~cand[p]) === 0);
    for (const [w1, w2] of combos(wings, 2)) {
      if ((cand[w1] | cand[w2]) !== cand[p] || cand[w1] === cand[w2]) continue;
      const z = lowDigit(cand[w1] & cand[w2]);
      if (!z) continue;
      const elims = [];
      for (let i = 0; i < 81; i++) if (i !== p && i !== w1 && i !== w2 && !g[i] && cand[i] & bit(z) && sees(i, p) && sees(i, w1) && sees(i, w2)) elims.push([i, bit(z)]);
      const s = elimStep('xyzWing', elims, { digit: z, cells: [p, w1, w2] });
      if (s) yield s;
    }
  }
}

// easiest first
const STEPS = [
  ['hiddenSingle', hiddenSingle], ['nakedSingle', nakedSingle],
  ['pointing', pointing], ['claiming', claiming], ['nakedPair', nakedSubset(2, 'nakedPair')], ['hiddenPair', hiddenSubset(2, 'hiddenPair')],
  ['nakedTriple', nakedSubset(3, 'nakedTriple')], ['hiddenTriple', hiddenSubset(3, 'hiddenTriple')], ['xWing', fish(2, 'xWing')],
  ['nakedQuad', nakedSubset(4, 'nakedQuad')], ['hiddenQuad', hiddenSubset(4, 'hiddenQuad')],
  ['xyWing', xyWing], ['swordfish', fish(3, 'swordfish')], ['xyzWing', xyzWing],
];

/** The easiest next step for this grid and these candidates (or null if stuck). */
export function findStep(g, cand, maxLevel = 4) {
  for (const [name, fn] of STEPS) {
    if (TECHNIQUES[name].level > maxLevel) break;
    const s = TECHNIQUES[name].level === 1 ? fn(g, cand) : fn(g, cand).next().value;
    if (s) return s;
  }
  return null;
}

/** Every trick up to a level that works here, easiest first, named as the player sees it. */
function* tricks(g, cand, maxLevel) {
  for (const [name, fn] of STEPS) {
    const { level } = TECHNIQUES[name];
    if (level > 1 && level <= maxLevel) for (const s of fn(g, cand)) yield asSeen(g, cand, withNotes(s, cand));
  }
}

/** The notes each of a step's squares has, so a hint can say which numbers it's about. */
const withNotes = (s, cand) => ({ ...s, notes: s.cells.map((i) => cand[i]) });
/** A number that can go straight in, or undefined. */
const findPlace = (g, cand) => hiddenSingle(g, cand) || nakedSingle(g, cand);
const ruleOut = (cand, s) => { const c = cand.slice(); for (const [i, m] of s.elim) c[i] &= ~m; return c; };

/** Do these steps, in order, each hold up and lead to a number? Returns that and the steps as they are now. */
function leadsTo(g, steps) {
  let cand = candidates(g);
  const now = [];
  for (const s of steps) {
    let again = null;
    for (const x of tricks(g, cand, 4)) {
      if (x.tech === s.tech && x.digit === s.digit && x.unit === s.unit && x.cells.join() === s.cells.join()) { again = x; break; }
    }
    if (!again) return null;
    now.push(again);
    cand = ruleOut(cand, again);
  }
  const place = findPlace(g, cand);
  return place && { place, steps: now };
}

function apply(g, cand, s) {
  if (s.place) {
    const [i, d] = s.place;
    g[i] = d;
    cand[i] = 0;
    for (const p of PEERS[i]) cand[p] &= ~bit(d);
  } else {
    for (const [i, m] of s.elim) cand[i] &= ~m;
  }
}

/**
 * Solve like a person. Returns { solved, level (1–4, or 5 if it needs more than these
 * techniques), steps, uses: { technique: count } }.
 */
export function grade(puzzle, maxLevel = 4) {
  const g = puzzle.slice();
  const cand = candidates(g);
  let level = 1;
  let steps = 0;
  const uses = {};
  for (;;) {
    if (g.every((v) => v)) return { solved: true, level, steps, uses };
    const s = findStep(g, cand, maxLevel);
    if (!s) return { solved: false, level: 5, steps, uses };
    apply(g, cand, s);
    steps++;
    uses[s.tech] = (uses[s.tech] || 0) + 1;
    level = Math.max(level, TECHNIQUES[s.tech].level);
  }
}

/**
 * Name a step for what the player sees. Pointing is tried before pairs, so it also finds
 * squares that are plainly a pair or triple (often the only empty ones in their box):
 * call those what they are. `shared` is the other row, column or box they're all in, and
 * `full` says they're the only empty squares in `unit`. Only for hints: the grading, and
 * so the puzzles' levels, keep the solver's own order.
 */
function asSeen(g, cand, s) {
  if (s.tech !== 'pointing' && s.tech !== 'claiming') return s;
  const k = s.cells.length;
  const mask = s.notes.reduce((m, x) => m | x, 0);
  if (popcount(mask) !== k) return s;
  const [r, c, b] = unitsOf(s.cells[0]);
  const shared = s.tech === 'claiming' ? b : s.cells.every((i) => rowOf(i) === r) ? r : c;
  // it rules out all of its numbers, not just the one pointing found
  const elim = UNITS[shared].filter((i) => !s.cells.includes(i) && cand[i] & mask).map((i) => [i, cand[i] & mask]);
  return { ...s, tech: k === 2 ? 'nakedPair' : 'nakedTriple', elim, shared, full: UNITS[s.unit].filter((i) => !g[i]).length === k };
}

/**
 * Why a number goes where it does, for a hint's last page: `cells` are the numbers on the
 * grid that show it. For "only one number fits", `parts` says which numbers its row, column
 * and box have, and `crossed` which were ruled out by a trick. For "only one place",
 * `crossed` says if a trick ruled out any of the other squares, `only` that there are none.
 */
function because(g, cand, s) {
  const [t, d] = s.place;
  const plain = candidates(g);
  if (s.tech === 'nakedSingle') {
    const found = new Set();
    const cells = [];
    const parts = [];
    for (const u of unitsOf(t)) {
      const ds = [];
      for (const i of UNITS[u]) if (g[i] && !found.has(g[i])) { found.add(g[i]); cells.push(i); ds.push(g[i]); }
      if (ds.length) parts.push([u, ds.sort((a, b) => a - b)]);
    }
    return { cells, parts, crossed: digitsOf(plain[t] & ~cand[t]) };
  }
  const others = UNITS[s.unit].filter((i) => !g[i] && i !== t);
  let left = others.filter((i) => !(plain[i] & bit(d)));
  const crossed = left.length < others.length;
  // as few of the numbers on the grid as will do
  const cells = [];
  while (left.length) {
    let best = -1, most = 0;
    for (let i = 0; i < 81; i++) if (g[i] === d) { const n = left.filter((j) => sees(i, j)).length; if (n > most) { most = n; best = i; } }
    cells.push(best);
    left = left.filter((j) => !sees(best, j));
  }
  return { cells, crossed, only: !others.length };
}

/**
 * A hint for the grid as the player has it (their pencil marks aside). Returns
 * { place: [square, digit], tech, unit, digit, cells } or null. If a number can't go
 * straight in, it's the easiest trick that gives one directly, never from a harder level
 * than the grid needs: `via` is that trick (with
 * `notes`, its squares' notes) and `last` is how the number is then found (hiddenSingle
 * or nakedSingle). Sometimes it takes several tricks: `chain` is all of them in order
 * (`via` is the first, `steps` how many). Each can be seen on the grid once what the ones
 * before it rule out is crossed off, and each is really needed. A hint has `pages`: one for
 * each trick (or, with none, where to look), then `why` the number goes there.
 */
export function nextPlacement(g0) {
  const g = g0.slice();
  const cand = candidates(g);
  const now = findPlace(g, cand);
  if (now) return { ...now, last: now.tech, why: because(g, cand, now), pages: 2 };
  const hint = (place, chain) => ({
    ...place, tech: chain[0].tech, via: chain[0], chain, last: place.tech, steps: chain.length,
    why: because(g, chain.reduce(ruleOut, cand), place), pages: chain.length + 1,
  });
  for (let level = 2; level <= 4; level++) {
    // one trick
    const first = [...tricks(g, cand, level)];
    for (const s of first) {
      const place = findPlace(g, ruleOut(cand, s));
      if (place) return hint(place, [s]);
    }
    // two
    for (const s of first) {
      const c = ruleOut(cand, s);
      for (const s2 of tricks(g, c, level)) {
        const place = findPlace(g, ruleOut(c, s2));
        if (place) return hint(place, [s, s2]);
      }
    }
    // more: solve on until a number turns up, then drop the ones it didn't need. Try it
    // from a few different starts, and keep the shortest.
    let best = null;
    for (const start of first.slice(0, 4)) {
      const chain = [start];
      let c = ruleOut(cand, start);
      while (c && !findPlace(g, c)) {
        const s = tricks(g, c, level).next().value;
        if (s) chain.push(s);
        c = s && ruleOut(c, s);
      }
      if (!c) break; // needs something harder
      let found = leadsTo(g, chain);
      for (let k = found.steps.length - 1; k >= 0 && found.steps.length > 1; k--) {
        found = leadsTo(g, found.steps.filter((_, j) => j !== k)) || found;
      }
      if (!best || found.steps.length < best.steps.length) best = found;
      if (best.steps.length <= 3) break;
    }
    if (best) return hint(best.place, best.steps);
  }
  return null;
}

/**
 * What a hint shows on the grid at one of its pages: `hl` the squares that prove it,
 * `glow` the square to fill in, `marks` the numbers each of those squares is about, and
 * `gone` the numbers ruled out so far. The last two are [square, mask] lists.
 */
export function hintView(h, page = 0) {
  const last = page >= h.pages - 1;
  const gone = new Map();
  for (const s of (h.chain || []).slice(0, page + 1)) for (const [i, m] of s.elim) gone.set(i, (gone.get(i) || 0) | m);
  const view = { hl: [], glow: [], marks: [], gone: [...gone], last };
  if (last) return { ...view, hl: h.why.cells, glow: [h.place[0]] };
  if (!h.chain) return h.tech === 'hiddenSingle' ? { ...view, hl: UNITS[h.unit] } : { ...view, glow: [h.place[0]] };
  const via = h.chain[page];
  const oneDigit = ['pointing', 'claiming', 'xWing', 'swordfish'].includes(via.tech);
  return { ...view, hl: via.cells, marks: via.cells.map((i, k) => [i, oneDigit ? bit(via.digit) : via.notes[k]]) };
}

export const describeUnit = (u) => `${unitName(u)} ${u < 18 ? (u % 9) + 1 : ''}`.trim();
export { unitName };

// --- making puzzles --------------------------------------------------------------------------
/** A seeded random number generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// For each level: the hardest technique allowed, and the fewest clues to leave
// (gentle puzzles keep more numbers so there's always something to find).
export const MAKE = {
  sketch: { level: 1, minClues: 36 },
  study: { level: 2, minClues: 28 },
  composition: { level: 3, minClues: 0 },
  masterpiece: { level: 4, minClues: 0 },
};

/**
 * Try to make one puzzle at a level: take clues away in symmetric pairs while it keeps
 * exactly one answer and stays within the level. Returns the puzzle string if its
 * hardest technique is exactly the level's, or null (most tries at the hard levels).
 */
export function makePuzzle(levelName, rnd) {
  const spec = MAKE[levelName];
  const full = randomFull(rnd);
  const g = full.slice();
  const order = [];
  for (let i = 0; i <= 40; i++) order.push(i);
  for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  let clues = 81;
  for (const i of order) {
    const pair = i === 40 ? [40] : [i, 80 - i];
    if (clues - pair.length < spec.minClues) continue;
    const keep = pair.map((j) => g[j]);
    for (const j of pair) g[j] = 0;
    let ok = countSolutions(g, 2).count === 1;
    if (ok) ok = grade(g, spec.level).solved;
    if (ok) clues -= pair.length;
    else pair.forEach((j, k) => { g[j] = keep[k]; });
  }
  const r = grade(g, spec.level);
  if (!r.solved || r.level !== spec.level) return null;
  return format(g);
}
