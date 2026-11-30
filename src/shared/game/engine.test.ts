import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apply,
  CORE_RECIPES,
  currentPiece,
  dailyConfig,
  findMatches,
  newGame,
  nextPiece,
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
import {
  ALL_BUILDINGS,
  BUILDINGS,
  comboBonus,
  orientationsKey,
  recipeSize,
  type BuildingId,
  type Material,
} from './content.test-helpers.ts';

const empty = (): Cell[] =>
  Array.from({ length: SIZE * SIZE }, () => ({ k: 'empty' }) as Cell);
const at = (r: number, c: number) => r * SIZE + c;
const block = (m: Material): Cell => ({ k: 'block', m });
const bld = (b: BuildingId): Cell => ({ k: 'building', b });

test('there are 20 buildings and no two share a recipe shape', () => {
  assert.equal(ALL_BUILDINGS.length, 20);
  const keys = new Set(ALL_BUILDINGS.map(orientationsKey));
  assert.equal(keys.size, 20);
});

test('every building has at least one combo partner (Lantern combos with everything)', () => {
  for (const b of ALL_BUILDINGS) {
    const partners = ALL_BUILDINGS.filter(
      (o) => o !== b && comboBonus(b, o) > 0
    );
    assert.ok(partners.length > 0, `${b} has no combo`);
  }
});

test('daily set: core + 4 rotating, always a combo pair, a special action and a 4-block building', () => {
  for (let d = 1; d <= 28; d++) {
    const key = `2026-12-${String(d).padStart(2, '0')}`;
    const r = dailyConfig(key).recipes;
    assert.equal(r.length, 6, key);
    assert.equal(new Set(r).size, 6, key);
    assert.deepEqual(r.slice(0, 2), [...CORE_RECIPES]);
    assert.ok(
      r.some((b) => recipeSize(b) === 4),
      `${key} has no 4-block`
    );
    assert.ok(
      r.slice(2).some((b) => BUILDINGS[b].ability),
      `${key} has no special`
    );
    const pairs = r.flatMap((a) =>
      r.filter((b) => b !== a && comboBonus(a, b) > 0)
    );
    assert.ok(pairs.length > 0, `${key} has no combo`);
  }
});

test('daily config is deterministic per date and the rotating set changes', () => {
  assert.deepEqual(dailyConfig('2026-12-01'), dailyConfig('2026-12-01'));
  const sets = new Set(
    ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) =>
      dailyConfig(d).recipes.join()
    )
  );
  assert.ok(sets.size > 1);
});

test('piece sequence is identical for everyone on the same day', () => {
  const seq = (k: string) =>
    Array.from({ length: 30 }, (_, i) => pieceAt(dailyConfig(k), i));
  assert.deepEqual(seq('2026-12-01'), seq('2026-12-01'));
});

test('orientations', () => {
  assert.equal(orientations('hearth').length, 8);
  assert.equal(orientations('bakehouse').length, 2);
  assert.equal(orientations('lookout').length, 4);
  assert.equal(orientations('lumbermill').length, 4);
});

test('findMatches finds rotated and mirrored recipes, ignores buildings', () => {
  const board = empty();
  board[at(2, 2)] = block('brick');
  board[at(3, 2)] = block('brick');
  board[at(3, 3)] = block('timber');
  assert.equal(findMatches(board, ['hearth']).length, 1);
  board[at(3, 3)] = bld('kiln');
  assert.equal(findMatches(board, ['hearth']).length, 0);
});

test('combo scoring: farmhouse beside barn, lantern lights up neighbours, diagonals do not count', () => {
  const board = empty();
  board[at(0, 0)] = bld('farmhouse'); // 3
  board[at(0, 1)] = bld('barn'); // 4, +3 combo with farmhouse
  board[at(1, 1)] = bld('lantern'); // 1, +1 with barn above
  board[at(1, 0)] = bld('kiln'); // 3, no combo with farmhouse; +1 with lantern
  const s = scoreBoard(board);
  assert.equal(s.base, 11);
  assert.equal(s.combo, 5);
  assert.equal(s.total, 16);
  assert.equal(s.links.length, 3);
});

function cfgWith(
  recipes: Config['recipes'],
  extra: Partial<Config> = {}
): Config {
  return {
    mode: 'daily',
    seed: 1,
    recipes,
    pieceLimit: 10,
    target: null,
    ...extra,
  };
}

