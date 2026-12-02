import React, { useEffect, useRef, useState } from 'react';
import { Check, Cloud, CloudOff, Download, LogOut, Upload, UploadCloud, X } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AppLanguage,
  BLUEPRINT_LIMITS,
  OfficeSettings,
  RegisterEntry,
  StorageMode,
} from '../types';
import { getFinancialYearFromDate, getTodayISODate } from '../utils/registerUtils';

interface OfficeSettingsModalProps {
  isOpen: boolean;
  settings: OfficeSettings;
  entries: RegisterEntry[];
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  storageMode: StorageMode;
  cloudUser: User | null;
  localEntryCount: number;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<number>;
  onImportBackup: (entries: RegisterEntry[], settings?: OfficeSettings) => Promise<number>;
  onSaveSettings: (next: OfficeSettings) => Promise<void>;
  onClose: () => void;
}

export const OfficeSettingsModal: React.FC<OfficeSettingsModalProps> = ({
  isOpen,
  settings,
  entries,
  lang,
  onChangeLang,
  storageMode,
  cloudUser,
  localEntryCount,
  onGoogleSignIn,
  onGoogleSignOut,
  onSyncLocalToCloud,
  onImportBackup,
  onSaveSettings,
  onClose,
}) => {
  const [officeName, setOfficeName] = useState(settings.officeName);
  const [officeAddress, setOfficeAddress] = useState(settings.officeAddress);
  const [dispatchPrefix, setDispatchPrefix] = useState(settings.dispatchPrefix);
  const [receiptPrefix, setReceiptPrefix] = useState(settings.receiptPrefix);
  const [srPrefix, setSrPrefix] = useState(settings.srPrefix);
  const [saving, setSaving] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setOfficeName(settings.officeName);
      setOfficeAddress(settings.officeAddress);
      setDispatchPrefix(settings.dispatchPrefix);
      setReceiptPrefix(settings.receiptPrefix);
      setSrPrefix(settings.srPrefix);
      setError('');
      setSyncMessage('');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const currentFY = getFinancialYearFromDate(getTodayISODate());

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!officeName.trim()) {
      setError(
        lang === 'hi' ? 'कृपया कार्यालय का नाम दर्ज करें।' : 'Please enter an office name.'
      );
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSaveSettings({
        ...settings,
        officeName: officeName.trim().slice(0, BLUEPRINT_LIMITS.OFFICE_NAME_MAX),
        officeAddress: officeAddress.trim().slice(0, BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX),
        dispatchPrefix:
          dispatchPrefix.trim().slice(0, BLUEPRINT_LIMITS.PREFIX_MAX) || 'DSP',
        receiptPrefix:
          receiptPrefix.trim().slice(0, BLUEPRINT_LIMITS.PREFIX_MAX) || 'RCP',
        srPrefix: srPrefix.trim().slice(0, BLUEPRINT_LIMITS.PREFIX_MAX) || 'SR',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCloudAction = async () => {
    setAuthBusy(true);
    setError('');
    setSyncMessage('');
    try {
      if (cloudUser) {
        await onGoogleSignOut();
      } else {
        await onGoogleSignIn();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cloud sign-in cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUploadLocal = async () => {
    setAuthBusy(true);
    setError('');
    setSyncMessage('');
    try {
      const count = await onSyncLocalToCloud();
      setSyncMessage(
        lang === 'hi'
          ? `${count} स्थानीय प्रविष्टियाँ क्लाउड में सुरक्षित अपलोड हो गईं।`
          : `Uploaded ${count} local entries to cloud.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDownloadBackup = () => {
    const payload = {
      app: 'dispatch-receipt-sr-register',
      exportedAt: new Date().toISOString(),
      settings,
      entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dispatch_register_backup_${getTodayISODate()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSyncMessage(
      lang === 'hi'
        ? `बैकअप फ़ाइल (${entries.length} एंट्री) डाउनलोड हो गई।`
        : `Backup file (${entries.length} entries) downloaded.`
    );
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSyncMessage('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { entries?: RegisterEntry[]; settings?: OfficeSettings };
      if (!parsed || !Array.isArray(parsed.entries)) {
        throw new Error(lang === 'hi' ? 'अमान्य बैकअप फ़ाइल।' : 'Invalid backup file.');
      }
      const imported = await onImportBackup(parsed.entries, parsed.settings);
      setSyncMessage(
        lang === 'hi'
          ? `${imported} नई प्रविष्टियाँ सफलतापूर्वक रीस्टोर की गईं।`
          : `Restored ${imported} new entries successfully.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore backup');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[92vh] flex flex-col pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'hi' ? 'कार्यालय व नंबरिंग सेटिंग' : 'Office & Numbering Settings'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'hi'
                ? 'रजिस्टर हेडर, भाषा और क्लाउड बैकअप'
                : 'Customize register header, prefixes, and optional cloud sync'}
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

        <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-4">
          {/* Language Switch */}
          <div className="flex items-center justify-between bg-[#f7f6f2] border border-slate-200 rounded-xl p-3">
            <span className="text-xs font-semibold text-slate-700">
              {lang === 'hi' ? 'ऐप की भाषा / Language' : 'App Language / भाषा'}
            </span>
            <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
              <button
                type="button"
                onClick={() => onChangeLang('hi')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'hi' ? 'bg-[#1e3a5f] text-white' : 'text-slate-600'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'en' ? 'bg-[#1e3a5f] text-white' : 'text-slate-600'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Office Name & Address */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {lang === 'hi' ? 'संस्था / कार्यालय का नाम *' : 'Office / Institution Name *'}
            </label>
            <input
              type="text"
              value={officeName}
              maxLength={BLUEPRINT_LIMITS.OFFICE_NAME_MAX}
              onChange={(e) => setOfficeName(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {lang === 'hi' ? 'कार्यालय पता / अनुभाग' : 'Office Address / Section'}
            </label>
            <input
              type="text"
              value={officeAddress}
              maxLength={BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX}
              onChange={(e) => setOfficeAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            />
          </div>

          {/* Numbering Prefixes */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {lang === 'hi' ? 'डिस्पैच कोड' : 'Dispatch Prefix'}
              </label>
              <input
                type="text"
                value={dispatchPrefix}
                maxLength={BLUEPRINT_LIMITS.PREFIX_MAX}
                onChange={(e) => setDispatchPrefix(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl"
              />
              <span className="block text-[10px] text-slate-400 font-mono-tabular mt-1">
                {dispatchPrefix || 'DSP'}/{currentFY}/001
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {lang === 'hi' ? 'प्राप्ति कोड' : 'Receipt Prefix'}
              </label>
              <input
                type="text"
                value={receiptPrefix}
                maxLength={BLUEPRINT_LIMITS.PREFIX_MAX}
                onChange={(e) => setReceiptPrefix(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl"
              />
              <span className="block text-[10px] text-slate-400 font-mono-tabular mt-1">
                {receiptPrefix || 'RCP'}/{currentFY}/001
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {lang === 'hi' ? 'एसआर कोड' : 'SR Prefix'}
              </label>
              <input
                type="text"
                value={srPrefix}
                maxLength={BLUEPRINT_LIMITS.PREFIX_MAX}
                onChange={(e) => setSrPrefix(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl"
              />
              <span className="block text-[10px] text-slate-400 font-mono-tabular mt-1">
                {srPrefix || 'SR'}/{currentFY}/001
              </span>
            </div>
          </div>

          {/* Free Local Mode vs Optional Google Cloud Sync */}
          <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {storageMode === 'cloud' ? (
                  <Cloud className="w-4 h-4 text-[#0f766e]" />
                ) : (
                  <CloudOff className="w-4 h-4 text-slate-500" />
                )}
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    {storageMode === 'cloud'
                      ? lang === 'hi'
                        ? 'क्लाउड सिंक चालू है'
                        : 'Cloud Sync Active'
                      : lang === 'hi'
                        ? 'फ्री ऑफलाइन / लोकल मोड'
                        : 'Free Local Browser Mode'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {cloudUser
                      ? cloudUser.email
                      : lang === 'hi'
                        ? 'बिना किसी शुल्क या लॉगिन के इस फोन/कंप्यूटर में सेव होता है'
                        : 'Saves directly on this device for free without login'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleCloudAction}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 cursor-pointer"
              >
                {cloudUser ? (
                  <>
                    <LogOut className="w-3.5 h-3.5" />
                    {lang === 'hi' ? 'साइन आउट' : 'Sign Out'}
                  </>
                ) : (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[#1e3a5f]" />
                    {lang === 'hi' ? 'Google सिंक' : 'Google Sync'}
                  </>
                )}
              </button>
            </div>

            {cloudUser && localEntryCount > 0 && (
              <button
                type="button"
                disabled={authBusy}
                onClick={handleUploadLocal}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#1e3a5f] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                {lang === 'hi'
                  ? `इस डिवाइस की ${localEntryCount} एंट्री क्लाउड में सिंक करें`
                  : `Sync ${localEntryCount} Local Entries to Cloud`}
              </button>
            )}

            {syncMessage && (
              <p className="text-xs font-medium text-[#0f766e]">{syncMessage}</p>
            )}

            <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'hi' ? 'बैकअप डाउनलोड' : 'Backup JSON'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {lang === 'hi' ? 'बैकअप रीस्टोर' : 'Restore JSON'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </div>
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
              className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              {lang === 'hi' ? 'बंद करें' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] disabled:opacity-60 rounded-xl cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                  ? 'सेटिंग सेव करें'
                  : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
