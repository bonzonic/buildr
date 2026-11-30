import { Hono } from 'hono';
import { redis, reddit } from '@devvit/web/server';
import type {
  DailyInfo,
  ErrorResponse,
  SubmitRequest,
  SubmitResponse,
} from '../../shared/api';
import {
  dailyConfig,
  dateKey,
  InvalidMove,
  replay,
  scoreBoard,
} from '../../shared/game/engine';

export const api = new Hono();

const lbKey = (date: string) => `lb:${date}`;

async function dailyInfo(
  date: string,
  username: string | null
): Promise<DailyInfo> {
  const key = lbKey(date);
  const [players, topRaw, best, rankAsc] = await Promise.all([
    redis.zCard(key),
    redis.zRange(key, 0, 9, { by: 'rank', reverse: true }),
    username ? redis.zScore(key, username) : Promise.resolve(undefined),
    username ? redis.zRank(key, username) : Promise.resolve(undefined),
  ]);
  return {
    date,
    username,
    best: best ?? null,
    rank: rankAsc === undefined || rankAsc === null ? null : players - rankAsc,
    players,
    top: topRaw.map((r) => ({ name: r.member, score: r.score })),
  };
}

api.get('/daily', async (c) => {
  const username = (await reddit.getCurrentUsername()) ?? null;
  return c.json<DailyInfo>(await dailyInfo(dateKey(), username));
});

api.post('/daily/submit', async (c) => {
  const username = (await reddit.getCurrentUsername()) ?? null;
  if (!username) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Log in to save scores' },
      401
    );
  }
  const body = await c.req.json<SubmitRequest>();
  const today = dateKey();
  if (body.date !== today) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'That puzzle has ended' },
      400
    );
  }
  if (!Array.isArray(body.moves) || body.moves.length > 500) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Bad move list' },
      400
    );
  }

  // Never trust a score from the client: replay the moves with the shared rules.
  let score: number;
  try {
    const final = replay(dailyConfig(today), body.moves);
    if (final.status === 'playing') {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Game not finished' },
        400
      );
    }
    score = scoreBoard(final.board).total;
  } catch (e) {
    const message = e instanceof InvalidMove ? e.message : 'Invalid game';
    return c.json<ErrorResponse>({ status: 'error', message }, 400);
  }

  const key = lbKey(today);
  const previous = await redis.zScore(key, username);
  const improved =
    previous === undefined || previous === null || score > previous;
  if (improved) {
    await redis.zAdd(key, { member: username, score });
    await redis.expire(key, 60 * 60 * 24 * 30);
  }
  const info = await dailyInfo(today, username);
  return c.json<SubmitResponse>({ ...info, score, improved });
});
