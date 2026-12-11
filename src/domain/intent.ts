import { z } from 'zod';

import type { BodyArea, Discipline, Equipment, Experience, Goal, Sex } from './types';

// The AI (or the offline parser below) turns free text into this draft. The engine never
// trusts it blindly: the user confirms every field in the onboarding form before a plan is built.

export const GOALS = ['vtaper', 'muscle', 'fat_loss', 'strength', 'general_fitness', 'flexibility', 'kids_development', 'healthy_aging'] as const;
export const EQUIPMENT = ['dumbbell', 'dumbbell_pair', 'pullup_bar', 'band', 'bench', 'dip_bars', 'kettlebell', 'mat', 'jump_rope'] as const;
export const DISCIPLINES = ['strength', 'calisthenics', 'yoga', 'hiit', 'mobility', 'kids'] as const;
export const BODY_AREAS = ['shoulder', 'lower_back', 'knee', 'wrist', 'elbow', 'neck', 'hip', 'ankle'] as const;

export const ProfileDraftSchema = z.object({
  goal: z.enum(GOALS).nullable().optional(),
  age: z.number().int().min(3).max(100).nullable().optional(),
  sex: z.enum(['male', 'female', 'other']).nullable().optional(),
  experience: z.enum(['beginner', 'intermediate', 'advanced']).nullable().optional(),
  equipment: z.array(z.enum(EQUIPMENT)).nullable().optional(),
  disciplines: z.array(z.enum(DISCIPLINES)).nullable().optional(),
  daysPerWeek: z.number().int().min(1).max(7).nullable().optional(),
  minutesPerSession: z.number().int().min(10).max(180).nullable().optional(),
  problemAreas: z.array(z.enum(BODY_AREAS)).nullable().optional(),
  pregnant: z.boolean().nullable().optional(),
  heightCm: z.number().min(50).max(250).nullable().optional(),
  weightKg: z.number().min(10).max(300).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});
export type ProfileDraft = z.infer<typeof ProfileDraftSchema>;

/** JSON Schema for LLM structured output (Gemini responseSchema / Groq json_schema). */
export const PROFILE_DRAFT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    goal: { type: 'string', enum: [...GOALS], nullable: true },
    age: { type: 'integer', nullable: true },
    sex: { type: 'string', enum: ['male', 'female', 'other'], nullable: true },
    experience: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'], nullable: true },
    equipment: { type: 'array', items: { type: 'string', enum: [...EQUIPMENT] }, nullable: true },
    disciplines: { type: 'array', items: { type: 'string', enum: [...DISCIPLINES] }, nullable: true },
    daysPerWeek: { type: 'integer', nullable: true },
    minutesPerSession: { type: 'integer', nullable: true },
    problemAreas: { type: 'array', items: { type: 'string', enum: [...BODY_AREAS] }, nullable: true },
    pregnant: { type: 'boolean', nullable: true },
    heightCm: { type: 'number', nullable: true },
    weightKg: { type: 'number', nullable: true },
    notes: { type: 'string', nullable: true },
  },
} as const;

export const INTENT_SYSTEM_PROMPT = `You extract a fitness profile from a user's message (Vietnamese or English).
Return JSON only, matching the schema. Use null for anything the user did not say. Never guess age, sex or health facts.
Mapping rules:
- "V-shape", "chữ V", "hero", "vai rộng eo thon", "lưng xô" => goal "vtaper".
- "giảm mỡ/giảm cân" => "fat_loss"; "tăng cơ" => "muscle"; "sức mạnh" => "strength"; "dẻo, yoga" => "flexibility";
  "trẻ em, con tôi, tăng chiều cao" => "kids_development"; "người già, cao tuổi" => "healthy_aging"; otherwise "general_fitness".
- ONE single dumbbell ("1 quả tạ", "một chiếc tạ", "1 dumbbell, không phải 1 cặp") => equipment ["dumbbell"] only.
  A pair => ["dumbbell","dumbbell_pair"]. "xà đơn" => "pullup_bar". "xà kép" => "dip_bars". "dây kháng lực" => "band". "ghế" => "bench".
  "không dụng cụ" => [].
- Disciplines: "tập tại nhà với tạ" => "strength"; "calisthenics" => "calisthenics"; "HIIT, cường độ cao" => "hiit"; "yoga" => "yoga".
- problemAreas only when the user mentions pain or injury in that area.
- notes: one short sentence with anything important that does not fit other fields.`;

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

