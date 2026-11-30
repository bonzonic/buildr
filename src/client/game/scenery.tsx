/** Animated countryside backdrop: sky, sun, drifting clouds, rolling hills, trees, birds, swaying grass. */

function Cloud({
  x,
  y,
  s,
  dur,
  delay,
}: {
  x: number;
  y: number;
  s: number;
  dur: number;
  delay: number;
}) {
  return (
    <g
      className="cloud"
      style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}
    >
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx="0" cy="0" rx="60" ry="22" fill="#fff" opacity="0.95" />
        <ellipse cx="-34" cy="6" rx="34" ry="18" fill="#fff" opacity="0.95" />
        <ellipse cx="30" cy="-10" rx="38" ry="26" fill="#fff" />
        <ellipse cx="0" cy="12" rx="70" ry="12" fill="#e6f1f7" />
      </g>
    </g>
  );
}

function FarTree({
  x,
  y,
  s,
  c,
}: {
  x: number;
  y: number;
  s: number;
  c: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-4" width="6" height="18" fill="#5a3b22" />
      <circle cx="0" cy="-16" r="16" fill={c} />
      <circle cx="-9" cy="-8" r="10" fill={c} />
      <circle cx="9" cy="-9" r="11" fill={c} />
    </g>
  );
}

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="0" width="6" height="12" fill="#5a3b22" />
      <polygon points="0,-46 -18,-10 18,-10" fill="#2f6b3a" />
      <polygon points="0,-34 -22,4 22,4" fill="#2a5f33" />
    </g>
  );
}

function Birds() {
  return (
    <g className="birds">
      {[
        { dx: 0, dy: 0 },
        { dx: 26, dy: 10 },
        { dx: 48, dy: -6 },
      ].map(({ dx, dy }, i) => (
        <path
          key={i}
          className="bird"
          style={{ animationDelay: `${i * 0.2}s` }}
          d={`M${dx - 8} ${dy} q8 -7 8 0 q0 -7 8 0`}
          stroke="#33424a"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

const TUFTS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 47.3) % 1600,
  y: 930 + ((i * 37) % 70),
  s: 0.7 + ((i * 13) % 10) / 14,
  d: (i % 5) * 0.4,
}));

const FLOWERS = Array.from({ length: 40 }, (_, i) => ({
  x: (i * 83.7 + 20) % 1600,
  y: 780 + ((i * 53) % 200),
  c: ['#ff9ec0', '#fff', '#ffd34d', '#b9a2ff'][i % 4]!,
}));

export function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7fc4ec" />
            <stop offset="0.55" stopColor="#bfe5f2" />
            <stop offset="1" stopColor="#f4ecc8" />
          </linearGradient>
          <radialGradient id="sunglow">
            <stop offset="0" stopColor="#fff6c8" stopOpacity="0.95" />
            <stop offset="0.35" stopColor="#ffe48a" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ffe48a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="meadow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8cc65a" />
            <stop offset="1" stopColor="#5d9a3a" />
          </linearGradient>
        </defs>

        <rect width="1600" height="1000" fill="url(#sky)" />
        <g className="sun">
          <circle cx="1300" cy="170" r="190" fill="url(#sunglow)" />
          <circle cx="1300" cy="170" r="58" fill="#fff1a8" />
        </g>

        <Cloud x={200} y={150} s={1.1} dur={140} delay={-20} />
        <Cloud x={700} y={90} s={0.8} dur={110} delay={-70} />
        <Cloud x={1100} y={240} s={1.3} dur={170} delay={-110} />
        <Cloud x={500} y={280} s={0.6} dur={95} delay={-40} />

        <Birds />

        {/* far hills */}
        <path
          d="M0 560 Q200 440 420 520 T860 500 T1260 470 T1600 520 V1000 H0 Z"
          fill="#a7cf9a"
        />
        {[80, 160, 260, 980, 1060, 1180, 1300].map((x, i) => (
          <FarTree key={x} x={x} y={530 - (i % 3) * 14} s={0.7} c="#7fae6c" />
        ))}
        {/* mid hills with fields */}
        <path
          d="M0 640 Q260 540 560 610 T1100 600 T1600 590 V1000 H0 Z"
          fill="#8dc06a"
        />
        <path
          d="M980 640 Q1120 600 1260 618 L1300 680 Q1140 670 1000 690 Z"
          fill="#d8c06a"
          opacity="0.8"
        />
        <path
          d="M1010 650 L1280 640 M1000 668 L1290 660"
          stroke="#c4a850"
          strokeWidth="3"
        />
        <path
          d="M120 660 Q260 620 380 640 L360 700 Q240 690 110 710 Z"
          fill="#b3d77a"
          opacity="0.9"
        />
        {/* farmstead on the hill */}
        <g transform="translate(1380 600) scale(0.9)">
          <rect x="0" y="0" width="60" height="34" fill="#a23e2c" />
          <polygon points="-6,0 30,-26 66,0" fill="#7c2a1d" />
          <rect x="22" y="12" width="16" height="22" fill="#5e1f15" />
          <rect x="74" y="-30" width="18" height="64" fill="#cfd4d8" />
          <ellipse cx="83" cy="-30" rx="9" ry="4" fill="#9aa0a7" />
        </g>
        {[30, 420, 620, 860, 1520].map((x, i) => (
          <Pine key={x} x={x} y={650 - (i % 2) * 18} s={1} />
        ))}
        {/* near meadow */}
        <path
          d="M0 760 Q400 690 800 740 T1600 720 V1000 H0 Z"
          fill="url(#meadow)"
        />
        <path
          d="M-20 1000 Q300 860 640 900 Q760 916 820 1000 Z"
          fill="#c9a86a"
          opacity="0.55"
        />
        {FLOWERS.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r="3.2" fill={f.c} />
        ))}
        {/* big swaying trees at the sides */}
        {[
          { x: 70, y: 860, s: 1.6 },
          { x: 1500, y: 840, s: 1.8 },
          { x: 1380, y: 900, s: 1.2 },
          { x: 220, y: 930, s: 1.1 },
        ].map(({ x, y, s }, i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
            <rect x="-7" y="-40" width="14" height="60" rx="4" fill="#6b4220" />
            <g className="sway" style={{ animationDelay: `${i * 0.7}s` }}>
              <circle cx="0" cy="-80" r="46" fill="#3f7d32" />
              <circle cx="-30" cy="-56" r="30" fill="#57a043" />
              <circle cx="32" cy="-60" r="32" fill="#57a043" />
              <circle cx="-6" cy="-102" r="26" fill="#6fbb52" />
            </g>
          </g>
        ))}
        {TUFTS.map((t, i) => (
          <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
            <g className="tuft" style={{ animationDelay: `${t.d}s` }}>
              <path
                d="M0 0 q-6 -18 -14 -26 M0 0 q0 -20 2 -32 M0 0 q6 -16 14 -24"
                stroke="#4f8a2f"
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          </g>
        ))}
        <g className="butterfly">
          <ellipse
            cx="0"
            cy="0"
            rx="6"
            ry="4"
            fill="#ffb347"
            transform="translate(-4 0) rotate(-20)"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="6"
            ry="4"
            fill="#ffb347"
            transform="translate(4 0) rotate(20)"
          />
        </g>
      </svg>
    </div>
  );
}
