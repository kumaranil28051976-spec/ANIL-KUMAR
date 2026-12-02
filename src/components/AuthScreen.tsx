import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Languages,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { AppLanguage, BLUEPRINT_LIMITS, LocalAccountSummary, LocalUserAccount } from '../types';
import {
  createLocalAccount,
  listSavedAccountSummaries,
  signInLocalAccount,
} from '../services/localAuthService';

interface AuthScreenProps {
  lang: AppLanguage;
  onToggleLang: () => void;
  onSignedInLocal: (account: LocalUserAccount) => void;
  onContinueGuest: () => void;
  onGoogleSignIn: () => Promise<void>;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  lang,
  onToggleLang,
  onSignedInLocal,
  onContinueGuest,
  onGoogleSignIn,
}) => {
  const [savedAccounts, setSavedAccounts] = useState<LocalAccountSummary[]>(() =>
    listSavedAccountSummaries()
  );
  const [mode, setMode] = useState<'signin' | 'create'>(() =>
    listSavedAccountSummaries().length === 0 ? 'create' : 'signin'
  );

  // Create ID fields
  const [instituteName, setInstituteName] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [fullName, setFullName] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCreatePass, setShowCreatePass] = useState(false);

  // Sign In fields
  const [loginUserId, setLoginUserId] = useState(
    () => listSavedAccountSummaries()[0]?.userId || ''
  );
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const mapAuthError = (code: string): string => {
    switch (code) {
      case 'INSTITUTE_REQUIRED':
        return lang === 'hi'
          ? 'कृपया इंस्टिट्यूट या ऑफिस का नाम दर्ज करें।'
          : 'Please enter the Institute or Office name.';
      case 'NAME_REQUIRED':
        return lang === 'hi'
          ? 'कृपया अपना पूरा नाम दर्ज करें।'
          : 'Please enter your full name.';
      case 'USERID_TOO_SHORT':
        return lang === 'hi'
          ? 'यूज़र आईडी कम से कम 3 अक्षरों की होनी चाहिए।'
          : 'User ID must be at least 3 characters.';
      case 'PASSWORD_TOO_SHORT':
        return lang === 'hi'
          ? 'पासवर्ड कम से कम 4 अक्षरों या अंकों का होना चाहिए।'
          : 'Password must be at least 4 characters.';
      case 'USERID_EXISTS':
        return lang === 'hi'
          ? 'यह यूज़र आईडी पहले से बनी हुई है। कृपया दूसरी आईडी चुनें या साइन इन करें।'
          : 'This User ID already exists. Choose another or sign in.';
      case 'INVALID_CREDENTIALS':
        return lang === 'hi'
          ? 'यूज़र आईडी या पासवर्ड गलत है।'
          : 'Invalid User ID or Password.';
      default:
        return code;
    }
  };

  const handleCreateId = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const created = await createLocalAccount({
        instituteName,
        officeAddress,
        fullName,
        userId: newUserId,
        password: newPassword,
      });
      setSavedAccounts(listSavedAccountSummaries());
      setLoginUserId(created.userId);
      setLoginPassword('');
      setNewPassword('');
      setMode('signin');
      setSuccessMsg(
        lang === 'hi'
          ? `आईडी "${created.userId}" सफलतापूर्वक बन गई है! अब नीचे अपना पासवर्ड डालकर साइन इन करें।`
          : `ID "${created.userId}" created successfully! Please sign in below.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create ID';
      setError(mapAuthError(msg));
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const account = await signInLocalAccount(loginUserId, loginPassword);
      onSignedInLocal(account);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      setError(mapAuthError(msg));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f6f2] flex flex-col justify-between px-4 py-6 sm:py-10">
      <div className="max-w-md w-full mx-auto space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1e3a5f] text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900">
                {lang === 'hi'
                  ? 'डिस्पैच, प्राप्ति व एसआर रजिस्टर'
                  : 'Dispatch, Receipt & SR Register'}
              </h1>
              <p className="text-xs text-slate-500">
                {lang === 'hi'
                  ? 'अप्रैल–मार्च ऑटो नंबरिंग · टचस्क्रीन साइन'
                  : 'Apr–Mar Auto Numbering · Touchscreen Sign'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'EN' : 'हिंदी'}</span>
          </button>
        </div>

        {/* Auth Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {/* Segmented Mode Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-[#1e3a5f] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              {lang === 'hi' ? 'साइन इन (Sign In)' : 'Sign In'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
                setSuccessMsg('');
              }}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'create'
                  ? 'bg-[#0f766e] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              {lang === 'hi' ? 'क्रिएट आईडी (Create ID)' : 'Create ID'}
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {successMsg && (
              <div className="flex items-start gap-2 text-xs font-medium text-[#0f766e] bg-teal-50 border border-teal-200 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {error && (
              <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {error}
              </div>
            )}

            {mode === 'create' ? (
              <form onSubmit={handleCreateId} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#0f766e]" />
                      {lang === 'hi'
                        ? 'इंस्टिट्यूट या ऑफिस का नाम *'
                        : 'Institute or Office Name *'}
                    </span>
                  </label>
                  <input
                    type="text"
                    value={instituteName}
                    maxLength={BLUEPRINT_LIMITS.OFFICE_NAME_MAX}
                    onChange={(e) => setInstituteName(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'उदा. राजकीय पॉलिटेक्निक / मुख्य कार्यालय'
                        : 'e.g. Government Polytechnic / Main Office'
                    }
                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'hi'
                      ? 'ऑफिस पता / विभाग (Optional)'
                      : 'Office Address / Department (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={officeAddress}
                    maxLength={BLUEPRINT_LIMITS.OFFICE_ADDRESS_MAX}
                    onChange={(e) => setOfficeAddress(e.target.value)}
                    placeholder={
                      lang === 'hi' ? 'उदा. बहेड़ी, बरेली / प्रशासन अनुभाग' : 'City / Section'
                    }
                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'hi' ? 'आपका पूरा नाम *' : 'Your Full Name *'}
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    maxLength={120}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={lang === 'hi' ? 'उदा. अनिल कुमार' : 'e.g. Anil Kumar'}
                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'hi' ? 'यूज़र आईडी बनाएं *' : 'Create User ID *'}
                    </label>
                    <input
                      type="text"
                      value={newUserId}
                      maxLength={60}
                      onChange={(e) => setNewUserId(e.target.value)}
                      placeholder={lang === 'hi' ? 'उदा. office1 या ईमेल' : 'e.g. office1'}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'hi' ? 'पासवर्ड / पिन *' : 'Create Password *'}
                    </label>
                    <div className="relative">
                      <input
                        type={showCreatePass ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={lang === 'hi' ? 'कम से कम 4 अंक' : 'Min 4 chars'}
                        className="w-full pl-3.5 pr-10 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowCreatePass((v) => !v)}
                        aria-label="Toggle password"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showCreatePass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] text-sm font-semibold text-white bg-[#0f766e] hover:bg-[#0d655e] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  {busy
                    ? lang === 'hi'
                      ? 'आईडी बन रही है...'
                      : 'Creating ID...'
                    : lang === 'hi'
                      ? 'आईडी बनाएं (Create ID)'
                      : 'Create ID'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleSignIn} className="space-y-3.5">
                {savedAccounts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      {lang === 'hi'
                        ? 'इस डिवाइस पर बनी हुई आईडी (चुनने के लिए टैप करें):'
                        : 'Saved IDs on this device (tap to select):'}
                    </div>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {savedAccounts.map((acc) => {
                        const selected =
                          loginUserId.trim().toLowerCase() === acc.userId.toLowerCase();
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => setLoginUserId(acc.userId)}
                            className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              selected
                                ? 'bg-slate-100 border-[#1e3a5f] text-slate-900'
                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{acc.instituteName}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {acc.fullName} · <span className="font-mono-tabular">{acc.userId}</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'hi' ? 'यूज़र आईडी (User ID) *' : 'User ID *'}
                  </label>
                  <input
                    type="text"
                    value={loginUserId}
                    onChange={(e) => setLoginUserId(e.target.value)}
                    placeholder={lang === 'hi' ? 'अपनी यूज़र आईडी डालें' : 'Enter your User ID'}
                    className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono-tabular bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                      {lang === 'hi' ? 'पासवर्ड / पिन *' : 'Password / PIN *'}
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={lang === 'hi' ? 'अपना पासवर्ड डालें' : 'Enter password'}
                      className="w-full pl-3.5 pr-10 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label="Toggle password"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showLoginPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] text-sm font-semibold text-white bg-[#1e3a5f] hover:bg-[#162d4a] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {busy
                    ? lang === 'hi'
                      ? 'साइन इन हो रहा है...'
                      : 'Signing in...'
                    : lang === 'hi'
                      ? 'साइन इन करें (Sign In)'
                      : 'Sign In'}
                </button>
              </form>
            )}

            {/* Divider & Optional Google / Guest access */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.14 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.03C.37 7.57 0 9.04 0 11.7s.37 4.13 1.03 5.45l4-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.25l4 3.14C6.01 6.44 8.76 4.75 12 4.75Z"
                  />
                </svg>
                {lang === 'hi'
                  ? 'Google अकाउंट से साइन इन (क्लाउड सिंक)'
                  : 'Sign In with Google (Cloud Sync)'}
              </button>

              <button
                type="button"
                onClick={onContinueGuest}
                className="w-full py-2 min-h-[40px] text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {lang === 'hi'
                  ? 'बिना आईडी के सीधे रजिस्टर खोलें (Guest Mode) →'
                  : 'Open Register Directly without ID (Guest Mode) →'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400 mt-6">
        {lang === 'hi'
          ? '100% फ्री · मोबाइल व डेस्कटॉप दोनों पर सुरक्षित डेटा'
          : '100% Free · Works on Mobile & Desktop'}
      </p>
    </div>
  );
};
