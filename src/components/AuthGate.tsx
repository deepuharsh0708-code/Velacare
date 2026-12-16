import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FileText,
  HeartHandshake,
  Lock,
  Pill,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onPasswordAuth: (mode: 'signin' | 'signup', loginId: string, password: string) => Promise<void>;
  onEnterDemo: (mode: 'existing' | 'new') => void;
  authLoading: boolean;
  authError: string | null;
}

type AuthMode = 'signin' | 'signup';
type AuthMethod = 'password' | 'google';

function formatAuthErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account already exists with this email. Switch to Sign In instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Email / login ID or password did not match an existing account.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Please enter a valid email address or username.';
  }
  return msg;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onGoogleSignIn,
  onPasswordAuth,
  onEnterDemo,
  authLoading,
  authError,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [method, setMethod] = useState<AuthMethod>('password');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const displayedError = localError || authError;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedId = loginId.trim();
    if (trimmedId.length < 3) {
      setLocalError('Enter an email address or login ID with at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Enter a password with at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      await onPasswordAuth(mode, trimmedId, password);
    } catch (err) {
      setLocalError(formatAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F6] flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-xl font-bold tracking-tight text-[#0F4C45] whitespace-nowrap shrink-0 font-display">
          VelaCare
        </span>
        <span className="text-xs text-[#4E615D] whitespace-nowrap shrink-0">
          Personal Prescription &amp; Care Companion
        </span>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#DCE5E2] rounded-2xl p-7 lg:p-9 flex flex-col justify-between">
          <div>
            {/* Sign In / Sign Up Mode Switcher */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
              <div>
                <p className="text-xs font-semibold text-[#0F766E]">
                  {mode === 'signin' ? 'Welcome Back' : 'Create Your Health Account'}
                </p>
                <h1 className="text-2xl lg:text-3xl font-semibold text-[#132320] tracking-tight mt-0.5">
                  {mode === 'signin' ? 'Sign in to your care space' : 'Sign up & set up your Health ID'}
                </h1>
              </div>
              <div className="flex items-center p-1 bg-[#F4F7F6] border border-[#DCE5E2] rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setLocalError(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signin'
                      ? 'bg-white text-[#132320] shadow-xs border border-[#DCE5E2]'
                      : 'text-[#4E615D]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setLocalError(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-white text-[#132320] shadow-xs border border-[#DCE5E2]'
                      : 'text-[#4E615D]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {/* Method Selector: Password Login or Google */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMethod('password');
                  setLocalError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  method === 'password'
                    ? 'bg-[#0F4C45] text-white border-[#0F4C45]'
                    : 'bg-[#F8FAF9] text-[#334155] border-[#DCE5E2] hover:bg-[#EEF3F1]'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Password Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMethod('google');
                  setLocalError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  method === 'google'
                    ? 'bg-[#3B5BDB] text-white border-[#3B5BDB]'
                    : 'bg-[#F8FAF9] text-[#334155] border-[#DCE5E2] hover:bg-[#EEF3F1]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Google Account
              </button>
            </div>

            {displayedError && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] leading-relaxed"
              >
                {displayedError}
              </div>
            )}

            {/* Auth Method Body */}
            <div className="mt-5">
              {method === 'password' && (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="auth-login-id"
                      className="block text-xs font-medium text-[#4E615D] mb-1"
                    >
                      Email or Login ID
                    </label>
                    <input
                      id="auth-login-id"
                      type="text"
                      autoComplete="username"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="name@gmail.com or aarav_care"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-password-input"
                      className="block text-xs font-medium text-[#4E615D] mb-1"
                    >
                      Password (min 6 characters)
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 inline-flex items-center text-[#4E615D] hover:text-[#132320] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {busy
                      ? mode === 'signup'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : mode === 'signup'
                        ? 'Create Account & Set Up Health ID'
                        : 'Sign In with Password'}
                  </button>
                  <p className="text-[11px] text-[#4E615D]">
                    {mode === 'signup'
                      ? 'Your password is securely salted and stored. Next step: fill in your personal Health ID.'
                      : 'Sign in with your registered email or login ID and password to restore your saved records.'}
                  </p>
                </form>
              )}

              {method === 'google' && (
                <div className="space-y-4">
                  <p className="text-sm text-[#4E615D] leading-relaxed">
                    {mode === 'signup'
                      ? 'Authenticate with your Google account, then enter your Name, Surname, Age, Date of Birth, Blood Group, Weight, and Height to build your Health ID.'
                      : 'Sign in with your Google account to access your saved prescriptions, daily medicines, and care contacts.'}
                  </p>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3B5BDB] text-white text-sm font-medium hover:bg-[#2F4AC4] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {authLoading
                      ? 'Connecting Google Account...'
                      : mode === 'signup'
                        ? 'Sign up with Google & Create Health ID'
                        : 'Sign in with Google'}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-[#E2E8E5] space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs text-[#4E615D]">
                <FileText className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <span>Instant prescription decoding, symptom Q&amp;A, and self-care plans</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#4E615D]">
                <Pill className="w-4 h-4 text-[#3B5BDB] shrink-0 mt-0.5" />
                <span>Written medicine timings, dose tick markers, and longitudinal PDF trend reports</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#4E615D]">
                <HeartHandshake className="w-4 h-4 text-[#C83E4D] shrink-0 mt-0.5" />
                <span>Direct dialer and SOS emergency messaging with your health profile</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E2E8E5] flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDemo('new')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[#2F4AC4] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Try New Health ID Onboarding
            </button>
            <button
              type="button"
              onClick={() => onEnterDemo('existing')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#132320] text-xs font-semibold hover:bg-[#F1F5F4] transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore Demo Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-[#DCE5E2] bg-[#E8EFECEB] min-h-[360px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/welcome_care_calm_1797387264004.jpg"
              alt="Calm Scandinavian clinic lounge with morning sunlight and herbal tea"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#E6F1EE] to-[#F7F9F8]">
              <HeartHandshake className="w-12 h-12 text-[#0F766E] mb-4" />
              <p className="text-lg font-medium text-[#132320]">Calm, organized health records</p>
              <p className="text-sm text-[#4E615D] mt-1">
                Sign in with your password or Google account to save your prescriptions, medicines, and contacts.
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
            <p className="text-white text-sm font-medium">
              Every user sets up a personal Health ID once after signing in — editable anytime in Preferences.
            </p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-xs text-[#4E615D] flex flex-wrap items-center justify-between gap-2">
        <span>VelaCare Personal Health Companion</span>
        <span>Educational &amp; organizational aid — confirm medical decisions with your clinician.</span>
      </footer>
    </div>
  );
};