const has = (t: string, ...patterns: RegExp[]) => patterns.some((p) => p.test(t));

/** Keyword parser used when no AI key is set or the AI call fails. */
export function parseIntentOffline(text: string): ProfileDraft {
  const t = strip(text);
  const d: ProfileDraft = {};

  if (has(t, /chu v\b/, /v[- ]?shape/, /v[- ]?taper/, /\bhero\b/, /vai rong/, /lung xo/, /xo rong/)) d.goal = 'vtaper';
  else if (has(t, /tang chieu cao/, /tre em/, /\bcon (toi|minh|em)\b/, /\bchau\b/, /\bkids?\b/)) d.goal = 'kids_development';
  else if (has(t, /giam mo/, /giam can/, /fat loss/, /lose weight/, /dot mo/)) d.goal = 'fat_loss';
  else if (has(t, /tang co/, /\bmuscle\b/, /\bbulk/, /co bap/)) d.goal = 'muscle';
  else if (has(t, /suc manh/, /\bstrength\b/)) d.goal = 'strength';
  else if (has(t, /deo dai/, /linh hoat/, /flexib/)) d.goal = 'flexibility';
  else if (has(t, /nguoi gia/, /cao tuoi/, /lon tuoi/, /\bsenior\b/)) d.goal = 'healthy_aging';

  const eq = new Set<Equipment>();
  if (has(t, /(1|mot|một) (qua|chiec|cuc)? ?ta( don| tay)?\b/, /\b(1|one|a single) dumb+ell\b/, /ta don/, /ta tay/)) eq.add('dumbbell');
  if (has(t, /(cap|doi|bo|2|hai) (qua )?ta/, /pair of dumb+ells/, /\b2 dumb+ells/)) {
    if (!has(t, /khong phai (1 |mot )?cap/, /not a pair/)) eq.add('dumbbell_pair');
    eq.add('dumbbell');
  }
  if (has(t, /xa don/, /pull[- ]?up bar/, /xa treo/)) eq.add('pullup_bar');
  if (has(t, /xa kep/, /dip (bar|station)/)) eq.add('dip_bars');
  if (has(t, /day khang luc/, /resistance band/, /\bbands?\b/, /day thun/)) eq.add('band');
  if (has(t, /\bghe\b/, /\bbench\b/)) eq.add('bench');
  if (has(t, /ta am/, /kettlebell/)) eq.add('kettlebell');
  if (has(t, /tham( tap| yoga)?\b/, /\bmat\b/)) eq.add('mat');
  if (has(t, /day nhay/, /jump rope/)) eq.add('jump_rope');
  if (eq.size || has(t, /khong (co )?dung cu/, /no equipment/, /bodyweight/)) d.equipment = [...eq];

  const disc = new Set<Discipline>();
  if (eq.has('dumbbell') || has(t, /\bgym\b/)) disc.add('strength');
  if (has(t, /calisthenic/, /xa don xa kep/)) disc.add('calisthenics');
  if (has(t, /\bhiit\b/, /cuong do cao/, /\bcardio\b/)) disc.add('hiit');
  if (has(t, /\byoga\b/)) disc.add('yoga');
  if (has(t, /gian co/, /mobility/, /linh hoat/)) disc.add('mobility');
  if (disc.size) d.disciplines = [...disc];

  const days = t.match(/(\d)\s*(buoi|ngay|lan|days?|sessions?)\s*(\/|moi|mot|a|per|1)?\s*(tuan|week)/);
  if (days) d.daysPerWeek = Number(days[1]);
  const mins = t.match(/(\d{2,3})\s*(phut|p\b|min)/);
  if (mins) d.minutesPerSession = Number(mins[1]);
  const age = t.match(/(\d{1,2})\s*tuoi/) ?? t.match(/(\d{1,2})\s*(years? old|yo\b)/) ?? t.match(/\bage[d]?\s*(\d{1,2})/);
  if (age) d.age = Number(age[1]);

  if (has(t, /\bnu\b/, /phu nu/, /con gai/, /\bfemale\b/, /\bwoman\b/)) d.sex = 'female';
  else if (has(t, /\bnam\b(?! nay)/, /dan ong/, /con trai/, /\bmale\b/, /\bman\b/)) d.sex = 'male';

  if (has(t, /moi (bat dau|tap)/, /chua tap bao gio/, /beginner/, /newbie/, /lau roi khong tap/)) d.experience = 'beginner';
  else if (has(t, /tap (lau|nhieu) nam/, /\badvanced\b/, /[3-9] nam kinh nghiem/)) d.experience = 'advanced';
  else if (has(t, /da tap/, /intermediate/, /[12] nam/)) d.experience = 'intermediate';

  const areas = new Set<BodyArea>();
  const pain = /(dau|chan thuong|injur|pain|thoat vi|dau nhuc)/;
  if (pain.test(t)) {
    if (has(t, /co tay/, /wrist/)) areas.add('wrist');
    if (has(t, /co chan/, /mat ca/, /ankle/)) areas.add('ankle');
    if (has(t, /\bvai\b/, /shoulder/)) areas.add('shoulder');
    if (has(t, /\blung\b/, /back/, /thoat vi/)) areas.add('lower_back');
    if (has(t, /\bgoi\b/, /knee/)) areas.add('knee');
    if (has(t, /khuyu/, /elbow/)) areas.add('elbow');
    if (has(t, /\bhong\b/, /\bhip\b/)) areas.add('hip');
    if (has(t, /\bco\b(?! (tay|chan))/, /\bneck\b/)) areas.add('neck');
  }
  if (areas.size) d.problemAreas = [...areas];
  if (has(t, /mang thai/, /\bbau\b/, /pregnan/)) d.pregnant = true;
  return d;
}

