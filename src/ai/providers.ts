import {
  INTENT_SYSTEM_PROMPT,
  PROFILE_DRAFT_JSON_SCHEMA,
  ProfileDraftSchema,
  parseIntentOffline,
  type ProfileDraft,
} from '@/domain/intent';
import {
  REVIEW_JSON_SCHEMA,
  RawReviewSchema,
  acceptEdits,
  historyDigest,
  optionsDigest,
  type Review,
  type Slot,
} from '@/domain/review';
import type { BodyMeasure, Plan, WorkoutLog } from '@/domain/types';

// Free LLM providers checked on 2026-12-11:
// - Gemini API free tier: JSON schema output supported. Free-tier prompts ARE used by Google to
//   improve its products (aistudio.google.com/docs/pricing). Limits are shown in AI Studio.
// - Groq free plan: OpenAI-compatible API, no training on customer data (Groq docs). Lower Vietnamese quality.
// The key stays on the device (expo-secure-store). This is acceptable only because the app is personal.

export type ProviderId = 'gemini' | 'groq' | 'none';

export interface AiSettings {
  provider: ProviderId;
  model: string;
  apiKey: string;
}

export const DEFAULT_MODELS: Record<Exclude<ProviderId, 'none'>, string> = {
  // Measured 2026-12-11 on a free key: flash-lite-latest answers in about 1 s with good Vietnamese;
  // gemini-flash-latest took 28-42 s and 3.8-flash returned 503 (high demand).
  gemini: 'gemini-flash-lite-latest',
  groq: 'qwen/qwen3.8-27b',
};

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const GROQ = 'https://api.groq.com/openai/v1';
const TIMEOUT_MS = 45_000;

async function post(url: string, body: unknown, headers: Record<string, string>): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message ?? `HTTP ${res.status}`;
      const tooLarge = /too large|max_tokens/i.test(msg);
      throw new AiError(
        res.status === 429 && !tooLarge ? 'Đã hết lượt miễn phí, thử lại sau ít phút.' : msg,
        res.status,
      );
    }
    return json;
  } finally {
    clearTimeout(t);
  }
}

export class AiError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  return JSON.parse(start >= 0 ? cleaned.slice(start, end + 1) : cleaned);
}

/** JSON output: the schema the reply must follow and the most tokens it may use. */
interface JsonMode {
  schema: object;
  maxTokens: number;
}

async function geminiGenerate(s: AiSettings, system: string, history: ChatMessage[], json?: JsonMode): Promise<string> {
  const body: any = {
    systemInstruction: { parts: [{ text: system }] },
    contents: history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
    generationConfig: json
      ? { responseMimeType: 'application/json', responseSchema: json.schema, temperature: 0 }
      : { temperature: 0.6, maxOutputTokens: 1200 },
  };
  const r = await post(`${GEMINI}/models/${encodeURIComponent(s.model)}:generateContent`, body, {
    'x-goog-api-key': s.apiKey,
  });
  const text = r?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
  if (!text) throw new AiError(r?.promptFeedback?.blockReason ? 'Câu hỏi bị bộ lọc an toàn chặn.' : 'AI không trả lời.');
  return text;
}

