// Everything said. Ziggy (Ed and Heidi's cat) gives the guide and the hints, by sitting
// by the part of the grid to look at; the words describe what Ziggy's doing. Friendly and
// matter-of-fact: where to look, never "you got it wrong". Heidi, the gallerist, has the
// last word on each finished work.
import { rowOf, colOf, boxOf, digitsOf } from './sudoku.js';

const BOX = ['top-left', 'top-middle', 'top-right', 'middle-left', 'centre', 'middle-right', 'bottom-left', 'bottom-middle', 'bottom-right'];
export function unitWords(u) {
  if (u < 9) return `row ${u + 1}`;
  if (u < 18) return `column ${u - 8}`;
  return `the ${BOX[u - 18]} box`;
}
const where = (i) => `row ${rowOf(i) + 1}, column ${colOf(i) + 1}`;
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

// how each technique is named in a sentence
export const PHRASE = {
  pointing: 'a pointing pair', claiming: 'a box-and-line', nakedPair: 'a pair', hiddenPair: 'a hidden pair',
  nakedTriple: 'a triple', hiddenTriple: 'a hidden triple', xWing: 'an X-Wing', nakedQuad: 'a quad', hiddenQuad: 'a hidden quad',
  xyWing: 'an XY-Wing', swordfish: 'a swordfish', xyzWing: 'an XYZ-Wing',
};

