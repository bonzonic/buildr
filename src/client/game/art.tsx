/* eslint-disable react-refresh/only-export-components */
/**
 * Hand-drawn SVG art. Blocks are organic piles of material (a hay bale, a log
 * pile, a stack of bricks…), each a little different. Buildings are drawn
 * standing up in a 3/4 view so they read well on the tilted board.
 */
import { useId, type ReactElement } from 'react';
import type { BuildingId, Material } from '../../shared/game/content';

// ------------------------------------------------------------------ flat chips (recipes, small UI)

export const MATERIAL_COLOR: Record<
  Material,
  { top: string; side: string; light: string }
> = {
  brick: { top: '#c65a3c', side: '#7a2e1f', light: '#e07d5c' },
  stone: { top: '#9aa0a7', side: '#4b5056', light: '#c3c8cd' },
  timber: { top: '#a8743f', side: '#5a3519', light: '#c99259' },
  glass: { top: '#7fcbdc', side: '#3f7f8f', light: '#c8eef6' },
  straw: { top: '#e0b04a', side: '#94681c', light: '#f6d88a' },
};

function ChipTexture({ m }: { m: Material }) {
  const c = MATERIAL_COLOR[m];
  switch (m) {
    case 'brick':
      return (
        <>
          <rect width="100" height="100" fill="#e3d4bd" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((i) => (
              <rect
                key={`${r}${i}`}
                x={(r % 2 ? -17 : 0) + i * 34 + 2}
                y={r * 25 + 2}
                width="30"
                height="21"
                rx="3"
                fill={i % 2 ? c.top : '#b64e33'}
              />
            ))
          )}
        </>
      );
    case 'stone':
      return (
        <>
          <rect width="100" height="100" fill="#5d6268" />
          <ellipse cx="28" cy="28" rx="24" ry="20" fill={c.top} />
          <ellipse cx="74" cy="34" rx="22" ry="24" fill="#8c9299" />
          <ellipse cx="40" cy="76" rx="30" ry="20" fill="#a3a9b0" />
          <ellipse cx="84" cy="82" rx="14" ry="14" fill="#8c9299" />
        </>
      );
    case 'timber':
      return (
        <>
          <rect width="100" height="100" fill="#5e3a1c" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={i * 25 + 2}
              y="2"
              width="21"
              height="96"
              rx="3"
              fill={i % 2 ? c.top : '#9a6935'}
            />
          ))}
        </>
      );
    case 'glass':
      return (
        <>
          <rect width="100" height="100" fill="#d9cfb4" />
          <rect x="8" y="8" width="84" height="84" rx="6" fill={c.top} />
          <path
            d="M20 60 L60 20 M30 78 L78 30"
            stroke="#fff"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.7"
          />
        </>
      );
    case 'straw':
      return (
        <>
          <rect width="100" height="100" fill={c.top} />
          {Array.from({ length: 12 }, (_, i) => (
            <line
              key={i}
              x1={i * 10 - 10}
              y1="0"
              x2={i * 10 + 10}
              y2="100"
              stroke={i % 2 ? '#b8852a' : '#f3d27a'}
              strokeWidth="4"
            />
          ))}
          <rect x="0" y="42" width="100" height="14" fill="#8a5a22" />
        </>
      );
  }
}

/** Small flat swatch of a material, used in recipe diagrams and the how-to. */
export function Chip({ m, size = 20 }: { m: Material; size?: number }) {
  return (
    <span
      className="chip"
      style={{
        width: size,
        height: size,
        ['--side' as string]: MATERIAL_COLOR[m].side,
      }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <ChipTexture m={m} />
      </svg>
    </span>
  );
}

// ------------------------------------------------------------------ material piles (on the board)

function BrickPile() {
  const rows = [
    { y: 70, xs: [14, 44], w: 28 },
    { y: 52, xs: [26, 56], w: 28 },
    { y: 34, xs: [38], w: 28 },
  ];
  const fills = ['#c65a3c', '#b64e33', '#d06a49', '#bd5537', '#c96140'];
  let k = 0;
  return (
    <>
      {rows.map((row) =>
        row.xs.map((x) => {
          const f = fills[k++ % fills.length];
          return (
            <g key={`${x}-${row.y}`}>
              <rect
                x={x}
                y={row.y}
                width={row.w}
                height="18"
                rx="2.5"
                fill={f}
              />
              <rect
                x={x}
                y={row.y}
                width={row.w}
                height="5"
                rx="2"
                fill="#fff"
                opacity="0.22"
              />
              <rect
                x={x}
                y={row.y + 13}
                width={row.w}
                height="5"
                rx="2"
                fill="#000"
                opacity="0.2"
              />
              <rect
                x={x + row.w - 4}
                y={row.y + 2}
                width="4"
                height="15"
                fill="#000"
                opacity="0.18"
              />
            </g>
          );
        })
      )}
    </>
  );
}

function StonePile() {
  return (
    <>
      <path d="M8 86 Q6 60 30 56 Q52 52 56 72 Q60 88 40 90 Z" fill="#8e949b" />
      <path
        d="M44 88 Q40 62 64 58 Q90 56 92 78 Q93 92 70 92 Z"
        fill="#9aa0a7"
      />
      <path
        d="M26 62 Q24 36 48 34 Q70 33 70 54 Q70 68 50 68 Q32 68 26 62 Z"
        fill="#a9afb5"
      />
      <path
        d="M32 44 Q40 38 52 39"
        stroke="#fff"
        strokeOpacity="0.45"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M14 70 Q20 62 30 62"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M58 66 Q66 62 78 64"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="62" cy="40" rx="7" ry="3.5" fill="#6f9a4a" opacity="0.8" />
      <path d="M40 74 l6 5 M76 80 l-5 4" stroke="#5d6268" strokeWidth="2" />
    </>
  );
}

function Log({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <rect x={cx} y={cy - r} width={r * 1.6} height={r * 2} fill="#6b4220" />
      <ellipse cx={cx + r * 1.6} cy={cy} rx={r * 0.35} ry={r} fill="#5a3519" />
      <circle cx={cx} cy={cy} r={r} fill="#d9a466" />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.66}
        fill="none"
        stroke="#a8743f"
        strokeWidth="2"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.33}
        fill="none"
        stroke="#a8743f"
        strokeWidth="2"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#6b4220"
        strokeWidth="3"
      />
    </g>
  );
}

