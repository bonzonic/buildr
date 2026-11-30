import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apply,
  CORE_RECIPES,
  currentPiece,
  dailyConfig,
  findMatches,
  newGame,
  normalConfig,
  orientations,
  pieceAt,
  replay,
  scoreBoard,
  SIZE,
  type Cell,
  type Config,
  type Move,
  type State,
} from './engine.ts';
import { recipeSize, type Material } from './content.ts';

const empty = (): Cell[] => Array.from({ length: SIZE * SIZE }, () => ({ k: 'empty' }) as Cell);
const at = (r: number, c: number) => r * SIZE + c;
const block = (m: Material): Cell => ({ k: 'block', m });

test('daily config is deterministic per date and differs between dates', () => {
  const a = dailyConfig('2026-12-01');
  const b = dailyConfig('2026-12-01');
  const c = dailyConfig('2026-12-02');
  assert.deepEqual(a, b);
  assert.notEqual(a.seed, c.seed);
  assert.deepEqual(
    a.recipes.map(recipeSize).sort(),
    [2, 3, 3, 4]
  );
});

test('core buildings appear every day; the other two rotate', () => {
  const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
  const rotating = new Set<string>();
  for (const d of days) {
    const r = dailyConfig(d).recipes;
    assert.deepEqual(r.slice(0, 2), [...CORE_RECIPES]);
    rotating.add(r.slice(2).join(','));
  }
  assert.ok(rotating.size > 1, 'rotating buildings should change between days');
});

test('piece sequence is identical for everyone on the same day', () => {
  const a = dailyConfig('2026-12-01');
  const seq1 = Array.from({ length: 40 }, (_, i) => pieceAt(a, i));
  const seq2 = Array.from({ length: 40 }, (_, i) => pieceAt(dailyConfig('2026-12-01'), i));
  assert.deepEqual(seq1, seq2);
});

test('pieces only use materials from the day\'s recipes', () => {
  const cfg = dailyConfig('2026-12-05');
  const used = new Set(cfg.recipes.flatMap((r) => orientations(r)[0]!.map((x) => x[2])));
  for (let i = 0; i < 40; i++) assert.ok(used.has(pieceAt(cfg, i)));
});

test('orientations: L-shape has 8, straight line has 2, 2x2 square with ABAB-like layout', () => {
  assert.equal(orientations('hearth').length, 8);
  assert.equal(orientations('kiln').length, 2); // BSB is symmetric
  assert.equal(orientations('lookout').length, 4); // SST: 2 rotations x mirror-distinct
});

test('findMatches finds rotated and mirrored recipes', () => {
  const board = empty();
  // hearth: BB / T. rotated: T at top-right
  board[at(2, 2)] = block('brick');
  board[at(3, 2)] = block('brick');
  board[at(3, 3)] = block('timber');
  const m = findMatches(board, ['hearth']);
  assert.equal(m.length, 1);
  assert.deepEqual(m[0]!.cells, [at(2, 2), at(3, 2), at(3, 3)].sort((a, b) => a - b));
});

test('findMatches ignores buildings and wrong materials', () => {
  const board = empty();
  board[at(0, 0)] = block('timber');
  board[at(0, 1)] = { k: 'building', b: 'kiln' };
  assert.equal(findMatches(board, ['workshop']).length, 0);
  board[at(0, 1)] = block('brick');
  assert.equal(findMatches(board, ['workshop']).length, 1);
});

test('scoring: base points plus variety bonus for different neighbours', () => {
  const board = empty();
  board[at(0, 0)] = { k: 'building', b: 'kiln' }; // 4
  board[at(0, 1)] = { k: 'building', b: 'workshop' }; // 2, neighbour differs +1
  board[at(1, 0)] = { k: 'building', b: 'kiln' }; // 4, same type as above: no bonus
  assert.deepEqual(scoreBoard(board), { total: 11, base: 10, variety: 1 });
});

function cfgWith(recipes: Config['recipes'], extra: Partial<Config> = {}): Config {
  return { mode: 'daily', seed: 1, recipes, pieceLimit: 10, target: null, ...extra };
}

/** Play the given pieces into the first empty cells regardless of what they are. */
function placeNext(s: State, c: number): State {
  return apply(s, { t: 'place', c });
}

test('full flow: place, combine, hold, build, then replay gives same score', () => {
  // find a config + positions where a workshop forms: brute-force by placing pieces in a row
  const cfg = cfgWith(['workshop', 'kiln', 'hearth', 'conservatory']);
  let s = newGame(cfg);
  const moves: Move[] = [];
  let built = false;
  for (let i = 0; i < SIZE * SIZE && s.status === 'playing' && !built; i++) {
    const matches = findMatches(s.board, cfg.recipes);
    if (matches.length > 0) {
      const m = matches[0]!;
      const combine: Move = { t: 'combine', r: m.r, cells: m.cells };
      s = apply(s, combine);
      moves.push(combine);
      assert.ok(s.holding);
      assert.throws(() => apply(s, { t: 'place', c: SIZE * SIZE - 1 }), /building first/);
      const build: Move = { t: 'build', c: m.cells[0]! };
      s = apply(s, build);
      moves.push(build);
      built = true;
      break;
    }
    if (currentPiece(s) === null) break;
    const c = s.board.findIndex((x) => x.k === 'empty');
    s = placeNext(s, c);
    moves.push({ t: 'place', c });
  }
  assert.ok(built, 'expected at least one building within the first blocks');
  assert.ok(scoreBoard(s.board).total > 0);
  const replayed = replay(cfg, moves);
  assert.deepEqual(replayed.board, s.board);
});

test('cannot place on occupied cell, cannot combine fake recipe', () => {
  const cfg = cfgWith(['workshop', 'kiln', 'hearth', 'conservatory']);
  let s = newGame(cfg);
  s = apply(s, { t: 'place', c: 0 });
  assert.throws(() => apply(s, { t: 'place', c: 0 }));
  assert.throws(() => apply(s, { t: 'combine', r: 'kiln', cells: [0, 1, 2] }));
});

test('daily game ends when blocks run out and nothing can combine', () => {
  const cfg = cfgWith(['conservatory'], { pieceLimit: 2 });
  let s = newGame(cfg);
  s = apply(s, { t: 'place', c: 0 });
  s = apply(s, { t: 'place', c: SIZE * SIZE - 1 });
  assert.equal(s.status, 'over');
});

test('normal mode is won when the target is reached', () => {
  const cfg = normalConfig(42);
  let s = newGame({ ...cfg, target: 1 });
  for (let i = 0; i < 200 && s.status === 'playing'; i++) {
    const m = findMatches(s.board, s.config.recipes)[0];
    if (s.holding) s = apply(s, { t: 'build', c: s.holding.cells[0]! });
    else if (m) s = apply(s, { t: 'combine', r: m.r, cells: m.cells });
    else s = apply(s, { t: 'place', c: s.board.findIndex((x) => x.k === 'empty') });
  }
  assert.equal(s.status, 'won');
});
