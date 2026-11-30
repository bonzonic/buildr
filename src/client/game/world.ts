/**
 * The living meadow behind (and in front of) the board, drawn on two canvases.
 *
 *  back canvas : ground, cloud shadows, wind-blown grass, swaying trees
 *  front canvas: leaves blowing across the screen, pollen motes
 *
 * Everything shares one wind field: a steady breeze plus gusts that roll
 * across the meadow from left to right. Grass bends and brightens as a gust
 * passes, branches sway, leaves flutter and get torn off and carried away.
 */

type Rect = { left: number; top: number; right: number; bottom: number };

interface Blade {
  x: number;
  y: number;
  h: number;
  shade: number;
  phase: number;
}

interface Branch {
  len: number;
  angle: number;
  width: number;
  flex: number;
  phase: number;
  children: Branch[];
  leafy: boolean;
}

interface Tree {
  x: number;
  y: number;
  scale: number;
  root: Branch;
  palette: number;
  tips: Array<{ x: number; y: number }>;
}

interface Leaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  size: number;
  color: string;
  life: number;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  phase: number;
}

const GRASS = ['#3f7a24', '#4b8a2c', '#589834', '#66a63d'];
const GRASS_GUST = ['#5f9f36', '#6dad3f', '#7cbb4a', '#8bc656'];
const LEAF_COLORS = [
  '#5aa13a',
  '#6fb444',
  '#4c8f30',
  '#8cc152',
  '#c9b23a',
  '#d98c32',
];
const FOLIAGE = [
  ['#2f6b2a', '#3f8a33', '#56a63f', '#79c25a'],
  ['#2c6236', '#3b7d45', '#4f9a52', '#6fb86a'],
  ['#3e7a24', '#55962f', '#6db23b', '#93cf5a'],
];

