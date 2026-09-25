import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:phone` serves HTTPS on the LAN (phones only allow camera access over HTTPS).
export default defineConfig(({ mode }) => ({
  plugins: mode === 'phone' ? [basicSsl()] : [],
  server: { host: mode === 'phone' },
  test: { include: ['tests/**/*.test.ts'] },
}));
