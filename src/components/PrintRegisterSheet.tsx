import React, { useMemo } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  AppLanguage,
  OfficeSettings,
  RegisterEntry,
  RegisterType,
} from '../types';
import {
  exportRegisterToCsv,
  exportRegisterToExcel,
  formatDateDisplay,
  getFinancialYearPeriodText,
  getRegisterTypeLabel,
} from '../utils/registerUtils';

interface PrintRegisterSheetProps {
  reportType: RegisterType;
  onChangeReportType: (type: RegisterType) => void;
  selectedFY: string;
  availableFYs: string[];
  onChangeFY: (fy: string) => void;
  entries: RegisterEntry[];
  settings: OfficeSettings;
  lang: AppLanguage;
}

export const PrintRegisterSheet: React.FC<PrintRegisterSheetProps> = ({
  reportType,
  onChangeReportType,
  selectedFY,
  availableFYs,
  onChangeFY,
  entries,
  settings,
  lang,
}) => {
  const reportEntries = useMemo(() => {
    return entries
      .filter((e) => {
        if (e.financialYear !== selectedFY) return false;
        if (reportType === 'sr') return true;
        return e.registerType === reportType;
      })
      .sort((a, b) => {
        const d = a.entryDate.localeCompare(b.entryDate);
        if (d !== 0) return d;
        return a.seqNumber - b.seqNumber;
      });
  }, [entries, reportType, selectedFY]);

  const registerHeading =
    reportType === 'dispatch'
      ? lang === 'hi'
        ? 'डिस्पैच रजिस्टर (पत्र प्रेषण पंजिका)'
        : 'OFFICIAL DISPATCH REGISTER'
      : reportType === 'receipt'
        ? lang === 'hi'
          ? 'प्राप्ति रजिस्टर (आवक पत्र पंजिका)'
          : 'OFFICIAL RECEIPT REGISTER'
        : lang === 'hi'
          ? 'संपूर्ण एसआर (SR) रजिस्टर पंजिका'
          : 'CONSOLIDATED SR REGISTER';

  return (
    <div className="space-y-4">
      {/* Controls (hidden during print) */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {lang === 'hi' ? 'प्रिंट, PDF और एक्सेल रिपोर्ट' : 'Print, PDF & Excel Reports'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {lang === 'hi'
                ? 'A4 लैंडस्केप में हस्ताक्षर सहित प्रिंट या एक्सेल डाउनलोड करें'
                : 'Print A4 Landscape registers with signatures or export to Excel/CSV'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] rounded-xl transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              {lang === 'hi' ? 'प्रिंट / PDF सेव करें' : 'Print / Save PDF'}
            </button>

            <button
              type="button"
              onClick={() =>
                exportRegisterToExcel(
                  reportEntries,
                  reportType.toUpperCase(),
                  settings.officeName,
                  selectedFY,
                  lang
                )
              }
              disabled={reportEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              Excel
            </button>

            <button
              type="button"
              onClick={() =>
                exportRegisterToCsv(
                  reportEntries,
                  `${reportType}_register_${selectedFY}`,
                  lang
                )
              }
              disabled={reportEntries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'dispatch', hi: 'डिस्पैच', en: 'Dispatch' },
                { id: 'receipt', hi: 'प्राप्ति', en: 'Receipt' },
                { id: 'sr', hi: 'एसआर (सभी)', en: 'SR (All)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeReportType(opt.id)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  reportType === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {lang === 'hi' ? opt.hi : opt.en}
              </button>
            ))}
          </div>

          <select
            value={selectedFY}
            onChange={(e) => onChangeFY(e.target.value)}
            className="w-full px-3.5 py-2 min-h-[44px] text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-xl"
          >
            {availableFYs.map((fy) => (
              <option key={fy} value={fy}>
                {lang === 'hi' ? `वित्तीय वर्ष ${fy}` : `Financial Year ${fy}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Printable Official Sheet */}
      <div className="print-only-container bg-white border border-slate-300 rounded-2xl p-4 sm:p-6 overflow-x-auto">
        <div className="text-center border-b-2 border-slate-800 pb-3 mb-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            {settings.officeName}
          </h2>
          {settings.officeAddress && (
            <p className="text-xs text-slate-600 mt-0.5">{settings.officeAddress}</p>
          )}
          <div className="mt-2 text-sm font-bold text-[#1e3a5f] uppercase tracking-wide">
            {registerHeading}
          </div>
          <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
            {getFinancialYearPeriodText(selectedFY, lang)} ·{' '}
            {lang === 'hi' ? 'कुल प्रविष्टियाँ:' : 'Total Entries:'} {reportEntries.length}
          </div>
        </div>

        <table className="print-table w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-400 px-2 py-2 text-left w-10">
                {lang === 'hi' ? 'क्र.' : 'S.No'}
              </th>
              <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap">
                {lang === 'hi' ? 'नंबर' : 'Register No.'}
              </th>
              <th className="border border-slate-400 px-2 py-2 text-left whitespace-nowrap">
                {lang === 'hi' ? 'दिनांक' : 'Date'}
              </th>
              {reportType === 'sr' && (
                <th className="border border-slate-400 px-2 py-2 text-left">
                  {lang === 'hi' ? 'प्रकार' : 'Type'}
                </th>
              )}
              <th className="border border-slate-400 px-2 py-2 text-left">
                {reportType === 'dispatch'
                  ? lang === 'hi'
                    ? 'जहाँ पत्र जाना है'
                    : 'Destination'
                  : reportType === 'receipt'
                    ? lang === 'hi'
                      ? 'कहाँ से आया है'
                      : 'Source'
                    : lang === 'hi'
                      ? 'प्रेषक / प्रेषिती'
                      : 'Source / Destination'}
              </th>
              <th className="border border-slate-400 px-2 py-2 text-left">
                {lang === 'hi' ? 'विवरण (किस संबंध में)' : 'Subject / Relation'}
              </th>
              <th className="border border-slate-400 px-2 py-2 text-left">
                {lang === 'hi' ? 'संबंधित / माध्यम' : 'Handover To / Mode'}
              </th>
              <th className="border border-slate-400 px-2 py-2 text-left w-36">
                {lang === 'hi' ? 'प्राप्तकर्ता व हस्ताक्षर' : 'Receiver & Sign'}
              </th>
            </tr>
          </thead>
          <tbody>
            {reportEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={reportType === 'sr' ? 8 : 7}
                  className="border border-slate-300 px-4 py-8 text-center text-slate-500"
                >
                  {lang === 'hi'
                    ? 'इस वित्तीय वर्ष में प्रिंट करने के लिए कोई रिकॉर्ड नहीं है।'
                    : 'No records available to print for this financial year.'}
                </td>
              </tr>
            ) : (
              reportEntries.map((e, idx) => (
                <tr key={e.id} className="print-break-inside-avoid align-top">
                  <td className="border border-slate-300 px-2 py-2 font-mono-tabular">
                    {idx + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 font-bold font-mono-tabular whitespace-nowrap">
                    {e.autoNumber}
                  </td>
                  <td className="border border-slate-300 px-2 py-2 font-mono-tabular whitespace-nowrap">
                    {formatDateDisplay(e.entryDate)}
                  </td>
                  {reportType === 'sr' && (
                    <td className="border border-slate-300 px-2 py-2 whitespace-nowrap">
                      {getRegisterTypeLabel(e.registerType, lang)}
                    </td>
                  )}
                  <td className="border border-slate-300 px-2 py-2 font-medium">
                    {e.partyName}
                    {e.letterRefNo ? ` (Ref: ${e.letterRefNo})` : ''}
                  </td>
                  <td className="border border-slate-300 px-2 py-2">
                    {e.subject}
                    {e.remarks ? ` — [${e.remarks}]` : ''}
                  </td>
                  <td className="border border-slate-300 px-2 py-2">
                    <div>{e.assignedTo || '-'}</div>
                    <div className="text-[10px] text-slate-500">{e.dispatchMode}</div>
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {e.signatureDataUrl ? (
                      <div>
                        <img
                          src={e.signatureDataUrl}
                          alt="Sign"
                          className="h-9 w-24 object-contain bg-white"
                        />
                        <div className="text-[10px] font-semibold mt-0.5">
                          {e.receivedBy}
                        </div>
                      </div>
                    ) : (
                      <div className="h-9 flex items-end text-[10px] text-slate-400">
                        {e.receivedBy || (e.receivedStatus === 'pending' ? 'Pending' : '')}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
