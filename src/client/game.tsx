import './index.css';
import './game/game.css';
import './game/meadow.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './game/App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
