// Checks a hint before Ziggy says it. It knows nothing of the solver (sudoku.js): it reads
// the words and the squares picked out on the board, page by page, and works out from the
// grid whether every claim is true and follows from what's on the screen. So a hint needn't
// be tested on every possible grid: the one being shown is proved each time.
import { nextPlacement, hintView } from './sudoku.js';
import { hintText } from './lines.js';

const NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const ALL = Array.from({ length: 81 }, (_, i) => i);
const row = (i) => Math.floor(i / 9);
const col = (i) => i % 9;
const box = (i) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);
const sees = (a, b) => a !== b && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b));
const BOXES = ['top-left', 'top-middle', 'top-right', 'middle-left', 'centre', 'middle-right', 'bottom-left', 'bottom-middle', 'bottom-right'];
const COUNT = { two: 2, three: 3, four: 4 };
const UNIT = '((?:[Rr]ow|[Cc]olumn) \\d|[Tt]he [a-z-]+ box)';
const say = (s) => new RegExp(s.replaceAll('UNIT', UNIT));

/** The squares of "row 2", "column 4" or "the centre box". */
function unit(words) {
  const m = /^(?:(row|column) (\d)|the (.+) box)$/i.exec(words);
  if (m?.[1]) return ALL.filter((i) => (m[1].toLowerCase() === 'row' ? row(i) : col(i)) === m[2] - 1);
  if (!m || !BOXES.includes(m[3])) throw new Error(`no such place: ${words}`);
  return ALL.filter((i) => box(i) === BOXES.indexOf(m[3]));
}
const UNITS = [...NINE.flatMap((n) => [unit(`row ${n}`), unit(`column ${n}`)]), ...BOXES.map((b) => unit(`the ${b} box`))];
const nums = (s) => (s.match(/\d/g) || []).map(Number);
const same = (a, b) => [...new Set(a)].sort().join() === [...new Set(b)].sort().join();
const must = (ok, why) => { if (!ok) throw new Error(why); };
const has = (mask, d) => (mask >> d) & 1;

