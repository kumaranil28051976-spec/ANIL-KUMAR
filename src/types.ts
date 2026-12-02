export type RegisterType = 'dispatch' | 'receipt' | 'sr';

export type ReceivedStatus = 'na' | 'pending' | 'received';

export type AppLanguage = 'hi' | 'en';

export type ActiveTab = 'dispatch' | 'receipt' | 'sr' | 'reports';

export type StorageMode = 'local' | 'cloud';

export type DispatchMode =
  | 'By Hand'
  | 'Speed Post'
  | 'Registered Post'
  | 'Courier'
  | 'Email'
  | 'WhatsApp / Digital';

export const DISPATCH_MODES: { value: DispatchMode; hi: string; en: string }[] = [
  { value: 'By Hand', hi: 'दस्ती / हाथों-हाथ (By Hand)', en: 'By Hand' },
  { value: 'Speed Post', hi: 'स्पीड पोस्ट (Speed Post)', en: 'Speed Post' },
  { value: 'Registered Post', hi: 'रजिस्टर्ड डाक (Registered Post)', en: 'Registered Post' },
  { value: 'Courier', hi: 'कूरियर (Courier)', en: 'Courier' },
  { value: 'Email', hi: 'ईमेल (Email)', en: 'Email' },
  { value: 'WhatsApp / Digital', hi: 'डिजिटल / व्हाट्सएप', en: 'WhatsApp / Digital' },
];

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  OFFICE_NAME_MAX: 200,
  OFFICE_ADDRESS_MAX: 300,
  PREFIX_MAX: 20,
  FINANCIAL_YEAR_MAX: 20,
  SEQ_MAX: 1000000,
  AUTO_NUMBER_MAX: 60,
  ENTRY_DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  PARTY_NAME_MAX: 240,
  SUBJECT_MAX: 400,
  ASSIGNED_TO_MAX: 200,
  DISPATCH_MODE_MAX: 60,
  LETTER_REF_MAX: 80,
  REMARKS_MAX: 300,
  RECEIVED_BY_MAX: 120,
  RECEIVED_AT_MAX: 40,
  SIGNATURE_DATA_URL_MAX: 180000,
  SIGNATURE_DATA_URL_PATTERN: /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/,
} as const;

export interface OfficeSettings {
  uid: string;
  officeName: string;
  officeAddress: string;
  dispatchPrefix: string;
  receiptPrefix: string;
  srPrefix: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RegisterEntry {
  id: string;
  ownerId: string;
  registerType: RegisterType;
  financialYear: string;
  seqNumber: number;
  autoNumber: string;
  entryDate: string;
  partyName: string;
  subject: string;
  assignedTo: string;
  dispatchMode: string;
  letterRefNo: string;
  remarks: string;
  receivedStatus: ReceivedStatus;
  receivedBy: string;
  receivedAt: string;
  signatureDataUrl: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RegisterEntryInput {
  registerType: RegisterType;
  entryDate: string;
  partyName: string;
  subject: string;
  assignedTo: string;
  dispatchMode: string;
  letterRefNo: string;
  remarks: string;
  receivedStatus: ReceivedStatus;
  receivedBy: string;
  receivedAt: string;
  signatureDataUrl: string;
}

export const DEFAULT_OFFICE_SETTINGS: OfficeSettings = {
  uid: 'local-user',
  officeName: 'कार्यालय डिस्पैच डेस्क',
  officeAddress: 'जनरल ऑफिस / मुख्य पटल',
  dispatchPrefix: 'DSP',
  receiptPrefix: 'RCP',
  srPrefix: 'SR',
};

export interface LocalUserAccount {
  id: string;
  userId: string;
  fullName: string;
  instituteName: string;
  officeAddress: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface LocalAccountSummary {
  id: string;
  userId: string;
  fullName: string;
  instituteName: string;
}
