/**
 * buildr game rules. Pure functions only — no DOM, no network — so the client can
 * play and the server can replay a move list to verify a score.
 */
import {
  BUILDINGS,
  COMBOS,
  comboBonus,
  patternCells,
  recipeSize,
  ALL_BUILDINGS,
  type BuildingId,
  type Material,
} from './content.ts';
import { hashString, mixSeed, mulberry32, shuffle } from './rng.ts';

export const SIZE = 5;
export const CELLS = SIZE * SIZE;

export type Cell =
  | { k: 'empty' }
  | { k: 'block'; m: Material }
  | { k: 'building'; b: BuildingId };

export type Mode = 'daily' | 'normal';

export interface Config {
  mode: Mode;
  seed: number;
  recipes: BuildingId[];
  /** Daily: fixed number of blocks. Normal: null (endless). */
  pieceLimit: number | null;
  /** Normal: points needed to clear the game. Daily: null (highest score wins). */
  target: number | null;
}

export interface Holding {
  b: BuildingId;
  /** Cells freed by the combine; the building must go on one of these. */
  cells: number[];
}

export interface Charges {
  swap: number;
  move: number;
  toss: number;
}

export type Status = 'playing' | 'won' | 'over';

export interface State {
  config: Config;
  board: Cell[];
  /** Index of the next block to deal from the day's sequence. */
  pieceIndex: number;
  /** A block taken back out of the stash; used before the next dealt block. */
  hand: Material | null;
  stash: Material | null;
  charges: Charges;
  holding: Holding | null;
  status: Status;
}

export type Move =
  | { t: 'place'; c: number }
  | { t: 'combine'; r: BuildingId; cells: number[] }
  | { t: 'build'; c: number }
  | { t: 'finish' }
  | { t: 'stash' }
  | { t: 'toss' }
  | { t: 'swap'; a: number; b: number }
  | { t: 'move'; from: number; to: number };

export interface Match {
  r: BuildingId;
  /** Board indexes, sorted ascending. */
  cells: number[];
}

// ---------------------------------------------------------------- config

export const DAILY_PIECES = 30;
export const NORMAL_TARGET = 30;

/** UTC date key, e.g. "2026-12-01". */
export function dateKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

/** Always available, every day. */
export const CORE_RECIPES: readonly BuildingId[] = ['hearth', 'workshop'];

/**
 * Today's six buildings = the two core ones + four that rotate daily, chosen so
 * that the day always has: a combo pair, a building with a special action, and
 * at least one 4-block building.
 */
export function pickRecipes(seed: number): BuildingId[] {
  const rand = mulberry32(mixSeed(seed, 9999));
  const chosen: BuildingId[] = [...CORE_RECIPES];
  const free = (b: BuildingId) => !chosen.includes(b);

  const pair = shuffle(
    COMBOS.filter(([a, b]) => free(a) && free(b)),
    rand
  )[0]!;
  chosen.push(pair[0], pair[1]);

  const special = shuffle(
    ALL_BUILDINGS.filter(
      (b) => free(b) && BUILDINGS[b].ability && BUILDINGS[b].ability !== 'swap'
    ),
    rand
  )[0];
  if (special) chosen.push(special);

  const needBig = !chosen.some((b) => recipeSize(b) === 4);
  const fits = (b: BuildingId) => free(b) && (!needBig || recipeSize(b) === 4);
  const linked = (b: BuildingId) => chosen.some((c) => comboBonus(b, c) > 0);
  const last =
    shuffle(
      ALL_BUILDINGS.filter((b) => fits(b) && linked(b)),
      rand
    )[0] ?? shuffle(ALL_BUILDINGS.filter(fits), rand)[0]!;
  chosen.push(last);
  return chosen;
}

export function dailyConfig(key: string): Config {
  const seed = hashString(`buildr:${key}`);
  return {
    mode: 'daily',
    seed,
    recipes: pickRecipes(seed),
    pieceLimit: DAILY_PIECES,
    target: null,
  };
}

export function normalConfig(seed: number): Config {
  return {
    mode: 'normal',
    seed: seed >>> 0,
    recipes: pickRecipes(seed >>> 0),
    pieceLimit: null,
    target: NORMAL_TARGET,
  };
}

// ---------------------------------------------------------------- pieces

/**
 * Blocks are dealt from shuffled "bags" containing every material used by the
 * day's recipes (in proportion), so no material goes missing for too long.
 */
export function bagFor(config: Config): Material[] {
  const bag: Material[] = [];
  for (const r of config.recipes) {
    for (const [, , m] of patternCells(BUILDINGS[r].pattern)) bag.push(m);
  }
  return bag.sort();
}

export function pieceAt(config: Config, index: number): Material {
  const bag = bagFor(config);
  const bagNo = Math.floor(index / bag.length);
  const shuffled = shuffle(bag, mulberry32(mixSeed(config.seed, bagNo)));
  return shuffled[index % bag.length]!;
}

