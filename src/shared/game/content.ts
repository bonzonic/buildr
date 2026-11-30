/** Materials (the blocks you place) and the 20 countryside buildings recipes make. */

export const MATERIALS = [
  'brick',
  'stone',
  'timber',
  'glass',
  'straw',
] as const;
export type Material = (typeof MATERIALS)[number];

export const MATERIAL_INFO: Record<Material, { name: string; letter: string }> =
  {
    brick: { name: 'Brick', letter: 'B' },
    stone: { name: 'Stone', letter: 'S' },
    timber: { name: 'Timber', letter: 'T' },
    glass: { name: 'Glass', letter: 'G' },
    straw: { name: 'Straw', letter: 'H' },
  };

const LETTER_TO_MATERIAL: Record<string, Material> = Object.fromEntries(
  MATERIALS.map((m) => [MATERIAL_INFO[m].letter, m])
) as Record<string, Material>;

export type BuildingId =
  | 'hearth'
  | 'workshop'
  | 'farmhouse'
  | 'barn'
  | 'windmill'
  | 'bakehouse'
  | 'kiln'
  | 'conservatory'
  | 'apiary'
  | 'ciderpress'
  | 'lookout'
  | 'belltower'
  | 'storehouse'
  | 'stable'
  | 'compost'
  | 'wellhouse'
  | 'bathhouse'
  | 'dovecote'
  | 'lantern'
  | 'lumbermill';

/**
 * Special actions a building gives you once it's built.
 * - swap:  swap two blocks on the plot (one use per building)
 * - move:  move one block to an empty plot (one use per building)
 * - toss:  throw away the block in your hand (one use per building)
 * - stash: unlocks a stash slot to hold a block for later (lasts all game)
 * - peek:  lets you see the next block (lasts all game)
 * - undo:  one extra undo
 */
export type Ability = 'swap' | 'move' | 'toss' | 'stash' | 'peek' | 'undo';

export const ABILITY_INFO: Record<Ability, { name: string; desc: string }> = {
  swap: { name: 'Swap', desc: 'Swap two blocks on the plot (1 use)' },
  move: { name: 'Move', desc: 'Move a block to an empty plot (1 use)' },
  toss: { name: 'Toss', desc: 'Throw away the block in your hand (1 use)' },
  stash: { name: 'Stash', desc: 'Keep a block aside for later' },
  peek: { name: 'Peek', desc: 'See the next block coming' },
  undo: { name: '+1 Undo', desc: 'One extra undo' },
};

export interface Building {
  id: BuildingId;
  name: string;
  points: number;
  /** Rows of letters (see MATERIAL_INFO) with '.' for "not part of the recipe". */
  pattern: string[];
  blurb: string;
  ability?: Ability;
}

