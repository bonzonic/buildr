/**
 * buildr game rules. Pure functions only — no DOM, no network — so the client can
 * play and the server can replay a move list to verify a score.
 */
import {
  BUILDINGS,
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

export type Status = 'playing' | 'won' | 'over';

export interface State {
  config: Config;
  board: Cell[];
  pieceIndex: number;
  holding: Holding | null;
  status: Status;
}

export type Move =
  | { t: 'place'; c: number }
  | { t: 'combine'; r: BuildingId; cells: number[] }
  | { t: 'build'; c: number }
  | { t: 'finish' };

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
export const CORE_RECIPES: readonly BuildingId[] = ['workshop', 'hearth'];

/**
 * Today's recipes = the core set + two that rotate daily:
 * one more 3-block building and one 4-block building.
 */
export function pickRecipes(seed: number): BuildingId[] {
  const rand = mulberry32(mixSeed(seed, 9999));
  const pool = (n: number) =>
    shuffle(
      ALL_BUILDINGS.filter((b) => recipeSize(b) === n && !CORE_RECIPES.includes(b)),
      rand
    );
  return [...CORE_RECIPES, pool(3)[0]!, pool(4)[0]!];
}

export function dailyConfig(key: string): Config {
  const seed = hashString(`buildr:${key}`);
  return { mode: 'daily', seed, recipes: pickRecipes(seed), pieceLimit: DAILY_PIECES, target: null };
}

export function normalConfig(seed: number): Config {
  return { mode: 'normal', seed: seed >>> 0, recipes: pickRecipes(seed >>> 0), pieceLimit: null, target: NORMAL_TARGET };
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

export function currentPiece(state: State): Material | null {
  const { pieceLimit } = state.config;
  if (pieceLimit !== null && state.pieceIndex >= pieceLimit) return null;
  return pieceAt(state.config, state.pieceIndex);
}

export function piecesLeft(state: State): number | null {
  const { pieceLimit } = state.config;
  return pieceLimit === null ? null : Math.max(0, pieceLimit - state.pieceIndex);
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

export function findMatches(board: readonly Cell[], recipes: readonly BuildingId[]): Match[] {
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

export interface ScoreBreakdown {
  total: number;
  base: number;
  /** +1 for every pair of neighbouring buildings of different types. */
  variety: number;
}

export function scoreBoard(board: readonly Cell[]): ScoreBreakdown {
  let base = 0;
  let variety = 0;
  for (let i = 0; i < CELLS; i++) {
    const cell = board[i]!;
    if (cell.k !== 'building') continue;
    base += BUILDINGS[cell.b].points;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    // count each pair once: look right and down only
    const right = c + 1 < SIZE ? board[i + 1] : undefined;
    const down = r + 1 < SIZE ? board[i + SIZE] : undefined;
    for (const n of [right, down]) {
      if (n && n.k === 'building' && n.b !== cell.b) variety += 1;
    }
  }
  return { total: base + variety, base, variety };
}

// ---------------------------------------------------------------- state machine

export function newGame(config: Config): State {
  return {
    config,
    board: Array.from({ length: CELLS }, () => ({ k: 'empty' }) as Cell),
    pieceIndex: 0,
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
  const matches = findMatches(state.board, state.config.recipes);
  if (matches.length > 0) return state;
  const piece = currentPiece(state);
  if (piece === null) return { ...state, status: 'over' }; // out of blocks
  if (!state.board.some((c) => c.k === 'empty')) return { ...state, status: 'over' }; // stuck
  return state;
}

export function apply(state: State, move: Move): State {
  if (state.status !== 'playing') fail('game is over');
  switch (move.t) {
    case 'place': {
      if (state.holding) fail('place your building first');
      const piece = currentPiece(state);
      if (piece === null) fail('no blocks left');
      const cell = state.board[move.c];
      if (!cell || cell.k !== 'empty') fail('cell is not empty');
      const board = state.board.slice();
      board[move.c] = { k: 'block', m: piece };
      return settle({ ...state, board, pieceIndex: state.pieceIndex + 1 });
    }
    case 'combine': {
      if (state.holding) fail('already holding a building');
      const want = move.cells.slice().sort((a, b) => a - b).join(',');
      const ok = findMatches(state.board, state.config.recipes).some(
        (m) => m.r === move.r && m.cells.join(',') === want
      );
      if (!ok) fail('not a valid recipe');
      const board = state.board.slice();
      for (const i of move.cells) board[i] = { k: 'empty' };
      return settle({ ...state, board, holding: { b: move.r, cells: move.cells.slice() } });
    }
    case 'build': {
      if (!state.holding) fail('nothing to build');
      if (!state.holding.cells.includes(move.c)) fail('build on one of the freed cells');
      const board = state.board.slice();
      board[move.c] = { k: 'building', b: state.holding.b };
      return settle({ ...state, board, holding: null });
    }
    case 'finish': {
      if (state.holding) fail('place your building first');
      if (currentPiece(state) !== null) fail('blocks remain');
      return { ...state, status: 'over' };
    }
  }
}

/** Replay a full move list (used by the server to verify scores). */
export function replay(config: Config, moves: readonly Move[]): State {
  let s = newGame(config);
  for (const m of moves) s = apply(s, m);
  return s;
}
