import {
  AppLanguage,
  BLUEPRINT_LIMITS,
  DEFAULT_OFFICE_SETTINGS,
  OfficeSettings,
  RegisterEntry,
  RegisterEntryInput,
} from '../types';
import {
  formatAutoNumber,
  generateEntryId,
  getFinancialYearFromDate,
  getNextSeqAndAutoNumber,
  getPrefixForType,
  sanitizeSignatureDataUrl,
  sanitizeString,
} from '../utils/registerUtils';

const BASE_SETTINGS_KEY = 'dispatch_reg_office_settings_v1';
const BASE_ENTRIES_KEY = 'dispatch_reg_entries_v1';
const LANG_KEY = 'dispatch_reg_lang_v1';

function getSettingsKey(accountId = 'guest'): string {
  return accountId && accountId !== 'guest'
    ? `${BASE_SETTINGS_KEY}__${accountId}`
    : BASE_SETTINGS_KEY;
}

function getEntriesKey(accountId = 'guest'): string {
  return accountId && accountId !== 'guest'
    ? `${BASE_ENTRIES_KEY}__${accountId}`
    : BASE_ENTRIES_KEY;
}

export function getStoredLanguage(): AppLanguage {
  try {
    const val = localStorage.getItem(LANG_KEY);
    return val === 'en' ? 'en' : 'hi';
  } catch {
    return 'hi';
  }
}

