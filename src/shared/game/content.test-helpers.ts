// Test-only helpers (re-exports content + a shape key for uniqueness checks).
export * from './content.ts';
import { orientations } from './engine.ts';
import type { BuildingId } from './content.ts';

/** Canonical key of a recipe shape across all rotations/mirrors. */
export function orientationsKey(id: BuildingId): string {
  return orientations(id)
    .map((shape) => shape.map((c) => c.join(',')).join(';'))
    .sort()[0]!;
}
