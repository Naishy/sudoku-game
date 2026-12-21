import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, solve, nextPlacement, hintView, LEVELS, TECHNIQUES, digitsOf, bit } from '../public/js/sudoku.js';
import { PUZZLES } from '../public/js/puzzles.js';
import { hintText } from '../public/js/lines.js';
import { faultIn } from '../public/js/prove.js';

// the harder hints met on the way through some puzzles, and a few easy ones
function* hints(level, n) {
  for (const p of PUZZLES[level].slice(0, n)) {
    const g = parse(p);
    const sol = solve(g);
    for (let k = 0; g.some((v) => !v); k++) {
      const h = nextPlacement(g);
      if (h.chain || k % 7 === 0) yield { g, h, sol };
      g[h.place[0]] = h.place[1];
    }
  }
}

for (const level of LEVELS) {
  test(`every ${level} hint is proved, page by page, from what's on the screen`, () => {
    const seen = new Set();
    for (const { g, h, sol } of hints(level, 120)) {
      assert.equal(faultIn(g, h), null, `${g.join('')}: ${hintText(h, 0)}`);
      assert.equal(h.place[1], sol[h.place[0]]);
      for (let k = 0; k < h.pages; k++) {
        assert.doesNotMatch(hintText(h, k), /undefined|NaN|null|\ba 8\b|\s{2}/);
        for (const [i, m] of hintView(h, k).gone) assert.ok(!(m & bit(sol[i])), 'never crosses out the answer');
      }
      for (const via of h.chain || []) {
        seen.add(via.tech);
        assert.ok(via.shared != null || TECHNIQUES[via.tech].level <= LEVELS.indexOf(level) + 1, 'never a harder trick than the puzzle\'s level');
      }
    }
    if (level === 'masterpiece') for (const t of ['pointing', 'nakedPair', 'xWing', 'xyWing']) assert.ok(seen.has(t), `a ${t} hint was checked`);
  });
}

test('a hint that isn\'t right, or skips something, is refused', () => {
  let n = 0;
  for (const { g, h } of hints('masterpiece', 40)) {
    const bad = (change) => { const x = structuredClone(h); change(x); n++; assert.ok(faultIn(g, x), hintText(x, 0)); };
    bad((x) => { x.place[1] = (x.place[1] % 9) + 1; }); // the wrong number
    if (h.why.cells.length) bad((x) => { x.why.cells.pop(); }); // a reason left out
    bad((x) => { x.pages = 1; }); // straight to the answer
    if (!h.chain) continue;
    bad((x) => { x.chain[0].cells.pop(); }); // the wrong gold squares
    bad((x) => { x.chain[0].elim.pop(); }); // something not crossed out
    if (['pointing', 'claiming', 'xWing', 'swordfish'].includes(h.chain[0].tech)) bad((x) => { x.chain[0].digit = (x.chain[0].digit % 9) + 1; }); // about the wrong number
    if (h.chain.length > 1) bad((x) => { x.chain.shift(); x.pages--; }); // a step skipped
    bad((x) => { x.chain.push(x.chain[0]); x.pages++; }); // a step that adds nothing
  }
  assert.ok(n > 300, `${n} spoiled hints tried`);
});

test('the last page never gives the number away when that\'s what you\'re looking for', () => {
  for (const { h } of hints('sketch', 40)) {
    if (h.last !== 'nakedSingle') continue;
    assert.ok(!digitsOf(bit(h.place[1])).some((d) => new RegExp(`has [^;.]*\\b${d}\\b`).test(hintText(h, h.pages - 1))), hintText(h, h.pages - 1));
  }
});
