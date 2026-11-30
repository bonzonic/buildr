// Local preview of the game in a normal browser (no Reddit / Devvit needed).
// Scores are saved to this browser only. Run: npm run play
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  root: 'src/client',
  publicDir: '../../public',
  plugins: [react(), tailwind()],
  server: { port: 5173, open: '/game.html' },
});
