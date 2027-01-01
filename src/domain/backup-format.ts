import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

import { UserError } from '@/domain/user-error';

export type BackupValue = string | number | null;
export type BackupRow = Record<string, BackupValue>;
export type BackupData = Record<string, BackupRow[]>;

export type Backup = { schemaVersion: number; createdAt: string; data: BackupData };

const FORMAT = 'gymson-backup';
const FORMAT_VERSION = 1;
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, dkLen: 32 };

type Envelope = {
  format: typeof FORMAT;
  formatVersion: number;
  schemaVersion: number;
  createdAt: string;
  /** SHA-256 of the payload text, to catch damaged files. */
  checksum: string;
  /** JSON of BackupData, or hex ciphertext when `encryption` is set. */
  payload: string;
  encryption: { salt: string; nonce: string } | null;
};

export class BackupError extends UserError {
  constructor(
    message: string,
    readonly code: 'invalid' | 'password-required' | 'wrong-password' = 'invalid',
  ) {
    super(message);
  }
}

const deriveKey = (password: string, salt: Uint8Array) =>
  scryptAsync(utf8ToBytes(password.normalize('NFKC')), salt, SCRYPT);

export async function encodeBackup(
  backup: Backup,
  password: string,
  randomBytes: (count: number) => Uint8Array,
): Promise<string> {
  let payload = JSON.stringify(backup.data);
  let encryption: Envelope['encryption'] = null;
  if (password) {
    const salt = randomBytes(16);
    const nonce = randomBytes(24);
    payload = bytesToHex(xchacha20poly1305(await deriveKey(password, salt), nonce).encrypt(utf8ToBytes(payload)));
    encryption = { salt: bytesToHex(salt), nonce: bytesToHex(nonce) };
  }
  const envelope: Envelope = {
    format: FORMAT,
    formatVersion: FORMAT_VERSION,
    schemaVersion: backup.schemaVersion,
    createdAt: backup.createdAt,
    checksum: bytesToHex(sha256(utf8ToBytes(payload))),
    payload,
    encryption,
  };
  return JSON.stringify(envelope);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new BackupError('This is not a Gymson backup file.');
  }
}

/** Checks a file completely and returns its contents. Throws BackupError and changes nothing when it is unusable. */
export async function decodeBackup(text: string, password: string, currentSchema: number): Promise<Backup> {
  const file = parseJson(text);
  if (!isRecord(file) || file.format !== FORMAT) throw new BackupError('This is not a Gymson backup file.');
  const { formatVersion, schemaVersion, createdAt, checksum, payload, encryption } = file;
  if (typeof formatVersion !== 'number' || typeof schemaVersion !== 'number') {
    throw new BackupError('This backup file is damaged.');
  }
  if (formatVersion > FORMAT_VERSION || schemaVersion > currentSchema) {
    throw new BackupError('This backup was made by a newer version of Gymson. Update the app, then restore it.');
  }
  if (
    typeof payload !== 'string' ||
    typeof createdAt !== 'string' ||
    Number.isNaN(Date.parse(createdAt)) ||
    checksum !== bytesToHex(sha256(utf8ToBytes(payload)))
  ) {
    throw new BackupError('This backup file is damaged.');
  }

  let json = payload;
  if (encryption !== null) {
    if (!isRecord(encryption) || typeof encryption.salt !== 'string' || typeof encryption.nonce !== 'string') {
      throw new BackupError('This backup file is damaged.');
    }
    if (!password) throw new BackupError('This backup is protected. Enter its password.', 'password-required');
    try {
      const key = await deriveKey(password, hexToBytes(encryption.salt));
      json = new TextDecoder().decode(xchacha20poly1305(key, hexToBytes(encryption.nonce)).decrypt(hexToBytes(payload)));
    } catch {
      throw new BackupError('That password does not open this backup.', 'wrong-password');
    }
  }

  const data = parseJson(json);
  const isRow = (row: unknown): row is BackupRow =>
    isRecord(row) &&
    Object.values(row).every((value) => value === null || typeof value === 'string' || Number.isFinite(value));
  if (!isRecord(data) || !Object.values(data).every((rows) => Array.isArray(rows) && rows.every(isRow))) {
    throw new BackupError('This backup file is damaged.');
  }
  return { schemaVersion, createdAt, data: data as BackupData };
}