/** What a trick rules out, as [square, number], once its claim is proved. `c`: what each square could be. */
function trick(g, c, gold, words) {
  const t = words.replace(/^Step \d+ of \d+: [^.]*\. ./, (lead) => lead.toLowerCase()); // the claim, after the trick's name
  const could = new Set(gold.flatMap((i) => [...c[i]]));
  const within = (w) => gold.every((i) => unit(w).includes(i));
  const places = (w, d) => unit(w).filter((i) => c[i].has(d));
  const rest = (w, ds) => unit(w).filter((i) => !gold.includes(i)).flatMap((i) => [...ds].map((d) => [i, d]));
  let m;
  if ((m = say('in UNIT, the (\\d) can only go in the gold squares, all in UNIT\\. So the rest of (?:that box|UNIT) can\'t be an? (\\d)\\.').exec(t))) {
    must(same(places(m[1], +m[2]), gold) && within(m[3]) && m[2] === m[5] && (!m[4] || m[4] === m[3]), 'pointing');
    must(could.size > gold.length, 'pointing that is really a pair');
    return rest(m[3], [+m[2]]);
  }
  if ((m = say('the (two|three) gold squares are the only empty ones in UNIT, so they\'re the ([^.]*)\\. They\'re (?:both|all) in UNIT, so the rest of UNIT can\'t be an? ([^.]*)\\.').exec(t))) {
    must(same(unit(m[2]).filter((i) => !g[i]), gold) && COUNT[m[1]] === gold.length && could.size === gold.length && same(nums(m[3]), could) && within(m[4]) && m[4] === m[5] && same(nums(m[6]), could), 'only empty squares');
    return rest(m[4], could);
  }
  if ((m = say('the (two|three) gold squares in UNIT can only be ([^.]*)\\. They\'re (?:both|all) in UNIT, so the rest of UNIT can\'t be an? ([^.]*)\\.').exec(t))) {
    must(COUNT[m[1]] === gold.length && could.size === gold.length && within(m[2]) && same(nums(m[3]), could) && within(m[4]) && m[4] === m[5] && same(nums(m[6]), could), 'pair in a line and box');
    return rest(m[4], could);
  }
  if ((m = say('the (two|three|four) gold squares in UNIT can only be ([\\d, or]*?)(?:, one each)?\\. So the rest of UNIT can\'t be an? ([^.]*)\\.').exec(t))) {
    must(COUNT[m[1]] === gold.length && could.size === gold.length && within(m[2]) && same(nums(m[3]), could) && m[2] === m[4] && same(nums(m[5]), could), 'pair, triple or quad');
    return rest(m[2], could);
  }
  if ((m = say('in UNIT, the ([\\d, and]*) can only go in the gold squares\\. So those squares can\'t be anything else').exec(t))) {
    const ds = nums(m[2]);
    must(ds.length === gold.length && within(m[1]) && ds.every((d) => places(m[1], d).every((i) => gold.includes(i))), 'hidden');
    return gold.flatMap((i) => [...c[i]].filter((d) => !ds.includes(d)).map((d) => [i, d]));
  }
  if ((m = /in (rows|columns) ([\d, and]*), the (\d) can only go in the gold squares, which line up in (rows|columns) ([\d, and]*)\. So the rest of (rows|columns) ([\d, and]*) can't be an? (\d)\./.exec(t))) {
    const line = (kind, n) => `${kind.slice(0, -1)} ${n}`;
    const [base, cover, d] = [nums(m[2]), nums(m[5]), +m[3]];
    must(m[1] !== m[4] && m[4] === m[6] && same(cover, nums(m[7])) && base.length === cover.length && +m[8] === d, 'lines');
    must(same(base.flatMap((n) => places(line(m[1], n), d)), gold) && gold.every((i) => cover.some((n) => unit(line(m[4], n)).includes(i))), 'X-Wing or swordfish');
    return cover.flatMap((n) => rest(line(m[4], n), [d]));
  }
  if ((m = /the gold square at row (\d), column (\d) is ([^.]*)\. The (?:other gold squares|others) are ([^,]*), and ([^,]*), so one of (?:those two|the three) must be the (\d)\. Any square sharing a row, column or box with (both|all three) can't be an? (\d)\./.exec(t))) {
    const p = (m[1] - 1) * 9 + (m[2] - 1);
    const [v, w] = gold.filter((i) => i !== p);
    const z = +m[6];
    const three = m[7] === 'all three';
    must(gold.length === 3 && gold.includes(p) && m[6] === m[8] && same(nums(m[3]), c[p]), 'wing');
    must((same(nums(m[4]), c[v]) && same(nums(m[5]), c[w])) || (same(nums(m[4]), c[w]) && same(nums(m[5]), c[v])), 'wing numbers');
    // try every way the three squares could be filled: one of them is always z
    for (const a of c[p]) for (const b of c[v]) for (const e of c[w]) {
      if ((sees(p, v) && a === b) || (sees(p, w) && a === e) || (sees(v, w) && b === e)) continue;
      must(b === z || e === z || (three && a === z), 'wing logic');
    }
    const from = three ? gold : [v, w];
    return ALL.filter((i) => !gold.includes(i) && from.every((j) => sees(i, j))).map((i) => [i, z]);
  }
  throw new Error('a claim that can\'t be checked');
}

/** The last page: does it prove what goes in the glowing square? Returns that number. */
function because(g, c, gold, target, t) {
  let m;
  if ((m = say('Look for the (\\d) in UNIT\\. (.*)').exec(t))) {
    const d = +m[1];
    must(!g[target] && c[target].has(d) && unit(m[2]).includes(target), 'the glowing square could be it');
    const others = unit(m[2]).filter((i) => !g[i] && i !== target);
    const crossed = /crossed-out|crossed out/.test(m[3]);
    if (/only empty one/.test(m[3])) must(!others.length && !gold.length, 'only empty square');
    else {
      must(gold.every((i) => g[i] === d) && /gold/.test(m[3]) === gold.length > 0, 'gold numbers');
      const byGold = (i) => gold.some((j) => sees(i, j));
      must(others.length && others.every((i) => !c[i].has(d) && (byGold(i) || (crossed && !ALL.some((j) => g[j] === d && sees(i, j))))), 'every other square is ruled out');
      must(crossed === others.some((i) => !byGold(i)), 'crossed out');
    }
    return d;
  }
  must(/Look at the glowing square/i.test(t) && /Only one number's missing/.test(t), 'a claim that can\'t be checked');
  const named = [];
  for (const [, w, ds] of t.matchAll(new RegExp(`${UNIT} has ([\\d, and]*\\d)`, 'g'))) {
    must(unit(w).includes(target), 'its own row, column and box');
    for (const d of nums(ds)) { must(gold.some((i) => g[i] === d && unit(w).includes(i)), `${d} is in ${w}`); named.push(d); }
  }
  if ((m = /([\d, and]*\d) (?:is|are) crossed out/.exec(t))) for (const d of nums(m[1])) { must(!c[target].has(d), 'crossed out'); named.push(d); }
  const left = NINE.filter((d) => !named.includes(d));
  must(left.length === 1 && named.length === 8, 'exactly one number is missing');
  return left[0];
}

/** Is every page of this hint true, needed, and enough? Returns null, or what's wrong. */
export function faultIn(g, h) {
  try {
    const target = h.place[0];
    must(g[target] === 0, 'the square is empty');
    // what each square could be, going by the numbers on the grid
    const plain = ALL.map((i) => new Set(g[i] ? [] : NINE.filter((d) => !ALL.some((j) => g[j] === d && sees(i, j)))));
    const c = plain.map((s) => new Set(s));
    const obvious = () => ALL.some((i) => !g[i] && c[i].size === 1) || UNITS.some((u) => NINE.some((d) => u.filter((i) => c[i].has(d)).length === 1));
    const tricks = !!h.via;
    must(h.pages >= 2, 'it explains itself');
    for (let k = 0; k < h.pages; k++) {
      const t = hintText(h, k);
      const v = hintView(h, k);
      const last = k === h.pages - 1;
      must(v.last === last, 'last page');
      if (tricks) {
        must(t.startsWith(`Step ${k + 1} of ${h.pages}: `), 'step number');
        if (!last) {
          must(!obvious(), 'a step that isn\'t needed');
          must(!v.glow.length && /Tap Hint for the next step\.$/.test(t), 'not the answer yet');
          let news = 0;
          for (const [i, d] of trick(g, c, v.hl, t)) if (c[i].delete(d)) news++;
          must(news, 'it rules something out');
        }
      } else if (!last) {
        const m = say('UNIT(?:\\.|:) .*the (\\d) ').exec(t);
        if (m) must(same(v.hl, unit(m[1])) && same(unit(m[1]).filter((i) => c[i].has(+m[2])), [target]), 'only one place');
        else must(/glowing square/.test(t) && /every number but one/.test(t) && v.glow[0] === target && c[target].size === 1, 'only one number');
      }
      // the crossed-out numbers are exactly the ones ruled out so far
      const gone = new Map(v.gone);
      for (const i of ALL) for (const d of NINE) must(!!has(gone.get(i) || 0, d) === (plain[i].has(d) && !c[i].has(d)), 'crossed-out numbers');
      if (last) must(v.glow.join() === String(target) && because(g, c, v.hl, target, t) === h.place[1], 'the answer follows');
    }
    return null;
  } catch (e) { return e.message; }
}

/** The next hint for this grid, proved. { hint } or, if there's none he can stand by, { fault }. */
export function provedHint(g) {
  const hint = nextPlacement(g);
  if (!hint) return { hint: null, fault: null };
  const fault = faultIn(g, hint);
  return fault ? { hint: null, fault } : { hint, fault: null };
}
