import React, { useState } from 'react';
import type { ConfirmationResult, User } from 'firebase/auth';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  HeartHandshake,
  KeyRound,
  Mail,
  Phone,
  Pill,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<User>;
  onEmailSignIn: (email: string, password: string) => Promise<User>;
  onResendVerification: (user: User) => Promise<void>;
  onRefreshVerifiedUser: () => Promise<User | null>;
  onSendPhoneOtp: (phoneNumber: string, recaptchaContainerId: string) => Promise<ConfirmationResult>;
  onEnterDemo: (mode: 'existing' | 'new') => void;
  authLoading: boolean;
  authError: string | null;
}

type AuthMode = 'signin' | 'signup';
type AuthMethod = 'google' | 'phone' | 'email';

function formatAuthErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'This sign-in method is not yet enabled in Firebase Console (Authentication > Sign-in method for project triple-myth-ff6vf). Please enable it in Firebase Console or use Google Sign-In.';
  }
  if (msg.includes('auth/invalid-phone-number')) {
    return 'Enter your phone number with country code (for example: +919876543210 or +15551234567).';
  }
  if (msg.includes('auth/invalid-verification-code')) {
    return 'That 6-digit OTP code does not match. Please double-check and try again.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'An account already exists with this email. Switch to Sign In instead.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found')) {
    return 'Email or password did not match an existing account.';
  }
  return msg;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  onGoogleSignIn,
  onEmailSignUp,
  onEmailSignIn,
  onResendVerification,
  onRefreshVerifiedUser,
  onSendPhoneOtp,
  onEnterDemo,
  authLoading,
  authError,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [method, setMethod] = useState<AuthMethod>('google');
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Phone OTP state
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [otpSentNotice, setOtpSentNotice] = useState<string | null>(null);

  // Email verification state
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [pendingVerificationUser, setPendingVerificationUser] = useState<User | null>(null);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);

  const displayedError = localError || authError;

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setOtpSentNotice(null);
    if (!phoneInput.trim().startsWith('+')) {
      setLocalError('Include your country code starting with + (for example, +91... or +1...).');
      return;
    }
    setBusy(true);
    try {
      const result = await onSendPhoneOtp(phoneInput.trim(), 'recaptcha-container');
      setConfirmationResult(result);
      setOtpSentNotice(`A 6-digit OTP has been sent to ${phoneInput.trim()}.`);
    } catch (err) {
      setLocalError(formatAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setLocalError(null);
    if (otpCode.trim().length < 6) {
      setLocalError('Enter the 6-digit OTP code sent to your phone.');
      return;
    }
    setBusy(true);
    try {
      await confirmationResult.confirm(otpCode.trim());
    } catch (err) {
      setLocalError(formatAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setEmailNotice(null);
    if (!emailInput.trim() || passwordInput.length < 6) {
      setLocalError('Enter a valid Gmail/email address and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const user = await onEmailSignUp(emailInput.trim(), passwordInput);
        setPendingVerificationUser(user);
        setEmailNotice(`Verification link sent to ${emailInput.trim()}. Open your inbox, verify, then click "I Verified My Email" below.`);
      } else {
        const user = await onEmailSignIn(emailInput.trim(), passwordInput);
        if (!user.emailVerified) {
          setPendingVerificationUser(user);
          setEmailNotice('Your email is not verified yet. Check your inbox or resend the verification email below.');
        }
      }
    } catch (err) {
      setLocalError(formatAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    setLocalError(null);
    setBusy(true);
    try {
      const updated = await onRefreshVerifiedUser();
      if (!updated?.emailVerified) {
        setLocalError('Email is still unverified. Click the verification link in your inbox first, then tap again.');
      }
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
                  {mode === 'signin' ? 'Sign in to your care space' : 'Sign up and set up your Health ID'}
                </h1>
              </div>
              <div className="flex items-center p-1 bg-[#F4F7F6] border border-[#DCE5E2] rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setLocalError(null);
                    setPendingVerificationUser(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signin' ? 'bg-white text-[#132320] shadow-xs border border-[#DCE5E2]' : 'text-[#4E615D]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setLocalError(null);
                    setPendingVerificationUser(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signup' ? 'bg-white text-[#132320] shadow-xs border border-[#DCE5E2]' : 'text-[#4E615D]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {/* Method Selector */}
            <div className="mt-5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMethod('google');
                  setLocalError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  method === 'google'
                    ? 'bg-[#0F4C45] text-white border-[#0F4C45]'
                    : 'bg-[#F8FAF9] text-[#334155] border-[#DCE5E2] hover:bg-[#EEF3F1]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Google
              </button>
              <button
                type="button"
                onClick={() => {
                  setMethod('phone');
                  setLocalError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  method === 'phone'
                    ? 'bg-[#3B5BDB] text-white border-[#3B5BDB]'
                    : 'bg-[#F8FAF9] text-[#334155] border-[#DCE5E2] hover:bg-[#EEF3F1]'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                Phone OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setMethod('email');
                  setLocalError(null);
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  method === 'email'
                    ? 'bg-[#C26D18] text-white border-[#C26D18]'
                    : 'bg-[#F8FAF9] text-[#334155] border-[#DCE5E2] hover:bg-[#EEF3F1]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Gmail / Email
              </button>
            </div>

            {displayedError && (
              <div role="alert" className="mt-4 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] leading-relaxed">
                {displayedError}
              </div>
            )}

            {/* Auth Method Body */}
            <div className="mt-5">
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
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-medium hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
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

              {method === 'phone' && (
                <div className="space-y-4">
                  {!confirmationResult ? (
                    <form onSubmit={handleSendPhoneOtp} className="space-y-3">
                      <div>
                        <label htmlFor="phone-otp-number" className="block text-xs font-medium text-[#4E615D] mb-1">
                          Phone Number (with country code)
                        </label>
                        <input
                          id="phone-otp-number"
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 9876543210"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tabular-nums"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3B5BDB] text-white text-sm font-medium hover:bg-[#2F4AC4] disabled:opacity-60 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" />
                        {busy ? 'Sending OTP...' : 'Send 6-Digit Phone OTP'}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyPhoneOtp} className="space-y-3">
                      {otpSentNotice && (
                        <div className="p-3 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-xs text-[#3B5BDB]">
                          {otpSentNotice}
                        </div>
                      )}
                      <div>
                        <label htmlFor="phone-otp-code" className="block text-xs font-medium text-[#4E615D] mb-1">
                          Enter 6-Digit OTP
                        </label>
                        <input
                          id="phone-otp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320] font-mono tracking-widest"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={busy}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3B5BDB] text-white text-sm font-medium hover:bg-[#2F4AC4] disabled:opacity-60 cursor-pointer"
                        >
                          {busy ? 'Verifying...' : 'Verify OTP & Continue'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmationResult(null);
                            setOtpCode('');
                          }}
                          className="px-4 py-3 rounded-xl border border-[#CBD5E1] text-xs font-medium text-[#132320] hover:bg-[#F4F7F6] cursor-pointer"
                        >
                          Change Number
                        </button>
                      </div>
                    </form>
                  )}
                  <div id="recaptcha-container" />
                </div>
              )}

              {method === 'email' && (
                <div className="space-y-4">
                  {!pendingVerificationUser ? (
                    <form onSubmit={handleEmailAuth} className="space-y-3">
                      <div>
                        <label htmlFor="auth-email-input" className="block text-xs font-medium text-[#4E615D] mb-1">
                          Gmail / Email Address
                        </label>
                        <input
                          id="auth-email-input"
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@gmail.com"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
                        />
                      </div>
                      <div>
                        <label htmlFor="auth-password-input" className="block text-xs font-medium text-[#4E615D] mb-1">
                          Password (min 6 characters)
                        </label>
                        <input
                          id="auth-password-input"
                          type="password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="••••••••"
                          className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1] text-sm text-[#132320]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C26D18] text-white text-sm font-medium hover:bg-[#A85C12] disabled:opacity-60 cursor-pointer"
                      >
                        <Mail className="w-4 h-4" />
                        {busy
                          ? 'Processing...'
                          : mode === 'signup'
                            ? 'Send Gmail Verification & Sign Up'
                            : 'Sign In with Email'}
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-3 p-4 rounded-xl bg-[#FEF3E6] border border-[#F5D0A9]">
                      {emailNotice && (
                        <p className="text-xs text-[#9A4E0B] leading-relaxed">{emailNotice}</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleCheckEmailVerified}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-medium hover:bg-[#115E59] cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          I Verified My Email — Continue
                        </button>
                        <button
                          type="button"
                          onClick={() => onResendVerification(pendingVerificationUser)}
                          className="px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-medium text-[#132320] cursor-pointer"
                        >
                          Resend Link
                        </button>
                      </div>
                    </div>
                  )}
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
              <p className="text-sm text-[#4E615D] mt-1">Sign in to sync your prescriptions, medicines, and contacts across devices.</p>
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