export function setStoredLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export function getLocalSettings(accountId = 'guest'): OfficeSettings {
  try {
    const raw = localStorage.getItem(getSettingsKey(accountId));
    if (!raw) return { ...DEFAULT_OFFICE_SETTINGS, uid: accountId || 'local-user' };
    const parsed = JSON.parse(raw) as Partial<OfficeSettings>;
    return {
      uid: accountId || 'local-user',
      officeName:
        sanitizeString(parsed.officeName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX) ||
        DEFAULT_OFFICE_SETTINGS.officeName,
      officeAddress: sanitizeString(parsed.officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
      dispatchPrefix: sanitizeString(parsed.dispatchPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'DSP',
      receiptPrefix: sanitizeString(parsed.receiptPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'RCP',
      srPrefix: sanitizeString(parsed.srPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'SR',
      createdAt: parsed.createdAt || new Date().toISOString(),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { ...DEFAULT_OFFICE_SETTINGS, uid: accountId || 'local-user' };
  }
}

export function saveLocalSettings(
  next: OfficeSettings,
  accountId = 'guest'
): OfficeSettings {
  const now = new Date().toISOString();
  const clean: OfficeSettings = {
    uid: accountId || 'local-user',
    officeName:
      sanitizeString(next.officeName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX) ||
      DEFAULT_OFFICE_SETTINGS.officeName,
    officeAddress: sanitizeString(next.officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
    dispatchPrefix: sanitizeString(next.dispatchPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'DSP',
    receiptPrefix: sanitizeString(next.receiptPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'RCP',
    srPrefix: sanitizeString(next.srPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'SR',
    createdAt: next.createdAt || now,
    updatedAt: now,
  };
  try {
    localStorage.setItem(getSettingsKey(accountId), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
  return clean;
}

export function getLocalEntries(accountId = 'guest'): RegisterEntry[] {
  try {
    const raw = localStorage.getItem(getEntriesKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as RegisterEntry[];
  } catch {
    return [];
  }
}

function persistLocalEntries(entries: RegisterEntry[], accountId = 'guest'): void {
  try {
    localStorage.setItem(getEntriesKey(accountId), JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function createLocalEntry(
  input: RegisterEntryInput,
  settings: OfficeSettings,
  accountId = 'guest'
): { entries: RegisterEntry[]; created: RegisterEntry } {
  const current = getLocalEntries(accountId);
  const entryDate = BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(input.entryDate)
    ? input.entryDate
    : new Date().toISOString().slice(0, 10);

  const { financialYear, seqNumber, autoNumber } = getNextSeqAndAutoNumber(
    current,
    input.registerType,
    entryDate,
    settings
  );

  const now = new Date().toISOString();
  const sig = sanitizeSignatureDataUrl(input.signatureDataUrl);
  const receivedStatus =
    input.registerType === 'dispatch'
      ? input.receivedStatus === 'received'
        ? 'received'
        : 'na'
      : sig || input.receivedStatus === 'received'
        ? 'received'
        : 'pending';

  const created: RegisterEntry = {
    id: generateEntryId(input.registerType),
    ownerId: accountId || 'local-user',
    registerType: input.registerType,
    financialYear,
    seqNumber,
    autoNumber,
    entryDate,
    partyName: sanitizeString(input.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX),
    subject: sanitizeString(input.subject, BLUEPRINT_LIMITS.SUBJECT_MAX),
    assignedTo: sanitizeString(input.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
    dispatchMode: sanitizeString(input.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
    letterRefNo: sanitizeString(input.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
    remarks: sanitizeString(input.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
    receivedStatus,
    receivedBy: sanitizeString(input.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
    receivedAt:
      receivedStatus === 'received'
        ? sanitizeString(input.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX) || now
        : '',
    signatureDataUrl: sig,
    createdAt: now,
    updatedAt: now,
  };

  const next = [created, ...current];
  persistLocalEntries(next, accountId);
  return { entries: next, created };
}

export function updateLocalEntry(
  entryId: string,
  input: RegisterEntryInput,
  settings: OfficeSettings,
  accountId = 'guest'
): RegisterEntry[] {
  const current = getLocalEntries(accountId);
  const existing = current.find((e) => e.id === entryId);
  if (!existing) return current;

  const entryDate = BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(input.entryDate)
    ? input.entryDate
    : existing.entryDate;
  const nextFy = getFinancialYearFromDate(entryDate);

  let seqNumber = existing.seqNumber;
  let autoNumber = existing.autoNumber;

  if (existing.registerType !== input.registerType || existing.financialYear !== nextFy) {
    const computed = getNextSeqAndAutoNumber(
      current,
      input.registerType,
      entryDate,
      settings,
      entryId
    );
    seqNumber = computed.seqNumber;
    autoNumber = computed.autoNumber;
  } else {
    const prefix = getPrefixForType(settings, input.registerType);
    autoNumber = formatAutoNumber(prefix, nextFy, seqNumber);
  }

  const now = new Date().toISOString();
  const sig = sanitizeSignatureDataUrl(input.signatureDataUrl);
  const receivedStatus =
    input.registerType === 'dispatch'
      ? input.receivedStatus === 'received'
        ? 'received'
        : 'na'
      : sig || input.receivedStatus === 'received'
        ? 'received'
        : 'pending';

  const updated: RegisterEntry = {
    ...existing,
    registerType: input.registerType,
    financialYear: nextFy,
    seqNumber,
    autoNumber,
    entryDate,
    partyName: sanitizeString(input.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX),
    subject: sanitizeString(input.subject, BLUEPRINT_LIMITS.SUBJECT_MAX),
    assignedTo: sanitizeString(input.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
    dispatchMode: sanitizeString(input.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
    letterRefNo: sanitizeString(input.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
    remarks: sanitizeString(input.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
    receivedStatus,
    receivedBy: sanitizeString(input.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
    receivedAt:
      receivedStatus === 'received'
        ? sanitizeString(input.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX) || existing.receivedAt || now
        : '',
    signatureDataUrl: sig,
    updatedAt: now,
  };

  const next = current.map((e) => (e.id === entryId ? updated : e));
  persistLocalEntries(next, accountId);
  return next;
}

export function saveLocalReceivingSignature(
  entryId: string,
  receivedBy: string,
  signatureDataUrl: string,
  accountId = 'guest'
): RegisterEntry[] {
  const current = getLocalEntries(accountId);
  const now = new Date().toISOString();
  const cleanSig = sanitizeSignatureDataUrl(signatureDataUrl);
  const cleanReceiver = sanitizeString(receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX);

  const next = current.map((entry) => {
    if (entry.id !== entryId) return entry;
    return {
      ...entry,
      receivedStatus: 'received' as const,
      receivedBy: cleanReceiver || entry.assignedTo || 'Received',
      receivedAt: now.slice(0, BLUEPRINT_LIMITS.RECEIVED_AT_MAX),
      signatureDataUrl: cleanSig,
      updatedAt: now,
    };
  });

  persistLocalEntries(next, accountId);
  return next;
}

export function deleteLocalEntry(entryId: string, accountId = 'guest'): RegisterEntry[] {
  const current = getLocalEntries(accountId);
  const next = current.filter((e) => e.id !== entryId);
  persistLocalEntries(next, accountId);
  return next;
}

export function importLocalBackupData(
  entries: RegisterEntry[],
  settings?: OfficeSettings,
  accountId = 'guest'
): { entries: RegisterEntry[]; settings: OfficeSettings } {
  const current = getLocalEntries(accountId);
  const existingIds = new Set(current.map((e) => e.id));
  const merged = [...current];

  for (const item of entries) {
    if (!item || typeof item !== 'object' || !item.id || existingIds.has(item.id)) continue;
    merged.push({
      id: sanitizeString(item.id, BLUEPRINT_LIMITS.ID_MAX) || generateEntryId(item.registerType || 'reg'),
      ownerId: accountId || 'local-user',
      registerType:
        item.registerType === 'receipt' || item.registerType === 'sr'
          ? item.registerType
          : 'dispatch',
      financialYear:
        sanitizeString(item.financialYear, BLUEPRINT_LIMITS.FINANCIAL_YEAR_MAX) ||
        getFinancialYearFromDate(item.entryDate || new Date().toISOString().slice(0, 10)),
      seqNumber: Math.max(1, Math.min(BLUEPRINT_LIMITS.SEQ_MAX, Number(item.seqNumber) || 1)),
      autoNumber: sanitizeString(item.autoNumber, BLUEPRINT_LIMITS.AUTO_NUMBER_MAX) || 'REG/001',
      entryDate: BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(item.entryDate)
        ? item.entryDate
        : new Date().toISOString().slice(0, 10),
      partyName: sanitizeString(item.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX) || '-',
      subject: sanitizeString(item.subject, BLUEPRINT_LIMITS.SUBJECT_MAX) || '-',
      assignedTo: sanitizeString(item.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
      dispatchMode: sanitizeString(item.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
      letterRefNo: sanitizeString(item.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
      remarks: sanitizeString(item.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
      receivedStatus:
        item.receivedStatus === 'received' || item.receivedStatus === 'pending'
          ? item.receivedStatus
          : 'na',
      receivedBy: sanitizeString(item.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
      receivedAt: sanitizeString(item.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX),
      signatureDataUrl: sanitizeSignatureDataUrl(item.signatureDataUrl),
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: item.updatedAt || new Date().toISOString(),
    });
    existingIds.add(item.id);
  }

  persistLocalEntries(merged, accountId);
  const nextSettings = settings
    ? saveLocalSettings(settings, accountId)
    : getLocalSettings(accountId);
  return { entries: merged, settings: nextSettings };
}
