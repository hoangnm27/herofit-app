import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { mediaFileName, sessionMedia } from '@/domain/offline-media';
import type { Session } from '@/domain/types';
import { createMediaQueue, type MediaState } from './media-queue';

// Videos live in the document folder, which the system does not clear, so a downloaded plan keeps
// working offline. wger.de serves about 270 KB/s (measured 2026-12-12), so a 9 MB clip takes ~30 s.
let dir: Directory | undefined;
function mediaDir(): Directory {
  if (!dir) {
    dir = new Directory(Paths.document, 'media');
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

const fileFor = (uri: string) => new File(mediaDir(), mediaFileName(uri));

// Wikimedia refuses the default Android HTTP client name (403, measured 2026-12-12) and asks
// clients to name themselves; wger.de accepts it too.
const USER_AGENT = 'HeroFit/1.0 (personal fitness app; https://github.com/hoangnm27/herofit-app)';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// The video server sometimes drops a long download (1 of 10 clips on 2026-12-12), so each clip gets
// three tries before it is marked as failed.
async function download(uri: string, onProgress: (f: number) => void) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await downloadOnce(uri, onProgress);
    } catch (e) {
      if (attempt >= 3) throw e;
      await wait(2000 * attempt);
    }
  }
}

async function downloadOnce(uri: string, onProgress: (f: number) => void) {
  const part = new File(mediaDir(), `${mediaFileName(uri)}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(uri, part, {
    headers: { 'User-Agent': USER_AGENT },
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => totalBytes > 0 && onProgress(bytesWritten / totalBytes),
  });
  const target = fileFor(uri);
  if (target.exists) target.delete();
  // Only a finished download gets the real name, so a cut-off file is never played.
  await part.move(target);
}

export const mediaQueue = createMediaQueue({
  exists: (uri) => fileFor(uri).exists,
  download,
});

/** Local file URI of a downloaded video, if it is on the device. */
export function localVideoUri(uri: string): string | undefined {
  return mediaQueue.status(uri).state === 'local' ? fileFor(uri).uri : undefined;
}

// The React Compiler memoizes plain calls such as mediaQueue.status(uri) on their arguments, so
// a component must read the queue through these hooks, whose values change when the queue does.

/** Download state of one clip; re-renders the caller when it changes. */
export function useMediaStatus(uri: string): { state: MediaState; percent: number } {
  const key = useSyncExternalStore(mediaQueue.subscribe, () => {
    const s = mediaQueue.status(uri);
    return `${s.state}:${s.percent}`;
  });
  const [state, percent] = key.split(':');
  return { state: state as MediaState, percent: Number(percent) };
}

/** Download states of many clips and the bytes on the device; re-renders the caller when they change. */
export function useOfflineSummary(uris: string[]): { states: MediaState[]; bytes: number } {
  const version = useSyncExternalStore(mediaQueue.subscribe, mediaQueue.version);
  return offlineSummary(uris, version);
}

// `version` is only there so a memoizing compiler recomputes this when the queue changes.
function offlineSummary(uris: string[], version: number): { states: MediaState[]; bytes: number } {
  void version;
  return { states: uris.map((u) => mediaQueue.status(u).state), bytes: offlineBytes() };
}

/** Starts downloading every video and picture the sessions use, in session order. */
export function prefetchSessions(sessions: Session[]): void {
  const { videos, images } = sessionMedia(sessions);
  mediaQueue.request(videos);
  if (images.length) Image.prefetch(images, 'disk').catch(() => undefined);
}

/** Bytes used by downloaded videos. */
export function offlineBytes(): number {
  return mediaDir()
    .list()
    .reduce((sum, f) => (f instanceof File && !f.name.endsWith('.part') ? sum + (f.size ?? 0) : sum), 0);
}

export function clearOfflineMedia(): void {
  mediaQueue.reset();
  for (const f of mediaDir().list()) if (f instanceof File && !f.name.endsWith('.part')) f.delete();
  mediaQueue.reset();
}
