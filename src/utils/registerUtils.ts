import * as XLSX from 'xlsx';
import {
  AppLanguage,
  BLUEPRINT_LIMITS,
  OfficeSettings,
  RegisterEntry,
  RegisterType,
} from '../types';

export function getTodayISODate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Financial Year runs from 1 April to 31 March.
 * Example: 2026-04-01 -> "2026-27", 2027-02-15 -> "2026-27", 2027-04-01 -> "2027-28".
 */
export function getFinancialYearFromDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;

  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

export function getFinancialYearPeriodText(fy: string, lang: AppLanguage): string {
  const match = /^(\d{4})-(\d{2})$/.exec(fy);
  if (!match) return fy;
  const startYear = Number(match[1]);
  const endYear = startYear + 1;
  return lang === 'hi'
    ? `1 अप्रैल ${startYear} – 31 मार्च ${endYear}`
    : `01 Apr ${startYear} – 31 Mar ${endYear}`;
}

export function getAvailableFinancialYears(entries: RegisterEntry[]): string[] {
  const set = new Set<string>();
  set.add(getFinancialYearFromDate(getTodayISODate()));
  for (const entry of entries) {
    if (entry.financialYear) {
      set.add(entry.financialYear);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getPrefixForType(settings: OfficeSettings, type: RegisterType): string {
  if (type === 'dispatch') return (settings.dispatchPrefix || 'DSP').trim();
  if (type === 'receipt') return (settings.receiptPrefix || 'RCP').trim();
  return (settings.srPrefix || 'SR').trim();
}

export function formatAutoNumber(prefix: string, fy: string, seqNumber: number): string {
  const cleanPrefix = (prefix || 'REG').trim().slice(0, BLUEPRINT_LIMITS.PREFIX_MAX);
  const paddedSeq = String(seqNumber).padStart(3, '0');
  return `${cleanPrefix}/${fy}/${paddedSeq}`.slice(0, BLUEPRINT_LIMITS.AUTO_NUMBER_MAX);
}

export function getNextSeqAndAutoNumber(
  entries: RegisterEntry[],
  registerType: RegisterType,
  entryDate: string,
  settings: OfficeSettings,
  excludeEntryId?: string
): { financialYear: string; seqNumber: number; autoNumber: string } {
  const financialYear = getFinancialYearFromDate(entryDate);
  let maxSeq = 0;

  for (const entry of entries) {
    if (excludeEntryId && entry.id === excludeEntryId) continue;
    if (entry.registerType === registerType && entry.financialYear === financialYear) {
      if (entry.seqNumber > maxSeq) {
        maxSeq = entry.seqNumber;
      }
    }
  }

  const seqNumber = Math.min(maxSeq + 1, BLUEPRINT_LIMITS.SEQ_MAX);
  const prefix = getPrefixForType(settings, registerType);
  const autoNumber = formatAutoNumber(prefix, financialYear, seqNumber);
  return { financialYear, seqNumber, autoNumber };
}

export function formatDateDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function formatDateTimeDisplay(isoString: string): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function sanitizeString(value: string | undefined | null, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

export function sanitizeSignatureDataUrl(value: string | undefined | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '';
  if (
    trimmed.length <= BLUEPRINT_LIMITS.SIGNATURE_DATA_URL_MAX &&
    BLUEPRINT_LIMITS.SIGNATURE_DATA_URL_PATTERN.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

export function generateEntryId(prefix = 'reg'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'reg';
  const rand = Math.random().toString(36).slice(2, 8);
  const timePart = Date.now().toString(36);
  return `${cleanPrefix}_${timePart}_${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function getRegisterTypeLabel(type: RegisterType, lang: AppLanguage): string {
  if (type === 'dispatch') return lang === 'hi' ? 'डिस्पैच' : 'Dispatch';
  if (type === 'receipt') return lang === 'hi' ? 'प्राप्ति' : 'Receipt';
  return lang === 'hi' ? 'एसआर' : 'SR';
}

export function exportRegisterToExcel(
  entries: RegisterEntry[],
  registerLabel: string,
  officeName: string,
  financialYear: string,
  lang: AppLanguage
): void {
  const rows = entries.map((e, idx) => ({
    [lang === 'hi' ? 'क्र.सं.' : 'S.No.']: idx + 1,
    [lang === 'hi' ? 'रजिस्टर प्रकार' : 'Register Type']: getRegisterTypeLabel(e.registerType, lang),
    [lang === 'hi' ? 'रजिस्टर नंबर' : 'Register No.']: e.autoNumber,
    [lang === 'hi' ? 'दिनांक' : 'Date']: formatDateDisplay(e.entryDate),
    [lang === 'hi' ? 'वित्तीय वर्ष' : 'Financial Year']: e.financialYear,
    [lang === 'hi' ? 'कहाँ भेजा / कहाँ से आया' : 'Destination / Source']: e.partyName,
    [lang === 'hi' ? 'विषय / विवरण (किस संबंध में)' : 'Subject / Description']: e.subject,
    [lang === 'hi' ? 'संबंधित / किसे प्राप्त कराना है' : 'Assigned To / Recipient']: e.assignedTo || '-',
    [lang === 'hi' ? 'माध्यम / पत्र सं.' : 'Mode / Ref No.']: e.letterRefNo
      ? `${e.dispatchMode} (${e.letterRefNo})`
      : e.dispatchMode,
    [lang === 'hi' ? 'प्राप्ति स्थिति' : 'Receiving Status']:
      e.receivedStatus === 'received'
        ? lang === 'hi'
          ? 'प्राप्त (Signed)'
          : 'Received (Signed)'
        : e.receivedStatus === 'pending'
          ? lang === 'hi'
            ? 'लंबित'
            : 'Pending'
          : '-',
    [lang === 'hi' ? 'प्राप्तकर्ता' : 'Received By']: e.receivedBy || '-',
    [lang === 'hi' ? 'हस्ताक्षर' : 'Signature']: e.signatureDataUrl
      ? lang === 'hi'
        ? 'डिजिटल साइन संलग्न'
        : 'Digital Sign Captured'
      : '-',
    [lang === 'hi' ? 'टिप्पणी' : 'Remarks']: e.remarks || '-',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 7 },
    { wch: 14 },
    { wch: 20 },
    { wch: 13 },
    { wch: 14 },
    { wch: 28 },
    { wch: 36 },
    { wch: 24 },
    { wch: 22 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
    { wch: 24 },
  ];

  const workbook = XLSX.utils.book_new();
  const safeSheetName = `${registerLabel}_${financialYear}`.replace(/[:\\/?*[\]]/g, '-').slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName || 'Register');
  const safeOffice = officeName.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 24);
  XLSX.writeFile(workbook, `${safeOffice}_${safeSheetName}.xlsx`);
}

export function exportRegisterToCsv(
  entries: RegisterEntry[],
  filenameBase: string,
  lang: AppLanguage
): void {
  const headers =
    lang === 'hi'
      ? [
          'क्र.सं.',
          'प्रकार',
          'नंबर',
          'दिनांक',
          'वित्तीय वर्ष',
          'कहाँ भेजा / कहाँ से आया',
          'विषय / विवरण',
          'संबंधित / किसे प्राप्त कराना है',
          'माध्यम',
          'पत्र संदर्भ',
          'स्थिति',
          'प्राप्तकर्ता',
          'टिप्पणी',
        ]
      : [
          'S.No.',
          'Type',
          'Auto Number',
          'Date',
          'FY',
          'Destination / Source',
          'Subject / Description',
          'Assigned To',
          'Mode',
          'Letter Ref',
          'Status',
          'Received By',
          'Remarks',
        ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCsv).join(',')];
  entries.forEach((e, idx) => {
    lines.push(
      [
        idx + 1,
        getRegisterTypeLabel(e.registerType, lang),
        e.autoNumber,
        formatDateDisplay(e.entryDate),
        e.financialYear,
        e.partyName,
        e.subject,
        e.assignedTo,
        e.dispatchMode,
        e.letterRefNo,
        e.receivedStatus,
        e.receivedBy,
        e.remarks,
      ]
        .map(escapeCsv)
        .join(',')
    );
  });

  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenameBase}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
