import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, solve, nextPlacement, LEVELS } from '../public/js/sudoku.js';
import { PUZZLES } from '../public/js/puzzles.js';
import { hintText } from '../public/js/lines.js';

test('Ziggy\'s hints for the harder tricks say which squares, which number, and lead to the glowing square', () => {
  const seen = new Set();
  for (const level of LEVELS.slice(1)) {
    for (const p of PUZZLES[level].slice(0, 20)) {
      const g = parse(p);
      const sol = solve(g);
      while (g.some((v) => !v)) {
        const h = nextPlacement(g);
        if (h.via) {
          seen.add(h.tech);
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
  for (const t of ['pointing', 'xWing', 'xyWing']) assert.ok(seen.has(t), `a ${t} hint was checked`);
});
