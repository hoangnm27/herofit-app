import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Live AI checks. Keys come from env (HEROFIT_GEMINI_KEY, HEROFIT_GROQ_KEY), never from files.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  test: { include: ['scripts/ai-live.test.ts'], testTimeout: 90_000 },
});
