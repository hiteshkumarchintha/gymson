import * as DocumentPicker from 'expo-document-picker';

import { UserError } from '@/domain/user-error';

const MAX_BYTES = 200 * 1024 * 1024;

export const canSaveToFolder = false;

/** Downloads the file. */
export async function shareBackup(name: string, text: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser needs the address until the download has started.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const saveBackupToFolder = async (_name: string, _text: string): Promise<boolean> => false;

export async function pickBackup(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', base64: false });
  if (result.canceled) return null;
  const { name, size, file } = result.assets[0];
  if (size !== undefined && size > MAX_BYTES) throw new UserError('This file is too large to be a Gymson backup.');
  return file ? { name, text: await file.text() } : null;
}
