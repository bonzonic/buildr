/* eslint-disable react-refresh/only-export-components */
/**
 * Hand-built SVG art: material block tops (seen from above) and buildings
 * (top-down with a visible front wall). No emojis, no image downloads.
 */
import { useId, type ReactElement, type ReactNode } from 'react';
import type { BuildingId, Material } from '../../shared/game/content';

// ------------------------------------------------------------------ materials

export const MATERIAL_SIDE: Record<Material, string> = {
  brick: '#7a2e1f',
  stone: '#4b5056',
  timber: '#5a3519',
  glass: '#3f7f8f',
  straw: '#94681c',
};

const BRICK_FILLS = ['#c45a3c', '#b64e33', '#cf6849', '#ba5638', '#c86141', '#ad4930'];

function BrickTop() {
  const rows = [0, 1, 2, 3];
  return (
    <>
      <rect width="100" height="100" fill="#e3d4bd" />
      {rows.map((r) => {
        const off = r % 2 ? -17 : 0;
        return [0, 1, 2, 3].map((i) => (
          <rect
            key={`${r}-${i}`}
            x={off + i * 34 + 1.5}
            y={r * 25 + 1.5}
            width={31}
            height={22}
            rx={2}
            fill={BRICK_FILLS[(r * 3 + i) % BRICK_FILLS.length]}
          />
        ));
      })}
      {rows.map((r) => (
        <rect key={`h${r}`} x="0" y={r * 25 + 2} width="100" height="3" fill="#fff" opacity="0.13" />
      ))}
    </>
  );
}

function StoneTop() {
  const stones: Array<[string, string]> = [
    ['4,6 40,3 46,30 30,44 6,38', '#9aa0a7'],
    ['50,4 95,6 96,36 62,40 48,30', '#8a9097'],
    ['5,44 32,48 40,72 22,96 4,94', '#868c93'],
    ['36,46 64,44 70,70 46,78', '#a3a9b0'],
    ['66,42 96,40 95,70 74,74', '#949aa1'],
    ['44,82 72,76 96,76 96,96 28,97', '#8f959c'],
  ];
  return (
    <>
      <rect width="100" height="100" fill="#55595f" />
      {stones.map(([pts, fill], i) => (
        <g key={i}>
          <polygon points={pts} fill={fill} stroke="#5d6268" strokeWidth="1.5" strokeLinejoin="round" />
          <polyline points={pts.split(' ').slice(0, 3).join(' ')} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2" strokeLinejoin="round" />
        </g>
      ))}
      <path d="M52 52 l6 6 M20 60 l5 -3" stroke="#555" strokeOpacity="0.5" strokeWidth="1.2" />
    </>
  );
}

function TimberTop() {
  const fills = ['#a8743f', '#9a6935', '#b27f48', '#a06d3a'];
  return (
    <>
      <rect width="100" height="100" fill="#5e3a1c" />
      {fills.map((f, i) => (
        <g key={i}>
          <rect x={i * 25 + 1} y="1" width="23" height="98" rx="1.5" fill={f} />
          <path
            d={`M${i * 25 + 7} 4 q 4 20 0 40 t 2 50 M${i * 25 + 15} 2 q -3 25 1 48 t -1 46`}
            stroke="#5e3a1c"
            strokeOpacity="0.35"
            strokeWidth="1.3"
            fill="none"
          />
          <ellipse cx={i * 25 + 12} cy={30 + ((i * 23) % 40)} rx="3" ry="4.5" fill="#6b4220" opacity="0.55" />
          <circle cx={i * 25 + 12.5} cy="8" r="1.6" fill="#3b2510" />
          <circle cx={i * 25 + 12.5} cy="92" r="1.6" fill="#3b2510" />
        </g>
      ))}
      <rect x="0" y="1" width="100" height="3" fill="#fff" opacity="0.12" />
    </>
  );
}

function GlassTop() {
  return (
    <>
      <rect width="100" height="100" fill="#d9cfb4" />
      {[0, 1].map((r) =>
        [0, 1].map((c) => (
          <g key={`${r}${c}`}>
            <rect x={6 + c * 46} y={6 + r * 46} width="42" height="42" rx="2" fill="#6fc0d3" />
            <polygon points={`${6 + c * 46},${6 + r * 46} ${48 + c * 46},${6 + r * 46} ${6 + c * 46},${48 + r * 46}`} fill="#a9e2ee" opacity="0.7" />
            <path d={`M${12 + c * 46} ${30 + r * 46} l 16 -16 M${16 + c * 46} ${38 + r * 46} l 22 -22`} stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.75" />
          </g>
        ))
      )}
    </>
  );
}

