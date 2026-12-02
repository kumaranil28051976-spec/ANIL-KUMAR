import {
  BLUEPRINT_LIMITS,
  DEFAULT_OFFICE_SETTINGS,
  LocalAccountSummary,
  LocalUserAccount,
} from '../types';
import { generateEntryId, sanitizeString } from '../utils/registerUtils';
import { saveLocalSettings } from './localRegisterService';

const ACCOUNTS_KEY = 'dispatch_reg_accounts_v1';
const SESSION_KEY = 'dispatch_reg_session_v1';

function normalizeUserId(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash for non-HTTPS environments
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function readAccounts(): LocalUserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalUserAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalUserAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage errors
  }
}

export function listSavedAccountSummaries(): LocalAccountSummary[] {
  return readAccounts().map((a) => ({
    id: a.id,
    userId: a.userId,
    fullName: a.fullName,
    instituteName: a.instituteName,
  }));
}

export function getActiveSession(): { mode: 'account'; account: LocalUserAccount } | { mode: 'guest' } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    if (raw === 'guest') return { mode: 'guest' };
    const accounts = readAccounts();
    const found = accounts.find((a) => a.id === raw);
    return found ? { mode: 'account', account: found } : null;
  } catch {
    return null;
  }
}

export function enterGuestSession(): void {
  try {
    localStorage.setItem(SESSION_KEY, 'guest');
  } catch {
    // Ignore storage errors
  }
}

export function clearLocalSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function createLocalAccount(params: {
  fullName: string;
  instituteName: string;
  officeAddress: string;
  userId: string;
  password: string;
}): Promise<LocalUserAccount> {
  const cleanUserId = normalizeUserId(params.userId);
  const cleanName = sanitizeString(params.fullName, 120);
  const cleanInstitute = sanitizeString(params.instituteName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX);
  const cleanAddress = sanitizeString(params.officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX);

  if (!cleanInstitute) {
    throw new Error('INSTITUTE_REQUIRED');
  }
  if (!cleanName) {
    throw new Error('NAME_REQUIRED');
  }
  if (cleanUserId.length < 3) {
    throw new Error('USERID_TOO_SHORT');
  }
  if (params.password.length < 4) {
    throw new Error('PASSWORD_TOO_SHORT');
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.userId === cleanUserId)) {
    throw new Error('USERID_EXISTS');
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(params.password, salt);
  const accountId = generateEntryId('usr');

  const newAccount: LocalUserAccount = {
    id: accountId,
    userId: cleanUserId,
    fullName: cleanName,
    instituteName: cleanInstitute,
    officeAddress: cleanAddress,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };

  writeAccounts([newAccount, ...accounts]);

  // Seed office settings for this newly created ID
  saveLocalSettings(
    {
      ...DEFAULT_OFFICE_SETTINGS,
      uid: accountId,
      officeName: cleanInstitute,
      officeAddress: cleanAddress,
    },
    accountId
  );

  return newAccount;
}

export async function signInLocalAccount(
  userId: string,
  password: string
): Promise<LocalUserAccount> {
  const cleanUserId = normalizeUserId(userId);
  const accounts = readAccounts();
  const found = accounts.find((a) => a.userId === cleanUserId);
  if (!found) {
    throw new Error('INVALID_CREDENTIALS');
  }
  const computed = await hashPassword(password, found.salt);
  if (computed !== found.passwordHash) {
    throw new Error('INVALID_CREDENTIALS');
  }
  try {
    localStorage.setItem(SESSION_KEY, found.id);
  } catch {
    // Ignore storage errors
  }
  return found;
}

export function updateAccountInstituteMetadata(
  accountId: string,
  instituteName: string,
  officeAddress: string
): void {
  const accounts = readAccounts();
  const next = accounts.map((a) =>
    a.id === accountId
      ? {
          ...a,
          instituteName: sanitizeString(instituteName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX) || a.instituteName,
          officeAddress: sanitizeString(officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
        }
      : a
  );
  writeAccounts(next);
}
