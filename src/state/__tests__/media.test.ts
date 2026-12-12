import { describe, expect, it } from 'vitest';

import { EXERCISES } from '../../domain/catalog';
import { mediaFileName, sessionMedia } from '../../domain/offline-media';
import type { Session } from '../../domain/types';
import { createMediaQueue } from '../media-queue';

const tick = () => new Promise((r) => setTimeout(r, 0));

/** Fake file system: downloads finish only when the test says so. */
function fakeOps() {
  const disk = new Set<string>();
  const pending = new Map<string, { ok: () => void; fail: () => void; progress: (f: number) => void }>();
  const started: string[] = [];
  return {
    disk,
    pending,
    started,
    ops: {
      exists: (u: string) => disk.has(u),
      download: (u: string, onProgress: (f: number) => void) =>
        new Promise<void>((resolve, reject) => {
          started.push(u);
          pending.set(u, {
            ok: () => {
              disk.add(u);
              pending.delete(u);
              resolve();
            },
            fail: () => {
              pending.delete(u);
              reject(new Error('offline'));
            },
            progress: onProgress,
          });
        }),
    },
  };
}

describe('offline media', () => {
  it('names files the same way every time, safely, and keeps the extension', () => {
    const a = 'https://wger.de/media/exercise-video/211/12fa59a1-5578-4b5c-bb23-f71bc98afa09.MP4';
    expect(mediaFileName(a)).toBe(mediaFileName(a));
    expect(mediaFileName(a)).toMatch(/^[0-9a-f]{16}\.mp4$/);
    expect(mediaFileName(a)).not.toBe(mediaFileName(a.replace('211', '212')));
    const names = new Set(
      EXERCISES.flatMap((e) => e.media ?? [])
        .map((m) => m.uri)
        .map(mediaFileName),
    );
    const uris = new Set(EXERCISES.flatMap((e) => e.media ?? []).map((m) => m.uri));
    expect(names.size).toBe(uris.size);
  });

  it('lists each video of the sessions once, in order, apart from pictures', () => {
    const vid = (e: (typeof EXERCISES)[number]) => e.media?.find((m) => m.kind === 'video')?.uri;
    const first = EXERCISES.find((e) => vid(e))!;
    const withVideo = [first, EXERCISES.find((e) => vid(e) && vid(e) !== vid(first))!];
    const withPicture = EXERCISES.find((e) => e.media?.length && e.media.every((m) => m.kind !== 'video'))!;
    const rx = (id: string) => ({ exerciseId: id, sets: 1, restSec: 30 });
    const s: Session = {
      id: 's',
      title: '',
      focus: '',
      estMinutes: 10,
      blocks: [
        {
          kind: 'main',
          title: '',
          items: [rx(withVideo[0].id), rx(withPicture.id), rx(withVideo[1].id), rx(withVideo[0].id)],
        },
      ],
    };
    const { videos, images } = sessionMedia([s, s]);
    expect(videos).toEqual([
      withVideo[0].media!.find((m) => m.kind === 'video')!.uri,
      withVideo[1].media!.find((m) => m.kind === 'video')!.uri,
    ]);
    expect(images).toEqual(withPicture.media!.map((m) => m.uri));
  });

  it('downloads each clip once, two at a time, and reports progress', async () => {
    const f = fakeOps();
    const q = createMediaQueue(f.ops, 2);
    q.request(['a', 'b', 'c', 'a']);
    expect(f.started).toEqual(['a', 'b']);
    expect(q.status('c').state).toBe('queued');
    f.pending.get('a')!.progress(0.456);
    expect(q.status('a')).toEqual({ state: 'downloading', percent: 45 });
    q.request(['a', 'b']);
    expect(f.started).toEqual(['a', 'b']);
    f.pending.get('a')!.ok();
    await tick();
    expect(q.status('a').state).toBe('local');
    expect(f.started).toEqual(['a', 'b', 'c']);
  });

  it('lets the clip on screen start at once, ahead of the background queue', async () => {
    const f = fakeOps();
    const q = createMediaQueue(f.ops, 2);
    q.request(['a', 'b', 'c', 'd']);
    q.request(['d'], { front: true });
    expect(f.started).toEqual(['a', 'b', 'd']);
    expect(q.status('c').state).toBe('queued');
  });

  it('marks a failed download and retries it when asked again', async () => {
    const f = fakeOps();
    const q = createMediaQueue(f.ops, 1);
    q.request(['a']);
    f.pending.get('a')!.fail();
    await tick();
    expect(q.status('a').state).toBe('error');
    q.request(['a'], { front: true });
    expect(q.status('a').state).toBe('downloading');
    f.pending.get('a')!.ok();
    await tick();
    expect(q.status('a').state).toBe('local');
  });

  it('never downloads a clip already on the device', () => {
    const f = fakeOps();
    f.disk.add('a');
    const q = createMediaQueue(f.ops, 2);
    q.request(['a']);
    expect(f.started).toEqual([]);
    expect(q.status('a').state).toBe('local');
  });

  it('forgets clips after a reset, so deleted files are fetched again', async () => {
    const f = fakeOps();
    const q = createMediaQueue(f.ops, 2);
    q.request(['a', 'b', 'c']);
    f.pending.get('a')!.ok();
    await tick();
    f.disk.clear();
    q.reset();
    expect(q.status('a').state).toBe('none');
    expect(q.status('c').state).not.toBe('queued');
  });
});