function StrawTop() {
  const lines = Array.from({ length: 22 }, (_, i) => i);
  return (
    <>
      <rect width="100" height="100" fill="#d6a23a" />
      {lines.map((i) => (
        <line key={i} x1={i * 6 - 30} y1="0" x2={i * 6 + 4} y2="100" stroke={i % 3 === 0 ? '#b8852a' : i % 3 === 1 ? '#f0c865' : '#e2b24c'} strokeWidth="3" />
      ))}
      <rect x="0" y="42" width="100" height="14" fill="#8a5a22" />
      {[10, 30, 50, 70, 90].map((x) => (
        <line key={x} x1={x - 4} y1="44" x2={x + 4} y2="54" stroke="#c79245" strokeWidth="2" />
      ))}
    </>
  );
}

const TOPS: Record<Material, () => ReactElement> = {
  brick: BrickTop,
  stone: StoneTop,
  timber: TimberTop,
  glass: GlassTop,
  straw: StrawTop,
};

export function MaterialTop({ m }: { m: Material }) {
  const Top = TOPS[m];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="tex" aria-hidden="true">
      <Top />
    </svg>
  );
}

/** A full 3D-ish block: textured top face + darker front edge. */
export function Block({ m, className = '' }: { m: Material; className?: string }) {
  return (
    <div className={`block ${className}`} style={{ ['--side' as string]: MATERIAL_SIDE[m] }}>
      <div className="block-side" />
      <div className="block-top">
        <MaterialTop m={m} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ buildings
// viewBox 0 0 100 125: roof/top view in y 0..85, front wall in y 85..122.

function Wall({ fill, y = 85, h = 37, children }: { fill: string; y?: number; h?: number; children?: ReactNode }) {
  return (
    <g>
      <rect x="6" y={y} width="88" height={h} rx="2" fill={fill} />
      {children}
      <rect x="6" y={y} width="88" height="3" fill="#000" opacity="0.18" />
    </g>
  );
}

function Door({ x = 42, y = 97, w = 16, h = 25, fill = '#4a2c14' }: { x?: number; y?: number; w?: number; h?: number; fill?: string }) {
  return <path d={`M${x} ${y + h} v-${h - w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 v${h - w / 2} z`} fill={fill} />;
}

function Win({ x, y, s = 11, glow = false }: { x: number; y: number; s?: number; glow?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} rx="1.5" fill={glow ? '#ffd877' : '#2c3e4a'} stroke="#e9dcc0" strokeWidth="1.6" />
      <path d={`M${x + s / 2} ${y} v${s} M${x} ${y + s / 2} h${s}`} stroke="#e9dcc0" strokeWidth="1.2" />
    </g>
  );
}

function Smoke({ x, y }: { x: number; y: number }) {
  return (
    <g className="smoke">
      <circle cx={x} cy={y} r="5" fill="#e8e4dc" />
      <circle cx={x + 3} cy={y - 4} r="4" fill="#efebe4" />
      <circle cx={x - 2} cy={y - 8} r="3.4" fill="#f5f2ec" />
    </g>
  );
}

function GableRoof({ back, front, lines = '#000', ridge = '#fff' }: { back: string; front: string; lines?: string; ridge?: string }) {
  return (
    <g>
      <rect x="2" y="6" width="96" height="40" rx="3" fill={back} />
      <rect x="2" y="44" width="96" height="42" rx="3" fill={front} />
      {[14, 24, 34].map((y) => (
        <line key={y} x1="4" y1={y} x2="96" y2={y} stroke={lines} strokeOpacity="0.16" strokeWidth="1.5" />
      ))}
      {[56, 66, 76].map((y) => (
        <line key={y} x1="4" y1={y} x2="96" y2={y} stroke={lines} strokeOpacity="0.2" strokeWidth="1.5" />
      ))}
      <rect x="2" y="43" width="96" height="3.5" fill={ridge} opacity="0.35" />
    </g>
  );
}

function Hearth() {
  return (
    <>
      <Wall fill="#b5523a">
        {[92, 100, 108, 116].map((y) => (
          <line key={y} x1="6" y1={y} x2="94" y2={y} stroke="#e8d6bf" strokeOpacity="0.5" strokeWidth="1" />
        ))}
        <Win x={16} y={96} glow />
        <Win x={73} y={96} glow />
        <Door />
      </Wall>
      <GableRoof back="#d0603f" front="#a8432c" />
      <rect x="68" y="14" width="13" height="18" fill="#8c3a26" />
      <rect x="66" y="12" width="17" height="5" fill="#6d2c1c" />
      <Smoke x={74} y={6} />
    </>
  );
}

function Workshop() {
  return (
    <>
      <Wall fill="#9a6935">
        {[22, 38, 54, 70, 86].map((x) => (
          <line key={x} x1={x} y1="85" x2={x} y2="122" stroke="#5e3a1c" strokeOpacity="0.5" strokeWidth="1.3" />
        ))}
        <rect x="30" y="95" width="40" height="27" fill="#3d2410" />
        <path d="M30 95 l40 27 M70 95 l-40 27" stroke="#a8743f" strokeWidth="2.5" />
      </Wall>
      <GableRoof back="#5d7887" front="#46606e" ridge="#cfe0ea" />
      <circle cx="26" cy="26" r="9" fill="#c9a14a" stroke="#7a5a1d" strokeWidth="2" />
      <circle cx="26" cy="26" r="3" fill="#7a5a1d" />
    </>
  );
}

function Barn() {
  return (
    <>
      <Wall fill="#8e3b2a">
        <rect x="26" y="90" width="48" height="32" fill="#6c2a1d" stroke="#e6d3b5" strokeWidth="2" />
        <path d="M26 90 l48 32 M74 90 l-48 32" stroke="#e6d3b5" strokeWidth="2" />
      </Wall>
      <rect x="2" y="4" width="96" height="84" rx="26" fill="#d9a63f" />
      {Array.from({ length: 13 }, (_, i) => (
        <path key={i} d={`M${8 + i * 7} 8 q -3 38 0 78`} stroke={i % 2 ? '#b78427' : '#f2cd6c'} strokeWidth="2.2" fill="none" />
      ))}
      <rect x="2" y="42" width="96" height="6" fill="#a8761f" opacity="0.8" />
    </>
  );
}

function Kiln() {
  return (
    <>
      <Wall fill="#a5472f" y={84} h={38}>
        <path d="M36 122 v-14 a14 14 0 0 1 28 0 v14 z" fill="#2a120a" />
        <path d="M40 122 v-11 a10 10 0 0 1 20 0 v11 z" className="ember" fill="#ff8a2a" />
      </Wall>
      <ellipse cx="50" cy="46" rx="46" ry="42" fill="#b9533a" />
      {[34, 24, 14].map((r, i) => (
        <ellipse key={r} cx="50" cy="46" rx={r + 10} ry={r + 6} fill="none" stroke="#e7d2b8" strokeOpacity={0.35 - i * 0.05} strokeWidth="2" />
      ))}
      <ellipse cx="38" cy="32" rx="16" ry="10" fill="#fff" opacity="0.12" />
      <circle cx="50" cy="46" r="8" fill="#3a1a0f" />
      <Smoke x={50} y={40} />
    </>
  );
}

function Lookout() {
  return (
    <>
      <Wall fill="#6f747a" y={70} h={52}>
        {[80, 92, 104, 116].map((y, i) => (
          <line key={y} x1="6" y1={y} x2="94" y2={y} stroke="#4b5056" strokeWidth="1.2" strokeDasharray={i % 2 ? '14 4' : '8 4'} />
        ))}
        <rect x="44" y="84" width="12" height="20" rx="6" fill="#26303a" />
      </Wall>
      <rect x="2" y="2" width="96" height="70" rx="2" fill="#8c9299" />
      <rect x="14" y="13" width="72" height="48" fill="#a9733f" />
      {[22, 34, 46, 58, 70].map((x) => (
        <line key={x} x1={x} y1="13" x2={x} y2="61" stroke="#6b4423" strokeWidth="1.2" />
      ))}
      {[2, 26, 50, 74].map((x) => (
        <rect key={x} x={x} y="2" width="14" height="10" fill="#a0a6ad" />
      ))}
      <rect x="66" y="22" width="4" height="30" fill="#5a3519" />
      <path d="M70 22 l16 6 l-16 6 z" className="flag" fill="#d24a3a" />
    </>
  );
}

function Belltower() {
  return (
    <>
      <Wall fill="#787d84" y={72} h={50}>
        <path d="M40 104 v-14 a10 10 0 0 1 20 0 v14 z" fill="#25303a" />
        <path d="M44 100 q6 -12 12 0 z" fill="#e2b545" className="bell" />
      </Wall>
      <polygon points="2,4 98,4 50,38" fill="#5c7684" />
      <polygon points="98,4 98,72 50,38" fill="#4a6270" />
      <polygon points="2,72 98,72 50,38" fill="#3c525e" />
      <polygon points="2,4 2,72 50,38" fill="#6a8593" />
      <circle cx="50" cy="38" r="5" fill="#e2b545" />
    </>
  );
}

function Bathhouse() {
  return (
    <>
      <Wall fill="#7d838a">
        {[96, 108].map((y) => (
          <line key={y} x1="6" y1={y} x2="94" y2={y} stroke="#565b61" strokeWidth="1.2" />
        ))}
        <Win x={20} y={95} glow />
        <Win x={69} y={95} glow />
        <Door x={42} y={98} w={16} h={24} />
      </Wall>
      <rect x="2" y="4" width="96" height="82" rx="8" fill="#9aa0a7" />
      <rect x="14" y="16" width="72" height="58" rx="10" fill="#3fa9b9" />
      <rect x="14" y="16" width="72" height="58" rx="10" fill="none" stroke="#d7e9ee" strokeWidth="2" />
      <path d="M24 34 q 10 -6 20 0 t 20 0 M30 54 q 10 -6 20 0 t 20 0" stroke="#bfe9f0" strokeWidth="2.4" fill="none" className="ripple" />
      <g className="steam">
        <path d="M34 40 q -6 -10 0 -20 q 6 -10 0 -18" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
        <path d="M64 44 q -6 -10 0 -20 q 6 -10 0 -18" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
      </g>
    </>
  );
}

function Conservatory() {
  return (
    <>
      <Wall fill="#6b4220">
        {[10, 30, 50, 70].map((x) => (
          <rect key={x} x={x + 1} y="89" width="16" height="30" fill="#7fcadb" stroke="#e8dcc0" strokeWidth="1.5" />
        ))}
      </Wall>
      <rect x="2" y="4" width="96" height="82" rx="3" fill="#e8dcc0" />
      {[0, 1, 2].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <rect key={`${r}${c}`} x={5 + c * 23.5} y={7 + r * 26.5} width="21" height="24" fill="#86d0df" opacity="0.85" />
        ))
      )}
      <circle cx="28" cy="34" r="13" fill="#4f9a4a" opacity="0.85" />
      <circle cx="66" cy="54" r="15" fill="#5aa955" opacity="0.85" />
      <circle cx="70" cy="24" r="8" fill="#3f8a3c" opacity="0.85" />
      <circle cx="24" cy="38" r="3" fill="#f2d24a" />
      <circle cx="62" cy="50" r="3" fill="#f2d24a" />
      <path d="M8 14 l20 -6 M60 70 l24 -8" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </>
  );
}