function TimberPile() {
  return (
    <>
      <Log cx={24} cy={76} r={14} />
      <Log cx={52} cy={76} r={14} />
      <Log cx={38} cy={52} r={14} />
    </>
  );
}

function GlassPile() {
  return (
    <>
      <rect x="16" y="82" width="68" height="9" rx="3" fill="#8a5a2b" />
      <polygon
        points="24,84 36,26 60,26 48,84"
        fill="#7fcbdc"
        opacity="0.85"
        stroke="#d6f3f8"
        strokeWidth="2"
      />
      <polygon
        points="40,84 54,34 78,34 64,84"
        fill="#5fb6ca"
        opacity="0.85"
        stroke="#d6f3f8"
        strokeWidth="2"
      />
      <path
        d="M40 40 l-8 30 M62 44 l-8 30"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.75"
      />
      <circle cx="58" cy="30" r="3" fill="#fff" className="twinkle" />
    </>
  );
}

function StrawPile() {
  return (
    <>
      <rect x="44" y="40" width="34" height="52" fill="#c99332" />
      <ellipse cx="78" cy="66" rx="8" ry="26" fill="#a8761f" />
      <circle cx="44" cy="66" r="27" fill="#e2b24c" />
      <path
        d="M44 66 m-4 0 a4 4 0 1 1 8 0 a8 8 0 1 1 -16 0 a12 12 0 1 1 24 0 a16 16 0 1 1 -32 0 a20 20 0 1 1 40 0"
        fill="none"
        stroke="#b8852a"
        strokeWidth="2.2"
      />
      <rect x="44" y="40" width="34" height="4" fill="#8a5a22" />
      <rect x="44" y="88" width="34" height="4" fill="#8a5a22" />
      <path
        d="M20 54 l-6 -4 M70 40 l4 -6 M30 88 l-6 4"
        stroke="#f3d27a"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  );
}

const PILES: Record<Material, () => ReactElement> = {
  brick: BrickPile,
  stone: StonePile,
  timber: TimberPile,
  glass: GlassPile,
  straw: StrawPile,
};

