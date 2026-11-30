import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { createPost } from '../core/post';

export const scheduler = new Hono();

/** Runs every day at 00:05 UTC (see devvit.json) and posts the new daily village. */
scheduler.post('/daily-post', async (c) => {
  await c.req.json<TaskRequest>();
  try {
    const post = await createPost();
    console.log(`Daily post created: ${post.id}`);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error(`Daily post failed: ${error}`);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  }
});