/** Small deterministic random so trees look the same every visit. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeBranch(
  r: () => number,
  depth: number,
  maxDepth: number,
  len: number,
  angle: number,
  width: number
): Branch {
  const children: Branch[] = [];
  if (depth < maxDepth) {
    const n = depth === 0 ? 3 : r() < 0.6 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const spread =
        (i - (n - 1) / 2) * (depth === 0 ? 0.42 : 0.38 + r() * 0.2) +
        (r() - 0.5) * 0.22;
      children.push(
        makeBranch(
          r,
          depth + 1,
          maxDepth,
          len * (0.72 + r() * 0.12),
          spread,
          width * 0.62
        )
      );
    }
  }
  return {
    len,
    angle,
    width,
    flex: 0.6 + r() * 0.8,
    phase: r() * Math.PI * 2,
    children,
    leafy: depth >= maxDepth - 1,
  };
}

class World {
  private back: HTMLCanvasElement | null = null;
  private front: HTMLCanvasElement | null = null;
  private bctx: CanvasRenderingContext2D | null = null;
  private fctx: CanvasRenderingContext2D | null = null;
  private ground: HTMLCanvasElement | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private blades: Blade[] = [];
  private trees: Tree[] = [];
  private leaves: Leaf[] = [];
  private motes: Mote[] = [];
  private avoid: Rect[] = [];
  private t = 0;
  private last = 0;
  private raf = 0;
  private gust = { pos: -600, strength: 1, speed: 320, width: 260 };
  private clouds = [
    { x: 0.1, y: 0.2, r: 0.45 },
    { x: 0.7, y: 0.6, r: 0.35 },
    { x: 1.3, y: 0.35, r: 0.5 },
  ];
  private reduced = false;
  private light = false;
  private users = 0;

  /** Attach the canvases. `light` = fewer details (inline preview). */
  attach(
    back: HTMLCanvasElement,
    front: HTMLCanvasElement | null,
    light = false
  ) {
    this.users++;
    this.back = back;
    this.front = front;
    this.light = light;
    this.bctx = back.getContext('2d');
    this.fctx = front?.getContext('2d') ?? null;
    this.reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resize();
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVis);
    this.last = performance.now();
    this.loop(this.last);
  }

  detach() {
    this.users--;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVis);
  }

  /** Areas where nothing should grow (the board, the HUD). In CSS pixels. */
  setAvoid(rects: Rect[]) {
    const key = (rs: Rect[]) =>
      rs
        .map(
          (r) =>
            `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`
        )
        .join('|');
    if (key(rects) === key(this.avoid)) return;
    this.avoid = rects;
    this.plant();
  }

  /** Burst of leaves and dust at a screen point (a building landed, etc.). */
  burst(x: number, y: number, n = 14) {
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const sp = 80 + r() * 160;
      this.leaves.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 120,
        rot: r() * 6,
        spin: (r() - 0.5) * 8,
        flip: r() * 6,
        flipSpeed: 4 + r() * 6,
        size: 4 + r() * 4,
        color: LEAF_COLORS[Math.floor(r() * LEAF_COLORS.length)]!,
        life: 2.5 + r() * 1.5,
      });
    }
  }

  private onResize = () => this.resize();
  private onVis = () => {
    if (document.hidden) cancelAnimationFrame(this.raf);
    else {
      this.last = performance.now();
      this.loop(this.last);
    }
  };

  private resize() {
    if (!this.back) return;
    const isSmall = window.innerWidth < 700;
    this.dpr = Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 1.25);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    for (const c of [this.back, this.front]) {
      if (!c) continue;
      c.width = Math.round(this.w * this.dpr);
      c.height = Math.round(this.h * this.dpr);
      c.style.width = `${this.w}px`;
      c.style.height = `${this.h}px`;
    }
    this.paintGround();
    this.plant();
  }

  /** Depth scale: things near the top of the screen are further away. */
  private depth(y: number) {
    return 0.55 + 0.45 * Math.min(1, Math.max(0, y / this.h));
  }

  private inAvoid(x: number, y: number, pad = 0) {
    return this.avoid.some(
      (r) =>
        x > r.left - pad &&
        x < r.right + pad &&
        y > r.top - pad &&
        y < r.bottom + pad
    );
  }

  private paintGround() {
    const g = document.createElement('canvas');
    g.width = Math.round(this.w * this.dpr);
    g.height = Math.round(this.h * this.dpr);
    const ctx = g.getContext('2d')!;
    ctx.scale(this.dpr, this.dpr);
    const grad = ctx.createLinearGradient(0, 0, 0, this.h);
    grad.addColorStop(0, '#79ad4f');
    grad.addColorStop(0.5, '#69a243');
    grad.addColorStop(1, '#558f35');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.w, this.h);
    const r = rng(7);
    // mottled patches of lighter and darker grass
    for (let i = 0; i < (this.w * this.h) / 2500; i++) {
      const x = r() * this.w;
      const y = r() * this.h;
      const s = (20 + r() * 70) * this.depth(y);
      ctx.fillStyle =
        r() < 0.5 ? 'rgba(160,210,100,0.10)' : 'rgba(30,70,20,0.10)';
      ctx.beginPath();
      ctx.ellipse(x, y, s, s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // clover, little stones, flowers
    for (let i = 0; i < (this.w * this.h) / 5200; i++) {
      const x = r() * this.w;
      const y = r() * this.h;
      const d = this.depth(y);
      const k = r();
      if (k < 0.5) {
        const c = ['#ffffff', '#ffe066', '#ff9ec0', '#c7b3ff', '#ffb36b'][
          Math.floor(r() * 5)
        ]!;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(
            x + Math.cos(a) * 2.4 * d,
            y + Math.sin(a) * 1.6 * d,
            1.7 * d,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = '#f6c343';
        ctx.beginPath();
        ctx.arc(x, y, 1.2 * d, 0, Math.PI * 2);
        ctx.fill();
      } else if (k < 0.62) {
        ctx.fillStyle = 'rgba(120,120,110,0.55)';
        ctx.beginPath();
        ctx.ellipse(x, y, 4 * d, 2.6 * d, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.ellipse(x - 1 * d, y - 1 * d, 2 * d, 1 * d, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(70,130,40,0.5)';
        for (let p = 0; p < 3; p++) {
          const a = (p / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(
            x + Math.cos(a) * 2.5 * d,
            y + Math.sin(a) * 2.5 * d,
            2.4 * d,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    }
    this.ground = g;
  }

  private plant() {
    if (!this.w) return;
    const r = rng(11);
    // grass blades on a jittered grid; denser near the viewer
    const blades: Blade[] = [];
    const step = this.light ? 24 : this.w < 700 ? 17 : 15;
    for (let y = -10; y < this.h + 20; y += step * 0.7) {
      const d = this.depth(y);
      for (let x = -10; x < this.w + 20; x += step / d) {
        const bx = x + (r() - 0.5) * step;
        const by = y + (r() - 0.5) * step * 0.6;
        if (this.inAvoid(bx, by, 4)) continue;
        blades.push({
          x: bx,
          y: by,
          h: (13 + r() * 12) * d,
          shade: Math.floor(r() * 4),
          phase: r() * 6,
        });
      }
    }
    blades.sort((a, b) => a.y - b.y);
    this.blades = blades;

    // trees around the edges, never over the board/HUD
    const trees: Tree[] = [];
    const spots: Array<[number, number, number]> = [];
    const W = this.w;
    const H = this.h;
    const small = W < 700;
    // far row along the top
    for (let i = 0; i < (small ? 3 : 5); i++)
      spots.push([
        (i + 0.3 + r() * 0.4) * (W / (small ? 3 : 5)),
        H * (0.09 + r() * 0.06),
        0.85,
      ]);
    // sides
    for (let i = 0; i < (small ? 2 : 3); i++) {
      spots.push([
        W * (0.03 + r() * 0.06),
        H * (0.36 + i * 0.27 + r() * 0.06),
        1.25,
      ]);
      spots.push([
        W * (0.92 + r() * 0.06),
        H * (0.34 + i * 0.27 + r() * 0.06),
        1.25,
      ]);
    }
    // big ones in the near corners
    spots.push([W * 0.0, H * 1.02, 1.8]);
    spots.push([W * 1.0, H * 1.04, 1.9]);
    let seed = 1;
    for (const [x, y, s] of spots) {
      if (this.inAvoid(x, y - 60 * s, 30 * s)) continue;
      const tr = rng(100 + seed++);
      const scale =
        s * this.depth(y) * (small ? 0.75 : 1) * (0.85 + tr() * 0.3);
      trees.push({
        x,
        y,
        scale,
        root: makeBranch(tr, 0, 3, 58, 0, 13),
        palette: Math.floor(tr() * FOLIAGE.length),
        tips: [],
      });
    }
    trees.sort((a, b) => a.y - b.y);
    this.trees = trees;

    // drifting leaves and pollen
    const nLeaves = this.light ? 8 : small ? 16 : 26;
    this.leaves = Array.from({ length: nLeaves }, () => this.newLeaf(true));
    this.motes = Array.from({ length: this.light ? 6 : 18 }, () => ({
      x: r() * W,
      y: r() * H,
      r: 1 + r() * 1.6,
      phase: r() * 6,
    }));
  }

  private newLeaf(anywhere = false): Leaf {
    const r = Math.random;
    const fromTree =
      this.trees.length && r() < 0.6
        ? this.trees[Math.floor(r() * this.trees.length)]!
        : null;
    const tip = fromTree?.tips[Math.floor(r() * fromTree.tips.length)];
    const x = anywhere ? r() * this.w : tip ? tip.x : -20;
    const y = anywhere ? r() * this.h : tip ? tip.y : r() * this.h * 0.8;
    return {
      x,
      y,
      vx: 40 + r() * 40,
      vy: 10 + r() * 20,
      rot: r() * 6,
      spin: (r() - 0.5) * 3,
      flip: r() * 6,
      flipSpeed: 2 + r() * 4,
      size: 4 + r() * 3.5,
      color: LEAF_COLORS[Math.floor(r() * LEAF_COLORS.length)]!,
      life: 999,
    };
  }

  /** Wind strength at a point: breeze + rolling gust + a bit of turbulence. */
  private wind(x: number, y: number) {
    const t = this.t;
    const breeze =
      0.35 + 0.15 * Math.sin(t * 0.35) + 0.1 * Math.sin(t * 0.9 + 1);
    const g = this.gust;
    const dx = (x + y * 0.35 - g.pos) / g.width;
    const gust = Math.exp(-dx * dx) * g.strength;
    const turb =
      0.12 * Math.sin(x * 0.012 + t * 1.7) +
      0.08 * Math.sin(y * 0.02 - t * 1.1);
    return breeze + gust + turb;
  }

  private gustAt(x: number, y: number) {
    const g = this.gust;
    const dx = (x + y * 0.35 - g.pos) / g.width;
    return Math.exp(-dx * dx) * g.strength;
  }

  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.reduced) this.t += dt;
    this.step(dt);
    this.draw();
    if (!this.reduced) this.raf = requestAnimationFrame(this.loop);
  };

  private step(dt: number) {
    const g = this.gust;
    g.pos += g.speed * dt;
    if (g.pos > this.w + this.h * 0.35 + 600) {
      g.pos = -500 - Math.random() * 900;
      g.strength = 0.6 + Math.random() * 0.9;
      g.speed = 240 + Math.random() * 200;
      g.width = 180 + Math.random() * 160;
    }
    for (const c of this.clouds) {
      c.x += dt * 0.012 * (0.6 + this.wind(c.x * this.w, c.y * this.h) * 0.4);
      if (c.x - c.r > 1.2) c.x = -c.r - 0.2;
    }
    // leaves ride the wind
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i]!;
      const w = this.wind(l.x, l.y);
      const targetVx = 30 + w * 150;
      l.vx += (targetVx - l.vx) * dt * 1.4;
      l.vy += (25 + Math.sin(this.t * 2 + l.flip) * 45 - l.vy) * dt * 1.2;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.rot += l.spin * dt * (0.5 + w);
      l.flip += l.flipSpeed * dt;
      l.life -= dt;
      const gone = l.x > this.w + 40 || l.y > this.h + 40 || l.life <= 0;
      if (gone) {
        if (l.life > 900) this.leaves[i] = this.newLeaf();
        else {
          this.leaves.splice(i, 1);
          i--;
        }
      }
    }
    // a strong gust tears a few extra leaves off the trees
    if (
      Math.random() < dt * 2.5 * Math.max(0, g.strength - 0.6) &&
      this.leaves.length < 60
    ) {
      const near = this.trees.filter((t) => this.gustAt(t.x, t.y) > 0.5);
      const tr = near[Math.floor(Math.random() * near.length)];
      const tip = tr?.tips[Math.floor(Math.random() * tr.tips.length)];
      if (tip) {
        const leaf = this.newLeaf();
        leaf.x = tip.x;
        leaf.y = tip.y;
        leaf.life = 6;
        this.leaves.push(leaf);
      }
    }
  }

  private draw() {
    const ctx = this.bctx;
    if (!ctx || !this.ground) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.ground, 0, 0, this.w, this.h);
    this.drawCloudShadows(ctx);
    this.drawGrass(ctx);
    for (const tr of this.trees) this.drawTree(ctx, tr);
    this.drawLight(ctx);

    const f = this.fctx;
    if (f) {
      f.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      f.clearRect(0, 0, this.w, this.h);
      this.drawMotes(f);
      this.drawLeaves(f);
    }
  }

  private drawCloudShadows(ctx: CanvasRenderingContext2D) {
    for (const c of this.clouds) {
      const x = c.x * this.w;
      const y = c.y * this.h;
      const r = c.r * Math.max(this.w, this.h);
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, 'rgba(20,50,20,0.16)');
      g.addColorStop(1, 'rgba(20,50,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGrass(ctx: CanvasRenderingContext2D) {
    const paths: Path2D[] = Array.from({ length: 8 }, () => new Path2D());
    const t = this.t;
    for (const b of this.blades) {
      const w = this.wind(b.x, b.y);
      const sway = w * 0.55 + Math.sin(t * 2.4 + b.phase) * 0.1;
      const tipX = b.x + sway * b.h * 0.55;
      const tipY = b.y - b.h * (1 - 0.12 * sway * sway);
      const cx = b.x + sway * b.h * 0.12;
      const cy = b.y - b.h * 0.55;
      const lit = this.gustAt(b.x, b.y) > 0.35 ? 4 : 0;
      const p = paths[b.shade + lit]!;
      p.moveTo(b.x - 2.4, b.y);
      p.quadraticCurveTo(cx - 0.6, cy, tipX, tipY);
      p.quadraticCurveTo(cx + 2.4, cy, b.x + 2.4, b.y);
    }
    paths.forEach((p, i) => {
      ctx.fillStyle = i < 4 ? GRASS[i]! : GRASS_GUST[i - 4]!;
      ctx.fill(p);
    });
  }

  private drawTree(ctx: CanvasRenderingContext2D, tree: Tree) {
    const s = tree.scale;
    const w = this.wind(tree.x, tree.y - 80 * s);
    const t = this.t;
    // shadow on the grass, leaning with the wind
    ctx.fillStyle = 'rgba(20,45,15,0.3)';
    ctx.beginPath();
    ctx.ellipse(
      tree.x + 30 * s + w * 8 * s,
      tree.y + 8 * s,
      78 * s,
      22 * s,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // 1) work out where every branch is this frame (they sway with the wind)
    const segs: Array<{
      x: number;
      y: number;
      mx: number;
      my: number;
      x2: number;
      y2: number;
      w: number;
      depth: number;
    }> = [];
    const clumps: Array<{
      x: number;
      y: number;
      r: number;
      ph: number;
      depth: number;
    }> = [];
    tree.tips = [];
    const walk = (
      b: Branch,
      x: number,
      y: number,
      base: number,
      depth: number
    ) => {
      const sway =
        (w * 0.075 +
          Math.sin(t * (1.5 + depth * 0.4) + b.phase) * 0.03 * (0.6 + w)) *
        b.flex *
        (depth + 1);
      const a = base + b.angle + sway;
      const len = b.len * s;
      const x2 = x + Math.sin(a) * len;
      const y2 = y - Math.cos(a) * len;
      const mx = (x + x2) / 2 + Math.cos(a) * len * 0.08;
      const my = (y + y2) / 2 + Math.sin(a) * len * 0.08;
      segs.push({ x, y, mx, my, x2, y2, w: Math.max(1.2, b.width * s), depth });
      if (depth >= 1) {
        clumps.push({
          x: x2,
          y: y2,
          r: (depth === 1 ? 38 : depth === 2 ? 29 : 22) * s,
          ph: b.phase,
          depth,
        });
        if (depth >= 2) tree.tips.push({ x: x2, y: y2 });
      }
      for (const c of b.children) walk(c, x2, y2, a, depth + 1);
    };
    walk(tree.root, tree.x, tree.y, 0, 0);

    const pal = FOLIAGE[tree.palette]!;
    const flutter = (c: { ph: number }) => ({
      fx: Math.sin(t * 3 + c.ph) * 1.8 * w * s,
      fy: Math.cos(t * 2.6 + c.ph) * 1.2 * w * s,
    });
    const blobs = (
      list: typeof clumps,
      k: number,
      ox: number,
      oy: number,
      col: string
    ) => {
      const p = new Path2D();
      for (const c of list) {
        const { fx, fy } = flutter(c);
        const cx = c.x + ox * s + fx;
        const cy = c.y + oy * s + fy;
        p.moveTo(cx + c.r * k, cy);
        p.arc(cx, cy, c.r * k, 0, Math.PI * 2);
      }
      ctx.fillStyle = col;
      ctx.fill(p);
    };

    // 2) deep inner crown, so the tree reads as one full rounded mass
    blobs(clumps, 1.08, 3, 4, pal[0]!);

    // 3) trunk and branches on top of the dark crown, so you can see them move
    ctx.lineCap = 'round';
    for (const g of segs) {
      ctx.strokeStyle = g.depth === 0 ? '#4e321a' : '#5e3d20';
      ctx.lineWidth = g.w;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.quadraticCurveTo(g.mx, g.my, g.x2, g.y2);
      ctx.stroke();
    }
    // bark highlight on the trunk
    const trunk = segs[0]!;
    ctx.strokeStyle = 'rgba(255,230,180,0.18)';
    ctx.lineWidth = trunk.w * 0.3;
    ctx.beginPath();
    ctx.moveTo(trunk.x - trunk.w * 0.2, trunk.y);
    ctx.quadraticCurveTo(
      trunk.mx - trunk.w * 0.2,
      trunk.my,
      trunk.x2 - trunk.w * 0.2,
      trunk.y2
    );
    ctx.stroke();

    // 4) leafy clusters at the outer branches: body, sunlit top, highlights
    const outer = clumps.filter((c) => c.depth >= 2);
    blobs(outer, 0.92, 0, 0, pal[1]!);
    blobs(outer, 0.66, -3, -4, pal[2]!);
    blobs(outer, 0.34, -5, -7, pal[3]!);

    // 5) single leaves shimmering on the edges of the crown
    const leafPath = [new Path2D(), new Path2D()];
    for (const c of outer) {
      const { fx, fy } = flutter(c);
      for (let i = 0; i < 6; i++) {
        const ang = c.ph + i * 1.05;
        const lx = c.x + fx + Math.cos(ang) * c.r * 0.9;
        const ly = c.y + fy + Math.sin(ang) * c.r * 0.78;
        const f = Math.sin(t * (5 + i) + c.ph * 3) * (0.35 + w * 0.9);
        leafPath[i % 2]!.ellipse(
          lx,
          ly,
          3.4 * s,
          1.7 * s,
          ang + f,
          0,
          Math.PI * 2
        );
      }
    }
    ctx.fillStyle = pal[2]!;
    ctx.fill(leafPath[0]!);
    ctx.fillStyle = pal[3]!;
    ctx.fill(leafPath[1]!);
  }

  private drawLight(ctx: CanvasRenderingContext2D) {
    const sun = ctx.createRadialGradient(
      this.w * 0.15,
      -this.h * 0.1,
      0,
      this.w * 0.15,
      -this.h * 0.1,
      Math.max(this.w, this.h) * 0.9
    );
    sun.addColorStop(0, 'rgba(255,240,190,0.32)');
    sun.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, this.w, this.h);
    const v = ctx.createRadialGradient(
      this.w / 2,
      this.h / 2,
      Math.min(this.w, this.h) * 0.35,
      this.w / 2,
      this.h / 2,
      Math.max(this.w, this.h) * 0.75
    );
    v.addColorStop(0, 'rgba(10,30,10,0)');
    v.addColorStop(1, 'rgba(10,30,10,0.38)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private drawLeaves(ctx: CanvasRenderingContext2D) {
    for (const l of this.leaves) {
      const fade = l.life < 1 ? Math.max(0, l.life) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(l.flip)));
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(3, 5, l.size, l.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = l.color;
      ctx.beginPath();
      ctx.moveTo(-l.size, 0);
      ctx.quadraticCurveTo(0, -l.size * 0.9, l.size, 0);
      ctx.quadraticCurveTo(0, l.size * 0.9, -l.size, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,60,20,0.45)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-l.size * 0.9, 0);
      ctx.lineTo(l.size * 0.9, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawMotes(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = 'rgba(255,250,210,0.75)';
    for (const m of this.motes) {
      const w = this.wind(m.x, m.y);
      m.x += (8 + w * 22) * 0.016;
      m.y += Math.sin(this.t + m.phase) * 0.15;
      if (m.x > this.w + 5) m.x = -5;
      const a = 0.4 + 0.4 * Math.sin(this.t * 2 + m.phase);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export const world = new World();

// local dev only: lets tests time and inspect the meadow
if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV) {
  (globalThis as unknown as { __world: World }).__world = world;
}