/** Per-instance variety so no two piles look identical. */
export function variety(seed: number) {
  const r = (n: number) => {
    const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return {
    scale: 0.86 + r(1) * 0.22,
    rot: (r(2) - 0.5) * 9,
    dx: (r(3) - 0.5) * 10,
    flip: r(4) > 0.5,
  };
}

export function Pile({
  m,
  seed = 0,
  className = '',
}: {
  m: Material;
  seed?: number;
  className?: string;
}) {
  const P = PILES[m];
  const v = variety(seed);
  return (
    <svg
      viewBox="0 0 100 100"
      className={`pile ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="93" rx="40" ry="6" fill="#2a1a0a" opacity="0.3" />
      <g
        transform={`translate(${50 + v.dx} 92) rotate(${v.rot}) scale(${(v.flip ? -1 : 1) * v.scale} ${v.scale}) translate(-50 -92)`}
      >
        <P />
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------ building kit (3/4 view, viewBox 0 0 100 100)

const DX = 10; // side depth
const DY = 6;

type Tex = 'brick' | 'plank' | 'stone' | 'plaster' | 'none';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function Texture({
  x,
  y,
  w,
  h,
  tex,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tex: Tex;
}) {
  if (tex === 'brick')
    return (
      <g stroke="#f0dcc4" strokeOpacity="0.45" strokeWidth="1">
        {Array.from({ length: Math.floor(h / 6) }, (_, i) => (
          <line
            key={i}
            x1={x}
            y1={y + (i + 1) * 6}
            x2={x + w}
            y2={y + (i + 1) * 6}
          />
        ))}
      </g>
    );
  if (tex === 'plank')
    return (
      <g stroke="#3b2510" strokeOpacity="0.35" strokeWidth="1.2">
        {Array.from({ length: Math.floor(w / 7) }, (_, i) => (
          <line
            key={i}
            x1={x + (i + 1) * 7}
            y1={y}
            x2={x + (i + 1) * 7}
            y2={y + h}
          />
        ))}
      </g>
    );
  if (tex === 'stone')
    return (
      <g stroke="#4b5056" strokeOpacity="0.5" strokeWidth="1.1" fill="none">
        {Array.from({ length: Math.floor(h / 8) }, (_, i) => (
          <line
            key={i}
            x1={x}
            y1={y + (i + 1) * 8}
            x2={x + w}
            y2={y + (i + 1) * 8}
            strokeDasharray={i % 2 ? '9 3' : '5 3'}
          />
        ))}
      </g>
    );
  if (tex === 'plaster')
    return (
      <g stroke="#6b4220" strokeWidth="2.5">
        <line x1={x} y1={y + 2} x2={x + w} y2={y + 2} />
        <line x1={x + 3} y1={y} x2={x + 3} y2={y + h} />
        <line x1={x + w - 3} y1={y} x2={x + w - 3} y2={y + h} />
      </g>
    );
  return null;
}

/** A box: front wall + right side wall, with texture. */
function Box({
  x,
  y,
  w,
  h,
  fill,
  tex = 'none',
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  tex?: Tex;
}) {
  return (
    <g>
      <polygon
        points={`${x + w},${y} ${x + w + DX},${y - DY} ${x + w + DX},${y + h - DY} ${x + w},${y + h}`}
        fill={shade(fill, -38)}
      />
      <rect x={x} y={y} width={w} height={h} fill={fill} />
      <Texture x={x} y={y} w={w} h={h} tex={tex} />
    </g>
  );
}

/** Gable roof facing the viewer. */
function Gable({
  x,
  y,
  w,
  h,
  fill,
  over = 4,
  thatch = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  over?: number;
  thatch?: boolean;
}) {
  const apex = x + w / 2;
  return (
    <g>
      <polygon
        points={`${apex},${y - h} ${apex + DX},${y - h - DY} ${x + w + over + DX},${y - DY} ${x + w + over},${y}`}
        fill={shade(fill, -30)}
      />
      <polygon
        points={`${x - over},${y} ${apex},${y - h} ${x + w + over},${y}`}
        fill={fill}
      />
      {thatch &&
        Array.from({ length: 7 }, (_, i) => (
          <line
            key={i}
            x1={apex}
            y1={y - h + 2}
            x2={x - over + ((w + over * 2) * (i + 0.5)) / 7}
            y2={y - 1}
            stroke={shade(fill, -45)}
            strokeWidth="1.3"
            opacity="0.6"
          />
        ))}
      <polygon
        points={`${x - over},${y} ${apex},${y - h} ${x + w + over},${y} ${x + w + over},${y + 2.5} ${apex},${y - h + 3} ${x - over},${y + 2.5}`}
        fill={shade(fill, -60)}
        opacity="0.5"
      />
    </g>
  );
}

function Door({
  x,
  y,
  w = 10,
  h = 16,
  fill = '#4a2c14',
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  fill?: string;
}) {
  return (
    <g>
      <path
        d={`M${x} ${y + h} v-${h - w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 v${h - w / 2} z`}
        fill={fill}
      />
      <circle cx={x + w - 2.5} cy={y + h - 6} r="0.9" fill="#e2b545" />
    </g>
  );
}

function Window({
  x,
  y,
  s = 8,
  lit = true,
}: {
  x: number;
  y: number;
  s?: number;
  lit?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={s}
        height={s}
        rx="1"
        fill={lit ? '#ffd877' : '#3a4c58'}
        stroke="#f1e6cf"
        strokeWidth="1.3"
        className={lit ? 'win-glow' : ''}
      />
      <path
        d={`M${x + s / 2} ${y} v${s} M${x} ${y + s / 2} h${s}`}
        stroke="#f1e6cf"
        strokeWidth="1"
      />
    </g>
  );
}

function Chimney({
  x,
  y,
  fill = '#8c3a26',
  smoke = true,
}: {
  x: number;
  y: number;
  fill?: string;
  smoke?: boolean;
}) {
  return (
    <g>
      <rect x={x} y={y} width="7" height="14" fill={fill} />
      <rect x={x - 1} y={y} width="9" height="3" fill={shade(fill, -30)} />
      {smoke && (
        <g className="smoke">
          <circle cx={x + 3.5} cy={y - 5} r="3.5" fill="#f2efe8" />
          <circle cx={x + 6} cy={y - 10} r="3" fill="#f6f3ee" />
          <circle cx={x + 2.5} cy={y - 14} r="2.4" fill="#faf8f4" />
        </g>
      )}
    </g>
  );
}

function Shadow({ w = 80 }: { w?: number }) {
  return (
    <ellipse cx="52" cy="95" rx={w / 2} ry="5" fill="#1d1208" opacity="0.3" />
  );
}

// ------------------------------------------------------------------ the 20 buildings

function Hearth() {
  return (
    <>
      <Shadow />
      <Box x={18} y={58} w={56} h={36} fill="#b5523a" tex="brick" />
      <Gable x={18} y={58} w={56} h={26} fill="#c8603f" />
      <Chimney x={60} y={36} />
      <Window x={24} y={66} />
      <Window x={58} y={66} />
      <Door x={40} y={76} />
      <rect x="22" y="80" width="12" height="4" fill="#5d8f3c" />
      <circle cx="25" cy="79" r="1.6" fill="#ff7b9c" />
      <circle cx="30" cy="79" r="1.6" fill="#ffd34d" />
    </>
  );
}

function Workshop() {
  return (
    <>
      <Shadow />
      <Box x={16} y={60} w={58} h={34} fill="#9a6935" tex="plank" />
      <Gable x={16} y={60} w={58} h={20} fill="#56707e" />
      <rect x="30" y="72" width="26" height="22" fill="#3d2410" />
      <path d="M30 72 l26 22 M56 72 l-26 22" stroke="#c99259" strokeWidth="2" />
      <g className="gear">
        <circle
          cx="45"
          cy="50"
          r="6"
          fill="#d6ad55"
          stroke="#7a5a1d"
          strokeWidth="2"
          strokeDasharray="3 2"
        />
      </g>
      <circle cx="45" cy="50" r="2" fill="#7a5a1d" />
      <rect x="78" y="84" width="14" height="3" fill="#7a4a22" />
      <path d="M80 87 l-2 7 M90 87 l2 7" stroke="#7a4a22" strokeWidth="2" />
    </>
  );
}

function Farmhouse() {
  return (
    <>
      <Shadow />
      <Box x={16} y={60} w={60} h={34} fill="#efe4cc" tex="plaster" />
      <Gable x={16} y={60} w={60} h={26} fill="#dcae45" thatch />
      <line x1="16" y1="76" x2="76" y2="76" stroke="#6b4220" strokeWidth="2" />
      <Window x={22} y={64} />
      <Window x={62} y={64} />
      <Window x={22} y={80} lit={false} />
      <Door x={42} y={78} fill="#5d8f3c" />
      <rect x="60" y="88" width="12" height="3" fill="#7a4a22" />
      <circle cx="62" cy="87" r="1.6" fill="#ff7b9c" />
      <circle cx="66" cy="87" r="1.6" fill="#fff" />
      <circle cx="70" cy="87" r="1.6" fill="#ff7b9c" />
    </>
  );
}

function Barn() {
  return (
    <>
      <Shadow w={86} />
      <Box x={12} y={56} w={66} h={38} fill="#a23e2c" tex="plank" />
      <polygon points="12,56 20,38 45,28 70,38 78,56" fill="#7c2a1d" />
      <polygon
        points={`45,28 ${45 + DX},${28 - DY} ${70 + DX},${38 - DY} 70,38`}
        fill="#5e1f15"
      />
      <polygon
        points={`70,38 ${70 + DX},${38 - DY} ${78 + DX},${56 - DY} 78,56`}
        fill="#5e1f15"
      />
      <rect
        x="31"
        y="66"
        width="28"
        height="28"
        fill="#5e1f15"
        stroke="#f1e6cf"
        strokeWidth="2"
      />
      <path d="M31 66 l28 28 M59 66 l-28 28" stroke="#f1e6cf" strokeWidth="2" />
      <rect
        x="39"
        y="42"
        width="12"
        height="10"
        fill="#3b1009"
        stroke="#f1e6cf"
        strokeWidth="1.5"
      />
      <path
        d="M40 50 q5 -6 10 0"
        stroke="#e0b04a"
        strokeWidth="2"
        fill="none"
      />
    </>
  );
}

function Windmill() {
  return (
    <>
      <Shadow w={60} />
      <polygon points="32,94 38,46 62,46 68,94" fill="#c9c2b0" />
      <polygon points="62,46 68,42 76,90 68,94" fill="#9d9684" />
      <Texture x={34} y={50} w={32} h={44} tex="stone" />
      <polygon points="34,46 50,30 66,46" fill="#7a4a22" />
      <Door x={45} y={80} w={10} h={14} />
      <Window x={46} y={58} s={7} />
      <g className="sails">
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={`rotate(${a} 50 42)`}>
            <rect x="48.5" y="6" width="3" height="36" fill="#5a3519" />
            <rect
              x="51.5"
              y="9"
              width="10"
              height="26"
              fill="#f4ecd8"
              stroke="#5a3519"
              strokeWidth="1"
            />
            {[16, 23, 30].map((yy) => (
              <line
                key={yy}
                x1="51.5"
                y1={yy}
                x2="61.5"
                y2={yy}
                stroke="#5a3519"
                strokeWidth="0.8"
              />
            ))}
          </g>
        ))}
        <circle cx="50" cy="42" r="3.5" fill="#3b2510" />
      </g>
    </>
  );
}

function Bakehouse() {
  return (
    <>
      <Shadow />
      <Box x={14} y={60} w={50} h={34} fill="#c06446" tex="brick" />
      <Gable x={14} y={60} w={50} h={22} fill="#7a4a22" />
      <path d="M64 94 v-16 a14 14 0 0 1 28 0 v16 z" fill="#b5523a" />
      <path d="M71 94 v-9 a7 7 0 0 1 14 0 v9 z" fill="#2a120a" />
      <path
        d="M73 94 v-6 a5 5 0 0 1 10 0 v6 z"
        className="ember"
        fill="#ff8a2a"
      />
      <Chimney x={82} y={58} fill="#8c3a26" />
      <Window x={20} y={68} />
      <Door x={42} y={78} />
      <ellipse
        cx="30"
        cy="54"
        rx="9"
        ry="4"
        fill="#e0a95a"
        stroke="#8a5a22"
        strokeWidth="1.2"
      />
      <path
        d="M24 54 l3 -2 M30 54 l3 -2 M36 54 l2 -2"
        stroke="#8a5a22"
        strokeWidth="1"
      />
    </>
  );
}

function Kiln() {
  return (
    <>
      <Shadow w={70} />
      <path d="M18 94 Q16 44 50 40 Q84 44 82 94 Z" fill="#b5523a" />
      <path d="M70 46 Q86 54 84 94 L82 94 Q84 50 70 46 Z" fill="#8a3a26" />
      {[56, 68, 80].map((y) => (
        <path
          key={y}
          d={`M${18 + (94 - y) * 0.03} ${y} Q50 ${y - 6} ${82 - (94 - y) * 0.03} ${y}`}
          stroke="#f0dcc4"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          fill="none"
        />
      ))}
      <path d="M38 94 v-12 a12 12 0 0 1 24 0 v12 z" fill="#2a120a" />
      <path
        d="M42 94 v-9 a8 8 0 0 1 16 0 v9 z"
        className="ember"
        fill="#ff8a2a"
      />
      <rect x="45" y="30" width="10" height="12" fill="#8c3a26" />
      <g className="smoke">
        <circle cx="50" cy="24" r="4" fill="#ebe7df" />
        <circle cx="53" cy="18" r="3.4" fill="#f2efe8" />
        <circle cx="49" cy="12" r="2.6" fill="#f7f5f0" />
      </g>
    </>
  );
}

function Conservatory() {
  return (
    <>
      <Shadow />
      <polygon
        points={`76,64 ${76 + DX},${64 - DY} ${76 + DX},${94 - DY} 76,94`}
        fill="#6fb3c4"
        opacity="0.8"
      />
      <rect
        x="16"
        y="64"
        width="60"
        height="30"
        fill="#9fdbe8"
        opacity="0.85"
      />
      <circle cx="30" cy="84" r="8" fill="#4f9a4a" />
      <circle cx="56" cy="80" r="10" fill="#5aa955" />
      <circle cx="44" cy="88" r="6" fill="#3f8a3c" />
      <circle cx="28" cy="81" r="1.8" fill="#f2d24a" />
      <circle cx="58" cy="76" r="1.8" fill="#f2d24a" />
      <g stroke="#e8dcc0" strokeWidth="2" fill="none">
        <rect x="16" y="64" width="60" height="30" />
        {[31, 46, 61].map((x) => (
          <line key={x} x1={x} y1="64" x2={x} y2="94" />
        ))}
      </g>
      <polygon
        points="12,64 46,40 80,64"
        fill="#bfe9f2"
        opacity="0.85"
        stroke="#e8dcc0"
        strokeWidth="2"
      />
      <polygon
        points={`46,40 ${46 + DX},${40 - DY} ${80 + DX},${64 - DY} 80,64`}
        fill="#8fcbd9"
        opacity="0.85"
        stroke="#e8dcc0"
        strokeWidth="2"
      />
      <path
        d="M26 58 l12 -9 M50 52 l10 -7"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.8"
      />
    </>
  );
}

function Skep({ x }: { x: number }) {
  return (
    <g>
      <path d={`M${x} 80 v-6 a11 13 0 0 1 22 0 v6 z`} fill="#e0b04a" />
      {[70, 74, 78].map((y) => (
        <line
          key={y}
          x1={x + 1}
          y1={y}
          x2={x + 21}
          y2={y}
          stroke="#a8761f"
          strokeWidth="1.3"
        />
      ))}
      <ellipse cx={x + 11} cy="79" rx="2.5" ry="2" fill="#3b2510" />
    </g>
  );
}

function Apiary() {
  return (
    <>
      <Shadow w={84} />
      <rect x="10" y="80" width="78" height="5" fill="#8a5a2b" />
      <rect x="14" y="85" width="4" height="9" fill="#6b4220" />
      <rect x="80" y="85" width="4" height="9" fill="#6b4220" />
      <Skep x={12} />
      <Skep x={38} />
      <Skep x={64} />
      <g className="bees">
        <circle cx="30" cy="56" r="1.6" fill="#2b2b2b" />
        <circle cx="58" cy="50" r="1.6" fill="#2b2b2b" />
        <circle cx="76" cy="58" r="1.6" fill="#2b2b2b" />
      </g>
      <circle cx="20" cy="92" r="2" fill="#ffd34d" />
      <circle cx="90" cy="90" r="2" fill="#ff9ec0" />
    </>
  );
}

function CiderPress() {
  return (
    <>
      <Shadow />
      <Box x={14} y={62} w={52} h={32} fill="#8a5a2b" tex="plank" />
      <Gable x={14} y={62} w={52} h={18} fill="#6b4220" />
      <rect x="24" y="70" width="32" height="24" fill="#3b2510" />
      <rect x="38" y="62" width="4" height="18" fill="#b8b8b8" />
      <rect x="30" y="78" width="20" height="10" rx="2" fill="#a8743f" />
      <rect x="28" y="88" width="24" height="5" fill="#5a3519" />
      <rect x="70" y="80" width="16" height="13" rx="3" fill="#a8743f" />
      <line
        x1="70"
        y1="84"
        x2="86"
        y2="84"
        stroke="#5a3519"
        strokeWidth="1.5"
      />
      <line
        x1="70"
        y1="89"
        x2="86"
        y2="89"
        stroke="#5a3519"
        strokeWidth="1.5"
      />
      <circle cx="74" cy="78" r="3" fill="#d7452f" />
      <circle cx="80" cy="77" r="3" fill="#8fbf3a" />
      <circle cx="84" cy="79" r="3" fill="#d7452f" />
    </>
  );
}

function Lookout() {
  return (
    <>
      <Shadow w={50} />
      <Box x={36} y={34} w={24} h={60} fill="#9aa0a7" tex="stone" />
      <rect x="30" y="26" width="36" height="8" fill="#8a5a2b" />
      <polygon
        points={`66,26 ${66 + DX},${26 - DY} ${66 + DX},${34 - DY} 66,34`}
        fill="#6b4220"
      />
      {[30, 40, 50, 60].map((x) => (
        <rect key={x} x={x} y="18" width="5" height="8" fill="#a8743f" />
      ))}
      <rect x="47" y="2" width="2" height="18" fill="#5a3519" />
      <path d="M49 3 l12 4 l-12 4 z" className="flag" fill="#d24a3a" />
      <rect x="44" y="44" width="8" height="11" rx="4" fill="#26303a" />
      <Door x={43} y={78} w={10} h={16} />
    </>
  );
}

function Belltower() {
  return (
    <>
      <Shadow w={54} />
      <Box x={34} y={44} w={28} h={50} fill="#a9afb5" tex="stone" />
      <path d="M40 66 v-10 a8 8 0 0 1 16 0 v10 z" fill="#26303a" />
      <path d="M43 62 q5 -10 10 0 z" fill="#e2b545" className="bell" />
      <polygon points="30,44 48,12 66,44" fill="#56707e" />
      <polygon
        points={`48,12 ${48 + DX},${12 - DY} ${66 + DX},${44 - DY} 66,44`}
        fill="#3e5361"
      />
      <circle cx="48" cy="12" r="2.5" fill="#e2b545" />
      <Door x={43} y={78} w={10} h={16} />
    </>
  );
}

function Storehouse() {
  return (
    <>
      <Shadow w={86} />
      <Box x={12} y={82} w={64} h={12} fill="#8c9299" tex="stone" />
      <Box x={12} y={60} w={64} h={22} fill="#a8743f" tex="plank" />
      <Gable x={12} y={60} w={64} h={16} fill="#6b4220" />
      <rect x="36" y="64" width="16" height="18" fill="#3b2510" />
      <rect
        x="2"
        y="84"
        width="10"
        height="10"
        fill="#c99259"
        stroke="#7a4a22"
        strokeWidth="1.5"
      />
      <path d="M2 84 l10 10 M12 84 l-10 10" stroke="#7a4a22" strokeWidth="1" />
      <path d="M80 94 q-2 -12 5 -12 q7 0 5 12 z" fill="#e6d3a8" />
      <path d="M83 84 l4 -3" stroke="#a8761f" strokeWidth="1.5" />
    </>
  );
}

function Stable() {
  return (
    <>
      <Shadow w={86} />
      <Box x={10} y={64} w={68} h={30} fill="#8a5a2b" tex="plank" />
      <Gable x={10} y={64} w={68} h={18} fill="#d9a63f" thatch />
      <rect x="22" y="72" width="18" height="22" fill="#3b2510" />
      <rect x="22" y="82" width="18" height="3" fill="#a8743f" />
      <path d="M28 82 q-1 -8 5 -10 q4 -1 5 3 l-2 7 z" fill="#7a4a22" />
      <circle cx="34" cy="75" r="0.9" fill="#111" />
      <rect x="50" y="72" width="18" height="22" fill="#3b2510" />
      <rect x="50" y="82" width="18" height="3" fill="#a8743f" />
      <circle
        cx="88"
        cy="86"
        r="8"
        fill="none"
        stroke="#6b4220"
        strokeWidth="2.5"
      />
      <path
        d="M80 86 h16 M88 78 v16 M82 80 l12 12 M94 80 l-12 12"
        stroke="#6b4220"
        strokeWidth="1.2"
      />
    </>
  );
}

function Compost() {
  return (
    <>
      <Shadow w={70} />
      <path d="M24 78 Q34 58 50 62 Q66 56 76 78 Z" fill="#4a3220" />
      <path
        d="M50 62 q-2 -10 4 -14 M54 50 q6 -2 8 2 M54 52 q-6 -4 -9 0"
        stroke="#5aa955"
        strokeWidth="2"
        fill="#5aa955"
      />
      <rect x="18" y="76" width="64" height="18" fill="#a8743f" />
      {[78, 84, 90].map((y) => (
        <line
          key={y}
          x1="18"
          y1={y}
          x2="82"
          y2={y}
          stroke="#6b4220"
          strokeWidth="1.5"
        />
      ))}
      <polygon
        points={`82,76 ${82 + DX},${76 - DY} ${82 + DX},${94 - DY} 82,94`}
        fill="#7a4a22"
      />
      <circle cx="36" cy="70" r="2" fill="#d7452f" />
      <path
        d="M62 70 l4 -3 l2 4"
        stroke="#8fbf3a"
        strokeWidth="1.5"
        fill="none"
      />
    </>
  );
}

function Wellhouse() {
  return (
    <>
      <Shadow w={60} />
      <ellipse cx="50" cy="80" rx="22" ry="7" fill="#7d838a" />
      <rect x="28" y="80" width="44" height="14" fill="#9aa0a7" />
      <Texture x={28} y={80} w={44} h={14} tex="stone" />
      <ellipse cx="50" cy="80" rx="17" ry="4.5" fill="#2c5f6e" />
      <ellipse
        cx="50"
        cy="80"
        rx="10"
        ry="2.2"
        fill="#7fcbdc"
        className="ripple"
      />
      <rect x="30" y="44" width="3" height="36" fill="#6b4220" />
      <rect x="67" y="44" width="3" height="36" fill="#6b4220" />
      <polygon points="24,48 50,32 76,48" fill="#56707e" />
      <polygon
        points={`50,32 ${50 + DX},${32 - DY} ${76 + DX},${48 - DY} 76,48`}
        fill="#3e5361"
      />
      <line x1="32" y1="52" x2="68" y2="52" stroke="#5a3519" strokeWidth="2" />
      <line x1="50" y1="52" x2="50" y2="64" stroke="#3b2510" strokeWidth="1" />
      <path d="M45 64 h10 l-1.5 8 h-7 z" fill="#8a5a2b" />
    </>
  );
}

function Bathhouse() {
  return (
    <>
      <Shadow />
      <Box x={14} y={60} w={62} h={34} fill="#a9afb5" tex="stone" />
      <path d="M14 60 Q45 30 76 60 Z" fill="#7fa6b0" />
      <path d="M76 60 Q72 44 60 40 Q78 42 86 54 Z" fill="#5e8590" />
      <rect
        x="22"
        y="68"
        width="16"
        height="12"
        rx="6"
        fill="#3fa9b9"
        stroke="#e8e0d0"
        strokeWidth="1.5"
      />
      <rect
        x="52"
        y="68"
        width="16"
        height="12"
        rx="6"
        fill="#3fa9b9"
        stroke="#e8e0d0"
        strokeWidth="1.5"
      />
      <Door x={40} y={78} />
      <g className="steam">
        <path
          d="M36 40 q-5 -8 0 -16 q5 -8 0 -14"
          stroke="#fff"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M54 38 q-5 -8 0 -16 q5 -8 0 -14"
          stroke="#fff"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
    </>
  );
}

function Dovecote() {
  return (
    <>
      <Shadow w={40} />
      <rect x="47" y="58" width="6" height="36" fill="#6b4220" />
      <Box x={34} y={30} w={30} h={28} fill="#efe4cc" />
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M${38 + i * 9} 48 v-4 a3 3 0 0 1 6 0 v4 z`}
          fill="#3b2510"
        />
      ))}
      <rect x="34" y="48" width="30" height="2" fill="#a8743f" />
      <polygon points="30,30 49,14 68,30" fill="#b5523a" />
      <polygon
        points={`49,14 ${49 + DX},${14 - DY} ${68 + DX},${30 - DY} 68,30`}
        fill="#8a3a26"
      />
      <g className="dove">
        <ellipse cx="74" cy="20" rx="5" ry="2.6" fill="#fff" />
        <path d="M72 19 l-5 -5 l7 3 z" fill="#f2f2f2" />
      </g>
      <ellipse cx="40" cy="46" rx="3" ry="1.8" fill="#fff" />
    </>
  );
}