function dealt(state: State, index: number): Material | null {
  const { pieceLimit } = state.config;
  if (pieceLimit !== null && index >= pieceLimit) return null;
  return pieceAt(state.config, index);
}

/** The block in your hand right now (or null when the day's blocks are used up). */
export function currentPiece(state: State): Material | null {
  return state.hand ?? dealt(state, state.pieceIndex);
}

/** The block after the current one. Only shown to players who built a Lookout. */
export function nextPiece(state: State): Material | null {
  return state.hand
    ? dealt(state, state.pieceIndex)
    : dealt(state, state.pieceIndex + 1);
}

export function piecesLeft(state: State): number | null {
  const { pieceLimit } = state.config;
  if (pieceLimit === null) return null;
  return Math.max(0, pieceLimit - state.pieceIndex) + (state.hand ? 1 : 0);
}

export function hasBuilding(board: readonly Cell[], id: BuildingId): boolean {
  return board.some((c) => c.k === 'building' && c.b === id);
}

export function countBuilding(board: readonly Cell[], id: BuildingId): number {
  return board.filter((c) => c.k === 'building' && c.b === id).length;
}

export const canStash = (s: State) => hasBuilding(s.board, 'storehouse');
export const canPeek = (s: State) => hasBuilding(s.board, 'lookout');

function consumeCurrent(state: State): State {
  return state.hand
    ? { ...state, hand: null }
    : { ...state, pieceIndex: state.pieceIndex + 1 };
}

// ---------------------------------------------------------------- matching

type Shape = Array<[number, number, Material]>;