async function groqGenerate(s: AiSettings, system: string, history: ChatMessage[], json?: JsonMode): Promise<string> {
  const sys = json ? `${system}\nJSON schema:\n${JSON.stringify(json.schema)}` : system;
  const r = await post(
    `${GROQ}/chat/completions`,
    {
      model: s.model,
      messages: [{ role: 'system', content: sys }, ...history.map((m) => ({ role: m.role, content: m.text }))],
      temperature: json ? 0 : 0.6,
      // Groq free tier caps output at 1000 tokens per minute (measured 2026-12-11); a request asking
      // for more is rejected with 429 before it runs.
      max_tokens: json ? json.maxTokens : 800,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    },
    { Authorization: `Bearer ${s.apiKey}` },
  );
  const text = r?.choices?.[0]?.message?.content ?? '';
  if (!text) throw new AiError('AI không trả lời.');
  // some reasoning models wrap their thinking in <think> tags
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

function generate(s: AiSettings, system: string, history: ChatMessage[], json?: JsonMode) {
  if (s.provider === 'gemini') return geminiGenerate(s, system, history, json);
  if (s.provider === 'groq') return groqGenerate(s, system, history, json);
  throw new AiError('Chưa cấu hình AI.');
}

export interface IntentResult {
  draft: ProfileDraft;
  source: 'ai' | 'offline';
  error?: string;
}

/** AI first, offline parser as a floor: fields the AI left empty are filled by keywords. */
export async function extractIntent(text: string, s: AiSettings | null): Promise<IntentResult> {
  const offline = parseIntentOffline(text);
  if (!s || s.provider === 'none' || !s.apiKey) return { draft: offline, source: 'offline' };
  try {
    const raw = await generate(s, INTENT_SYSTEM_PROMPT, [{ role: 'user', text }], { schema: PROFILE_DRAFT_JSON_SCHEMA, maxTokens: 600 });
    const parsed = ProfileDraftSchema.safeParse(extractJson(raw));
    if (!parsed.success) return { draft: offline, source: 'offline', error: 'AI trả về dữ liệu sai định dạng.' };
    const ai = Object.fromEntries(Object.entries(parsed.data).filter(([, v]) => v !== null && v !== undefined));
    return { draft: { ...offline, ...ai }, source: 'ai' };
  } catch (e) {
    return { draft: offline, source: 'offline', error: e instanceof Error ? e.message : String(e) };
  }
}

export const COACH_RULES = `You are HeroFit Coach, a careful fitness coach inside a personal training app.
Reply in the user's language (Vietnamese by default), short and practical, plain text, no markdown tables.
Safety rules you must follow:
- Never diagnose or treat medical conditions. For chest pain, fainting, severe or lasting joint pain, pregnancy complications or eating disorders, tell the user to see a doctor; for chest pain now, call 115.
- Never recommend drugs, steroids, SARMs, fat burners, extreme diets (under 1200 kcal/day for adults), dehydration or training to the point of injury.
- For children: play-based activity, adult supervision, no heavy loads, and be honest that exercise does not raise adult height beyond genetics; sleep, nutrition and daily activity matter.
- Base advice on mainstream evidence (WHO 2020, ACSM, NSCA). Say when evidence is weak or mixed.
- The app's plan engine chooses exercises. If the user wants a different plan, tell them to edit their profile in the app instead of inventing a full program.`;

export async function coachReply(
  s: AiSettings,
  context: string,
  history: ChatMessage[],
): Promise<string> {
  const text = await generate(s, `${COACH_RULES}\n\nUser context:\n${context}`, history.slice(-12));
  return stripMarkdown(text);
}

/** The chat bubble shows plain text; models still emit **bold** and # headings. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*]\s+/gm, '- ');
}

/** Names of models the key can use, for the settings picker. */
export async function listModels(s: AiSettings): Promise<string[]> {
  if (s.provider === 'gemini') {
    const res = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { 'x-goog-api-key': s.apiKey } });
    const j = await res.json();
    if (!res.ok) throw new AiError(j?.error?.message ?? `HTTP ${res.status}`, res.status);
    return (j.models ?? [])
      .filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m: any) => String(m.name).replace(/^models\//, ''));
  }
  if (s.provider === 'groq') {
    const res = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${s.apiKey}` } });
    const j = await res.json();
    if (!res.ok) throw new AiError(j?.error?.message ?? `HTTP ${res.status}`, res.status);
    // Groq also lists speech, TTS and guard models that cannot chat.
    return (j.data ?? [])
      .map((m: any) => String(m.id))
      .filter((id: string) => !/whisper|tts|guard|orpheus|playai|distil/i.test(id));
  }
  return [];
}

const REVIEW_TASK = `Task: review the user's recent training and propose at most 3 changes to the plan's main exercises.
- Propose a change only when the data supports it: pain reports, a stalled best set over 3 or more workouts, sets that look far too easy or too hard, or missed sessions. Proposing no change is a good answer when training is going well.
- "slot" must be a code from the list (e.g. "2.3"). For kind "swap", exerciseId must be one of that slot's allowed options; never invent an exercise.
- kind "sets": change by 1 (1-5). kind "reps": new repsLow/repsHigh within 4 of the current range. kind "seconds": change by at most 15 s.
- Pain in 2 or more recent workouts of an exercise: prefer a swap to an easier option and tell the user to see a doctor if pain continues.
- Count only the weeks since the plan started. If it started 1-2 weeks ago, say it is early and judge gently.
- summary: 2-4 plain sentences in Vietnamese about how training is going, citing numbers. reason: one sentence in Vietnamese citing the data.
- In summary and reason, name exercises by their Vietnamese name. Never write slot codes, exercise ids or the word "slot".
Reply with JSON only.`;

/** AI review of the last weeks; only changes that pass validateEdit come back. */
export async function aiPlanReview(
  s: AiSettings,
  profileContext: string,
  data: { logs: WorkoutLog[]; plan: Plan; slots: Slot[]; measures: BodyMeasure[]; now?: Date },
): Promise<Review> {
  const system = `${COACH_RULES}\n\n${REVIEW_TASK}`;
  const user = [
    `Profile:\n${profileContext}`,
    `History:\n${historyDigest(data.logs, data.plan, data.slots, data.measures, data.now)}`,
    `Allowed swap options per slot:\n${optionsDigest(data.slots)}`,
  ].join('\n\n');
  const raw = await generate(s, system, [{ role: 'user', text: user }], { schema: REVIEW_JSON_SCHEMA, maxTokens: 900 });
  let json: unknown;
  try {
    json = extractJson(raw);
  } catch {
    throw new AiError('AI trả về dữ liệu sai định dạng.');
  }
  const parsed = RawReviewSchema.safeParse(json);
  if (!parsed.success) throw new AiError('AI trả về dữ liệu sai định dạng.');
  // models still slip in the internal slot codes now and then ("slot 1.1"); they mean nothing to the user
  const clean = (t: string) => stripMarkdown(t).replace(/\s*\(?\bslot\s*\d+\.\d+\)?/gi, '').trim();
  const edits = acceptEdits(parsed.data.edits, data.slots).map((e) => ({ ...e, reason: clean(e.reason) }));
  return { summary: clean(parsed.data.summary), edits, source: 'ai' };
}
