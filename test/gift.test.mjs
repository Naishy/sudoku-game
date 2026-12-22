import { test } from 'node:test';
import assert from 'node:assert/strict';

// gift.js reads the address once, when it loads: load a fresh copy for each address
let n = 0;
async function open(search, seen = null) {
  const kept = new Map(seen ? [['seen', seen]] : []);
  globalThis.location = { search };
  globalThis.localStorage = { getItem: () => kept.get('seen') ?? null, setItem: (k, v) => kept.set('seen', v) };
  return import(`../public/js/gift.js?${n++}`);
}
const EVE = new Date(2026, 11, 24, 23, 59), DAY = new Date(2026, 11, 25, 0, 1);
const owner = { id: 1, name: 'Heidi' }, other = { id: 2, name: 'Nonna' };

test('the card always opens the present: any day, signed in or not, opened before or not', async () => {
  for (const seen of [null, '1']) {
    const g = await open('?card', seen);
    for (const p of [owner, null]) for (const d of [EVE, DAY]) assert.equal(g.shouldShowGift(p, d), true);
  }
});

test('without the card, only the owner gets it, from Christmas Day', async () => {
  const g = await open('');
  assert.equal(g.shouldShowGift(owner, DAY), true);
  assert.equal(g.shouldShowGift({ id: 1, name: ' heidi ' }, DAY), true);
  assert.equal(g.shouldShowGift(owner, EVE), false, 'not before Christmas');
  assert.equal(g.shouldShowGift(other, DAY), false, 'not someone else');
  assert.equal(g.shouldShowGift(null, DAY), false, 'not a phone that is not signed in');
});

test('once opened, it does not come back on its own', async () => {
  const g = await open('');
  g.markGiftSeen();
  assert.equal(g.shouldShowGift(owner, DAY), false);
});