/** Put a specific material in the player's hand (test helper). */
const withHand = (s: State, m: Material): State => ({ ...s, hand: m });

test('full flow then replay gives the same board', () => {
  const cfg = cfgWith(['workshop', 'kiln', 'hearth', 'conservatory']);
  let s = newGame(cfg);
  const moves: Move[] = [];
  for (let i = 0; i < 25 && s.status === 'playing'; i++) {
    const m = findMatches(s.board, cfg.recipes)[0];
    let mv: Move;
    if (s.holding) mv = { t: 'build', c: s.holding.cells[0]! };
    else if (m) mv = { t: 'combine', r: m.r, cells: m.cells };
    else if (currentPiece(s))
      mv = { t: 'place', c: s.board.findIndex((x) => x.k === 'empty') };
    else break;
    s = apply(s, mv);
    moves.push(mv);
  }
  assert.deepEqual(replay(cfg, moves).board, s.board);
});

test('building a Workshop grants a swap; swap exchanges two blocks', () => {
  let s = newGame(cfgWith(['workshop']));
  s = apply(withHand(s, 'timber'), { t: 'place', c: 0 });
  s = apply(withHand(s, 'brick'), { t: 'place', c: 1 });
  s = apply(s, { t: 'combine', r: 'workshop', cells: [0, 1] });
  s = apply(s, { t: 'build', c: 0 });
  assert.equal(s.charges.swap, 1);
  s = apply(withHand(s, 'stone'), { t: 'place', c: 10 });
  s = apply(withHand(s, 'glass'), { t: 'place', c: 20 });
  s = apply(s, { t: 'swap', a: 10, b: 20 });
  assert.deepEqual(s.board[10], block('glass'));
  assert.deepEqual(s.board[20], block('stone'));
  assert.equal(s.charges.swap, 0);
  assert.throws(() => apply(s, { t: 'swap', a: 10, b: 20 }), /no swaps/);
});

test('stash needs a Storehouse, keeps a block, and swaps it back into your hand', () => {
  let s = newGame(cfgWith(['storehouse']));
  assert.throws(() => apply(s, { t: 'stash' }), /Storehouse/);
  s = {
    ...s,
    board: s.board.map((c, i) => (i === 24 ? bld('storehouse') : c)),
  };
  const first = currentPiece(s)!;
  s = apply(s, { t: 'stash' });
  assert.equal(s.stash, first);
  const second = currentPiece(s)!;
  s = apply(s, { t: 'stash' }); // second goes in, first comes back to hand
  assert.equal(s.stash, second);
  assert.equal(currentPiece(s), first);
});

test('toss discards the block in hand; move relocates a block', () => {
  let s = newGame(cfgWith(['compost']));
  s = { ...s, charges: { swap: 0, move: 1, toss: 1 } };
  const idx = s.pieceIndex;
  s = apply(s, { t: 'toss' });
  assert.equal(s.pieceIndex, idx + 1);
  s = apply(withHand(s, 'stone'), { t: 'place', c: 3 });
  s = apply(s, { t: 'move', from: 3, to: 7 });
  assert.deepEqual(s.board[7], block('stone'));
  assert.deepEqual(s.board[3], { k: 'empty' });
});

test('nextPiece is the block after the current one', () => {
  const s = newGame(dailyConfig('2026-12-01'));
  assert.equal(nextPiece(s), pieceAt(s.config, 1));
  assert.equal(nextPiece(withHand(s, 'glass')), pieceAt(s.config, 0));
});

test('daily game ends when blocks run out and nothing can combine', () => {
  let s = newGame(cfgWith(['conservatory'], { pieceLimit: 2 }));
  s = apply(s, { t: 'place', c: 0 });
  s = apply(s, { t: 'place', c: SIZE * SIZE - 1 });
  assert.equal(s.status, 'over');
});

test('normal mode is won when the target is reached', () => {
  let s = newGame({ ...normalConfig(42), target: 1 });
  for (let i = 0; i < 300 && s.status === 'playing'; i++) {
    const m = findMatches(s.board, s.config.recipes)[0];
    if (s.holding) s = apply(s, { t: 'build', c: s.holding.cells[0]! });
    else if (m) s = apply(s, { t: 'combine', r: m.r, cells: m.cells });
    else
      s = apply(s, {
        t: 'place',
        c: s.board.findIndex((x) => x.k === 'empty'),
      });
  }
  assert.equal(s.status, 'won');
});
