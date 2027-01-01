import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { UserError } from '@/domain/user-error';

const MIME_TYPE = 'application/json';
const MAX_BYTES = 200 * 1024 * 1024;

/** Android can write straight to a chosen folder. On iOS the share sheet offers "Save to Files". */
export const canSaveToFolder = process.env.EXPO_OS === 'android';

export async function shareBackup(name: string, text: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new UserError('This device cannot share files.');
  const folder = new Directory(Paths.cache, 'backups');
  // Removes the previous copy, so old backups do not pile up in the cache.
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const file = new File(folder, name);
  file.create();
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType: MIME_TYPE, UTI: 'public.json', dialogTitle: 'Save your Gymson backup' });
}

/** Returns false when the user closes the folder picker. */
export async function saveBackupToFolder(name: string, text: string): Promise<boolean> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (error instanceof Error && /cancel/i.test(error.message)) return false;
    throw error;
  }
  folder.createFile(name, MIME_TYPE).write(text);
  return true;
}

/** Returns null when the user closes the file picker. */
export async function pickBackup(): Promise<{ name: string; text: string } | null> {
  // Any type: many file apps do not label .json files correctly.
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const { uri, name, size } = result.assets[0];
  if (size !== undefined && size > MAX_BYTES) throw new UserError('This file is too large to be a Gymson backup.');
  const copy = new File(uri);
  try {
    return { name, text: await copy.text() };
  } finally {
    copy.delete();
  }
}
