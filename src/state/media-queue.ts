/**
 * Download queue for exercise videos. Pure logic: the file system is passed in, so it runs in unit tests.
 * Each URL is downloaded once; at most `concurrency` downloads run at a time; a URL asked for with
 * `front` (the clip on screen) jumps ahead of background prefetches.
 */
export type MediaState = 'none' | 'local' | 'queued' | 'downloading' | 'error';

export interface MediaOps {
  exists(uri: string): boolean;
  download(uri: string, onProgress: (fraction: number) => void): Promise<void>;
}

export interface MediaQueue {
  status(uri: string): { state: MediaState; percent: number };
  request(uris: string[], opts?: { front?: boolean }): void;
  /** Drops waiting downloads (running ones finish) and forgets what is on disk, after the files were deleted. */
  reset(): void;
  subscribe(fn: () => void): () => void;
  /** Changes whenever any status changes; for useSyncExternalStore. */
  version(): number;
}

export function createMediaQueue(ops: MediaOps, concurrency = 2): MediaQueue {
  const local = new Set<string>();
  const waiting: string[] = [];
  const running = new Map<string, number>();
  const failed = new Set<string>();
  // the clip on screen may start even when the background slots are full
  const urgent = new Set<string>();
  const listeners = new Set<() => void>();
  let ver = 0;
  let generation = 0;

  const emit = () => {
    ver++;
    listeners.forEach((fn) => fn());
  };

  const isLocal = (uri: string) => {
    if (local.has(uri)) return true;
    if (ops.exists(uri)) {
      local.add(uri);
      return true;
    }
    return false;
  };

  const pump = () => {
    while (waiting.length && (running.size < concurrency || (urgent.has(waiting[0]) && running.size < concurrency + 1))) {
      const uri = waiting.shift()!;
      urgent.delete(uri);
      if (isLocal(uri)) continue;
      const gen = generation;
      running.set(uri, 0);
      ops
        .download(uri, (f) => {
          const pct = Math.max(0, Math.min(99, Math.floor(f * 100)));
          if (running.get(uri) !== pct && running.has(uri)) {
            running.set(uri, pct);
            emit();
          }
        })
        .then(
          () => {
            if (gen === generation) local.add(uri);
          },
          () => {
            failed.add(uri);
          },
        )
        .finally(() => {
          running.delete(uri);
          emit();
          pump();
        });
    }
  };

  return {
    status(uri) {
      if (isLocal(uri)) return { state: 'local', percent: 100 };
      if (running.has(uri)) return { state: 'downloading', percent: running.get(uri)! };
      if (waiting.includes(uri)) return { state: 'queued', percent: 0 };
      if (failed.has(uri)) return { state: 'error', percent: 0 };
      return { state: 'none', percent: 0 };
    },
    request(uris, opts) {
      const add = uris.filter((u) => !isLocal(u) && !running.has(u));
      if (!add.length) return;
      for (const u of add) {
        failed.delete(u);
        const at = waiting.indexOf(u);
        if (at >= 0) waiting.splice(at, 1);
      }
      if (opts?.front) {
        waiting.unshift(...add);
        add.forEach((u) => urgent.add(u));
      } else waiting.push(...add);
      emit();
      pump();
    },
    reset() {
      generation++;
      waiting.length = 0;
      urgent.clear();
      local.clear();
      failed.clear();
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    version: () => ver,
  };
}