function Lantern() {
  const id = useId().replace(/:/g, '');
  return (
    <>
      <defs>
        <radialGradient id={`lg${id}`}>
          <stop offset="0" stopColor="#ffe9a3" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#ffc95a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffb52e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Shadow w={30} />
      <circle
        cx="50"
        cy="30"
        r="30"
        fill={`url(#lg${id})`}
        className="lamp-glow"
      />
      <rect x="47" y="36" width="6" height="58" fill="#3b2a1c" />
      <rect x="42" y="90" width="16" height="4" fill="#6a7076" />
      <rect
        x="40"
        y="18"
        width="20"
        height="18"
        rx="3"
        fill="#ffd877"
        stroke="#2f2a24"
        strokeWidth="2.5"
      />
      <path d="M38 18 l12 -8 l12 8 z" fill="#2f2a24" />
    </>
  );
}

function LumberMill() {
  return (
    <>
      <Shadow w={90} />
      <Box x={10} y={58} w={62} h={36} fill="#8a5a2b" tex="plank" />
      <Gable x={10} y={58} w={62} h={22} fill="#56707e" />
      <rect x="22" y="70" width="38" height="24" fill="#3b2510" />
      <g className="saw">
        <circle
          cx="41"
          cy="80"
          r="8"
          fill="#cfd4d8"
          stroke="#8a9096"
          strokeWidth="2"
          strokeDasharray="2 1.5"
        />
      </g>
      <circle cx="41" cy="80" r="2" fill="#555" />
      <rect x="24" y="86" width="34" height="5" fill="#c99259" />
      <Log cx={80} cy={88} r={5} />
      <Log cx={88} cy={88} r={5} />
      <Log cx={84} cy={80} r={5} />
    </>
  );
}

