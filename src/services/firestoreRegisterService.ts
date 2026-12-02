import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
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

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function subscribeOfficeSettings(
  uid: string,
  onData: (settings: OfficeSettings | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `officeSettings/${uid}`;
  const ref = doc(db, 'officeSettings', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        uid: String(d.uid || uid),
        officeName: String(d.officeName || DEFAULT_OFFICE_SETTINGS.officeName),
        officeAddress: String(d.officeAddress || ''),
        dispatchPrefix: String(d.dispatchPrefix || 'DSP'),
        receiptPrefix: String(d.receiptPrefix || 'RCP'),
        srPrefix: String(d.srPrefix || 'SR'),
        createdAt: timestampToIso(d.createdAt),
        updatedAt: timestampToIso(d.updatedAt),
      });
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function ensureCloudOfficeSettings(
  uid: string,
  seed?: Partial<OfficeSettings>
): Promise<void> {
  const path = `officeSettings/${uid}`;
  const ref = doc(db, 'officeSettings', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      uid,
      officeName:
        sanitizeString(seed?.officeName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX) ||
        DEFAULT_OFFICE_SETTINGS.officeName,
      officeAddress: sanitizeString(seed?.officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
      dispatchPrefix:
        sanitizeString(seed?.dispatchPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'DSP',
      receiptPrefix:
        sanitizeString(seed?.receiptPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'RCP',
      srPrefix: sanitizeString(seed?.srPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'SR',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudOfficeSettings(
  uid: string,
  settings: OfficeSettings
): Promise<void> {
  const path = `officeSettings/${uid}`;
  const ref = doc(db, 'officeSettings', uid);
  try {
    const snap = await getDoc(ref);
    const payload = {
      officeName:
        sanitizeString(settings.officeName, BLUEPRINT_LIMITS.OFFICE_NAME_MAX) ||
        DEFAULT_OFFICE_SETTINGS.officeName,
      officeAddress: sanitizeString(settings.officeAddress, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
      dispatchPrefix:
        sanitizeString(settings.dispatchPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'DSP',
      receiptPrefix:
        sanitizeString(settings.receiptPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'RCP',
      srPrefix: sanitizeString(settings.srPrefix, BLUEPRINT_LIMITS.PREFIX_MAX) || 'SR',
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeRegisterEntries(
  uid: string,
  onData: (entries: RegisterEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'registerEntries';
  const q = query(collection(db, 'registerEntries'), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: RegisterEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          ownerId: String(d.ownerId || uid),
          registerType: d.registerType as RegisterEntry['registerType'],
          financialYear: String(d.financialYear || ''),
          seqNumber: Number(d.seqNumber || 1),
          autoNumber: String(d.autoNumber || ''),
          entryDate: String(d.entryDate || ''),
          partyName: String(d.partyName || ''),
          subject: String(d.subject || ''),
          assignedTo: String(d.assignedTo || ''),
          dispatchMode: String(d.dispatchMode || 'By Hand'),
          letterRefNo: String(d.letterRefNo || ''),
          remarks: String(d.remarks || ''),
          receivedStatus: (d.receivedStatus as RegisterEntry['receivedStatus']) || 'na',
          receivedBy: String(d.receivedBy || ''),
          receivedAt: String(d.receivedAt || ''),
          signatureDataUrl: String(d.signatureDataUrl || ''),
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        };
      });

      list.sort((a, b) => {
        const dateCmp = b.entryDate.localeCompare(a.entryDate);
        if (dateCmp !== 0) return dateCmp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCloudEntry(
  uid: string,
  input: RegisterEntryInput,
  existingEntries: RegisterEntry[],
  settings: OfficeSettings
): Promise<void> {
  const id = generateEntryId(input.registerType);
  const path = `registerEntries/${id}`;
  const entryDate = BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(input.entryDate)
    ? input.entryDate
    : new Date().toISOString().slice(0, 10);

  const { financialYear, seqNumber, autoNumber } = getNextSeqAndAutoNumber(
    existingEntries,
    input.registerType,
    entryDate,
    settings
  );

  const sig = sanitizeSignatureDataUrl(input.signatureDataUrl);
  const receivedStatus =
    input.registerType === 'dispatch'
      ? input.receivedStatus === 'received'
        ? 'received'
        : 'na'
      : sig || input.receivedStatus === 'received'
        ? 'received'
        : 'pending';

  const nowIso = new Date().toISOString();

  try {
    await setDoc(doc(db, 'registerEntries', id), {
      id,
      ownerId: uid,
      registerType: input.registerType,
      financialYear: sanitizeString(financialYear, BLUEPRINT_LIMITS.FINANCIAL_YEAR_MAX),
      seqNumber,
      autoNumber: sanitizeString(autoNumber, BLUEPRINT_LIMITS.AUTO_NUMBER_MAX),
      entryDate,
      partyName: sanitizeString(input.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX) || '-',
      subject: sanitizeString(input.subject, BLUEPRINT_LIMITS.SUBJECT_MAX) || '-',
      assignedTo: sanitizeString(input.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
      dispatchMode:
        sanitizeString(input.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
      letterRefNo: sanitizeString(input.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
      remarks: sanitizeString(input.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
      receivedStatus,
      receivedBy: sanitizeString(input.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
      receivedAt:
        receivedStatus === 'received'
          ? sanitizeString(input.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX) ||
            nowIso.slice(0, BLUEPRINT_LIMITS.RECEIVED_AT_MAX)
          : '',
      signatureDataUrl: sig,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudEntry(
  entryId: string,
  input: RegisterEntryInput,
  existingEntries: RegisterEntry[],
  settings: OfficeSettings
): Promise<void> {
  const path = `registerEntries/${entryId}`;
  const existing = existingEntries.find((e) => e.id === entryId);
  if (!existing) return;

  const entryDate = BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(input.entryDate)
    ? input.entryDate
    : existing.entryDate;
  const nextFy = getFinancialYearFromDate(entryDate);

  let seqNumber = existing.seqNumber;
  let autoNumber = existing.autoNumber;

  if (existing.registerType !== input.registerType || existing.financialYear !== nextFy) {
    const computed = getNextSeqAndAutoNumber(
      existingEntries,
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

  const sig = sanitizeSignatureDataUrl(input.signatureDataUrl);
  const receivedStatus =
    input.registerType === 'dispatch'
      ? input.receivedStatus === 'received'
        ? 'received'
        : 'na'
      : sig || input.receivedStatus === 'received'
        ? 'received'
        : 'pending';

  const nowIso = new Date().toISOString();

  try {
    await updateDoc(doc(db, 'registerEntries', entryId), {
      registerType: input.registerType,
      financialYear: sanitizeString(nextFy, BLUEPRINT_LIMITS.FINANCIAL_YEAR_MAX),
      seqNumber,
      autoNumber: sanitizeString(autoNumber, BLUEPRINT_LIMITS.AUTO_NUMBER_MAX),
      entryDate,
      partyName: sanitizeString(input.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX) || '-',
      subject: sanitizeString(input.subject, BLUEPRINT_LIMITS.SUBJECT_MAX) || '-',
      assignedTo: sanitizeString(input.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
      dispatchMode:
        sanitizeString(input.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
      letterRefNo: sanitizeString(input.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
      remarks: sanitizeString(input.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
      receivedStatus,
      receivedBy: sanitizeString(input.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
      receivedAt:
        receivedStatus === 'received'
          ? sanitizeString(input.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX) ||
            existing.receivedAt ||
            nowIso.slice(0, BLUEPRINT_LIMITS.RECEIVED_AT_MAX)
          : '',
      signatureDataUrl: sig,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudReceivingSignature(
  entryId: string,
  receivedBy: string,
  signatureDataUrl: string,
  fallbackAssignedTo = ''
): Promise<void> {
  const path = `registerEntries/${entryId}`;
  const cleanSig = sanitizeSignatureDataUrl(signatureDataUrl);
  const cleanReceiver = sanitizeString(receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX);
  const nowIso = new Date().toISOString().slice(0, BLUEPRINT_LIMITS.RECEIVED_AT_MAX);

  try {
    await updateDoc(doc(db, 'registerEntries', entryId), {
      receivedStatus: 'received',
      receivedBy: cleanReceiver || sanitizeString(fallbackAssignedTo, BLUEPRINT_LIMITS.RECEIVED_BY_MAX) || 'Received',
      receivedAt: nowIso,
      signatureDataUrl: cleanSig,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudEntry(entryId: string): Promise<void> {
  const path = `registerEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'registerEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function uploadLocalEntriesToCloud(
  uid: string,
  localEntries: RegisterEntry[],
  cloudEntries: RegisterEntry[]
): Promise<number> {
  const existingIds = new Set(cloudEntries.map((e) => e.id));
  const pending = localEntries.filter((e) => !existingIds.has(e.id));
  if (pending.length === 0) return 0;

  try {
    const chunkSize = 200;
    let uploaded = 0;
    for (let i = 0; i < pending.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = pending.slice(i, i + chunkSize);
      for (const e of chunk) {
        const cleanId = BLUEPRINT_LIMITS.ID_PATTERN.test(e.id) ? e.id : generateEntryId(e.registerType);
        batch.set(doc(db, 'registerEntries', cleanId), {
          id: cleanId,
          ownerId: uid,
          registerType: e.registerType,
          financialYear: sanitizeString(e.financialYear, BLUEPRINT_LIMITS.FINANCIAL_YEAR_MAX),
          seqNumber: Math.max(1, Math.min(BLUEPRINT_LIMITS.SEQ_MAX, Number(e.seqNumber) || 1)),
          autoNumber: sanitizeString(e.autoNumber, BLUEPRINT_LIMITS.AUTO_NUMBER_MAX),
          entryDate: BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(e.entryDate)
            ? e.entryDate
            : new Date().toISOString().slice(0, 10),
          partyName: sanitizeString(e.partyName, BLUEPRINT_LIMITS.PARTY_NAME_MAX) || '-',
          subject: sanitizeString(e.subject, BLUEPRINT_LIMITS.SUBJECT_MAX) || '-',
          assignedTo: sanitizeString(e.assignedTo, BLUEPRINT_LIMITS.ASSIGNED_TO_MAX),
          dispatchMode: sanitizeString(e.dispatchMode, BLUEPRINT_LIMITS.DISPATCH_MODE_MAX) || 'By Hand',
          letterRefNo: sanitizeString(e.letterRefNo, BLUEPRINT_LIMITS.LETTER_REF_MAX),
          remarks: sanitizeString(e.remarks, BLUEPRINT_LIMITS.REMARKS_MAX),
          receivedStatus: e.receivedStatus || 'na',
          receivedBy: sanitizeString(e.receivedBy, BLUEPRINT_LIMITS.RECEIVED_BY_MAX),
          receivedAt: sanitizeString(e.receivedAt, BLUEPRINT_LIMITS.RECEIVED_AT_MAX),
          signatureDataUrl: sanitizeSignatureDataUrl(e.signatureDataUrl),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        uploaded += 1;
      }
      await batch.commit();
    }
    return uploaded;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'registerEntries');
  }
}
