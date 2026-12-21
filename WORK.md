# Work in progress

## Done
- PR #32 (v33): clearer hint wording, and the pointing lesson's notes step fixed.
- Checked Tim's report that "the pointing pair hint isn't really a pointing pair" (no code changed yet).
  - The hint checked was on this grid (box and column numbers from 1):
    `1..42.9...493718.6...69.4..8.72.453.3.59872.4.2.5..7.8....49...6..75.34.........5`
  - The gold squares (row 1 and row 3, column 6) are the only two empty squares in the top-middle box, and both can only be 5 or 8. So it's a plain pair. Ruling 8 out of the rest of column 6 is valid, and the answer (2 at row 8, column 6) is right, but "pointing pair" is the wrong name for what the player sees.
  - Cause: `findStep` in `public/js/sudoku.js` tries pointing before pairs, so a box with only its gold squares left empty is reported as pointing.
  - How often, over hints for the whole puzzle bank: 228 of 1,355 pointing hints (17%), and 12 of 65 box-and-line hints.
  - The Techniques page's pointing example is a real one: its box has a third empty square (row 8, column 6) that can't be 1.

## Next
- Name these hints for what they are: when the gold squares are the only empty ones in their box (or line), explain them as a pair or triple, e.g. "the two gold squares are the only empty ones in the top-middle box, so they're the 5 and 8. They're both in column 6, so the rest of column 6 can't be a 5 or 8."
- Do it in the hint (`nextPlacement` / `hintText`), not by reordering `STEPS`: that order also grades the puzzles, and triples are a level above pointing.
- Add a test, bump VERSION to v34 in `public/sw.js` and `public/js/telemetry.js`, then PR.

## Applied to production
- v33 (PR #32) is live on gridworks.tequinox.net. Nothing since.