const BUILDING_ART: Record<BuildingId, () => ReactElement> = {
  hearth: Hearth,
  workshop: Workshop,
  farmhouse: Farmhouse,
  barn: Barn,
  windmill: Windmill,
  bakehouse: Bakehouse,
  kiln: Kiln,
  conservatory: Conservatory,
  apiary: Apiary,
  ciderpress: CiderPress,
  lookout: Lookout,
  belltower: Belltower,
  storehouse: Storehouse,
  stable: Stable,
  compost: Compost,
  wellhouse: Wellhouse,
  bathhouse: Bathhouse,
  dovecote: Dovecote,
  lantern: Lantern,
  lumbermill: LumberMill,
};

export function BuildingArt({
  b,
  className = '',
}: {
  b: BuildingId;
  className?: string;
}) {
  const Art = BUILDING_ART[b];
  return (
    <svg
      viewBox="0 0 100 100"
      className={`building-art ${className}`}
      aria-hidden="true"
    >
      <Art />
    </svg>
  );
}

// ------------------------------------------------------------------ scenery pieces

export function Tree({
  kind = 0,
  className = '',
}: {
  kind?: number;
  className?: string;
}) {
  const greens = [
    ['#3f7d32', '#57a043', '#6fbb52'],
    ['#2f6b3a', '#438a4a', '#5aa45c'],
    ['#4c8a2c', '#68a83a', '#86c450'],
  ][kind % 3]!;
  return (
    <svg
      viewBox="0 0 100 120"
      className={`tree ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="114" rx="30" ry="5" fill="#1d1208" opacity="0.28" />
      <rect x="45" y="70" width="10" height="44" rx="3" fill="#6b4220" />
      <g className="canopy">
        <circle cx="50" cy="50" r="30" fill={greens[0]} />
        <circle cx="34" cy="62" r="20" fill={greens[1]} />
        <circle cx="66" cy="60" r="21" fill={greens[1]} />
        <circle cx="46" cy="36" r="18" fill={greens[2]} />
        <circle cx="38" cy="30" r="6" fill="#fff" opacity="0.15" />
        {kind === 2 && (
          <>
            <circle cx="40" cy="54" r="3" fill="#d7452f" />
            <circle cx="62" cy="48" r="3" fill="#d7452f" />
            <circle cx="54" cy="66" r="3" fill="#d7452f" />
          </>
        )}
      </g>
    </svg>
  );
}

export function Bush({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 60"
      className={`bush ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="50" cy="56" rx="40" ry="4" fill="#1d1208" opacity="0.25" />
      <circle cx="30" cy="38" r="18" fill="#4c8a3a" />
      <circle cx="56" cy="32" r="22" fill="#5ea548" />
      <circle cx="76" cy="40" r="15" fill="#4c8a3a" />
      <circle cx="44" cy="30" r="3" fill="#ff9ec0" />
      <circle cx="64" cy="24" r="3" fill="#fff" />
      <circle cx="74" cy="36" r="3" fill="#ffd34d" />
    </svg>
  );
}