const and = (xs) => (xs.length < 2 ? String(xs[0]) : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const or = (xs) => (xs.length < 2 ? String(xs[0]) : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);
const LINE = (cells) => (cells.every((i) => rowOf(i) === rowOf(cells[0])) ? `row ${rowOf(cells[0]) + 1}` : `column ${colOf(cells[0]) + 1}`);
const boxWords = (i) => `the ${BOX[boxOf(i)]} box`;
const COUNT = ['', 'one', 'two', 'three', 'four'];
const uniq = (xs) => [...new Set(xs)].sort((a, b) => a - b);
/** "rows 2 and 7", "columns 3, 5 and 8" */
const linesWords = (kind, ns) => `${kind}${ns.length > 1 ? 's' : ''} ${and(ns.map((n) => n + 1))}`;
const unionDigits = (masks) => digitsOf(masks.reduce((m, x) => m | x, 0));

/** "a 5", "an 8", "a 3 or 7", "an 8 or 9" */
const a = (ds) => { const xs = [].concat(ds); return `${xs[0] === 8 ? 'an' : 'a'} ${or(xs)}`; };

// What the gold squares show, and what that rules out, in plain words: no "the 5s" for
// numbers that aren't on the grid yet, and always which row, column or box. Each falls
// back to a general sentence if the step came without its notes.
const EXPLAIN = {
  pointing: (s) => {
    const line = LINE(s.cells);
    return `in ${unitWords(s.unit)}, the ${s.digit} can only go in the gold squares, all in ${line}. So the rest of ${line} can't be ${a(s.digit)}.`;
  },
  claiming: (s) => `in ${unitWords(s.unit)}, the ${s.digit} can only go in the gold squares, all in ${boxWords(s.cells[0])}. So the rest of that box can't be ${a(s.digit)}.`,
  nakedPair: (s) => naked(s),
  nakedTriple: (s) => naked(s),
  nakedQuad: (s) => naked(s),
  hiddenPair: (s) => hidden(s),
  hiddenTriple: (s) => hidden(s),
  hiddenQuad: (s) => hidden(s),
  xWing: (s) => fish(s),
  swordfish: (s) => fish(s),
  xyWing: (s) => {
    if (!s.notes) return `one of the gold squares at the ends has to be the ${s.digit}, so any square that sees both can't be ${a(s.digit)}.`;
    const [pv, w1, w2] = s.notes.map(digitsOf);
    return `the gold square at ${where(s.cells[0])} is ${or(pv)}. The other gold squares are ${or(w1)}, and ${or(w2)}, so one of those two must be the ${s.digit}. Any square sharing a row, column or box with both can't be ${a(s.digit)}.`;
  },
  xyzWing: (s) => {
    if (!s.notes) return `one of the three gold squares has to be the ${s.digit}, so any square that sees all three can't be ${a(s.digit)}.`;
    const [pv, w1, w2] = s.notes.map(digitsOf);
    return `the gold square at ${where(s.cells[0])} is ${or(pv)}. The others are ${or(w1)}, and ${or(w2)}, so one of the three must be the ${s.digit}. Any square sharing a row, column or box with all three can't be ${a(s.digit)}.`;
  },
};

function naked(s) {
  const n = COUNT[s.cells.length];
  const u = unitWords(s.unit);
  if (!s.notes) return `the ${n} gold squares in ${u} share just ${n} numbers between them, so the rest of ${u} can't have those numbers.`;
  const ds = unionDigits(s.notes);
  if (s.shared != null) {
    // in one box and one line at once: it's the other one that loses the numbers
    const v = unitWords(s.shared);
    const first = s.full
      ? `the ${n} gold squares are the only empty ones in ${u}, so they're the ${and(ds)}.`
      : `the ${n} gold squares in ${u} can only be ${or(ds)}.`;
    return `${first} They're ${s.cells.length === 2 ? 'both' : 'all'} in ${v}, so the rest of ${v} can't be ${a(ds)}.`;
  }
  if (ds.length === 2) return `the two gold squares in ${u} can only be ${or(ds)}, one each. So the rest of ${u} can't be ${a(ds)}.`;
  return `between them, the ${n} gold squares in ${u} can only be ${or(ds)}. So the rest of ${u} can't be ${a(ds)}.`;
}

function hidden(s) {
  const n = COUNT[s.cells.length];
  const u = unitWords(s.unit);
  if (!s.notes) return `in ${u}, ${n} numbers can only go in the ${n} gold squares. So those squares can't be anything else.`;
  // the numbers kept are the ones the step doesn't take out of these squares
  const gone = (s.elim || []).reduce((m, [, x]) => m | x, 0);
  const ds = digitsOf(s.notes.reduce((m, x) => m | x, 0) & ~gone);
  return `in ${u}, the ${and(ds)} can only go in the gold squares. So those squares can't be anything else.`;
}

function fish(s) {
  const rows = uniq(s.cells.map(rowOf));
  const cols = uniq(s.cells.map(colOf));
  // the lines it's found in, and the lines it rules out along (an X-Wing works either way round)
  const byCols = (s.elim || []).some(([i]) => rows.includes(rowOf(i)));
  const [base, cover] = byCols ? [linesWords('column', cols), linesWords('row', rows)] : [linesWords('row', rows), linesWords('column', cols)];
  return `in ${base}, the ${s.digit} can only go in the gold squares, which line up in ${cover}. So the rest of ${cover} can't be ${a(s.digit)}.`;
}

/**
 * Ziggy's hint, a page at a time: each trick it takes (or, with none, where to look), then
 * why the number goes there. It never says which number a square takes unless that's the
 * thing being looked for. prove.js reads these words and checks them before they're shown:
 * change one, and change what it looks for.
 */
export function hintText(h, page = 0) {
  if (page >= h.pages - 1) return (h.chain ? `Step ${h.pages} of ${h.pages}: ` : '') + whyText(h);
  const [i, d] = h.place;
  if (h.chain) {
    const via = h.chain[page];
    let name = PHRASE[via.tech];
    if (via.tech === 'pointing' && via.cells.length === 3) name = 'a pointing triple';
    return `Step ${page + 1} of ${h.pages}: ${name}. ${cap(EXPLAIN[via.tech](via))} Tap Hint for the next step.`;
  }
  const either = (xs) => xs[i % xs.length];
  if (h.tech === 'hiddenSingle') {
    return either([
      `Ziggy's curled up by ${unitWords(h.unit)}. There's only one place the ${d} can go in it. Can you see where? Tap Hint to see why.`,
      `Ziggy's sitting on ${unitWords(h.unit)}: the ${d} has just one home there. Can you see where? Tap Hint to see why.`,
    ]);
  }
  return either([
    'Ziggy\'s sat by the glowing square. Don\'t look for where a number goes: look at what can go here. Its row, column and box already have every number but one. Tap Hint to see why.',
    'Ziggy\'s pawing at the glowing square. What can go in it? Between them, its row, column and box already have every number but one. Tap Hint to see why.',
  ]);
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** The last page: what on the grid shows it. */
function whyText(h) {
  const [i, d] = h.place;
  const { cells, parts, crossed, only } = h.why;
  if (h.last === 'nakedSingle') {
    const has = parts.map(([u, ds]) => `${unitWords(u)} has ${and(ds)}`);
    if (crossed.length) has.push(`${and(crossed)} ${crossed.length > 1 ? 'are' : 'is'} crossed out`);
    return `Look at the glowing square (${where(i)}). ${cap(has.join('; '))}. Only one number's missing: which is it?`;
  }
  const u = unitWords(h.unit);
  if (only) return `Look for the ${d} in ${u}. The glowing square is the only empty one left.`;
  const by = [];
  if (cells.length) by.push(`the gold ${d}${cells.length > 1 ? 's' : ''}`);
  if (crossed) by.push(`the crossed-out ${d}s`);
  return `Look for the ${d} in ${u}. ${cap(and(by))} rule${by.length === 1 && cells.length === 1 ? 's' : ''} out every other empty square there, so it can only go in the glowing square (${where(i)}).`;
}

/** Tap again: he fills it in. */
export function revealText(h) {
  const d = h.place[1];
  const a = d === 8 ? 'an' : 'a';
  return pick([`It's ${a} ${d}. Ziggy purrs: you'd have got there!`, `There: ${a} ${d}. Ziggy purrs.`, `${a === 'an' ? 'An' : 'A'} ${d}. Ziggy purrs: he knew all along.`]);
}

export function mistakeText(n) {
  return n > 1
    ? `Ziggy\'s pawing at ${n === 2 ? 'a couple of' : 'a few'} numbers that don\'t fit yet (glowing). Tap Hint again to take them out.`
    : 'Ziggy\'s pawing at a number that doesn\'t fit yet (glowing). Tap Hint again to take it out.';
}
export const FULL_BUT_WRONG = 'Every square\'s full, but Ziggy isn\'t settled: a number or two doesn\'t fit yet. Tap Hint to find them.';
export const STUCK = 'Ziggy\'s stumped too! Try a guess with notes and see where it leads.';

/** Heidi's line on a finished work. `who` is the player's name, if known. */
export function finishLine(level, { who = null, hints = 0, christmas = false } = {}) {
  if (christmas) return pick(['Happy Christmas! That\'s going on the wall.', 'A Christmas one. Thanks heaps, darl.']);
  const lines = {
    sketch: ['Thanks heaps. That\'s going on the wall.', 'Gorgeous. Time for a coffee.', 'Lovely. A nice gentle one.'],
    study: ['Lovely work, darl.', 'That\'s a good one. Hang it next to the last.', 'Thanks heaps. Very clever.'],
    composition: ['Look at that! You\'re my favourite.', 'Beautiful. That one took some thinking.', 'Gorgeous. Ed, come and look at this!'],
    masterpiece: ['A Masterpiece. Ed, come and look at this!', 'Now that belongs in a gallery.', 'Fiendish, and done. You\'re my favourite.'],
  }[level].slice();
  if (who !== 'Mel') lines.push(level === 'sketch' || level === 'study' ? 'Mel will want to see this one.' : 'Mel\'s going to be jealous of this one.');
  if (hints >= 3) lines.push('Ziggy helped a bit, but it\'s all yours. Lovely.');
  return pick(lines);
}

/** Heidi's line on a work painted together. */
export function togetherLine() {
  return pick([
    'Two heads, one painting. Thanks heaps, darl.',
    'A collaboration! That\'s going on the wall.',
    'Look at you two. Ed, come and look at this!',
    'Lovely teamwork. Time for a coffee.',
    'Very gallery: a joint work. You\'re my favourites.',
  ]);
}

export function homeNote(doneToday, total) {
  if (doneToday === total) return 'All four hung today. Thanks heaps!';
  if (doneToday === 0) return 'Four new puzzles today. Start wherever you like.';
  return `${doneToday} of ${total} hung today.`;
}

/** What Ziggy does when you tap him on today's page. */
const PETTED = [
  'Ziggy purrs.',
  'Ziggy slow-blinks at you. In cat, that\'s "I love you".',
  'Ziggy headbutts your hand, purring.',
  'Ziggy purrs, then pretends he didn\'t.',
  'Ziggy stretches, one paw at a time.',
  'Ziggy wonders if it\'s dinner time yet.',
  'Ziggy purrs. He likes a good grid.',
];
/** Tapping him on today's page when he's asleep. */
const WOKEN = [
  'Ziggy opens one eye, stretches, and purrs.',
  'Ziggy wakes up, yawns, and purrs anyway.',
  'Ziggy stretches out every claw, then purrs.',
  'Ziggy was only resting his eyes. He purrs.',
];
/** When he comes and naps on a grid that's been left alone. */
const NAPPING = [
  'Ziggy\'s curled up on your grid for a nap. Tap anywhere and he\'ll move.',
  'Ziggy thinks a quiet grid is a good place for a sleep. Tap anywhere to wake him.',
  'Ziggy has settled on the grid, as cats do. He\'ll move when you carry on.',
];
/** When he meows at nothing in particular on today's page. */
const MEOWED = [
  'Ziggy meows. Probably about dinner.',
  'Ziggy meows at the door. Then doesn\'t go out.',
  'Ziggy meows, just to check you\'re still there.',
  'Ziggy meows. He has opinions about the colours today.',
  'Ziggy meows at something only he can see.',
];
export const ziggyMeowed = () => MEOWED[Math.floor(Math.random() * MEOWED.length)];
export const ziggyWoken = () => WOKEN[Math.floor(Math.random() * WOKEN.length)];
export const ziggyNapping = () => NAPPING[Math.floor(Math.random() * NAPPING.length)];
let lastPet = -1;
export function ziggyPetted() {
  let i;
  do i = Math.floor(Math.random() * PETTED.length); while (i === lastPet);
  lastPet = i;
  return PETTED[i];
}

// --- the Techniques page ----------------------------------------------------------------
// Each method Ziggy's hints use: what to look for and why it works, in plain words, with
// a worked example from a real puzzle (examples.js). Grouped by the level that needs it.
export const TEACH = {
  hiddenSingle: {
    name: 'Only one place',
    look: 'Pick a number and a row, column or box that doesn\'t have it yet. Check each empty square there: is that number already in its row, column or box?',
    why: 'If the number can go in only one square, it goes there. Numbers that are already on the grid a lot are the quickest to try.',
  },
  nakedSingle: {
    name: 'Only one number fits',
    look: 'Pick one empty square. Rule out every number already in its row, its column and its box.',
    why: 'If just one number is left, that\'s the answer. Squares in busy rows and boxes are the best ones to try.',
  },
  pointing: {
    name: 'Pointing',
    look: 'In one box, find a number that can only go in squares that are all in the same row (or all in the same column).',
    why: 'The box has to have that number in one of those squares, so that row\'s number is inside this box. So the rest of the row, outside the box, can\'t have it: take it out of their notes.',
  },
  claiming: {
    name: 'Box and line',
    look: 'Pointing the other way round: in one row (or column), find a number that can only go in squares that are all in the same box.',
    why: 'The row has to have that number in one of those squares, so that box\'s number is on this row. So the rest of the box can\'t have it.',
  },
  nakedPair: {
    name: 'Pair',
    look: 'Two squares in the same row, column or box whose notes are the same two numbers, and nothing else.',
    why: 'Those two numbers have to go in those two squares, one each. So nowhere else in that row, column or box can have them.',
  },
  hiddenPair: {
    name: 'Hidden pair',
    look: 'Two numbers that, in one row, column or box, fit only the same two squares.',
    why: 'Those squares must be those two numbers, so every other note in them can go.',
  },
  nakedTriple: {
    name: 'Triple',
    look: 'Three squares in one row, column or box whose notes, between them, are just three numbers. Each square needn\'t have all three.',
    why: 'Those three numbers fill those three squares, so the rest of the row, column or box can\'t have them.',
  },
  hiddenTriple: {
    name: 'Hidden triple',
    look: 'Three numbers that, in one row, column or box, fit only the same three squares.',
    why: 'Those squares must be those three numbers, so their other notes can go.',
  },
  xWing: {
    name: 'X-Wing',
    look: 'Pick a number. Find two rows where it fits in only two squares each, and those squares share the same two columns: the corners of a rectangle.',
    why: 'Whichever way round it falls, the number takes one corner in each of those two columns. So the rest of both columns can\'t have it. (It works with rows and columns swapped, too.)',
  },
  nakedQuad: {
    name: 'Quad',
    look: 'Like a pair or a triple, with four: four squares in one row, column or box whose notes, between them, are just four numbers.',
    why: 'Those four numbers fill those four squares, so the rest of the line or box can\'t have them. The hidden quad is the mirror image (four numbers that fit only the same four squares, so those squares lose their other notes), but it\'s very rare.',
  },
  xyWing: {
    name: 'XY-Wing',
    look: 'Three squares with two notes each. The pivot has two numbers, say A and B. It sees one wing with A and C, and another with B and C.',
    why: 'If the pivot is A, the first wing is C; if it\'s B, the second wing is C. Either way one wing is C, so any square that sees both wings can\'t be C.',
  },
  swordfish: {
    name: 'Swordfish',
    look: 'An X-Wing with three: a number that, in three rows, fits only in squares in the same three columns.',
    why: 'The three rows put the number in those three columns, one each. So the rest of those columns can\'t have it. (Or rows and columns swapped.)',
  },
  xyzWing: {
    name: 'XYZ-Wing',
    look: 'Like an XY-Wing, but the pivot has three notes: X, Y and Z. One wing has X and Z, the other Y and Z.',
    why: 'Whatever the pivot turns out to be, one of the three squares is Z. So a square that sees all three can\'t be Z.',
  },
};

/** What the worked example shows, in a sentence. `digits` lists a mask's numbers. */
export function exampleText(tech, s, digits) {
  const goneList = s.elim ? [...new Set(s.elim.flatMap(([, m]) => digits(m)))] : [];
  const gone = goneList.length ? `${and(goneList)} ${goneList.length > 1 ? 'go' : 'goes'}` : null;
  switch (tech) {
    case 'hiddenSingle': return `Here: in ${unitWords(s.unit)}, the ${s.digit} fits only the glowing square. The other ${s.digit}s on the grid rule out the rest.`;
    case 'nakedSingle': return `Here: the glowing square's row, column and box have every number but ${s.place[1]}.`;
    case 'pointing': return `Here: in ${unitWords(s.unit)}, the ${s.digit} can only be in the gold squares, all in ${LINE(s.cells)}. So the crossed-out ${s.digit} goes.`;
    case 'claiming': return `Here: in ${unitWords(s.unit)}, the ${s.digit} can only be in the gold squares, all in one box. So the crossed-out ${s.digit} goes.`;
    case 'nakedPair': case 'nakedTriple': case 'nakedQuad':
      return `Here: in ${unitWords(s.unit)}, the gold squares hold only ${and(digits(s.cells.reduce((m, i) => m | s.masks[i], 0)))}. So the crossed-out ${gone}.`;
    case 'hiddenPair': case 'hiddenTriple':
      return `Here: in ${unitWords(s.unit)}, the ${and(digits(s.keep))} fit only the gold squares, so those squares lose their other notes (crossed out).`;
    case 'xWing': case 'swordfish':
      return `Here: the gold squares are the only places for the ${s.digit} in their ${s.lines}, and they share the same ${s.lines === 'rows' ? 'columns' : 'rows'}. So the crossed-out ${s.digit} goes.`;
    case 'xyWing': case 'xyzWing':
      return `Here: the ringed square is the pivot, and the other gold squares are the wings. So the crossed-out ${s.digit} goes.`;
    default: return '';
  }
}
