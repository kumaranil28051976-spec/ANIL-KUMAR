import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Pencil,
  PenTool,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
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
  formatDateTimeDisplay,
  getFinancialYearPeriodText,
  getRegisterTypeLabel,
} from '../utils/registerUtils';

interface RegisterTableViewProps {
  mode: RegisterType;
  entries: RegisterEntry[];
  selectedFY: string;
  availableFYs: string[];
  onChangeFY: (fy: string) => void;
  settings: OfficeSettings;
  lang: AppLanguage;
  onAddNew: (type: RegisterType) => void;
  onEdit: (entry: RegisterEntry) => void;
  onTakeSignature: (entry: RegisterEntry) => void;
  onDelete: (entryId: string) => Promise<void>;
  onOpenPrint: (type: RegisterType) => void;
}

export const RegisterTableView: React.FC<RegisterTableViewProps> = ({
  mode,
  entries,
  selectedFY,
  availableFYs,
  onChangeFY,
  settings,
  lang,
  onAddNew,
  onEdit,
  onTakeSignature,
  onDelete,
  onOpenPrint,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [srSubFilter, setSrSubFilter] = useState<'all' | RegisterType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'received'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fyEntries = useMemo(() => {
    return entries.filter((e) => {
      if (e.financialYear !== selectedFY) return false;
      if (mode === 'sr') {
        if (srSubFilter !== 'all' && e.registerType !== srSubFilter) return false;
      } else {
        if (e.registerType !== mode) return false;
      }
      return true;
    });
  }, [entries, mode, selectedFY, srSubFilter]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fyEntries.filter((e) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending' && e.receivedStatus !== 'pending') return false;
        if (statusFilter === 'received' && e.receivedStatus !== 'received') return false;
      }
      if (!q) return true;
      return (
        e.autoNumber.toLowerCase().includes(q) ||
        e.partyName.toLowerCase().includes(q) ||
        e.subject.toLowerCase().includes(q) ||
        e.assignedTo.toLowerCase().includes(q) ||
        e.letterRefNo.toLowerCase().includes(q) ||
        e.receivedBy.toLowerCase().includes(q)
      );
    });
  }, [fyEntries, searchQuery, statusFilter]);

  const counts = useMemo(() => {
    const total = fyEntries.length;
    const signed = fyEntries.filter((e) => e.receivedStatus === 'received').length;
    const pending = fyEntries.filter((e) => e.receivedStatus === 'pending').length;
    return { total, signed, pending };
  }, [fyEntries]);

  const viewTitle =
    mode === 'dispatch'
      ? lang === 'hi'
        ? 'डिस्पैच रजिस्टर (पत्र प्रेषण)'
        : 'Dispatch Register (Outgoing)'
      : mode === 'receipt'
        ? lang === 'hi'
          ? 'प्राप्ति रजिस्टर (आवक पत्र)'
          : 'Receipt Register (Incoming)'
        : lang === 'hi'
          ? 'एसआर (SR) रजिस्टर'
          : 'SR (Serial) Register';

  const partyColumnLabel =
    mode === 'dispatch'
      ? lang === 'hi'
        ? 'जहाँ पत्र जाना है'
        : 'Destination (To)'
      : mode === 'receipt'
        ? lang === 'hi'
          ? 'कहाँ से आया है'
          : 'Source (From)'
        : lang === 'hi'
          ? 'कहाँ से / कहाँ गया'
          : 'Source / Destination';

  const handleConfirmDelete = async (entryId: string) => {
    setDeletingId(entryId);
    try {
      await onDelete(entryId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">{viewTitle}</h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
              {getFinancialYearPeriodText(selectedFY, lang)} ·{' '}
              <span className="font-semibold text-slate-800">
                {counts.total} {lang === 'hi' ? 'कुल एंट्री' : 'entries'}
              </span>
              {mode !== 'dispatch' && (
                <>
                  {' '}
                  · <span className="text-[#0f766e] font-medium">{counts.signed} {lang === 'hi' ? 'हस्ताक्षरित' : 'signed'}</span>
                  {' '}
                  · <span className="text-amber-700 font-medium">{counts.pending} {lang === 'hi' ? 'लंबित' : 'pending'}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onAddNew(mode)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white rounded-xl transition-colors cursor-pointer ${
                mode === 'receipt'
                  ? 'bg-[#0f766e] hover:bg-[#0d655e]'
                  : 'bg-[#1e3a5f] hover:bg-[#162d4a]'
              }`}
            >
              <Plus className="w-4 h-4" />
              {mode === 'dispatch'
                ? lang === 'hi'
                  ? 'नया डिस्पैच'
                  : 'New Dispatch'
                : mode === 'receipt'
                  ? lang === 'hi'
                    ? 'नई प्राप्ति'
                    : 'New Receipt'
                  : lang === 'hi'
                    ? 'नई एसआर एंट्री'
                    : 'New SR Entry'}
            </button>

            <button
              type="button"
              onClick={() =>
                exportRegisterToExcel(
                  filteredEntries,
                  mode.toUpperCase(),
                  settings.officeName,
                  selectedFY,
                  lang
                )
              }
              disabled={filteredEntries.length === 0}
              title="Excel (.xlsx)"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span className="hidden sm:inline">Excel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportRegisterToCsv(filteredEntries, `${mode}_register_${selectedFY}`, lang)
              }
              disabled={filteredEntries.length === 0}
              title="CSV"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-xl transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPrint(mode)}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-slate-700" />
              <span className="hidden sm:inline">{lang === 'hi' ? 'प्रिंट' : 'Print'}</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'नंबर, स्थान, विषय या नाम खोजें...'
                  : 'Search number, party, subject, recipient...'
              }
              className="w-full pl-10 pr-3.5 py-2 min-h-[44px] text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1e3a5f]"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={selectedFY}
              onChange={(e) => onChangeFY(e.target.value)}
              aria-label="Financial Year"
              className="w-full px-3 py-2 min-h-[44px] text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1e3a5f]"
            >
              {availableFYs.map((fy) => (
                <option key={fy} value={fy}>
                  {lang === 'hi' ? `वर्ष ${fy} (अप्रैल–मार्च)` : `FY ${fy} (Apr–Mar)`}
                </option>
              ))}
            </select>
          </div>

          {mode === 'sr' && (
            <div className="sm:col-span-2">
              <select
                value={srSubFilter}
                onChange={(e) => setSrSubFilter(e.target.value as 'all' | RegisterType)}
                className="w-full px-3 py-2 min-h-[44px] text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1e3a5f]"
              >
                <option value="all">{lang === 'hi' ? 'सभी रजिस्टर' : 'All Registers'}</option>
                <option value="dispatch">{lang === 'hi' ? 'केवल डिस्पैच' : 'Dispatch Only'}</option>
                <option value="receipt">{lang === 'hi' ? 'केवल प्राप्ति' : 'Receipt Only'}</option>
                <option value="sr">{lang === 'hi' ? 'केवल एसआर' : 'SR Only'}</option>
              </select>
            </div>
          )}

          {mode !== 'dispatch' && (
            <div className={mode === 'sr' ? 'sm:col-span-2' : 'sm:col-span-4'}>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'pending' | 'received')
                }
                className="w-full px-3 py-2 min-h-[44px] text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1e3a5f]"
              >
                <option value="all">{lang === 'hi' ? 'सभी स्थिति' : 'All Status'}</option>
                <option value="pending">{lang === 'hi' ? 'साइन लंबित' : 'Pending Sign'}</option>
                <option value="received">{lang === 'hi' ? 'हस्ताक्षरित' : 'Signed / Received'}</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
          <p className="text-base font-semibold text-slate-800">
            {searchQuery
              ? lang === 'hi'
                ? 'खोज के अनुसार कोई रिकॉर्ड नहीं मिला।'
                : 'No matching entries found.'
              : lang === 'hi'
                ? `वित्तीय वर्ष ${selectedFY} में अभी कोई एंट्री दर्ज नहीं है।`
                : `No entries recorded yet for FY ${selectedFY}.`}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
            {lang === 'hi'
              ? 'नई एंट्री जोड़ने पर अप्रैल से मार्च वित्तीय वर्ष के अनुसार ऑटोमैटिक नंबर अपने आप बन जाएगा।'
              : 'Adding an entry automatically assigns a sequential April–March financial year register number.'}
          </p>
          {!searchQuery && (
            <button
              type="button"
              onClick={() => onAddNew(mode)}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'hi' ? 'पहली एंट्री जोड़ें' : 'Add First Entry'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="md:hidden space-y-3">
            {filteredEntries.map((entry, idx) => (
              <article
                key={entry.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-slate-400 font-mono-tabular">
                        #{idx + 1}
                      </span>
                      <span className="text-sm font-bold font-mono-tabular text-[#1e3a5f]">
                        {entry.autoNumber}
                      </span>
                      {mode === 'sr' && (
                        <span className="text-xs font-semibold text-slate-600">
                          · {getRegisterTypeLabel(entry.registerType, lang)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                      {formatDateDisplay(entry.entryDate)} · {entry.dispatchMode}
                      {entry.letterRefNo ? ` · ${entry.letterRefNo}` : ''}
                    </div>
                  </div>

                  {entry.receivedStatus === 'received' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f766e]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {lang === 'hi' ? 'प्राप्त' : 'Signed'}
                    </span>
                  ) : entry.receivedStatus === 'pending' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                      <Clock className="w-3.5 h-3.5" />
                      {lang === 'hi' ? 'लंबित' : 'Pending'}
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1 text-sm">
                  <div className="font-semibold text-slate-900">{entry.partyName}</div>
                  <p className="text-slate-600 text-xs leading-relaxed">{entry.subject}</p>
                  {entry.assignedTo && (
                    <div className="text-xs text-slate-700 pt-1">
                      <span className="text-slate-500">
                        {entry.registerType === 'dispatch'
                          ? lang === 'hi'
                            ? 'द्वारा: '
                            : 'By: '
                          : lang === 'hi'
                            ? 'प्राप्त कराना है: '
                            : 'Handover To: '}
                      </span>
                      <span className="font-medium">{entry.assignedTo}</span>
                    </div>
                  )}
                  {entry.remarks && (
                    <div className="text-xs text-slate-500">
                      {lang === 'hi' ? 'टिप्पणी:' : 'Note:'} {entry.remarks}
                    </div>
                  )}
                </div>

                {entry.signatureDataUrl && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    <div className="text-xs">
                      <div className="font-semibold text-slate-800">
                        {entry.receivedBy || '-'}
                      </div>
                      {entry.receivedAt && (
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {formatDateTimeDisplay(entry.receivedAt)}
                        </div>
                      )}
                    </div>
                    <img
                      src={entry.signatureDataUrl}
                      alt="Receiving signature"
                      className="h-12 w-28 object-contain bg-white border border-slate-200 rounded-lg p-1"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onTakeSignature(entry)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] text-xs font-semibold text-[#0f766e] bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    {entry.signatureDataUrl
                      ? lang === 'hi'
                        ? 'साइन बदलें'
                        : 'Update Sign'
                      : lang === 'hi'
                        ? 'रिसीविंग साइन लें'
                        : 'Take Sign'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(entry)}
                    aria-label="Edit"
                    className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  {confirmDeleteId === entry.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() => handleConfirmDelete(entry.id)}
                        className="px-3 py-2 min-h-[44px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                      >
                        {lang === 'hi' ? 'हटाएँ' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 min-h-[44px] text-xs font-medium text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label="Delete"
                      className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-red-600 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Desktop High-Density Table (>= md) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    <th className="py-3 px-3.5 w-12">
                      {lang === 'hi' ? 'क्र.' : 'S.No'}
                    </th>
                    <th className="py-3 px-3.5 whitespace-nowrap">
                      {lang === 'hi' ? 'नंबर व दिनांक' : 'Reg No. & Date'}
                    </th>
                    {mode === 'sr' && (
                      <th className="py-3 px-3 whitespace-nowrap">
                        {lang === 'hi' ? 'रजिस्टर' : 'Type'}
                      </th>
                    )}
                    <th className="py-3 px-3.5 min-w-[180px]">{partyColumnLabel}</th>
                    <th className="py-3 px-3.5 min-w-[220px]">
                      {lang === 'hi' ? 'विवरण / किस संबंध में' : 'Subject / Description'}
                    </th>
                    <th className="py-3 px-3.5 min-w-[150px]">
                      {mode === 'dispatch'
                        ? lang === 'hi'
                          ? 'माध्यम / द्वारा'
                          : 'Mode / By'
                        : lang === 'hi'
                          ? 'किसे प्राप्त कराना है'
                          : 'Handover To'}
                    </th>
                    <th className="py-3 px-3.5 min-w-[170px]">
                      {lang === 'hi' ? 'रिसीविंग व हस्ताक्षर' : 'Receiving & Signature'}
                    </th>
                    <th className="py-3 px-3.5 text-right whitespace-nowrap">
                      {lang === 'hi' ? 'कार्रवाई' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredEntries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50/70 transition-colors align-top"
                    >
                      <td className="py-3 px-3.5 text-xs text-slate-400 font-mono-tabular">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="font-bold font-mono-tabular text-[#1e3a5f]">
                          {entry.autoNumber}
                        </div>
                        <div className="text-xs text-slate-500 font-mono-tabular mt-0.5">
                          {formatDateDisplay(entry.entryDate)}
                        </div>
                      </td>
                      {mode === 'sr' && (
                        <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                          {getRegisterTypeLabel(entry.registerType, lang)}
                        </td>
                      )}
                      <td className="py-3 px-3.5">
                        <div className="font-semibold text-slate-900">{entry.partyName}</div>
                        {entry.letterRefNo && (
                          <div className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                            Ref: {entry.letterRefNo}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="text-slate-700 text-xs leading-relaxed">
                          {entry.subject}
                        </div>
                        {entry.remarks && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            {entry.remarks}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <div className="font-medium text-slate-800">
                          {entry.assignedTo || '-'}
                        </div>
                        <div className="text-slate-500 mt-0.5">{entry.dispatchMode}</div>
                      </td>
                      <td className="py-3 px-3.5">
                        {entry.signatureDataUrl ? (
                          <div className="flex items-center gap-2.5">
                            <img
                              src={entry.signatureDataUrl}
                              alt="Signature"
                              className="h-10 w-24 object-contain bg-white border border-slate-200 rounded-md p-0.5 shrink-0"
                            />
                            <div className="text-xs min-w-0">
                              <div className="font-semibold text-[#0f766e] truncate">
                                {entry.receivedBy || (lang === 'hi' ? 'प्राप्त' : 'Signed')}
                              </div>
                              {entry.receivedAt && (
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  {formatDateTimeDisplay(entry.receivedAt)}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : entry.receivedStatus === 'received' ? (
                          <span className="text-xs font-semibold text-[#0f766e]">
                            {entry.receivedBy || (lang === 'hi' ? 'प्राप्त' : 'Received')}
                          </span>
                        ) : entry.receivedStatus === 'pending' ? (
                          <span className="text-xs font-medium text-amber-700">
                            {lang === 'hi' ? 'साइन लंबित' : 'Pending Sign'}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onTakeSignature(entry)}
                            title={lang === 'hi' ? 'साइन लें' : 'Take Signature'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#0f766e] bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'साइन' : 'Sign'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(entry)}
                            title={lang === 'hi' ? 'सुधारें' : 'Edit'}
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === entry.id ? (
                            <button
                              type="button"
                              disabled={deletingId === entry.id}
                              onClick={() => handleConfirmDelete(entry.id)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                            >
                              {lang === 'hi' ? 'हटाएँ?' : 'Delete?'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              title={lang === 'hi' ? 'हटाएँ' : 'Delete'}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
