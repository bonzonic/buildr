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
import { BUILDINGS, MATERIAL_INFO, patternCells, type BuildingId, type Material } from '../../shared/game/content';
import {
  apply,
  CORE_RECIPES,
  currentPiece,
  dailyConfig,
  dateKey,
  findMatches,
  newGame,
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
import { Block, BuildingArt } from './art';
import { sfx } from './sound';
import { fetchDaily, submitDaily, type WithSource } from './api';

// ------------------------------------------------------------------ helpers

type Screen = 'start' | 'play';

interface Floater {
  id: number;
  text: string;
  x: number;
  y: number;
}

interface Merging {
  r: BuildingId;
  cells: number[];
  cx: number; // centroid in board px
  cy: number;
}

const rc = (i: number) => ({ r: Math.floor(i / SIZE), c: i % SIZE });

function prettyDate(key: string) {
  const d = new Date(`${key}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** Smoothly count a number towards its target. */
function useTween(target: number, ms = 450) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(a + (target - a) * eased);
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
  const [cell, setCell] = useState(64);
  const [wide, setWide] = useState(true);
  useLayoutEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isWide = w >= 760 && w / h > 1.05;
      // subtract side panel / page padding (16px*2) and the grass frame (14px*2)
      const availW = isWide ? w - 380 : w - 60;
      const availH = isWide ? h - 150 : h - 320;
      setWide(isWide);
      setCell(Math.max(40, Math.min(110, Math.floor(Math.min(availW, availH) / SIZE))));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);
  return { cell, wide };
}

// ------------------------------------------------------------------ small pieces

function RecipeCard({ r, ready }: { r: BuildingId; ready: boolean }) {
  const core = CORE_RECIPES.includes(r);
  const b = BUILDINGS[r];
  const cells = patternCells(b.pattern);
  const rows = b.pattern.length;
  const cols = Math.max(...b.pattern.map((p) => p.length));
  return (
    <div className={`recipe ${ready ? 'ready' : ''}`}>
      <div className="recipe-art">
        <BuildingArt b={r} />
      </div>
      <div className="recipe-body">
        <div className="recipe-name">
          {b.name} <span className="pts">+{b.points}</span>
        </div>
        <div className={`badge ${core ? 'core' : 'today'}`}>{core ? 'Core' : 'Today'}</div>
        <div className="recipe-pattern" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, width: cols * 22, height: rows * 22 }}>
          {cells.map(([row, col, m]) => (
            <div key={`${row}-${col}`} style={{ gridRow: row + 1, gridColumn: col + 1 }} title={MATERIAL_INFO[m].name}>
              <Block m={m} className="mini" />
            </div>
          ))}
        </div>
      </div>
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
          <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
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
  const [cursor, setCursor] = useState<number | null>(null); // keyboard focus cell
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [shake, setShake] = useState<number | null>(null);
  const [daily, setDaily] = useState<WithSource<DailyInfo> | null>(null);
  const [result, setResult] = useState<WithSource<SubmitResponse> | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [undoSnap, setUndoSnap] = useState<{ game: State; moves: Move[] } | null>(null);
  const [undosLeft, setUndosLeft] = useState(1);
  const [dragging, setDragging] = useState<Material | null>(null);

  const { cell, wide } = useCellSize();
  const boardRef = useRef<HTMLDivElement>(null);
  const heldRef = useRef<HTMLDivElement>(null);
  const heldPos = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const floaterId = useRef(0);
  const dragRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const suppressUntil = useRef(0);

  const piece = currentPiece(game);
  const left = piecesLeft(game);
  const matches = useMemo(() => (game.holding ? [] : findMatches(game.board, game.config.recipes)), [game]);
  const litCells = useMemo(() => new Set(matches.flatMap((m) => m.cells)), [matches]);
  const readyRecipes = useMemo(() => new Set(matches.map((m) => m.r)), [matches]);
  const score = scoreBoard(game.board);
  const shownScore = useTween(score.total);
  const isDaily = game.config.mode === 'daily';
  const target = game.config.target;

  // load today's leaderboard info
  useEffect(() => {
    void fetchDaily(today).then(setDaily);
  }, [today]);

  // mute audio while hidden
  useEffect(() => {
    const onVis = () => sfx.setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // chime when new recipes light up
  const prevLit = useRef(0);
  useEffect(() => {
    if (matches.length > prevLit.current) sfx.chime();
    prevLit.current = matches.length;
  }, [matches.length]);

  // game end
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

  const start = useCallback(
    (cfg: Config) => {
      setGame(newGame(cfg));
      setMoves([]);
      setSelected(null);
      setMerging(null);
      setResult(null);
      setFloaters([]);
      setUndoSnap(null);
      setUndosLeft(1);
      setScreen('play');
      if (cfg.mode === 'daily') setAttempts((a) => a + 1);
    },
    []
  );

  const cellCenter = useCallback(
    (i: number) => {
      const { r, c } = rc(i);
      return { x: c * cell + cell / 2, y: r * cell + cell / 2 };
    },
    [cell]
  );

  const addFloater = useCallback((text: string, x: number, y: number) => {
    const id = ++floaterId.current;
    setFloaters((f) => [...f, { id, text, x, y }]);
    window.setTimeout(() => setFloaters((f) => f.filter((x2) => x2.id !== id)), 1100);
  }, []);

  const doMove = useCallback(
    (m: Move) => {
      try {
        const next = apply(game, m);
        setGame(next);
        setMoves((ms) => [...ms, m]);
        return next;
      } catch {
        sfx.invalid();
        return null;
      }
    },
    [game]
  );

  const bump = (i: number) => {
    sfx.invalid();
    setShake(i);
    window.setTimeout(() => setShake(null), 350);
  };

  const onCell = useCallback(
    (i: number) => {
      if (game.status !== 'playing' || merging) return;
      const c = game.board[i]!;

      // 1. holding a building: drop it on a freed plot
      if (game.holding) {
        if (performance.now() < suppressUntil.current) return;
        if (game.holding.cells.includes(i)) {

          const before = scoreBoard(game.board).total;
          const next = doMove({ t: 'build', c: i });
          if (next) {
            sfx.build();
            const gained = scoreBoard(next.board).total - before;
            const p = cellCenter(i);
            addFloater(`+${gained}`, p.x, p.y - cell * 0.4);
          }
        } else bump(i);
        return;
      }

      // 2. glowing blocks: first tap selects, second tap combines
      if (litCells.has(i)) {
        const containing = matches.filter((m) => m.cells.includes(i));
        if (selected && selected.cells.includes(i) && containing.some((m) => m.r === selected.r && m.cells.join() === selected.cells.join())) {
          // combine!
          const pts = selected.cells.map(cellCenter);
          const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
          const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
          setMerging({ r: selected.r, cells: selected.cells, cx, cy });
          sfx.combine();
          const chosen = selected;
          setUndoSnap({ game, moves });
          window.setTimeout(() => {
            setGame((g) => {
              try {
                return apply(g, { t: 'combine', r: chosen.r, cells: chosen.cells });
              } catch {
                return g;
              }
            });
            setMoves((ms) => [...ms, { t: 'combine', r: chosen.r, cells: chosen.cells }]);
            const rect = boardRef.current?.getBoundingClientRect();
            if (rect) {
              const x = rect.left + cx;
              const y = rect.top + cy;
              heldPos.current = { x, y, tx: x, ty: y };
            }
            setMerging(null);
            setSelected(null);
          }, 380);
          return;
        }
        // select (cycle through overlapping recipes on repeated taps)
        const idx = selected ? containing.findIndex((m) => m.r === selected.r && m.cells.join() === selected.cells.join()) : -1;
        const pick = containing[(idx + 1) % containing.length] ?? containing[0]!;
        setSelected(pick);
        sfx.select();
        return;
      }

      // 3. empty plot: lay the current block
      if (c.k === 'empty') {
        if (!piece) return bump(i);
        const snap = { game, moves };
        const next = doMove({ t: 'place', c: i });
        if (next) setUndoSnap(snap);
        if (next) sfx.place(piece);
        setSelected(null);
        return;
      }

      // 4. anything else
      if (selected) setSelected(null);
      else bump(i);
    },
    [game, moves, merging, litCells, matches, selected, piece, doMove, cellCenter, addFloater, cell]
  );

  const onCellRef = useRef(onCell);
  useEffect(() => {
    onCellRef.current = onCell;
  }, [onCell]);

  const plotAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest('.plot') as HTMLElement | null;
    return el?.dataset.i ? Number(el.dataset.i) : null;
  };

  const canUndo = undosLeft > 0 && undoSnap !== null && game.status === 'playing' && !merging;
  const undo = useCallback(() => {
    if (!canUndo || !undoSnap) return;
    setGame(undoSnap.game);
    setMoves(undoSnap.moves);
    setUndoSnap(null);
    setUndosLeft((u) => u - 1);
    setSelected(null);
    sfx.undo();
  }, [canUndo, undoSnap]);

  // drag the current block from the side panel onto a plot
  const startDrag = (e: ReactPointerEvent) => {
    if (!piece || game.holding || game.status !== 'playing' || merging) return;
    e.preventDefault();
    dragStart.current = { x: e.clientX, y: e.clientY };
    setDragging(piece);
    const place = (x: number, y: number) => {
      if (dragRef.current) dragRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -60%)`;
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
      const moved = Math.hypot(ev.clientX - dragStart.current.x, ev.clientY - dragStart.current.y) > 8;
      if (ev.type === 'pointerup' && moved && i !== null) onCellRef.current(i);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    requestAnimationFrame(() => place(e.clientX, e.clientY));
  };

  // release a carried building over a freed plot (drag-and-drop for buildings)
  useEffect(() => {
    if (!game.holding) return;
    const down = (ev: PointerEvent) => {
      dragStart.current = { x: ev.clientX, y: ev.clientY };
    };
    const up = (ev: PointerEvent) => {
      const moved = Math.hypot(ev.clientX - dragStart.current.x, ev.clientY - dragStart.current.y) > 10;
      if (!moved) return; // a plain tap is handled by the plot's click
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

  // held building follows the pointer (smoothly), snapping onto valid plots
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
      p.x += (p.tx - p.x) * 0.25;
      p.y += (p.ty - p.y) * 0.25;
      if (heldRef.current) heldRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -70%)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [game.holding]);

  // snap held building to the hovered valid plot
  useEffect(() => {
    if (!game.holding || hover === null || !game.holding.cells.includes(hover)) return;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const p = cellCenter(hover);
    heldPos.current.tx = rect.left + p.x;
    heldPos.current.ty = rect.top + p.y + cell * 0.12;
  }, [hover, game.holding, cellCenter, cell]);

  // keyboard: arrows move, Enter/Space act, Escape deselects
  useEffect(() => {
    if (screen !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      const d = moves[e.key];
      if (d) {
        e.preventDefault();
        setCursor((cur) => {
          const base = cur ?? Math.floor((SIZE * SIZE) / 2);
          const { r, c } = rc(base);
          const nr = Math.min(SIZE - 1, Math.max(0, r + d[0]));
          const nc = Math.min(SIZE - 1, Math.max(0, c + d[1]));
          const ni = nr * SIZE + nc;
          setHover(ni);
          return ni;
        });
      } else if ((e.key === 'Enter' || e.key === ' ') && cursor !== null) {
        e.preventDefault();
        onCell(cursor);
      } else if (e.key === 'Escape') setSelected(null);
      else if (e.key === 'z' || e.key === 'Z') undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, cursor, onCell, undo]);

  // ------------------------------------------------------------ hint text
  let hint: string;
  if (game.holding) hint = `Place your ${BUILDINGS[game.holding.b].name} on one of the glowing plots.`;
  else if (selected) hint = `${BUILDINGS[selected.r].name} (+${BUILDINGS[selected.r].points}). Tap the glowing blocks again to build it.`;
  else if (matches.length > 0 && piece) hint = 'Blocks are glowing! Tap them to combine, or keep laying blocks.';
  else if (matches.length > 0) hint = 'No blocks left. Combine what you can, then tap Finish.';
  else if (piece) hint = `Tap an empty plot (or drag your block) to lay your ${MATERIAL_INFO[piece].name.toLowerCase()}.`;
  else hint = '';

  // ------------------------------------------------------------ render board
  const boardPx = cell * SIZE;
  const selectedSet = new Set(selected?.cells ?? []);
  const allowed = new Set(game.holding?.cells ?? []);

  const board = (
    <div
      className={`board ${game.holding ? 'holding' : ''}`}
      ref={boardRef}
      style={{ width: boardPx, height: boardPx, ['--cell' as string]: `${cell}px` } as CSSProperties}
      onPointerLeave={() => setHover(null)}
    >
      {game.board.map((c, i) => {
        const { r, c: col } = rc(i);
        const lit = litCells.has(i);
        const sel = selectedSet.has(i);
        const isAllowed = allowed.has(i);
        const isMerging = merging?.cells.includes(i);
        const center = cellCenter(i);
        const mergeStyle = isMerging && merging ? ({ ['--dx' as string]: `${merging.cx - center.x}px`, ['--dy' as string]: `${merging.cy - center.y}px` } as CSSProperties) : undefined;
        return (
          <button
            key={i}
            className={[
              'plot',
              (r + col) % 2 ? 'alt' : '',
              lit ? 'lit' : '',
              sel ? 'sel' : '',
              isAllowed ? 'allowed' : '',
              hover === i ? 'hover' : '',
              cursor === i ? 'kbd' : '',
              shake === i ? 'shake' : '',
            ].join(' ')}
            style={{ left: col * cell, top: r * cell, width: cell, height: cell, zIndex: 1 + r * 2 } as CSSProperties}
            data-i={i}
            onPointerEnter={() => setHover(i)}
            onClick={() => onCell(i)}
            aria-label={`Row ${r + 1}, column ${col + 1}: ${c.k === 'empty' ? 'empty' : c.k === 'block' ? MATERIAL_INFO[c.m].name : BUILDINGS[c.b].name}`}
          >
            {c.k === 'block' && (
              <div key={`b${i}`} className={`piece ${isMerging ? 'merging' : ''}`} style={mergeStyle}>
                <Block m={c.m} className={lit ? 'glow' : ''} />
              </div>
            )}
            {c.k === 'building' && (
              <div key={`h${i}`} className="bld">
                <BuildingArt b={c.b} />
              </div>
            )}
            {c.k === 'empty' && hover === i && piece && !game.holding && (
              <div className="piece ghost">
                <Block m={piece} />
              </div>
            )}
          </button>
        );
      })}
      {selected && !merging && (
        <div
          className={`sel-label ${Math.min(...selected.cells.map((i) => rc(i).r)) === 0 ? 'below' : ''}`}
          style={{
            left: selected.cells.map((i) => cellCenter(i).x).reduce((a, b) => a + b, 0) / selected.cells.length,
            top:
              Math.min(...selected.cells.map((i) => rc(i).r)) === 0
                ? (Math.max(...selected.cells.map((i) => rc(i).r)) + 1) * cell
                : Math.min(...selected.cells.map((i) => rc(i).r)) * cell,
          }}
        >
          {BUILDINGS[selected.r].name} <b>+{BUILDINGS[selected.r].points}</b> · tap again
        </div>
      )}
      {floaters.map((f) => (
        <div key={f.id} className="floater" style={{ left: f.x, top: f.y }}>
          {f.text}
        </div>
      ))}
    </div>
  );

  // ------------------------------------------------------------ side panel
  const progress = target ? Math.min(1, score.total / target) : 0;
  const side = (
    <aside className="side">
      <div className="panel score-panel">
        <div className="label">Points</div>
        <div className="score" key={score.total}>
          {shownScore}
        </div>
        {target ? (
          <>
            <div className="bar">
              <div className="bar-fill" style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="sub">
              {score.total} / {target} to clear
            </div>
          </>
        ) : (
          <div className="sub">
            {daily?.best != null ? `Today's best: ${daily.best}` : 'Highest score wins today'}
            {daily?.rank != null && daily.players > 0 ? ` · #${daily.rank} of ${daily.players}` : ''}
          </div>
        )}
        {score.variety > 0 && <div className="sub small">incl. +{score.variety} neighbour bonus</div>}
      </div>

      <div className="panel current-panel">
        {game.holding ? (
          <>
            <div className="label">Place your building</div>
            <div className="current-art bob">
              <BuildingArt b={game.holding.b} />
            </div>
            <div className="current-name">{BUILDINGS[game.holding.b].name}</div>
          </>
        ) : piece ? (
          <>
            <div className="label">Your block</div>
            <div
              className={`current-block ${dragging ? 'lifted' : ''}`}
              key={game.pieceIndex}
              onPointerDown={startDrag}
              title="Tap a plot, or drag this block onto one"
            >
              <Block m={piece} />
            </div>
            <div className="current-name">{MATERIAL_INFO[piece].name}</div>
          </>
        ) : (
          <>
            <div className="label">No blocks left</div>
            {game.status === 'playing' && (
              <button className="btn primary" onClick={() => doMove({ t: 'finish' })}>
                Finish
              </button>
            )}
          </>
        )}
        {left !== null && <div className="sub">{left} blocks left</div>}
        {game.status === 'playing' && (
          <button className="btn tiny undo-btn" onClick={undo} disabled={!canUndo} title="Undo your last move (Z)">
            Undo {undosLeft > 0 ? '(1 left)' : '(used)'}
          </button>
        )}
      </div>

      <div className="panel recipes-panel">
        <div className="label">Today's buildings</div>
        <div className="recipes">
          {game.config.recipes.map((r) => (
            <RecipeCard key={r} r={r} ready={readyRecipes.has(r)} />
          ))}
        </div>
      </div>
    </aside>
  );

  // ------------------------------------------------------------ overlays
  const startScreen = (
    <div className="overlay start">
      <div className="card">
        <div className="hero">
          {(['hearth', 'windmill', 'conservatory'] as BuildingId[]).map((b, i) => (
            <div key={b} className="hero-bld" style={{ animationDelay: `${i * 120}ms` }}>
              <BuildingArt b={b} />
            </div>
          ))}
        </div>
        <h1 className="logo">buildr</h1>
        <p className="tagline">Lay blocks. Spot the patterns. Raise a village.</p>
        <div className="howto">
          <div>
            <Block m="brick" className="mini" /> Tap a plot to lay the block you're given. You only see one at a time.
          </div>
          <div>
            <span className="glow-dot" /> Blocks glow when they match a building. Tap them, then tap again to build.
          </div>
          <div>
            <span className="pts-dot">+</span> Place the building on a glowing plot. Different neighbours earn bonus points.
          </div>
        </div>
        <button className="btn primary big" onClick={() => start(dailyCfg)}>
          Daily village
          <span className="btn-sub">{prettyDate(today)} · same blocks for everyone · highest score wins</span>
        </button>
        <button className="btn big" onClick={() => start(normalConfig((Math.random() * 2 ** 32) >>> 0))}>
          Normal
          <span className="btn-sub">Keep building until you reach {normalConfig(0).target} points</span>
        </button>
        {daily?.best != null && <div className="sub center">Your best today: {daily.best}</div>}
      </div>
    </div>
  );

  let endCard = null;
  if (screen === 'play' && ended) {
    const won = game.status === 'won';
    endCard = (
      <div className="overlay end">
        <div className="card">
          <h2>{isDaily ? 'Village complete' : won ? 'Village cleared!' : 'Out of room'}</h2>
          <div className="final">{score.total}</div>
          <div className="sub center">points</div>
          {isDaily && result && (
            <>
              <div className="sub center">
                {result.improved ? 'New best for today!' : `Your best today: ${result.best}`}
                {result.rank != null && result.players > 0 ? ` · #${result.rank} of ${result.players}` : ''}
              </div>
              {result.top.length > 0 && !result.local && (
                <ol className="leaders">
                  {result.top.slice(0, 5).map((row) => (
                    <li key={row.name} className={row.name === result.username ? 'me' : ''}>
                      <span>u/{row.name}</span>
                      <b>{row.score}</b>
                    </li>
                  ))}
                </ol>
              )}
              {result.local && <div className="sub center small">Playing offline: scores are saved on this device only.</div>}
            </>
          )}
          {!isDaily && !won && <div className="sub center">The plot filled up before you reached {target}.</div>}
          <div className="row">
            <button className="btn primary" onClick={() => start(isDaily ? dailyCfg : normalConfig((Math.random() * 2 ** 32) >>> 0))}>
              {isDaily ? 'Try again' : 'Play again'}
            </button>
            <button className="btn" onClick={() => setScreen('start')}>
              Menu
            </button>
          </div>
          {isDaily && <div className="sub center small">Attempts today: {attempts}. Same blocks every try, so plan ahead!</div>}
        </div>
      </div>
    );
  }

  return (
    <div className={`app ${wide ? 'wide' : 'narrow'}`}>
      <header className="topbar">
        <button className="logo small" onClick={() => setScreen('start')}>
          buildr
        </button>
        <span className="mode-tag">{screen === 'play' ? (isDaily ? `Daily · ${prettyDate(today)}` : 'Normal') : ''}</span>
        <div className="top-actions">
          {screen === 'play' && game.status === 'playing' && (
            <button className="btn tiny" onClick={() => start(isDaily ? dailyCfg : normalConfig((Math.random() * 2 ** 32) >>> 0))}>
              Restart
            </button>
          )}
          <MuteButton />
        </div>
      </header>

      <main className="stage">
        <div className="board-col">
          <div className="plot-frame">{board}</div>
          <p className="hint" aria-live="polite">
            {hint}
          </p>
        </div>
        {side}
      </main>

      {game.holding && (
        <div className="held" ref={heldRef} style={{ width: cell * 1.1, height: cell * 1.375 }}>
          <BuildingArt b={game.holding.b} />
        </div>
      )}

      {dragging && (
        <div className="held dragged" ref={dragRef} style={{ width: cell * 0.95, height: cell * 0.95 }}>
          <Block m={dragging} />
        </div>
      )}

      {screen === 'start' && startScreen}
      {endCard}
    </div>
  );
}

export type { Material };
