import { reddit } from '@devvit/web/server';
import { dateKey } from '../../shared/game/engine';

export const createPost = async () => {
  const today = new Date();
  const pretty = today.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return await reddit.submitCustomPost({
    title: `buildr · Daily village · ${pretty}`,
    postData: { date: dateKey(today) },
  });
};
