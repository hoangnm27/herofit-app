// Dark-first palette: training happens in gyms and bedrooms at night, and dark screens save battery.
export const C = {
  bg: '#0B0D12',
  surface: '#151922',
  surface2: '#1E2330',
  border: '#2A3040',
  text: '#F5F7FA',
  muted: '#9AA3B2',
  faint: '#5D6676',
  accent: '#FF6B2C',
  accentSoft: '#FF6B2C22',
  good: '#3DDC97',
  goodSoft: '#3DDC9722',
  warn: '#FFB020',
  warnSoft: '#FFB02022',
  bad: '#FF4D4F',
  badSoft: '#FF4D4F22',
  info: '#5B8CFF',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const R = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const T = {
  hero: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.5 },
  h1: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.3 },
  h2: { fontSize: 20, fontWeight: '700' as const },
  h3: { fontSize: 17, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  small: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 0.6 },
  num: { fontSize: 44, lineHeight: 54, fontWeight: '800' as const, fontVariant: ['tabular-nums' as const] },
};
