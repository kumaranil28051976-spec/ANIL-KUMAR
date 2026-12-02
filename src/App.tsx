import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  FileText,
  Inbox,
  Languages,
  LogOut,
  Pencil,
  Plus,
  Printer,
  Send,
  Settings,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntryModal } from './components/EntryModal';
import { OfficeSettingsModal } from './components/OfficeSettingsModal';
import { PrintRegisterSheet } from './components/PrintRegisterSheet';
import { RegisterTableView } from './components/RegisterTableView';
import { SignatureModal } from './components/SignatureModal';
import {
  createCloudEntry,
  deleteCloudEntry,
  ensureCloudOfficeSettings,
  saveCloudOfficeSettings,
  saveCloudReceivingSignature,
  subscribeOfficeSettings,
  subscribeRegisterEntries,
  updateCloudEntry,
  uploadLocalEntriesToCloud,
} from './services/firestoreRegisterService';
import {
  clearLocalSession,
  enterGuestSession,
  getActiveSession,
  updateAccountInstituteMetadata,
} from './services/localAuthService';
import {
  createLocalEntry,
  deleteLocalEntry,
  getLocalEntries,
  getLocalSettings,
  getStoredLanguage,
  importLocalBackupData,
  saveLocalReceivingSignature,
  saveLocalSettings,
  setStoredLanguage,
  updateLocalEntry,
} from './services/localRegisterService';
import {
  ActiveTab,
  AppLanguage,
  DEFAULT_OFFICE_SETTINGS,
  LocalUserAccount,
  OfficeSettings,
  RegisterEntry,
  RegisterEntryInput,
  RegisterType,
  StorageMode,
} from './types';
import {
  getAvailableFinancialYears,
  getFinancialYearFromDate,
  getTodayISODate,
} from './utils/registerUtils';

