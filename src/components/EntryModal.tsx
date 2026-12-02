import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, PenTool, X } from 'lucide-react';
import {
  AppLanguage,
  BLUEPRINT_LIMITS,
  DISPATCH_MODES,
  OfficeSettings,
  RegisterEntry,
  RegisterEntryInput,
  RegisterType,
} from '../types';
import {
  formatAutoNumber,
  getFinancialYearFromDate,
  getFinancialYearPeriodText,
  getNextSeqAndAutoNumber,
  getPrefixForType,
  getTodayISODate,
} from '../utils/registerUtils';
import { SignaturePad } from './SignaturePad';

interface EntryModalProps {
  isOpen: boolean;
  defaultType: RegisterType;
  editingEntry: RegisterEntry | null;
  allEntries: RegisterEntry[];
  settings: OfficeSettings;
  lang: AppLanguage;
  onClose: () => void;
  onSave: (input: RegisterEntryInput, editingId?: string) => Promise<void>;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  defaultType,
  editingEntry,
  allEntries,
  settings,
  lang,
  onClose,
  onSave,
}) => {
  const [registerType, setRegisterType] = useState<RegisterType>(defaultType);
  const [entryDate, setEntryDate] = useState(getTodayISODate());
  const [partyName, setPartyName] = useState('');
  const [subject, setSubject] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dispatchMode, setDispatchMode] = useState('By Hand');
  const [letterRefNo, setLetterRefNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [captureSignNow, setCaptureSignNow] = useState(false);
  const [receivedBy, setReceivedBy] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setRegisterType(editingEntry.registerType);
      setEntryDate(editingEntry.entryDate);
      setPartyName(editingEntry.partyName);
      setSubject(editingEntry.subject);
      setAssignedTo(editingEntry.assignedTo);
      setDispatchMode(editingEntry.dispatchMode || 'By Hand');
      setLetterRefNo(editingEntry.letterRefNo || '');
      setRemarks(editingEntry.remarks || '');
      const hasSig = Boolean(editingEntry.signatureDataUrl || editingEntry.receivedStatus === 'received');
      setCaptureSignNow(hasSig);
      setReceivedBy(editingEntry.receivedBy || '');
      setSignatureDataUrl(editingEntry.signatureDataUrl || '');
    } else {
      setRegisterType(defaultType);
      setEntryDate(getTodayISODate());
      setPartyName('');
      setSubject('');
      setAssignedTo('');
      setDispatchMode('By Hand');
      setLetterRefNo('');
      setRemarks('');
      setCaptureSignNow(false);
      setReceivedBy('');
      setSignatureDataUrl('');
    }
    setError('');
  }, [isOpen, defaultType, editingEntry]);

  const numberPreview = useMemo(() => {
    const validDate = BLUEPRINT_LIMITS.ENTRY_DATE_PATTERN.test(entryDate)
      ? entryDate
      : getTodayISODate();
    const fy = getFinancialYearFromDate(validDate);

    if (
      editingEntry &&
      editingEntry.registerType === registerType &&
      editingEntry.financialYear === fy
    ) {
      const prefix = getPrefixForType(settings, registerType);
      return {
        financialYear: fy,
        autoNumber: formatAutoNumber(prefix, fy, editingEntry.seqNumber),
      };
    }
    return getNextSeqAndAutoNumber(
      allEntries,
      registerType,
      validDate,
      settings,
      editingEntry?.id
    );
  }, [allEntries, editingEntry, entryDate, registerType, settings]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyName.trim()) {
      setError(
        lang === 'hi'
          ? registerType === 'dispatch'
            ? 'कृपया लिखें कि पत्र कहाँ जाना है।'
            : 'कृपया लिखें कि पत्र कहाँ से आया है।'
          : 'Please enter the destination or source.'
      );
      return;
    }
    if (!subject.trim()) {
      setError(
        lang === 'hi'
          ? 'कृपया पत्र का विवरण / विषय दर्ज करें।'
          : 'Please enter the subject / description.'
      );
      return;
    }

    setSaving(true);
    setError('');
    try {
      const hasSignature = Boolean(signatureDataUrl);
      const isReceived = captureSignNow && (hasSignature || Boolean(receivedBy.trim()));
      await onSave(
        {
          registerType,
          entryDate,
          partyName: partyName.trim(),
          subject: subject.trim(),
          assignedTo: assignedTo.trim(),
          dispatchMode,
          letterRefNo: letterRefNo.trim(),
          remarks: remarks.trim(),
          receivedStatus:
            registerType === 'dispatch'
              ? isReceived
                ? 'received'
                : 'na'
              : isReceived
                ? 'received'
                : 'pending',
          receivedBy: isReceived ? (receivedBy.trim() || assignedTo.trim()) : '',
          receivedAt: isReceived ? new Date().toISOString().slice(0, 40) : '',
          signatureDataUrl: captureSignNow ? signatureDataUrl : '',
        },
        editingEntry?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry');
    } finally {
      setSaving(false);
    }
  };

  const partyLabel =
    registerType === 'dispatch'
      ? lang === 'hi'
        ? 'जहाँ पत्र जाना है (प्रेषिती / पता) *'
        : 'Where Letter is Going (Destination) *'
      : registerType === 'receipt'
        ? lang === 'hi'
          ? 'कहाँ से पत्र आया है (प्रेषक / विभाग) *'
          : 'Where Letter Came From (Source) *'
        : lang === 'hi'
          ? 'विभाग / प्रेषक / प्रेषिती *'
          : 'Office / Party Name *';

  const subjectLabel =
    lang === 'hi'
      ? 'विवरण / किस संबंध में है (Subject) *'
      : 'Description / Subject (In Relation To) *';

  const assignedLabel =
    registerType === 'dispatch'
      ? lang === 'hi'
        ? 'संबंधित अधिकारी / भेजने वाले (Optional)'
        : 'Prepared / Dispatched By (Optional)'
      : lang === 'hi'
        ? 'किसको यह प्राप्त कराना है (संबंधित) *'
        : 'To Be Delivered To (Concerned Person)';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] sm:p-4">
      <div className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[94vh] flex flex-col pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {editingEntry
                ? lang === 'hi'
                  ? 'रजिस्टर एंट्री सुधारें'
                  : 'Edit Register Entry'
                : lang === 'hi'
                  ? 'नई रजिस्टर एंट्री दर्ज करें'
                  : 'New Register Entry'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {getFinancialYearPeriodText(numberPreview.financialYear, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Register type selector */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'dispatch', hi: 'डिस्पैच', en: 'Dispatch' },
                { id: 'receipt', hi: 'प्राप्ति', en: 'Receipt' },
                { id: 'sr', hi: 'एसआर', en: 'SR' },
              ] as const
            ).map((tab) => {
              const active = registerType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRegisterType(tab.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? tab.id === 'dispatch'
                        ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                        : tab.id === 'receipt'
                          ? 'bg-[#0f766e] text-white border-[#0f766e]'
                          : 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'hi' ? tab.hi : tab.en}
                </button>
              );
            })}
          </div>

          {/* Live Automatic Number & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#f7f6f2] border border-slate-200 rounded-xl p-3.5">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {lang === 'hi'
                  ? 'ऑटोमैटिक रजिस्टर नंबर (अप्रैल–मार्च)'
                  : 'Automatic Register No. (Apr–Mar)'}
              </span>
              <div className="mt-1 text-lg font-bold font-mono-tabular text-[#1e3a5f]">
                {numberPreview.autoNumber}
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {lang === 'hi' ? 'वित्तीय वर्ष:' : 'FY:'} {numberPreview.financialYear}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  {lang === 'hi' ? 'दिनांक (Date) *' : 'Entry Date *'}
                </span>
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                required
              />
            </div>
          </div>

          {/* Party Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {partyLabel}
            </label>
            <input
              type="text"
              value={partyName}
              maxLength={BLUEPRINT_LIMITS.PARTY_NAME_MAX}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder={
                registerType === 'dispatch'
                  ? lang === 'hi'
                    ? 'उदा. प्राविधिक शिक्षा परिषद, लखनऊ / जिलाधिकारी कार्यालय'
                    : 'e.g. Directorate of Technical Education / District Office'
                  : lang === 'hi'
                    ? 'उदा. शासन / निदेशालय / परीक्षा नियंत्रक'
                    : 'e.g. Secretariat / Directorate / Regional Office'
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              required
            />
          </div>

          {/* Subject / Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {subjectLabel}
            </label>
            <textarea
              rows={2}
              value={subject}
              maxLength={BLUEPRINT_LIMITS.SUBJECT_MAX}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'पत्र किस विषय या संबंध में है, संक्षिप्त विवरण लिखें...'
                  : 'Enter complete subject or relation of the letter...'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              required
            />
          </div>

          {/* Assigned To + Dispatch Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {assignedLabel}
              </label>
              <input
                type="text"
                value={assignedTo}
                maxLength={BLUEPRINT_LIMITS.ASSIGNED_TO_MAX}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder={
                  registerType === 'dispatch'
                    ? lang === 'hi'
                      ? 'लिपिक / अनुभाग'
                      : 'Clerk / Section'
                    : lang === 'hi'
                      ? 'संबंधित अधिकारी / कर्मचारी का नाम'
                      : 'Concerned officer / staff name'
                }
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'माध्यम (Mode)' : 'Dispatch / Receipt Mode'}
              </label>
              <select
                value={dispatchMode}
                onChange={(e) => setDispatchMode(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              >
                {DISPATCH_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {lang === 'hi' ? m.hi : m.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Letter Ref & Remarks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'पत्र संदर्भ सं. (Optional)' : 'Letter Ref. No. (Optional)'}
              </label>
              <input
                type="text"
                value={letterRefNo}
                maxLength={BLUEPRINT_LIMITS.LETTER_REF_MAX}
                onChange={(e) => setLetterRefNo(e.target.value)}
                placeholder={lang === 'hi' ? 'यदि पत्र पर कोई नंबर हो' : 'Original letter reference'}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'hi' ? 'विशेष टिप्पणी (Remarks)' : 'Remarks (Optional)'}
              </label>
              <input
                type="text"
                value={remarks}
                maxLength={BLUEPRINT_LIMITS.REMARKS_MAX}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={lang === 'hi' ? 'डाक टिकट / फाइल सं. आदि' : 'Postage / file note'}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              />
            </div>
          </div>

          {/* Touchscreen Signature Option */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <PenTool className="w-4 h-4 text-[#0f766e]" />
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-800">
                    {lang === 'hi'
                      ? 'रिसीविंग हस्ताक्षर अभी जोड़ें (टचस्क्रीन साइन)'
                      : 'Add Receiving Signature Now (Touchscreen)'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'hi'
                      ? 'आप बाद में भी रजिस्टर सूची से साइन ले सकते हैं'
                      : 'You can also capture signature later from the register list'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={captureSignNow}
                onChange={(e) => setCaptureSignNow(e.target.checked)}
                className="w-5 h-5 accent-[#0f766e] rounded cursor-pointer shrink-0"
              />
            </label>

            {captureSignNow && (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'hi' ? 'प्राप्तकर्ता का नाम' : 'Received By Name'}
                  </label>
                  <input
                    type="text"
                    value={receivedBy}
                    maxLength={BLUEPRINT_LIMITS.RECEIVED_BY_MAX}
                    onChange={(e) => setReceivedBy(e.target.value)}
                    placeholder={
                      assignedTo ||
                      (lang === 'hi' ? 'पत्र प्राप्त करने वाले का नाम' : 'Receiver name')
                    }
                    className="w-full px-3.5 py-2 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                  />
                </div>
                <SignaturePad
                  value={signatureDataUrl}
                  onChange={setSignatureDataUrl}
                  lang={lang}
                  height={150}
                />
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              {lang === 'hi' ? 'बंद करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : editingEntry
                  ? lang === 'hi'
                    ? 'अपडेट करें'
                    : 'Update Entry'
                  : lang === 'hi'
                    ? 'रजिस्टर में दर्ज करें'
                    : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
