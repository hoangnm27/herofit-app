import { describe, expect, it } from 'vitest';

import { layoutFor } from '../layout-rules';

describe('layout by window size', () => {
  it('keeps every phone, the S24 Ultra and the iPhone 17 Pro Max included, on the one-column phone layout', () => {
    for (const [w, h] of [[375, 667], [390, 844], [414, 896], [440, 956], [412, 915]]) {
      expect(layoutFor(w, h)).toEqual({ wide: false, columns: 1, contentMax: undefined, split: false, mediaHeight: 240 });
    }
  });
  it('gives an iPad Air in portrait two columns and a capped content width, without splitting the workout', () => {
    const l = layoutFor(820, 1180);
    expect(l).toMatchObject({ wide: true, columns: 2, contentMax: 1000, split: false, mediaHeight: 380 });
  });
  it('splits the workout screen when the iPad is held sideways', () => {
    const l = layoutFor(1180, 820);
    expect(l.split).toBe(true);
    expect(l.mediaHeight).toBe(420);
  });
  it('falls back to the phone layout for a narrow Split View or Stage Manager window', () => {
    expect(layoutFor(320, 1180).columns).toBe(1);
    expect(layoutFor(507, 820).wide).toBe(false);
    expect(layoutFor(694, 820).wide).toBe(false);
  });
});
