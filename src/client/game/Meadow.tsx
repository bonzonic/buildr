import { useEffect, useRef } from 'react';
import { world } from './world';

/** The animated meadow. `light` = fewer details (inline preview). */
export function Meadow({ light = false }: { light?: boolean }) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!back.current) return;
    world.attach(back.current, front.current, light);
    return () => world.detach();
  }, [light]);
  return (
    <>
      <canvas ref={back} className="world-back" aria-hidden="true" />
      <canvas ref={front} className="world-front" aria-hidden="true" />
    </>
  );
}
