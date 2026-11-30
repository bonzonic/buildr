import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ABILITY_INFO,
  BUILDINGS,
  MATERIAL_INFO,
  combosFor,
  patternCells,
  type BuildingId,
  type Material,
} from '../../shared/game/content';
import {
  apply,
  canPeek,
  canStash,
  CORE_RECIPES,
  countBuilding,
  currentPiece,
  dailyConfig,
  dateKey,
  findMatches,
  newGame,
  nextPiece,
  normalConfig,
  piecesLeft,
  scoreBoard,
  SIZE,
  type Config,
  type Match,
  type Move,
  type State,
} from '../../shared/game/engine';
import type { DailyInfo, SubmitResponse } from '../../shared/api';
import { BuildingArt, Chip, Pile } from './art';
import { Meadow } from './Meadow';
import { world } from './world';
import { sfx } from './sound';
import { fetchDaily, submitDaily, type WithSource } from './api';

// ------------------------------------------------------------------ helpers

type Screen = 'start' | 'play';
type Tool =
  | null
  | { kind: 'swap'; first: number | null }
  | { kind: 'move'; from: number | null };

interface Fx {
  id: number;
  text: string;
  x: number;
  y: number;
  big?: boolean;
}

interface Merging {
  cells: number[];
  cx: number;
  cy: number;
}

interface ScreenLabel {
  x: number;
  y: number;
  text: string;
  hot?: boolean;
}

const TILT = 34; // degrees the board leans back
const rc = (i: number) => ({ r: Math.floor(i / SIZE), c: i % SIZE });
const newSeed = () => (Math.random() * 2 ** 32) >>> 0;

function prettyDate(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** Smoothly count a number towards its target. */
function useTween(target: number, ms = 500) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const v = Math.round(a + (target - a) * (1 - Math.pow(1 - t, 3)));
      setValue(v);
      from.current = v;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

function useCellSize() {
  const [cell, setCell] = useState(80);
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isWide = w >= 760 && w / h > 1.05;
      // board + wooden bed is ~5.4 cells wide; tilted it needs ~5.55 cells of height
      const byW = (isWide ? w - 360 : w - 20) / 5.4;
      const byH = (isWide ? h - 215 : h - 270) / 5.75;
      setWide(isWide);
      setCell(Math.max(44, Math.min(118, Math.floor(Math.min(byW, byH)))));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);
  return { cell, wide };
}

// ------------------------------------------------------------------ small pieces

