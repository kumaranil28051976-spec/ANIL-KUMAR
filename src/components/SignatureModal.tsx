import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AppLanguage, BLUEPRINT_LIMITS, RegisterEntry } from '../types';
import { formatDateDisplay } from '../utils/registerUtils';
import { SignaturePad } from './SignaturePad';

interface SignatureModalProps {
  entry: RegisterEntry | null;
  lang: AppLanguage;
  onClose: () => void;
  onSave: (entryId: string, receivedBy: string, signatureDataUrl: string) => Promise<void>;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({
  entry,
  lang,
  onClose,
  onSave,
}) => {
  const [receivedBy, setReceivedBy] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (entry) {
      setReceivedBy(entry.receivedBy || entry.assignedTo || '');
      setSignatureDataUrl(entry.signatureDataUrl || '');
      setError('');
    }
  }, [entry]);

  if (!entry) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = receivedBy.trim();
    if (!cleanName) {
      setError(
        lang === 'hi'
          ? 'कृपया प्राप्तकर्ता का नाम दर्ज करें।'
          : 'Please enter the receiver name.'
      );
      return;
    }
    if (!signatureDataUrl) {
      setError(
        lang === 'hi'
          ? 'कृपया रिसीविंग बॉक्स में हस्ताक्षर करें।'
          : 'Please capture a signature before saving.'
      );
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSave(entry.id, cleanName.slice(0, BLUEPRINT_LIMITS.RECEIVED_BY_MAX), signatureDataUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save signature');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[92vh] overflow-y-auto pb-safe">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'hi' ? 'रिसीविंग हस्ताक्षर लें' : 'Capture Receiving Signature'}
            </h2>
            <p className="text-xs text-slate-500 font-mono-tabular mt-0.5">
              {entry.autoNumber} · {formatDateDisplay(entry.entryDate)}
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-1">
            <div className="text-slate-700 font-semibold">{entry.partyName}</div>
            <div className="text-slate-600 line-clamp-2">{entry.subject}</div>
            {entry.assignedTo && (
              <div className="text-slate-500">
                {lang === 'hi' ? 'संबंधित:' : 'Handover To:'} {entry.assignedTo}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {lang === 'hi' ? 'प्राप्तकर्ता का नाम *' : 'Received By (Full Name) *'}
            </label>
            <input
              type="text"
              value={receivedBy}
              maxLength={BLUEPRINT_LIMITS.RECEIVED_BY_MAX}
              onChange={(e) => setReceivedBy(e.target.value)}
              placeholder={lang === 'hi' ? 'जिन्होंने पत्र प्राप्त किया' : 'Name of person receiving'}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f] focus:border-[#1e3a5f]"
              required
            />
          </div>

          <SignaturePad
            value={signatureDataUrl}
            onChange={setSignatureDataUrl}
            lang={lang}
            height={190}
          />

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
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#0d655e] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                  ? 'हस्ताक्षर सेव करें'
                  : 'Save Signature'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
