import { describe, expect, it } from 'vitest';

import { deloadSafe, type ProgressSuggestion } from '../progression';
import type { Prescription } from '../types';

const stored: Prescription = { exerciseId: 'db_row', sets: 3, reps: [8, 12], rir: 2, restSec: 90 };
// built on the deload session (2 sets), as finishWorkout sees it
const addSet: ProgressSuggestion = { action: 'add_set', next: { ...stored, sets: 3 }, message: '' };
const reduce: ProgressSuggestion = { action: 'reduce', next: { ...stored, sets: 1 }, message: '' };
const swap: ProgressSuggestion = { action: 'easier_variant', next: { ...stored, sets: 2, exerciseId: 'band_row' }, message: '' };

describe('deloadSafe', () => {
  it('passes suggestions through outside a deload week', () => {
    expect(deloadSafe(stored, addSet, false)).toBe(addSet);
  });

  it('keeps the stored prescription in a deload week', () => {
    const s = deloadSafe(stored, addSet, true);
    expect(s.action).toBe('hold');
    expect(s.next).toEqual(stored);
  });

  it('still acts on pain, from the stored sets', () => {
    expect(deloadSafe(stored, reduce, true).next.sets).toBe(2);
    expect(deloadSafe(stored, swap, true).next).toEqual({ ...stored, exerciseId: 'band_row', tempo: undefined });
  });
});