export const BUILDINGS: Record<BuildingId, Building> = {
  // ---- 2 blocks
  workshop: {
    id: 'workshop',
    name: 'Workshop',
    points: 1,
    pattern: ['TB'],
    blurb: 'Sawdust and sparks.',
    ability: 'swap',
  },
  compost: {
    id: 'compost',
    name: 'Compost Heap',
    points: 1,
    pattern: ['HH'],
    blurb: 'Nothing goes to waste.',
    ability: 'toss',
  },
  wellhouse: {
    id: 'wellhouse',
    name: 'Well House',
    points: 2,
    pattern: ['SG'],
    blurb: 'Cold, clear water.',
  },
  dovecote: {
    id: 'dovecote',
    name: 'Dovecote',
    points: 2,
    pattern: ['BH'],
    blurb: 'Coos at dawn.',
  },
  lantern: {
    id: 'lantern',
    name: 'Lantern Post',
    points: 1,
    pattern: ['G', 'T'],
    blurb: 'Every neighbour shines: +1 each.',
  },
  // ---- 3 blocks
  hearth: {
    id: 'hearth',
    name: 'Hearth Home',
    points: 3,
    pattern: ['BB', 'T.'],
    blurb: 'Warm walls, a crackling fire.',
  },
  kiln: {
    id: 'kiln',
    name: 'Kiln',
    points: 3,
    pattern: ['BB', '.S'],
    blurb: 'Fires the bricks of tomorrow.',
  },
  farmhouse: {
    id: 'farmhouse',
    name: 'Farmhouse',
    points: 3,
    pattern: ['HB', 'T.'],
    blurb: 'Heart of the fields.',
  },
  barn: {
    id: 'barn',
    name: 'Barn',
    points: 4,
    pattern: ['HH', '.T'],
    blurb: 'Smells like summer.',
  },
  storehouse: {
    id: 'storehouse',
    name: 'Storehouse',
    points: 2,
    pattern: ['TT', 'S.'],
    blurb: 'Room for one more.',
    ability: 'stash',
  },
  stable: {
    id: 'stable',
    name: 'Stable',
    points: 2,
    pattern: ['TH', 'S.'],
    blurb: 'A cart and a patient horse.',
    ability: 'move',
  },
  bathhouse: {
    id: 'bathhouse',
    name: 'Bathhouse',
    points: 4,
    pattern: ['SG', 'S.'],
    blurb: 'Steam on cold mornings.',
  },
  bakehouse: {
    id: 'bakehouse',
    name: 'Bakehouse',
    points: 4,
    pattern: ['BSB'],
    blurb: 'Bread before sunrise.',
  },
  apiary: {
    id: 'apiary',
    name: 'Apiary',
    points: 3,
    pattern: ['HTH'],
    blurb: 'Busy, buzzing, golden.',
  },
  ciderpress: {
    id: 'ciderpress',
    name: 'Cider Press',
    points: 4,
    pattern: ['TGT'],
    blurb: 'Autumn in a bottle.',
  },
  lookout: {
    id: 'lookout',
    name: 'Lookout',
    points: 2,
    pattern: ['S', 'S', 'T'],
    blurb: 'See what comes next.',
    ability: 'peek',
  },
  belltower: {
    id: 'belltower',
    name: 'Bell Tower',
    points: 3,
    pattern: ['S', 'G', 'S'],
    blurb: 'Rings twice for mistakes.',
    ability: 'undo',
  },
  // ---- 4 blocks
  windmill: {
    id: 'windmill',
    name: 'Windmill',
    points: 5,
    pattern: ['HS', 'TH'],
    blurb: 'Turns wind into flour.',
  },
  conservatory: {
    id: 'conservatory',
    name: 'Conservatory',
    points: 6,
    pattern: ['GG', 'TT'],
    blurb: 'Lemons in winter.',
  },
  lumbermill: {
    id: 'lumbermill',
    name: 'Lumber Mill',
    points: 5,
    pattern: ['TTT', '.S.'],
    blurb: 'The saw sings all day.',
  },
};

export const ALL_BUILDINGS = Object.keys(BUILDINGS) as BuildingId[];

/** Combos: bonus points when the two buildings sit side by side (not diagonal). */
export const COMBOS: ReadonlyArray<readonly [BuildingId, BuildingId, number]> =
  [
    ['farmhouse', 'barn', 3],
    ['barn', 'windmill', 2],
    ['windmill', 'bakehouse', 3],
    ['bakehouse', 'hearth', 2],
    ['hearth', 'wellhouse', 2],
    ['wellhouse', 'bathhouse', 3],
    ['workshop', 'kiln', 2],
    ['workshop', 'lumbermill', 2],
    ['kiln', 'bathhouse', 2],
    ['conservatory', 'apiary', 3],
    ['apiary', 'ciderpress', 2],
    ['ciderpress', 'farmhouse', 2],
    ['lookout', 'belltower', 2],
    ['stable', 'farmhouse', 2],
    ['stable', 'storehouse', 2],
    ['storehouse', 'lumbermill', 2],
    ['dovecote', 'belltower', 2],
    ['dovecote', 'farmhouse', 1],
    ['compost', 'conservatory', 2],
  ];

/** The Lantern Post gives +1 for every building next to it (any type). */
export const LANTERN_BONUS = 1;

export function comboBonus(a: BuildingId, b: BuildingId): number {
  let bonus = 0;
  for (const [x, y, pts] of COMBOS) {
    if ((x === a && y === b) || (x === b && y === a)) bonus += pts;
  }
  if (a === 'lantern' && b !== 'lantern') bonus += LANTERN_BONUS;
  if (b === 'lantern' && a !== 'lantern') bonus += LANTERN_BONUS;
  return bonus;
}

export function combosFor(
  id: BuildingId
): Array<{ with: BuildingId; bonus: number }> {
  const out: Array<{ with: BuildingId; bonus: number }> = [];
  for (const [x, y, pts] of COMBOS) {
    if (x === id) out.push({ with: y, bonus: pts });
    else if (y === id) out.push({ with: x, bonus: pts });
  }
  return out;
}

/** Pattern cells as [row, col, material]. */
export function patternCells(
  pattern: readonly string[]
): Array<[number, number, Material]> {
  const out: Array<[number, number, Material]> = [];
  pattern.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const m = LETTER_TO_MATERIAL[ch];
      if (!m) throw new Error(`Unknown pattern letter ${ch}`);
      out.push([r, c, m]);
    });
  });
  return out;
}

export function recipeSize(id: BuildingId): number {
  return patternCells(BUILDINGS[id].pattern).length;
}
