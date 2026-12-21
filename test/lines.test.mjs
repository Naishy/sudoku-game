import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, solve, nextPlacement, LEVELS, UNITS, digitsOf, candidates, bit, popcount, TECHNIQUES } from '../public/js/sudoku.js';
import { PUZZLES } from '../public/js/puzzles.js';
import { hintText } from '../public/js/lines.js';

test('Ziggy\'s hints for the harder tricks say which squares, which number, and lead to the glowing square', () => {
  const seen = new Set();
  for (const level of LEVELS.slice(1)) {
    for (const p of PUZZLES[level].slice()) {
      const g = parse(p);
      const sol = solve(g);
      while (g.some((v) => !v)) {
        const h = nextPlacement(g);
        if (h.via) {
          seen.add(h.tech);
          const { via } = h;
          // what it says is there to see on the grid, and (one step) really gives the answer
          const cand = candidates(g);
          assert.deepEqual(via.notes, via.cells.map((i) => cand[i]), 'the gold squares\' numbers can be seen on the grid');
          const [t, d] = h.place;
          const all = cand.slice();
          for (const [i, m] of via.elim) { assert.ok(!(m & bit(sol[i])), 'never rules out the answer'); cand[i] &= ~m; }
          const only = (c) => (h.last === 'nakedSingle' ? c[t] === bit(d) : UNITS[h.unit].filter((i) => c[i] & bit(d)).join() === String(t));
          assert.ok(!only(all), 'the trick is needed');
          if (h.steps === 1) assert.ok(only(cand), `the trick gives the answer: ${hintText(h)}`);
          else {
            assert.ok(!all.some((_, i) => !g[i] && popcount(cand[i]) === 1), 'several steps only when one won\'t do');
            assert.ok(!UNITS.some((u) => [1, 2, 3, 4, 5, 6, 7, 8, 9].some((n) => u.filter((i) => cand[i] & bit(n)).length === 1)), 'several steps only when one won\'t do');
          }
          if (h.steps > 1) assert.match(hintText(h), /first of [a-z]+ steps/);
          assert.ok(via.shared != null || TECHNIQUES[via.tech].level <= Math.max(2, LEVELS.indexOf(level) + 1), 'never a harder trick than the puzzle\'s level');
          if (/^hidden/.test(via.tech)) assert.equal(digitsOf(via.notes.reduce((m, x) => m | x, 0) & ~via.elim.reduce((m, [, x]) => m | x, 0)).length, via.cells.length, 'as many numbers as squares');
          const nums = digitsOf(via.notes.reduce((m, x) => m | x, 0));
          if (h.tech === 'pointing' || h.tech === 'claiming') assert.ok(nums.length > via.cells.length, 'a pair or triple is never called pointing');
          if (via.shared != null) {
            seen.add('shared');
            // every number named really is ruled out along the other row, column or box
            for (const i of UNITS[via.shared]) if (!via.cells.includes(i)) assert.ok(!nums.includes(sol[i]), hintText(h));
            assert.equal(via.full, UNITS[via.unit].filter((i) => !g[i]).length === via.cells.length);
          }
          const text = hintText(h);
          assert.doesNotMatch(text, /undefined|NaN|null|\ba 8\b|\s{2}/, text);
          assert.match(text, /gold square/, text);
          assert.match(text, /\b(row|column)s? \d|box\b/, text);
          assert.match(text, /glowing square\.$/, text);
          assert.ok(['hiddenSingle', 'nakedSingle'].includes(h.last), `${h.tech}: last step ${h.last}`);
        }
        g[h.place[0]] = sol[h.place[0]];
      }
    }
  }
  for (const t of ['pointing', 'shared', 'xWing', 'xyWing']) assert.ok(seen.has(t), `a ${t} hint was checked`);
});
