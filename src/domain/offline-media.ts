import { EXERCISE_BY_ID } from './catalog';
import type { Session } from './types';

/** 32-bit FNV-1a, as 8 hex characters. */
function fnv(s: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Stable, file-system-safe local name for a remote media file: two hashes of the URL plus its extension. */
export function mediaFileName(uri: string): string {
  const clean = uri.split(/[?#]/)[0];
  const last = clean.split('/').pop() ?? '';
  const dot = last.lastIndexOf('.');
  const ext =
    dot > 0
      ? last
          .slice(dot + 1)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
      : '';
  return `${fnv(clean, 0x811c9dc5)}${fnv(clean, 0x2166136f)}.${ext || 'bin'}`;
}

/** Remote videos and pictures the given sessions show, each once, in the order they first appear. */
export function sessionMedia(sessions: Session[]): {
  videos: string[];
  images: string[];
} {
  const videos = new Set<string>();
  const images = new Set<string>();
  for (const s of sessions)
    for (const b of s.blocks)
      for (const rx of b.items)
        for (const m of EXERCISE_BY_ID[rx.exerciseId]?.media ?? []) (m.kind === 'video' ? videos : images).add(m.uri);
  return { videos: [...videos], images: [...images] };
}