function DispatchRegisterApp() {
  const [lang, setLang] = useState<AppLanguage>(() => getStoredLanguage());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dispatch');
  const [reportType, setReportType] = useState<RegisterType>('dispatch');

  // Local ID / Guest Session state
  const [localSession, setLocalSession] = useState<
    { mode: 'account'; account: LocalUserAccount } | { mode: 'guest' } | null
  >(() => getActiveSession());

  // Firebase Cloud Auth state
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);

  const storageMode: StorageMode = cloudUser ? 'cloud' : 'local';
  const activeLocalAccountId =
    localSession?.mode === 'account' ? localSession.account.id : 'guest';

  const [localSettings, setLocalSettings] = useState<OfficeSettings>(() =>
    getLocalSettings(activeLocalAccountId)
  );
  const [localEntries, setLocalEntries] = useState<RegisterEntry[]>(() =>
    getLocalEntries(activeLocalAccountId)
  );

  const [cloudSettings, setCloudSettings] = useState<OfficeSettings | null>(null);
  const [cloudEntries, setCloudEntries] = useState<RegisterEntry[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [selectedFY, setSelectedFY] = useState<string>(() =>
    getFinancialYearFromDate(getTodayISODate())
  );

  // Modal states
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryModalDefaultType, setEntryModalDefaultType] = useState<RegisterType>('dispatch');
  const [editingEntry, setEditingEntry] = useState<RegisterEntry | null>(null);
  const [signingEntry, setSigningEntry] = useState<RegisterEntry | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync local storage state whenever activeLocalAccountId changes
  useEffect(() => {
    setLocalSettings(getLocalSettings(activeLocalAccountId));
    setLocalEntries(getLocalEntries(activeLocalAccountId));
  }, [activeLocalAccountId]);

  // Listen to Firebase Auth (optional Cloud Sync)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthInitialized(true);
      setSyncError(null);
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore when signed in with Google
  useEffect(() => {
    if (!cloudUser) {
      setCloudSettings(null);
      setCloudEntries([]);
      return;
    }

    let cancelled = false;
    void ensureCloudOfficeSettings(cloudUser.uid, localSettings).catch((err) => {
      if (!cancelled) {
        setSyncError(err instanceof Error ? err.message : 'Cloud sync setup issue');
      }
    });

    const unsubSettings = subscribeOfficeSettings(
      cloudUser.uid,
      (s) => {
        if (!cancelled) setCloudSettings(s);
      },
      (err) => {
        if (!cancelled) setSyncError(err.message);
      }
    );

    const unsubEntries = subscribeRegisterEntries(
      cloudUser.uid,
      (list) => {
        if (!cancelled) setCloudEntries(list);
      },
      (err) => {
        if (!cancelled) setSyncError(err.message);
      }
    );

    return () => {
      cancelled = true;
      unsubSettings();
      unsubEntries();
    };
  }, [cloudUser]);

  const activeSettings: OfficeSettings = useMemo(() => {
    if (storageMode === 'cloud' && cloudSettings) {
      return cloudSettings;
    }
    return localSettings || DEFAULT_OFFICE_SETTINGS;
  }, [storageMode, cloudSettings, localSettings]);

  const activeEntries: RegisterEntry[] = useMemo(() => {
    const base = storageMode === 'cloud' ? cloudEntries : localEntries;
    return [...base].sort((a, b) => {
      const dateCmp = b.entryDate.localeCompare(a.entryDate);
      if (dateCmp !== 0) return dateCmp;
      return b.seqNumber - a.seqNumber;
    });
  }, [storageMode, cloudEntries, localEntries]);

  const availableFYs = useMemo(
    () => getAvailableFinancialYears(activeEntries),
    [activeEntries]
  );

  useEffect(() => {
    if (!availableFYs.includes(selectedFY) && availableFYs.length > 0) {
      setSelectedFY(availableFYs[0]);
    }
  }, [availableFYs, selectedFY]);

  const counts = useMemo(() => {
    const fyList = activeEntries.filter((e) => e.financialYear === selectedFY);
    return {
      dispatch: fyList.filter((e) => e.registerType === 'dispatch').length,
      receipt: fyList.filter((e) => e.registerType === 'receipt').length,
      sr: fyList.length,
      pendingSigns: fyList.filter((e) => e.receivedStatus === 'pending').length,
    };
  }, [activeEntries, selectedFY]);

  const handleToggleLang = () => {
    const next: AppLanguage = lang === 'hi' ? 'en' : 'hi';
    setLang(next);
    setStoredLanguage(next);
  };

  const handleChangeLang = (next: AppLanguage) => {
    setLang(next);
    setStoredLanguage(next);
  };

  const handleOpenAddModal = (type: RegisterType) => {
    setEditingEntry(null);
    setEntryModalDefaultType(type);
    setEntryModalOpen(true);
  };

  const handleSaveEntry = async (input: RegisterEntryInput, editingId?: string) => {
    if (storageMode === 'cloud' && cloudUser) {
      if (editingId) {
        await updateCloudEntry(editingId, input, cloudEntries, activeSettings);
      } else {
        await createCloudEntry(cloudUser.uid, input, cloudEntries, activeSettings);
      }
    } else {
      if (editingId) {
        setLocalEntries(
          updateLocalEntry(editingId, input, activeSettings, activeLocalAccountId)
        );
      } else {
        const res = createLocalEntry(input, activeSettings, activeLocalAccountId);
        setLocalEntries(res.entries);
      }
    }
    setSelectedFY(getFinancialYearFromDate(input.entryDate));
  };

  const handleSaveSignature = async (
    entryId: string,
    receivedBy: string,
    signatureDataUrl: string
  ) => {
    if (storageMode === 'cloud' && cloudUser) {
      const target = cloudEntries.find((e) => e.id === entryId);
      await saveCloudReceivingSignature(
        entryId,
        receivedBy,
        signatureDataUrl,
        target?.assignedTo || ''
      );
    } else {
      setLocalEntries(
        saveLocalReceivingSignature(
          entryId,
          receivedBy,
          signatureDataUrl,
          activeLocalAccountId
        )
      );
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (storageMode === 'cloud' && cloudUser) {
      await deleteCloudEntry(entryId);
    } else {
      setLocalEntries(deleteLocalEntry(entryId, activeLocalAccountId));
    }
  };

  const handleSaveSettings = async (next: OfficeSettings) => {
    if (storageMode === 'cloud' && cloudUser) {
      await saveCloudOfficeSettings(cloudUser.uid, next);
    } else {
      const saved = saveLocalSettings(next, activeLocalAccountId);
      setLocalSettings(saved);
      if (localSession?.mode === 'account') {
        updateAccountInstituteMetadata(
          localSession.account.id,
          saved.officeName,
          saved.officeAddress
        );
        setLocalSession({
          mode: 'account',
          account: {
            ...localSession.account,
            instituteName: saved.officeName,
            officeAddress: saved.officeAddress,
          },
        });
      }
    }
  };

  const handleGoogleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleGoogleSignOut = async () => {
    await signOut(auth);
  };

  const handleFullSignOut = async () => {
    if (cloudUser) {
      await signOut(auth);
    }
    clearLocalSession();
    setLocalSession(null);
  };

  const handleSyncLocalToCloud = async (): Promise<number> => {
    if (!cloudUser) return 0;
    return uploadLocalEntriesToCloud(cloudUser.uid, localEntries, cloudEntries);
  };

  const handleImportBackup = async (
    importedEntries: RegisterEntry[],
    importedSettings?: OfficeSettings
  ): Promise<number> => {
    if (storageMode === 'cloud' && cloudUser) {
      const uploaded = await uploadLocalEntriesToCloud(
        cloudUser.uid,
        importedEntries,
        cloudEntries
      );
      if (importedSettings) {
        await saveCloudOfficeSettings(cloudUser.uid, importedSettings);
      }
      return uploaded;
    }
    const beforeCount = localEntries.length;
    const res = importLocalBackupData(
      importedEntries,
      importedSettings,
      activeLocalAccountId
    );
    setLocalEntries(res.entries);
    setLocalSettings(res.settings);
    return Math.max(0, res.entries.length - beforeCount);
  };

  // Show Auth Screen (Create ID / Sign In) when not signed in
  if (!cloudUser && !localSession) {
    if (!authInitialized && typeof window === 'undefined') {
      return null;
    }
    return (
      <AuthScreen
        lang={lang}
        onToggleLang={handleToggleLang}
        onSignedInLocal={(account) => {
          setLocalSession({ mode: 'account', account });
        }}
        onContinueGuest={() => {
          enterGuestSession();
          setLocalSession({ mode: 'guest' });
        }}
        onGoogleSignIn={handleGoogleSignIn}
      />
    );
  }

  const signedInUserLabel = cloudUser
    ? cloudUser.displayName || cloudUser.email || 'Google User'
    : localSession?.mode === 'account'
      ? `${localSession.account.fullName} (@${localSession.account.userId})`
      : lang === 'hi'
        ? 'गेस्ट मोड'
        : 'Guest Mode';

  const navItems: {
    id: ActiveTab;
    hi: string;
    en: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
  }[] = [
    {
      id: 'dispatch',
      hi: 'डिस्पैच',
      en: 'Dispatch',
      icon: Send,
      count: counts.dispatch,
    },
    {
      id: 'receipt',
      hi: 'प्राप्ति',
      en: 'Receipt',
      icon: Inbox,
      count: counts.receipt,
    },
    {
      id: 'sr',
      hi: 'एसआर',
      en: 'SR Register',
      icon: BookOpen,
      count: counts.sr,
    },
    {
      id: 'reports',
      hi: 'प्रिंट/रिपोर्ट',
      en: 'Print',
      icon: Printer,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-slate-900 flex flex-col">
      {/* Compact Sticky Top Header */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1e3a5f] text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={
                lang === 'hi'
                  ? 'इंस्टिट्यूट या ऑफिस का नाम बदलें'
                  : 'Edit Institute or Office Name'
              }
              className="group flex items-center gap-1.5 text-left min-w-0 max-w-full cursor-pointer"
            >
              <span className="text-sm sm:text-base font-bold text-slate-900 truncate group-hover:text-[#1e3a5f]">
                {activeSettings.officeName}
              </span>
              <Pencil className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1e3a5f] shrink-0" />
            </button>
            <div className="text-[11px] text-slate-500 font-mono-tabular truncate">
              {lang === 'hi' ? 'वर्ष' : 'FY'} {selectedFY} · {signedInUserLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleLang}
            title={lang === 'hi' ? 'Switch to English' : 'हिंदी में बदलें'}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'EN' : 'हिंदी'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            title={
              lang === 'hi' ? 'इंस्टिट्यूट नाम व सेटिंग' : 'Institute Name & Settings'
            }
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void handleFullSignOut()}
            aria-label="Sign Out"
            title={lang === 'hi' ? 'साइन आउट / आईडी बदलें' : 'Sign Out / Switch ID'}
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 rounded-xl cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenAddModal(
                activeTab === 'receipt' ? 'receipt' : activeTab === 'sr' ? 'sr' : 'dispatch'
              )
            }
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {lang === 'hi' ? 'नई एंट्री' : 'New Entry'}
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col lg:flex-row gap-5 px-3 sm:px-6 pt-4 pb-24 lg:pb-8">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:flex lg:flex-col lg:w-60 shrink-0 gap-3">
          {/* Institute / Office Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-[#1e3a5f] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 leading-snug">
                  {activeSettings.officeName}
                </div>
                {activeSettings.officeAddress && (
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {activeSettings.officeAddress}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1e3a5f] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              {lang === 'hi' ? 'इंस्टिट्यूट / ऑफिस नाम बदलें' : 'Edit Institute / Office'}
            </button>
          </div>

          <nav className="bg-white border border-slate-200 rounded-2xl p-2 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1e3a5f] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {lang === 'hi' ? item.hi : item.en}
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs font-mono-tabular ${
                        isActive ? 'text-slate-200' : 'text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact FY Overview */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="font-bold text-slate-800">
              {lang === 'hi' ? 'अप्रैल – मार्च सारांश' : 'Apr – Mar Summary'}
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'hi' ? 'डिस्पैच पत्र' : 'Dispatched'}</span>
              <span className="font-bold font-mono-tabular text-slate-900">
                {counts.dispatch}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'hi' ? 'प्राप्त पत्र' : 'Receipts'}</span>
              <span className="font-bold font-mono-tabular text-slate-900">
                {counts.receipt}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{lang === 'hi' ? 'साइन लंबित' : 'Pending Signs'}</span>
              <span className="font-bold font-mono-tabular text-amber-700">
                {counts.pendingSigns}
              </span>
            </div>
          </div>
        </aside>

        {/* Active Workspace */}
        <main className="flex-1 min-w-0">
          {/* Mobile Quick Institute Name Bar (< lg) */}
          <div className="no-print lg:hidden mb-3 bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#1e3a5f] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {activeSettings.officeName}
                </div>
                {activeSettings.officeAddress && (
                  <div className="text-[11px] text-slate-500 truncate">
                    {activeSettings.officeAddress}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-[#1e3a5f] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              {lang === 'hi' ? 'नाम बदलें' : 'Edit'}
            </button>
          </div>

          {syncError && (
            <div className="no-print mb-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl px-4 py-2.5">
              {syncError}
            </div>
          )}

          {activeTab === 'reports' ? (
            <PrintRegisterSheet
              reportType={reportType}
              onChangeReportType={setReportType}
              selectedFY={selectedFY}
              availableFYs={availableFYs}
              onChangeFY={setSelectedFY}
              entries={activeEntries}
              settings={activeSettings}
              lang={lang}
            />
          ) : (
            <RegisterTableView
              mode={activeTab}
              entries={activeEntries}
              selectedFY={selectedFY}
              availableFYs={availableFYs}
              onChangeFY={setSelectedFY}
              settings={activeSettings}
              lang={lang}
              onAddNew={handleOpenAddModal}
              onEdit={(entry) => {
                setEditingEntry(entry);
                setEntryModalDefaultType(entry.registerType);
                setEntryModalOpen(true);
              }}
              onTakeSignature={(entry) => setSigningEntry(entry)}
              onDelete={handleDeleteEntry}
              onOpenPrint={(type) => {
                setReportType(type);
                setActiveTab('reports');
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb Navigation (< lg) */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pb-safe">
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive ? 'text-[#1e3a5f]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-1">
                  {lang === 'hi' ? item.hi : item.en}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <EntryModal
        isOpen={entryModalOpen}
        defaultType={entryModalDefaultType}
        editingEntry={editingEntry}
        allEntries={activeEntries}
        settings={activeSettings}
        lang={lang}
        onClose={() => setEntryModalOpen(false)}
        onSave={handleSaveEntry}
      />

      <SignatureModal
        entry={signingEntry}
        lang={lang}
        onClose={() => setSigningEntry(null)}
        onSave={handleSaveSignature}
      />

      <OfficeSettingsModal
        isOpen={settingsOpen}
        settings={activeSettings}
        entries={activeEntries}
        lang={lang}
        onChangeLang={handleChangeLang}
        storageMode={storageMode}
        cloudUser={cloudUser}
        localEntryCount={localEntries.length}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onSyncLocalToCloud={handleSyncLocalToCloud}
        onImportBackup={handleImportBackup}
        onSaveSettings={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DispatchRegisterApp />
    </ErrorBoundary>
  );
}
