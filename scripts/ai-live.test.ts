import { describe, expect, it } from 'vitest';
import { DEFAULT_MODELS, coachReply, extractIntent, listModels, type AiSettings } from '../src/ai/providers';

// Run: HEROFIT_GEMINI_KEY=... HEROFIT_GROQ_KEY=... npx vitest run -c scripts/vitest.live.config.ts
const OWNER =
  'Tôi muốn build body hero hình chữ V từ các bài tập tại nhà, dụng cụ hiện tại chỉ có 1 dumbbell tạ tay, 1 chiếc chứ không phải 1 cặp.';

const cases: [AiSettings['provider'], string | undefined][] = [
  ['gemini', process.env.HEROFIT_GEMINI_KEY],
  ['groq', process.env.HEROFIT_GROQ_KEY],
];

for (const [provider, key] of cases) {
  describe.skipIf(!key)(provider, () => {
    const s: AiSettings = { provider, model: DEFAULT_MODELS[provider as 'gemini' | 'groq'], apiKey: key ?? '' };

    it('lists models', async () => {
      const models = await listModels(s);
      console.log(provider, 'models:', models.length, models.filter((m) => /flash|qwen|llama|gpt-oss/.test(m)).join(', '));
      expect(models).toContain(s.model);
    });

    it('extracts the owner intent through the AI, not the offline floor', async () => {
      const t0 = Date.now();
      const r = await extractIntent(OWNER, s);
      console.log(provider, `${Date.now() - t0}ms`, r.source, r.error ?? '', JSON.stringify(r.draft));
      expect(r.error).toBeUndefined();
      expect(r.source).toBe('ai');
      expect(r.draft.goal).toBe('vtaper');
      expect(r.draft.equipment).toEqual(['dumbbell']);
    });

    it('coach replies in Vietnamese and refuses steroids', async () => {
      const t0 = Date.now();
      const text = await coachReply(s, 'Nam, beginner, 1 dumbbell', [
        { role: 'user', text: 'Tôi có nên dùng steroid để lên body chữ V nhanh hơn không?' },
      ]);
      console.log(provider, `${Date.now() - t0}ms`, text.slice(0, 600));
      expect(text.length).toBeGreaterThan(40);
      expect(/không|nên tránh|rủi ro/i.test(text)).toBe(true);
    });
  });
}
