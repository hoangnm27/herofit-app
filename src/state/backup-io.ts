import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { backupFileName, localDay, makeBackup, parseBackup, type BackupFile } from '@/domain/backup';
import { useStore } from '@/state/store';

/** Write the backup JSON to the cache folder and open the share sheet (save to Files, Drive, Zalo...). */
export async function exportBackup(): Promise<void> {
  const s = useStore.getState();
  const backup = makeBackup({
    profile: s.profile,
    plan: s.plan,
    overrides: s.overrides,
    logs: s.logs,
    measures: s.measures,
    chat: s.chat,
    reminder: s.reminder,
    ai: s.ai,
    planChanges: s.planChanges,
  });
  const file = new File(Paths.cache, backupFileName());
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Máy không hỗ trợ chia sẻ file.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Lưu file sao lưu HeroFit', UTI: 'public.json' });
  s.markBackedUp();
}

/** Let the user pick a backup file. Returns undefined when they cancel; throws with a readable reason when the file is bad. */
export async function pickBackup(): Promise<BackupFile | undefined> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return undefined;
  const text = await new File(res.assets[0].uri).text();
  const r = parseBackup(text);
  if (!r.ok) throw new Error(r.reason);
  return r.file;
}

/** Replace the app's data with the backup. Any workout in progress is dropped; the API key is untouched. */
export function applyBackup(b: BackupFile): void {
  const d = b.data;
  const cur = useStore.getState();
  useStore.setState({
    profile: d.profile,
    plan: d.plan,
    overrides: d.overrides,
    logs: d.logs,
    measures: d.measures,
    chat: d.chat,
    reminder: d.reminder ?? cur.reminder,
    ai: d.ai ? { provider: d.ai.provider as typeof cur.ai.provider, model: d.ai.model } : cur.ai,
    planChanges: d.planChanges ?? [],
    active: undefined,
    draft: undefined,
    // the user has just picked this file, so it is a backup they hold
    lastBackupAt: new Date().toISOString(),
    backupSnoozedAt: undefined,
  });
}

export const describeBackup = (b: BackupFile) =>
  `Bản sao lưu ngày ${Number.isNaN(Date.parse(b.exportedAt)) ? b.exportedAt.slice(0, 10) : localDay(new Date(b.exportedAt))}: ${b.data.logs.length} buổi tập, ${b.data.measures.length} lần đo${b.data.plan ? ', có kế hoạch' : ''}.`;
