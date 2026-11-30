import './index.css';
import './game/game.css';
import './game/meadow.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BUILDINGS } from '../shared/game/content';
import { dailyConfig, dateKey } from '../shared/game/engine';
import type { DailyInfo } from '../shared/api';
import { BuildingArt } from './game/art';
import { Meadow } from './game/Meadow';
import { fetchDaily } from './game/api';

export const Splash = () => {
  const today = dateKey();
  const cfg = dailyConfig(today);
  const [info, setInfo] = useState<DailyInfo | null>(null);
  useEffect(() => {
    void fetchDaily(today).then(setInfo);
  }, [today]);
  const pretty = new Date(`${today}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <>
      <Meadow light />
      <div className="splash">
        <h1 className="logo">buildr</h1>
        <div className="splash-date">Daily village · {pretty}</div>
        <div className="splash-row">
          {cfg.recipes.map((r) => (
            <div key={r} className="splash-bld" title={BUILDINGS[r].name}>
              <BuildingArt b={r} />
            </div>
          ))}
        </div>
        <button
          className="btn primary"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          Play
        </button>
        <div className="splash-sub">
          {info && info.players > 0
            ? `${info.players} builder${info.players === 1 ? '' : 's'} today`
            : 'Same blocks for everyone. Highest score wins.'}
          {info?.best != null ? ` · your best ${info.best}` : ''}
        </div>
      </div>
    </>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
