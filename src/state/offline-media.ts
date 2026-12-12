import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { mediaFileName, sessionMedia } from '@/domain/offline-media';
import type { Session } from '@/domain/types';
import { createMediaQueue } from './media-queue';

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

async function download(uri: string, onProgress: (f: number) => void) {
  const part = new File(mediaDir(), `${mediaFileName(uri)}.part`);
  if (part.exists) part.delete();
  await File.downloadFileAsync(uri, part, {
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

/** Re-renders the caller whenever a download starts, moves or ends. */
export function useMediaQueue(): number {
  return useSyncExternalStore(mediaQueue.subscribe, mediaQueue.version);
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
