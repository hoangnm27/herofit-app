/**
 * Layout decisions from the window size alone, so the same rules cover a phone, an iPad held
 * either way, and an iPad window made narrow by Split View or Stage Manager.
 */
export interface Layout {
  /** at least as wide as a small iPad in portrait */
  wide: boolean;
  /** columns for card lists such as the Library and the plan's sessions */
  columns: 1 | 2;
  /** content width cap, so cards and buttons do not stretch across a large screen */
  contentMax?: number;
  /** wide and landscape: put the exercise media beside the controls during a workout */
  split: boolean;
  /** height of the exercise video or picture */
  mediaHeight: number;
}

export const WIDE_MIN = 700;

export function layoutFor(width: number, height: number): Layout {
  const wide = width >= WIDE_MIN;
  const split = wide && width > height;
  return {
    wide,
    columns: wide ? 2 : 1,
    contentMax: wide ? 1000 : undefined,
    split,
    mediaHeight: split ? Math.min(420, Math.round(height * 0.55)) : wide ? 380 : 240,
  };
}
