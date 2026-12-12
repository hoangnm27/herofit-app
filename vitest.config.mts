import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Same "@/..." import alias as tsconfig.json, so modules that use it can be tested.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
