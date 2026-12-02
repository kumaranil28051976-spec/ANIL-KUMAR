export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 1, name: 'Unverified Email Spoof', collection: 'officeSettings/u1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-User Register List', collection: 'registerEntries', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-User Office Settings Write', collection: 'officeSettings/u1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Field Injection', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 5, name: 'Owner Reassignment Attack', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid RegisterType Enum', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 7, name: 'Non-Positive SeqNumber', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 8, name: 'Invalid Date Format', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 9, name: 'Unsafe Signature URI', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized Signature Payload', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 11, name: 'Client Timestamp Forgery', collection: 'registerEntries/e1', expectedOutcome: 'PERMISSION_DENIED' },
  { id: 12, name: 'Path ID Poisoning', collection: 'registerEntries/' + 'x'.repeat(300), expectedOutcome: 'PERMISSION_DENIED' },
];