function RecipeToken({
  r,
  ready,
  today,
  open,
  onToggle,
}: {
  r: BuildingId;
  ready: boolean;
  today: readonly BuildingId[];
  open: boolean;
  onToggle: () => void;
}) {
  const b = BUILDINGS[r];
  const cells = patternCells(b.pattern);
  const rows = b.pattern.length;
  const cols = Math.max(...b.pattern.map((p) => p.length));
  const core = CORE_RECIPES.includes(r);
  const combos = combosFor(r).sort(
    (x, y) =>
      Number(today.includes(y.with)) - Number(today.includes(x.with)) ||
      y.bonus - x.bonus
  );
  return (
    <div className={`token-wrap ${open ? 'open' : ''}`}>
      <button
        className={`token ${ready ? 'ready' : ''}`}
        onClick={onToggle}
        title={b.name}
      >
        <span className="token-art">
          <BuildingArt b={r} />
        </span>
        <span
          className="token-pattern"
          style={{
            gridTemplateColumns: `repeat(${cols}, 11px)`,
            gridTemplateRows: `repeat(${rows}, 11px)`,
          }}
        >
          {cells.map(([row, col, m]) => (
            <span
              key={`${row}-${col}`}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
            >
              <Chip m={m} size={11} />
            </span>
          ))}
        </span>
        <span className="token-pts">+{b.points}</span>
        {b.ability && (
          <span
            className="token-ability"
            title={ABILITY_INFO[b.ability].name}
          />
        )}
      </button>
      {open && (
        <div className="token-pop">
          <div className="pop-title">
            {b.name} <span className="pts">+{b.points}</span>
            <span className={`badge ${core ? 'core' : 'today'}`}>
              {core ? 'Core' : 'Today'}
            </span>
          </div>
          <div className="pop-blurb">{b.blurb}</div>
          <div
            className="pop-pattern"
            style={{
              gridTemplateColumns: `repeat(${cols}, 22px)`,
              gridTemplateRows: `repeat(${rows}, 22px)`,
            }}
          >
            {cells.map(([row, col, m]) => (
              <span
                key={`${row}-${col}`}
                style={{ gridRow: row + 1, gridColumn: col + 1 }}
                title={MATERIAL_INFO[m].name}
              >
                <Chip m={m} size={22} />
              </span>
            ))}
          </div>
          {b.ability && (
            <div className="pop-ability">
              <span className="badge ability">
                {ABILITY_INFO[b.ability].name}
              </span>{' '}
              {ABILITY_INFO[b.ability].desc}
            </div>
          )}
          <div className="pop-combos">
            {r === 'lantern'
              ? '♥ +1 next to any building'
              : combos.map((c) => (
                  <span
                    key={c.with}
                    className={today.includes(c.with) ? 'live' : ''}
                  >
                    ♥ {BUILDINGS[c.with].name} +{c.bonus}
                  </span>
                ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MuteButton() {
  const [muted, setMuted] = useState(sfx.muted);
  return (
    <button
      className="icon-btn"
      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      onClick={() => {
        sfx.setMuted(!muted);
        setMuted(!muted);
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {muted ? (
          <path
            d="M16 9l5 6M21 9l-5 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </svg>
    </button>
  );
}

// ------------------------------------------------------------------ app

export function App() {
  const today = useMemo(() => dateKey(), []);
  const dailyCfg = useMemo(() => dailyConfig(today), [today]);

  const [screen, setScreen] = useState<Screen>('start');
  const [game, setGame] = useState<State>(() => newGame(dailyCfg));
  const [moves, setMoves] = useState<Move[]>([]);
  const [selected, setSelected] = useState<Match | null>(null);
  const [merging, setMerging] = useState<Merging | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState<number | null>(null);
  const [daily, setDaily] = useState<WithSource<DailyInfo> | null>(null);
  const [result, setResult] = useState<WithSource<SubmitResponse> | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [undoSnap, setUndoSnap] = useState<{
    game: State;
    moves: Move[];
  } | null>(null);
  const [undosUsed, setUndosUsed] = useState(0);
  const [dragging, setDragging] = useState<Material | null>(null);
  const [tool, setTool] = useState<Tool>(null);
  const [labels, setLabels] = useState<ScreenLabel[]>([]);
  const [openRecipe, setOpenRecipe] = useState<BuildingId | null>(null);

  const { cell, wide } = useCellSize();
  const boardRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const heldRef = useRef<HTMLDivElement>(null);
  const heldPos = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const fxId = useRef(0);
  const dragRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const suppressUntil = useRef(0);

  const piece = currentPiece(game);
  const next = canPeek(game) ? nextPiece(game) : null;
  const left = piecesLeft(game);
  const matches = useMemo(
    () => (game.holding ? [] : findMatches(game.board, game.config.recipes)),
    [game]
  );
  const litCells = useMemo(
    () => new Set(matches.flatMap((m) => m.cells)),
    [matches]
  );
  const readyRecipes = useMemo(
    () => new Set(matches.map((m) => m.r)),
    [matches]
  );
  const score = useMemo(() => scoreBoard(game.board), [game.board]);
  const shownScore = useTween(score.total);
  const isDaily = game.config.mode === 'daily';
  const target = game.config.target;
  const undosAllowed = 1 + countBuilding(game.board, 'belltower');
  const undosLeft = Math.max(0, undosAllowed - undosUsed);

  /** Where a plot is on screen (the board is tilted in 3D, so ask the browser). */
  const plotRect = useCallback(
    (i: number) =>
      boardRef.current
        ?.querySelector<HTMLElement>(`[data-i="${i}"]`)
        ?.getBoundingClientRect() ?? null,
    []
  );

  useEffect(() => {
    void fetchDaily(today).then(setDaily);
  }, [today]);

  // keep trees from growing over the board, the HUD and the shelf
  useEffect(() => {
    const update = () => {
      if (screen !== 'play') return world.setAvoid([]);
      const rects = [fieldRef, hudRef, trayRef]
        .map((r) => r.current?.getBoundingClientRect())
        .filter((r): r is DOMRect => !!r);
      world.setAvoid(rects);
    };
    const raf = requestAnimationFrame(update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
    };
  }, [screen, cell, wide]);

  // local dev only: lets tests set up a board (window.__buildr.setGame)
  useEffect(() => {
    if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
      (window as unknown as { __buildr: unknown }).__buildr = { setGame, game };
    }
  }, [game]);

  useEffect(() => {
    const onVis = () => sfx.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const prevLit = useRef(0);
  useEffect(() => {
    if (matches.length > prevLit.current) sfx.chime();
    prevLit.current = matches.length;
  }, [matches.length]);

  const ended = game.status !== 'playing';
  useEffect(() => {
    if (!ended) return;
    if (game.status === 'won') sfx.win();
    else sfx.over();
    if (game.config.mode === 'daily') {
      void submitDaily(today, moves, scoreBoard(game.board).total).then((r) => {
        setResult(r);
        setDaily(r);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);

  const start = useCallback((cfg: Config) => {
    setGame(newGame(cfg));
    setMoves([]);
    setSelected(null);
    setMerging(null);
    setResult(null);
    setFx([]);
    setUndoSnap(null);
    setUndosUsed(0);
    setTool(null);
    setScreen('play');
    if (cfg.mode === 'daily') setAttempts((a) => a + 1);
  }, []);

  const addFx = useCallback(
    (text: string, x: number, y: number, big = false) => {
      const id = ++fxId.current;
      setFx((f) => [...f, { id, text, x, y, big }]);
      window.setTimeout(() => setFx((f) => f.filter((e) => e.id !== id)), 1300);
    },
    []
  );

  /** Apply a move; remember the state before it for undo. */
  const doMove = useCallback(
    (m: Move, keepUndo = false) => {
      try {
        const nextState = apply(game, m);
        if (!keepUndo) setUndoSnap({ game, moves });
        setGame(nextState);
        setMoves((ms) => [...ms, m]);
        return nextState;
      } catch {
        sfx.invalid();
        return null;
      }
    },
    [game, moves]
  );

  const bump = (i: number) => {
    sfx.invalid();
    setShake(i);
    window.setTimeout(() => setShake(null), 350);
  };

  const cellCenter = useCallback(
    (i: number) => {
      const { r, c } = rc(i);
      return { x: c * cell + cell / 2, y: r * cell + cell / 2 };
    },
    [cell]
  );

  const onCell = useCallback(
    (i: number) => {
      if (game.status !== 'playing' || merging) return;
      const c = game.board[i]!;

      // 0. a special action is in progress
      if (tool?.kind === 'swap') {
        if (c.k !== 'block') return bump(i);
        if (tool.first === null) {
          sfx.select();
          return setTool({ kind: 'swap', first: i });
        }
        if (tool.first === i) return setTool({ kind: 'swap', first: null });
        if (doMove({ t: 'swap', a: tool.first, b: i })) sfx.swap();
        return setTool(null);
      }
      if (tool?.kind === 'move') {
        if (tool.from === null || c.k === 'block') {
          if (c.k !== 'block') return bump(i);
          sfx.select();
          return setTool({ kind: 'move', from: i });
        }
        if (c.k !== 'empty') return bump(i);
        const from = game.board[tool.from]!;
        if (doMove({ t: 'move', from: tool.from, to: i }) && from.k === 'block')
          sfx.place(from.m);
        return setTool(null);
      }

      // 1. carrying a building: drop it on a freed plot
      if (game.holding) {
        if (performance.now() < suppressUntil.current) return;
        if (!game.holding.cells.includes(i)) return bump(i);
        const before = scoreBoard(game.board);
        const built = game.holding.b;
        const nextState = doMove({ t: 'build', c: i }, true);
        if (nextState) {
          const after = scoreBoard(nextState.board);
          const rect = plotRect(i);
          const gainedCombo = after.combo - before.combo;
          sfx.build();
          const landed = plotRect(i);
          if (landed)
            world.burst(
              landed.left + landed.width / 2,
              landed.top + landed.height * 0.6,
              18
            );
          if (rect) {
            const x = rect.left + rect.width / 2;
            addFx(`+${after.total - before.total}`, x, rect.top);
            if (gainedCombo > 0) {
              window.setTimeout(() => sfx.combo(), 220);
              addFx(`Combo +${gainedCombo}!`, x, rect.top - 36, true);
            }
            const ability = BUILDINGS[built].ability;
            if (ability)
              window.setTimeout(
                () =>
                  addFx(
                    `${ABILITY_INFO[ability].name} unlocked`,
                    x,
                    rect.top - 70
                  ),
                300
              );
          }
        }
        return;
      }

      // 2. glowing blocks: first tap selects, second tap combines
      if (litCells.has(i)) {
        const containing = matches.filter((m) => m.cells.includes(i));
        const same = (m: Match) =>
          !!selected &&
          m.r === selected.r &&
          m.cells.join() === selected.cells.join();
        if (selected && selected.cells.includes(i) && containing.some(same)) {
          const pts = selected.cells.map(cellCenter);
          const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
          const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          setMerging({ cells: selected.cells, cx, cy });
          sfx.combine();
          {
            const rs = selected.cells
              .map(plotRect)
              .filter((r): r is DOMRect => !!r);
            if (rs.length)
              world.burst(
                rs.reduce((a, r) => a + r.left + r.width / 2, 0) / rs.length,
                rs.reduce((a, r) => a + r.top + r.height / 2, 0) / rs.length,
                10
              );
          }
          const chosen = selected;
          const rects = chosen.cells
            .map(plotRect)
            .filter((r): r is DOMRect => !!r);
          setUndoSnap({ game, moves });
          window.setTimeout(() => {
            setGame((g) => {
              try {
                return apply(g, {
                  t: 'combine',
                  r: chosen.r,
                  cells: chosen.cells,
                });
              } catch {
                return g;
              }
            });
            setMoves((ms) => [
              ...ms,
              { t: 'combine', r: chosen.r, cells: chosen.cells },
            ]);
            if (rects.length) {
              const x =
                rects.reduce((s, r) => s + r.left + r.width / 2, 0) /
                rects.length;
              const y =
                rects.reduce((s, r) => s + r.top + r.height / 2, 0) /
                rects.length;
              heldPos.current = { x, y, tx: x, ty: y };
            }
            setMerging(null);
            setSelected(null);
          }, 400);
          return;
        }
        const idx = selected ? containing.findIndex(same) : -1;
        setSelected(
          containing[(idx + 1) % containing.length] ?? containing[0]!
        );
        sfx.select();
        return;
      }

      // 3. empty plot: lay the block in hand
      if (c.k === 'empty') {
        if (!piece) return bump(i);
        if (doMove({ t: 'place', c: i })) sfx.place(piece);
        setSelected(null);
        return;
      }

      if (selected) setSelected(null);
      else bump(i);
    },
    [
      game,
      moves,
      merging,
      tool,
      litCells,
      matches,
      selected,
      piece,
      doMove,
      cellCenter,
      plotRect,
      addFx,
    ]
  );

  const onCellRef = useRef(onCell);
  useEffect(() => {
    onCellRef.current = onCell;
  }, [onCell]);

  const plotAt = (x: number, y: number): number | null => {
    const el = document
      .elementFromPoint(x, y)
      ?.closest('.plot') as HTMLElement | null;
    return el?.dataset.i ? Number(el.dataset.i) : null;
  };

  // ------------------------------------------------------------ special actions
  const canUndo =
    undosLeft > 0 && undoSnap !== null && game.status === 'playing' && !merging;
  const undo = useCallback(() => {
    if (!canUndo || !undoSnap) return;
    setGame(undoSnap.game);
    setMoves(undoSnap.moves);
    setUndoSnap(null);
    setUndosUsed((u) => u + 1);
    setSelected(null);
    setTool(null);
    sfx.undo();
  }, [canUndo, undoSnap]);

  const doStash = () => {
    if (doMove({ t: 'stash' })) sfx.stash();
  };
  const doToss = () => {
    if (doMove({ t: 'toss' })) sfx.toss();
  };

  // drag the block in hand onto a plot
  const startDrag = (e: ReactPointerEvent) => {
    if (!piece || game.holding || game.status !== 'playing' || merging || tool)
      return;
    e.preventDefault();
    dragStart.current = { x: e.clientX, y: e.clientY };
    setDragging(piece);
    const place = (x: number, y: number) => {
      if (dragRef.current)
        dragRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -75%)`;
    };
    const move = (ev: PointerEvent) => {
      place(ev.clientX, ev.clientY);
      setHover(plotAt(ev.clientX, ev.clientY));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setDragging(null);
      const i = plotAt(ev.clientX, ev.clientY);
      const moved =
        Math.hypot(
          ev.clientX - dragStart.current.x,
          ev.clientY - dragStart.current.y
        ) > 8;
      if (ev.type === 'pointerup' && moved && i !== null) onCellRef.current(i);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    requestAnimationFrame(() => place(e.clientX, e.clientY));
  };

  // a carried building can be dragged and released over a freed plot
  useEffect(() => {
    if (!game.holding) return;
    const down = (ev: PointerEvent) => {
      dragStart.current = { x: ev.clientX, y: ev.clientY };
    };
    const up = (ev: PointerEvent) => {
      if (
        Math.hypot(
          ev.clientX - dragStart.current.x,
          ev.clientY - dragStart.current.y
        ) <= 10
      )
        return;
      const i = plotAt(ev.clientX, ev.clientY);
      if (i === null) return;
      onCellRef.current(i);
      suppressUntil.current = performance.now() + 350;
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
    };
  }, [game.holding]);

  // the carried building follows the pointer smoothly
  useEffect(() => {
    if (!game.holding) return;
    const onMove = (e: PointerEvent) => {
      heldPos.current.tx = e.clientX;
      heldPos.current.ty = e.clientY;
    };
    window.addEventListener('pointermove', onMove);
    let raf = 0;
    const loop = () => {
      const p = heldPos.current;
      p.x += (p.tx - p.x) * 0.22;
      p.y += (p.ty - p.y) * 0.22;
      if (heldRef.current)
        heldRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -88%)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [game.holding]);

  // snap it onto the hovered freed plot
  useEffect(() => {
    if (!game.holding || hover === null || !game.holding.cells.includes(hover))
      return;
    const r = plotRect(hover);
    if (!r) return;
    heldPos.current.tx = r.left + r.width / 2;
    heldPos.current.ty = r.top + r.height * 0.72;
  }, [hover, game.holding, plotRect]);

  // floating labels: the selected recipe, or what each freed plot would score
  useLayoutEffect(() => {
    // measured on the next frame, after the tilted board has been laid out
    const compute = (): ScreenLabel[] => {
      if (screen !== 'play') return [];
      if (selected && !merging) {
        const rects = selected.cells
          .map(plotRect)
          .filter((r): r is DOMRect => !!r);
        if (!rects.length) return [];
        const x =
          rects.reduce((s, r) => s + r.left + r.width / 2, 0) / rects.length;
        const y = Math.min(...rects.map((r) => r.top));
        const b = BUILDINGS[selected.r];
        return [{ x, y, text: `${b.name} +${b.points} · tap again to build` }];
      }
      if (game.holding) {
        const before = scoreBoard(game.board).total;
        const out: ScreenLabel[] = [];
        for (const i of game.holding.cells) {
          const board = game.board.slice();
          board[i] = { k: 'building', b: game.holding.b };
          const gain = scoreBoard(board).total - before;
          const r = plotRect(i);
          if (r)
            out.push({
              x: r.left + r.width / 2,
              y: r.top + r.height / 2,
              text: `+${gain}`,
              hot: gain > BUILDINGS[game.holding.b].points,
            });
        }
        return out;
      }
      return [];
    };
    const raf = requestAnimationFrame(() => setLabels(compute()));
    return () => cancelAnimationFrame(raf);
  }, [selected, merging, game, screen, plotRect, cell]);

  // keyboard
  useEffect(() => {
    if (screen !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      const dirs: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const d = dirs[e.key];
      if (d) {
        e.preventDefault();
        setCursor((cur) => {
          const { r, c } = rc(cur ?? Math.floor((SIZE * SIZE) / 2));
          const ni =
            Math.min(SIZE - 1, Math.max(0, r + d[0])) * SIZE +
            Math.min(SIZE - 1, Math.max(0, c + d[1]));
          setHover(ni);
          return ni;
        });
      } else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) {
        e.preventDefault();
        onCell(cursor);
      } else if (e.key === 'Escape') {
        setSelected(null);
        setTool(null);
      } else if (e.key === 'z' || e.key === 'Z') undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, cursor, onCell, undo]);

  // ------------------------------------------------------------ hint
  let hint: string;
  if (tool?.kind === 'swap')
    hint =
      tool.first === null
        ? 'Swap: tap the first block.'
        : 'Swap: now tap the block to swap it with.';
  else if (tool?.kind === 'move')
    hint =
      tool.from === null
        ? 'Move: tap the block to move.'
        : 'Move: tap an empty plot to move it to.';
  else if (game.holding)
    hint = `Place your ${BUILDINGS[game.holding.b].name} on a glowing plot. Gold numbers mean a combo.`;
  else if (selected)
    hint = `${BUILDINGS[selected.r].name}: tap the glowing blocks again to build it.`;
  else if (matches.length > 0 && piece)
    hint = 'Blocks are glowing! Tap them to build, or keep laying blocks.';
  else if (matches.length > 0)
    hint = 'No blocks left. Build what you can, then tap Finish.';
  else if (piece)
    hint = `Tap a plot (or drag) to lay your ${MATERIAL_INFO[piece].name.toLowerCase()}.`;
  else if (game.stash) hint = 'Take your block out of the stash to use it.';
  else hint = '';

  // ------------------------------------------------------------ board
  const selectedSet = new Set(selected?.cells ?? []);
  const allowed = new Set(game.holding?.cells ?? []);
  const toolSource =
    tool?.kind === 'swap'
      ? tool.first
      : tool?.kind === 'move'
        ? tool.from
        : null;
  const linkedCells = new Set(score.links.flatMap((l) => [l.a, l.b]));

  const board = (
    <div
      className="board-scene"
      style={
        {
          ['--tilt' as string]: `${TILT}deg`,
          ['--cell' as string]: `${cell}px`,
        } as CSSProperties
      }
    >
      <div className="board-tilt">
        <div
          className="field"
          ref={fieldRef}
          style={{
            width: cell * SIZE + cell * 0.36,
            height: cell * SIZE + cell * 0.36,
          }}
        >
          <div
            className={`board ${game.holding ? 'holding' : ''} ${tool ? 'tooling' : ''}`}
            ref={boardRef}
            style={{ width: cell * SIZE, height: cell * SIZE }}
            onPointerLeave={() => setHover(null)}
          >
            {game.board.map((c, i) => {
              const { r, c: col } = rc(i);
              const isMerging = merging?.cells.includes(i);
              const center = cellCenter(i);
              const mergeStyle =
                isMerging && merging
                  ? ({
                      ['--dx' as string]: `${merging.cx - center.x}px`,
                      ['--dy' as string]: `${merging.cy - center.y}px`,
                    } as CSSProperties)
                  : undefined;
              const toolTarget =
                !!tool &&
                ((tool.kind === 'swap' && c.k === 'block') ||
                  (tool.kind === 'move' &&
                    (tool.from === null ? c.k === 'block' : c.k === 'empty')));
              return (
                <button
                  key={i}
                  data-i={i}
                  className={[
                    'plot',
                    (r + col) % 2 ? 'alt' : '',
                    litCells.has(i) ? 'lit' : '',
                    selectedSet.has(i) ? 'sel' : '',
                    allowed.has(i) ? 'allowed' : '',
                    hover === i ? 'hover' : '',
                    cursor === i ? 'kbd' : '',
                    shake === i ? 'shake' : '',
                    toolTarget ? 'target' : '',
                    toolSource === i ? 'source' : '',
                  ].join(' ')}
                  style={{
                    left: col * cell,
                    top: r * cell,
                    width: cell,
                    height: cell,
                  }}
                  onPointerEnter={() => setHover(i)}
                  onClick={() => onCell(i)}
                  aria-label={`Row ${r + 1}, column ${col + 1}: ${c.k === 'empty' ? 'empty' : c.k === 'block' ? MATERIAL_INFO[c.m].name : BUILDINGS[c.b].name}`}
                >
                  {c.k === 'block' && (
                    <div
                      className={`piece ${isMerging ? 'merging' : ''}`}
                      style={mergeStyle}
                    >
                      <div className="stand">
                        <div
                          className={`sprite drop ${litCells.has(i) ? 'glow' : ''}`}
                        >
                          <Pile m={c.m} seed={i * 7 + c.m.length} />
                        </div>
                      </div>
                    </div>
                  )}
                  {c.k === 'building' && (
                    <div className="piece">
                      <div className="stand tall">
                        <div
                          className={`sprite pop ${linkedCells.has(i) ? 'linked' : ''}`}
                        >
                          <BuildingArt b={c.b} />
                        </div>
                      </div>
                    </div>
                  )}
                  {c.k === 'empty' &&
                    hover === i &&
                    piece &&
                    !game.holding &&
                    !tool && (
                      <div className="piece">
                        <div className="stand">
                          <div className="sprite ghost">
                            <Pile m={piece} seed={i * 7 + piece.length} />
                          </div>
                        </div>
                      </div>
                    )}
                </button>
              );
            })}
            {score.links.map((l, n) => {
              const a = cellCenter(l.a);
              const b = cellCenter(l.b);
              const horizontal = a.y === b.y;
              return (
                <div
                  key={`${l.a}-${l.b}-${n}`}
                  className="link"
                  style={{
                    left: Math.min(a.x, b.x) - (horizontal ? 0 : 5),
                    top: Math.min(a.y, b.y) - (horizontal ? 5 : 0),
                    width: horizontal ? cell : 10,
                    height: horizontal ? 10 : cell,
                  }}
                >
                  <span className="link-pts">+{l.bonus}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // ------------------------------------------------------------ HUD (right of the board) + shelf
  const progress = target ? Math.min(1, score.total / target) : 0;
  const stashOn = canStash(game);

  const hud = (
    <div className="hud" ref={hudRef}>
      <div className="hud-card hud-score">
        <div className="hud-num" key={score.total}>
          {shownScore}
        </div>
        <div className="hud-label">points</div>
        {target ? (
          <div className="hud-bar" title={`${score.total} / ${target}`}>
            <div style={{ width: `${progress * 100}%` }} />
          </div>
        ) : null}
        <div className="hud-sub">
          {target
            ? `${score.total} / ${target}`
            : daily?.best != null
              ? `best ${daily.best}${daily.rank != null && daily.players > 0 ? ` · #${daily.rank}` : ''}`
              : 'today'}
        </div>
        {score.combo > 0 && (
          <div className="hud-combo">♥ {score.combo} combo</div>
        )}
      </div>

      <div className={`hud-card hud-hand ${game.holding ? 'holding' : ''}`}>
        {game.holding ? (
          <div className="hand-art bob">
            <BuildingArt b={game.holding.b} />
          </div>
        ) : piece ? (
          <div
            className={`hand-art current-block ${dragging ? 'lifted' : ''}`}
            key={`${game.pieceIndex}-${game.hand ?? ''}`}
            onPointerDown={startDrag}
            title="Tap a plot, or drag this onto one"
          >
            <Pile m={piece} seed={game.pieceIndex * 13} />
          </div>
        ) : game.status === 'playing' && !game.stash ? (
          <button
            className="btn primary tiny"
            onClick={() => doMove({ t: 'finish' })}
          >
            Finish
          </button>
        ) : (
          <div className="hand-art" />
        )}
        <div className="hud-sub">
          {game.holding
            ? BUILDINGS[game.holding.b].name
            : piece
              ? MATERIAL_INFO[piece].name
              : 'no blocks'}
        </div>
        {left !== null && (
          <div className="hud-count" title="blocks left">
            {left}
          </div>
        )}
        {next && (
          <div className="hud-next" title={`Next: ${MATERIAL_INFO[next].name}`}>
            <span>next</span>
            <Chip m={next} size={16} />
          </div>
        )}
      </div>

      <div className="hud-tools">
        <button
          className="hud-btn"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Z)"
        >
          <span className="ico">↶</span>
          <span className="n">{undosLeft}</span>
        </button>
        {stashOn && (
          <button
            className="hud-btn"
            onClick={doStash}
            disabled={!!game.holding || (!piece && !game.stash)}
            title={
              game.stash
                ? piece
                  ? 'Swap with stash'
                  : 'Take out of stash'
                : 'Stash this block'
            }
          >
            <span className="ico">
              {game.stash ? (
                <Chip m={game.stash} size={20} />
              ) : (
                <span className="empty-slot" />
              )}
            </span>
            <span className="lbl">stash</span>
          </button>
        )}
        {game.charges.swap > 0 && (
          <button
            className={`hud-btn ${tool?.kind === 'swap' ? 'on' : ''}`}
            onClick={() =>
              setTool(
                tool?.kind === 'swap' ? null : { kind: 'swap', first: null }
              )
            }
            disabled={!!game.holding}
            title="Swap two blocks"
          >
            <span className="ico">⇄</span>
            <span className="n">{game.charges.swap}</span>
          </button>
        )}
        {game.charges.move > 0 && (
          <button
            className={`hud-btn ${tool?.kind === 'move' ? 'on' : ''}`}
            onClick={() =>
              setTool(
                tool?.kind === 'move' ? null : { kind: 'move', from: null }
              )
            }
            disabled={!!game.holding}
            title="Move a block"
          >
            <span className="ico">✥</span>
            <span className="n">{game.charges.move}</span>
          </button>
        )}
        {game.charges.toss > 0 && (
          <button
            className="hud-btn"
            onClick={doToss}
            disabled={!!game.holding || !piece}
            title="Toss the block in your hand"
          >
            <span className="ico">✕</span>
            <span className="n">{game.charges.toss}</span>
          </button>
        )}
        {tool && (
          <button
            className="hud-btn cancel"
            onClick={() => setTool(null)}
            title="Cancel"
          >
            <span className="ico">⨯</span>
            <span className="lbl">cancel</span>
          </button>
        )}
      </div>
    </div>
  );

  const tray = (
    <div className="tray" ref={trayRef}>
      {game.config.recipes.map((r) => (
        <RecipeToken
          key={r}
          r={r}
          ready={readyRecipes.has(r)}
          today={game.config.recipes}
          open={openRecipe === r}
          onToggle={() => setOpenRecipe((o) => (o === r ? null : r))}
        />
      ))}
    </div>
  );

  // ------------------------------------------------------------ overlays
  const startScreen = (
    <div className="overlay start">
      <div className="card">
        <div className="hero">
          {(['farmhouse', 'windmill', 'barn'] as BuildingId[]).map((b, i) => (
            <div
              key={b}
              className="hero-bld"
              style={{ animationDelay: `${i * 120}ms` }}
            >
              <BuildingArt b={b} />
            </div>
          ))}
        </div>
        <h1 className="logo">buildr</h1>
        <p className="tagline">
          Raise a little countryside village, one block at a time.
        </p>
        <div className="howto">
          <div>
            <span className="howto-ico">
              <Pile m="straw" seed={3} />
            </span>
            Lay the material in your hand on the field. You only see one at a
            time.
          </div>
          <div>
            <span className="glow-dot" />
            Blocks glow when they match a building. Tap them, then tap again to
            build it.
          </div>
          <div>
            <span className="howto-ico">
              <BuildingArt b="barn" />
            </span>
            Put buildings side by side for combos, like a Farmhouse next to a
            Barn.
          </div>
          <div>
            <span className="pts-dot">⇄</span>
            Some buildings unlock special actions: swap, move, stash, toss,
            peek.
          </div>
        </div>
        <button className="btn primary big" onClick={() => start(dailyCfg)}>
          Daily village
          <span className="btn-sub">
            {prettyDate(today)} · same blocks for everyone · highest score wins
          </span>
        </button>
        <button
          className="btn big"
          onClick={() => start(normalConfig(newSeed()))}
        >
          Normal
          <span className="btn-sub">
            Keep building until your village reaches {normalConfig(0).target}{' '}
            points
          </span>
        </button>
        {daily?.best != null && (
          <div className="sub center">Your best today: {daily.best}</div>
        )}
      </div>
    </div>
  );

  let endCard = null;
  if (screen === 'play' && ended) {
    const won = game.status === 'won';
    endCard = (
      <div className="overlay end">
        <div className="card">
          <h2>
            {isDaily
              ? 'Village complete'
              : won
                ? 'Village finished!'
                : 'Out of room'}
          </h2>
          <div className="final">{score.total}</div>
          <div className="sub center">
            points{score.combo > 0 ? ` · ${score.combo} from combos` : ''}
          </div>
          {isDaily && result && (
            <>
              <div className="sub center">
                {result.improved
                  ? 'New best for today!'
                  : `Your best today: ${result.best}`}
                {result.rank != null && result.players > 0
                  ? ` · #${result.rank} of ${result.players}`
                  : ''}
              </div>
              {result.top.length > 0 && !result.local && (
                <ol className="leaders">
                  {result.top.slice(0, 5).map((row) => (
                    <li
                      key={row.name}
                      className={row.name === result.username ? 'me' : ''}
                    >
                      <span>u/{row.name}</span>
                      <b>{row.score}</b>
                    </li>
                  ))}
                </ol>
              )}
              {result.local && (
                <div className="sub center small">
                  Playing offline: scores are saved on this device only.
                </div>
              )}
            </>
          )}
          {!isDaily && !won && (
            <div className="sub center">
              The field filled up before you reached {target}.
            </div>
          )}
          <div className="row">
            <button
              className="btn primary"
              onClick={() =>
                start(isDaily ? dailyCfg : normalConfig(newSeed()))
              }
            >
              {isDaily ? 'Try again' : 'Play again'}
            </button>
            <button className="btn" onClick={() => setScreen('start')}>
              Menu
            </button>
          </div>
          {isDaily && (
            <div className="sub center small">
              Attempts today: {attempts}. Same blocks every try, so plan ahead!
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`app ${wide ? 'wide' : 'narrow'}`}>
      <Meadow />
      <header className="topbar">
        <button className="logo small" onClick={() => setScreen('start')}>
          buildr
        </button>
        <span className="mode-tag">
          {screen === 'play'
            ? isDaily
              ? `Daily · ${prettyDate(today)}`
              : 'Normal'
            : ''}
        </span>
        <div className="top-actions">
          {screen === 'play' && game.status === 'playing' && (
            <button
              className="btn tiny"
              onClick={() =>
                start(isDaily ? dailyCfg : normalConfig(newSeed()))
              }
            >
              Restart
            </button>
          )}
          <MuteButton />
        </div>
      </header>

      <main
        className="stage"
        onClick={(e) => {
          if (openRecipe && !(e.target as HTMLElement).closest('.token-wrap'))
            setOpenRecipe(null);
        }}
      >
        <div className="board-row">
          {board}
          {screen === 'play' && hud}
        </div>
        {hint && screen === 'play' && (
          <p className="hint" aria-live="polite">
            {hint}
          </p>
        )}
        {screen === 'play' && tray}
      </main>

      <div className="fx-layer" aria-hidden="true">
        {labels.map((l, n) => (
          <div
            key={n}
            className={`float-label ${game.holding ? 'gain' : ''} ${l.hot ? 'hot' : ''}`}
            style={{ left: l.x, top: l.y }}
          >
            {l.text}
          </div>
        ))}
        {fx.map((f) => (
          <div
            key={f.id}
            className={`floater ${f.big ? 'big' : ''}`}
            style={{ left: f.x, top: f.y }}
          >
            {f.text}
          </div>
        ))}
      </div>

      {game.holding && (
        <div
          className="held"
          ref={heldRef}
          style={{ width: cell * 1.25, height: cell * 1.25 }}
        >
          <BuildingArt b={game.holding.b} />
        </div>
      )}

      {dragging && (
        <div
          className="held dragged"
          ref={dragRef}
          style={{ width: cell, height: cell }}
        >
          <Pile m={dragging} seed={game.pieceIndex * 13} />
        </div>
      )}

      {screen === 'start' && startScreen}
      {endCard}
    </div>
  );
}