/** Fields the onboarding form must still ask for. */
export function missingFields(d: ProfileDraft): (keyof ProfileDraft)[] {
  const required: (keyof ProfileDraft)[] = ['goal', 'age', 'sex', 'experience', 'equipment', 'daysPerWeek', 'minutesPerSession'];
  return required.filter((k) => d[k] === undefined || d[k] === null);
}

export const LABELS = {
  goal: {
    vtaper: 'Body chữ V (vai rộng, lưng xô, eo gọn)',
    muscle: 'Tăng cơ',
    fat_loss: 'Giảm mỡ',
    strength: 'Tăng sức mạnh',
    general_fitness: 'Khỏe mạnh tổng quát',
    flexibility: 'Dẻo dai, linh hoạt',
    kids_development: 'Trẻ em phát triển thể chất',
    healthy_aging: 'Khỏe mạnh khi lớn tuổi',
  } satisfies Record<Goal, string>,
  equipment: {
    dumbbell: 'Tạ đơn (1 quả)',
    dumbbell_pair: 'Cặp tạ đơn',
    pullup_bar: 'Xà đơn',
    band: 'Dây kháng lực',
    bench: 'Ghế chắc chắn',
    dip_bars: 'Xà kép',
    kettlebell: 'Tạ ấm',
    mat: 'Thảm tập',
    jump_rope: 'Dây nhảy',
  } satisfies Record<Equipment, string>,
  discipline: {
    strength: 'Tập tạ tại nhà',
    calisthenics: 'Calisthenics',
    yoga: 'Yoga',
    hiit: 'HIIT không dụng cụ',
    mobility: 'Giãn cơ, linh hoạt',
    kids: 'Trẻ em',
  } satisfies Record<Discipline, string>,
  experience: { beginner: 'Mới bắt đầu', intermediate: 'Đã tập 6 tháng - 2 năm', advanced: 'Trên 2 năm' } satisfies Record<Experience, string>,
  sex: { male: 'Nam', female: 'Nữ', other: 'Khác' } satisfies Record<Sex, string>,
  area: {
    shoulder: 'Vai',
    lower_back: 'Lưng dưới',
    knee: 'Gối',
    wrist: 'Cổ tay',
    elbow: 'Khuỷu tay',
    neck: 'Cổ',
    hip: 'Hông',
    ankle: 'Cổ chân',
  } satisfies Record<BodyArea, string>,
};