function Windmill() {
  return (
    <>
      <Wall fill="#8a9097" y={84} h={38}>
        <Door x={43} y={98} w={14} h={24} fill="#5a3519" />
      </Wall>
      <circle cx="50" cy="46" r="40" fill="#9aa0a7" />
      <circle cx="50" cy="46" r="30" fill="#d6a23a" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1="50" y1="46" x2={50 + 30 * Math.cos((i * Math.PI) / 6)} y2={46 + 30 * Math.sin((i * Math.PI) / 6)} stroke="#b07f25" strokeWidth="1.5" />
      ))}
      <g className="sails">
        {[0, 90, 180, 270].map((a) => (
          <g key={a} transform={`rotate(${a} 50 46)`}>
            <rect x="47" y="0" width="6" height="44" fill="#5a3519" />
            <rect x="53" y="4" width="13" height="34" fill="#efe6d2" stroke="#5a3519" strokeWidth="1.5" />
            {[12, 20, 28].map((y) => (
              <line key={y} x1="53" y1={y} x2="66" y2={y} stroke="#5a3519" strokeWidth="1" />
            ))}
          </g>
        ))}
        <circle cx="50" cy="46" r="5" fill="#3b2510" />
      </g>
    </>
  );
}

function Lantern() {
  const id = useId().replace(/:/g, '');
  return (
    <>
      <defs>
        <radialGradient id={`glow${id}`}>
          <stop offset="0" stopColor="#ffe9a3" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#ffc95a" stopOpacity="0.45" />
          <stop offset="1" stopColor="#ffb52e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="22" y="40" width="56" height="50" rx="4" fill="#8c9299" />
      <rect x="22" y="90" width="56" height="20" rx="2" fill="#6a7076" />
      <rect x="45" y="58" width="10" height="56" fill="#5a3519" />
      <circle cx="50" cy="44" r="40" fill={`url(#glow${id})`} className="lamp-glow" />
      <rect x="38" y="30" width="24" height="26" rx="4" fill="#ffd877" stroke="#2f2a24" strokeWidth="3" />
      <path d="M36 30 l14 -10 l14 10 z" fill="#2f2a24" />
    </>
  );
}

const BUILDING_ART: Record<BuildingId, () => ReactElement> = {
  hearth: Hearth,
  workshop: Workshop,
  barn: Barn,
  kiln: Kiln,
  lookout: Lookout,
  belltower: Belltower,
  bathhouse: Bathhouse,
  conservatory: Conservatory,
  windmill: Windmill,
  lantern: Lantern,
};

export function BuildingArt({ b, className = '' }: { b: BuildingId; className?: string }) {
  const Art = BUILDING_ART[b];
  return (
    <svg viewBox="0 0 100 125" className={`building-art ${className}`} aria-hidden="true">
      <ellipse cx="50" cy="121" rx="48" ry="5" fill="#000" opacity="0.25" />
      <Art />
    </svg>
  );
}
