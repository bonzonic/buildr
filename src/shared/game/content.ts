/** Materials (the blocks you place) and buildings (what recipes make). */

export const MATERIALS = ['brick', 'stone', 'timber', 'glass', 'straw'] as const;
export type Material = (typeof MATERIALS)[number];

export const MATERIAL_INFO: Record<Material, { name: string; letter: string }> = {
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
  | 'kiln'
  | 'lookout'
  | 'conservatory'
  | 'barn'
  | 'belltower'
  | 'workshop'
  | 'bathhouse'
  | 'lantern'
  | 'windmill';

export interface Building {
  id: BuildingId;
  name: string;
  points: number;
  /** Rows of letters (see MATERIAL_INFO) with '.' for "not part of the recipe". */
  pattern: string[];
  blurb: string;
}

export const BUILDINGS: Record<BuildingId, Building> = {
  workshop: { id: 'workshop', name: 'Workshop', points: 2, pattern: ['TB'], blurb: 'Sawdust and sparks.' },
  lantern: { id: 'lantern', name: 'Lantern Post', points: 2, pattern: ['G', 'T'], blurb: 'Lights the lane.' },
  hearth: { id: 'hearth', name: 'Hearth Home', points: 3, pattern: ['BB', 'T.'], blurb: 'Warm walls, a crackling fire.' },
  kiln: { id: 'kiln', name: 'Kiln', points: 4, pattern: ['BSB'], blurb: 'Fires the bricks of tomorrow.' },
  lookout: { id: 'lookout', name: 'Lookout', points: 4, pattern: ['S', 'S', 'T'], blurb: 'Sees storms coming.' },
  barn: { id: 'barn', name: 'Thatch Barn', points: 4, pattern: ['HH', '.T'], blurb: 'Smells like summer.' },
  bathhouse: { id: 'bathhouse', name: 'Bathhouse', points: 5, pattern: ['SG', 'S.'], blurb: 'Steam on cold mornings.' },
  belltower: { id: 'belltower', name: 'Bell Tower', points: 5, pattern: ['S', 'G', 'S'], blurb: 'Rings in the new day.' },
  conservatory: { id: 'conservatory', name: 'Conservatory', points: 7, pattern: ['GG', 'TT'], blurb: 'Lemons in winter.' },
  windmill: { id: 'windmill', name: 'Windmill', points: 6, pattern: ['HS', 'TH'], blurb: 'Turns wind into bread.' },
};

export const ALL_BUILDINGS = Object.keys(BUILDINGS) as BuildingId[];

/** Pattern cells as [row, col, material]. */
export function patternCells(pattern: readonly string[]): Array<[number, number, Material]> {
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