function normalize(shape: Shape): Shape {
  const minR = Math.min(...shape.map((s) => s[0]));
  const minC = Math.min(...shape.map((s) => s[1]));
  return shape
    .map(([r, c, m]) => [r - minR, c - minC, m] as [number, number, Material])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

const orientationCache = new Map<BuildingId, Shape[]>();

/** All distinct rotations and mirror images of a recipe. */
export function orientations(id: BuildingId): Shape[] {
  const cached = orientationCache.get(id);
  if (cached) return cached;
  const base = patternCells(BUILDINGS[id].pattern);
  const seen = new Set<string>();
  const out: Shape[] = [];
  let cur: Shape = base;
  for (let flip = 0; flip < 2; flip++) {
    for (let rot = 0; rot < 4; rot++) {
      const n = normalize(cur);
      const key = n.map((x) => x.join(',')).join(';');
      if (!seen.has(key)) {
        seen.add(key);
        out.push(n);
      }
      cur = cur.map(([r, c, m]) => [c, -r, m]); // rotate 90°
    }
    cur = base.map(([r, c, m]) => [r, -c, m]); // mirror
  }
  orientationCache.set(id, out);
  return out;
}

export function findMatches(
  board: readonly Cell[],
  recipes: readonly BuildingId[]
): Match[] {
  const out: Match[] = [];
  const seen = new Set<string>();
  for (const r of recipes) {
    for (const shape of orientations(r)) {
      const h = Math.max(...shape.map((s) => s[0])) + 1;
      const w = Math.max(...shape.map((s) => s[1])) + 1;
      for (let row = 0; row + h <= SIZE; row++) {
        for (let col = 0; col + w <= SIZE; col++) {
          const cells: number[] = [];
          let ok = true;
          for (const [dr, dc, m] of shape) {
            const i = (row + dr) * SIZE + (col + dc);
            const cell = board[i]!;
            if (cell.k !== 'block' || cell.m !== m) {
              ok = false;
              break;
            }
            cells.push(i);
          }
          if (!ok) continue;
          cells.sort((a, b) => a - b);
          const key = `${r}:${cells.join(',')}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ r, cells });
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- scoring

export interface ComboLink {
  a: number;
  b: number;
  bonus: number;
}

export interface ScoreBreakdown {
  total: number;
  base: number;
  /** Points from buildings that combo with their neighbours. */
  combo: number;
  links: ComboLink[];
}

export function scoreBoard(board: readonly Cell[]): ScoreBreakdown {
  let base = 0;
  let combo = 0;
  const links: ComboLink[] = [];
  for (let i = 0; i < CELLS; i++) {
    const cell = board[i]!;
    if (cell.k !== 'building') continue;
    base += BUILDINGS[cell.b].points;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    // each neighbouring pair once: look right and down only
    const neighbours: number[] = [];
    if (c + 1 < SIZE) neighbours.push(i + 1);
    if (r + 1 < SIZE) neighbours.push(i + SIZE);
    for (const j of neighbours) {
      const n = board[j]!;
      if (n.k !== 'building') continue;
      const bonus = comboBonus(cell.b, n.b);
      if (bonus > 0) {
        combo += bonus;
        links.push({ a: i, b: j, bonus });
      }
    }
  }
  return { total: base + combo, base, combo, links };
}

// ---------------------------------------------------------------- state machine

export function newGame(config: Config): State {
  return {
    config,
    board: Array.from({ length: CELLS }, () => ({ k: 'empty' }) as Cell),
    pieceIndex: 0,
    hand: null,
    stash: null,
    charges: { swap: 0, move: 0, toss: 0 },
    holding: null,
    status: 'playing',
  };
}

export class InvalidMove extends Error {}

function fail(msg: string): never {
  throw new InvalidMove(msg);
}

function settle(state: State): State {
  if (state.status !== 'playing') return state;
  const { target } = state.config;
  if (target !== null && scoreBoard(state.board).total >= target) {
    return { ...state, status: 'won' };
  }
  if (state.holding) return state;
  if (findMatches(state.board, state.config.recipes).length > 0) return state;
  const piece = currentPiece(state);
  if (piece === null) {
    // out of blocks, unless one is still waiting in the stash
    return state.stash !== null ? state : { ...state, status: 'over' };
  }
  if (state.board.some((c) => c.k === 'empty')) return state;
  // plot is full: only a special action can save you
  const rescue =
    state.charges.toss > 0 ||
    state.charges.swap > 0 ||
    (canStash(state) && state.stash === null);
  return rescue ? state : { ...state, status: 'over' };
}

function requireFree(state: State) {
  if (state.holding) fail('place your building first');
}

function block(state: State, i: number): Material {
  const cell = state.board[i];
  if (!cell || cell.k !== 'block') fail('not a block');
  return cell.m;
}

export function apply(state: State, move: Move): State {
  if (state.status !== 'playing') fail('game is over');
  switch (move.t) {
    case 'place': {
      requireFree(state);
      const piece = currentPiece(state);
      if (piece === null) fail('no blocks left');
      const cell = state.board[move.c];
      if (!cell || cell.k !== 'empty') fail('cell is not empty');
      const board = state.board.slice();
      board[move.c] = { k: 'block', m: piece };
      return settle({ ...consumeCurrent(state), board });
    }
    case 'combine': {
      requireFree(state);
      const want = move.cells
        .slice()
        .sort((a, b) => a - b)
        .join(',');
      const ok = findMatches(state.board, state.config.recipes).some(
        (m) => m.r === move.r && m.cells.join(',') === want
      );
      if (!ok) fail('not a valid recipe');
      const board = state.board.slice();
      for (const i of move.cells) board[i] = { k: 'empty' };
      return settle({
        ...state,
        board,
        holding: { b: move.r, cells: move.cells.slice() },
      });
    }
    case 'build': {
      if (!state.holding) fail('nothing to build');
      if (!state.holding.cells.includes(move.c))
        fail('build on one of the freed cells');
      const b = state.holding.b;
      const board = state.board.slice();
      board[move.c] = { k: 'building', b };
      const charges = { ...state.charges };
      const ability = BUILDINGS[b].ability;
      if (ability === 'swap' || ability === 'move' || ability === 'toss')
        charges[ability] += 1;
      return settle({ ...state, board, charges, holding: null });
    }
    case 'finish': {
      requireFree(state);
      if (currentPiece(state) !== null) fail('blocks remain');
      return { ...state, status: 'over' };
    }
    case 'stash': {
      requireFree(state);
      if (!canStash(state)) fail('build a Storehouse first');
      const cur = currentPiece(state);
      if (cur === null) {
        if (state.stash === null) fail('nothing to take out');
        return settle({ ...state, hand: state.stash, stash: null });
      }
      const after = consumeCurrent(state);
      return settle({ ...after, stash: cur, hand: state.stash ?? after.hand });
    }
    case 'toss': {
      requireFree(state);
      if (state.charges.toss < 1) fail('no tosses left');
      if (currentPiece(state) === null) fail('nothing to toss');
      return settle({
        ...consumeCurrent(state),
        charges: { ...state.charges, toss: state.charges.toss - 1 },
      });
    }
    case 'swap': {
      requireFree(state);
      if (state.charges.swap < 1) fail('no swaps left');
      if (move.a === move.b) fail('pick two different blocks');
      const ma = block(state, move.a);
      const mb = block(state, move.b);
      const board = state.board.slice();
      board[move.a] = { k: 'block', m: mb };
      board[move.b] = { k: 'block', m: ma };
      return settle({
        ...state,
        board,
        charges: { ...state.charges, swap: state.charges.swap - 1 },
      });
    }
    case 'move': {
      requireFree(state);
      if (state.charges.move < 1) fail('no moves left');
      const m = block(state, move.from);
      const to = state.board[move.to];
      if (!to || to.k !== 'empty') fail('move to an empty plot');
      const board = state.board.slice();
      board[move.from] = { k: 'empty' };
      board[move.to] = { k: 'block', m };
      return settle({
        ...state,
        board,
        charges: { ...state.charges, move: state.charges.move - 1 },
      });
    }
  }
}

/** Replay a full move list (used by the server to verify scores). */
export function replay(config: Config, moves: readonly Move[]): State {
  let s = newGame(config);
  for (const m of moves) s = apply(s, m);
  return s;
}
