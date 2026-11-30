/**
 * Talks to the Devvit server. When the game runs outside Reddit (local
 * preview), the server isn't there, so we fall back to this browser only.
 */
import type { DailyInfo, SubmitResponse } from '../../shared/api';
import type { Move } from '../../shared/game/engine';

export type WithSource<T> = T & { local: boolean };

const bestKey = (date: string) => `buildr:best:${date}`;

function localBest(date: string): number | null {
  try {
    const v = localStorage.getItem(bestKey(date));
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}

function localInfo(date: string): DailyInfo {
  const best = localBest(date);
  return {
    date,
    username: null,
    best,
    rank: best === null ? null : 1,
    players: best === null ? 0 : 1,
    top: best === null ? [] : [{ name: 'you', score: best }],
  };
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, init);
    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('application/json')) return null;
    const data = (await res.json()) as T & { status?: string };
    if (!res.ok || data.status === 'error') return null;
    return data;
  } catch {
    return null;
  }
}

export async function fetchDaily(date: string): Promise<WithSource<DailyInfo>> {
  const data = await getJson<DailyInfo>('/api/daily');
  if (data && data.date === date) return { ...data, local: false };
  return { ...localInfo(date), local: true };
}

export async function submitDaily(
  date: string,
  moves: Move[],
  score: number
): Promise<WithSource<SubmitResponse>> {
  const data = await getJson<SubmitResponse>('/api/daily/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, moves }),
  });
  if (data) return { ...data, local: false };

  const prev = localBest(date);
  const improved = prev === null || score > prev;
  if (improved) {
    try {
      localStorage.setItem(bestKey(date), String(score));
    } catch {
      /* ignore */
    }
  }
  return { ...localInfo(date), score, improved, local: true };
}
