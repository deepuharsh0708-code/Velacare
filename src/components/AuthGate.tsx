import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  HeartHandshake,
  KeyRound,
  Lock,
  Pill,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { forgotPasswordApi, resetPasswordApi } from '../lib/passwordAuth';

interface AuthGateProps {
  onGoogleSignIn: () => Promise<void>;
  onPasswordAuth: (mode: 'signin' | 'signup', loginId: string, password: string) => Promise<void>;
  onEnterDemo: (mode: 'existing' | 'new') => void;
  authLoading: boolean;
  authError: string | null;
}

type AuthMode = 'signin' | 'signup';
type AuthMethod = 'password' | 'google';
type ForgotStep = 'none' | 'request' | 'verify';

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
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<ForgotStep>('none');
  const [resetLoginId, setResetLoginId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [forgotBusy, setForgotBusy] = useState(false);

  const displayedError = localError || authError;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalNotice(null);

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

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalNotice(null);
    const trimmed = resetLoginId.trim();
    if (trimmed.length < 3) {
      setLocalError('Enter the email address or login ID you used to sign up.');
      return;
    }

    setForgotBusy(true);
    try {
      const res = await forgotPasswordApi(trimmed);
      setMaskedEmail(res.maskedEmail);
      setForgotStep('verify');
      setLocalNotice(`We sent a 6-digit verification code to ${res.maskedEmail}. Check your inbox.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not send reset code.');
    } finally {
      setForgotBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalNotice(null);

    if (resetCode.trim().length !== 6) {
      setLocalError('Enter the 6-digit code from your email.');
      return;
    }
    if (resetNewPassword.length < 6) {
      setLocalError('Your new password needs at least 6 characters.');
      return;
    }

    setForgotBusy(true);
    try {
      await resetPasswordApi(resetLoginId.trim(), resetCode.trim(), resetNewPassword);
      setForgotStep('none');
      setMode('signin');
      setLoginId(resetLoginId.trim());
      setPassword('');
      setResetCode('');
      setResetNewPassword('');
      setLocalNotice('Your password has been updated. Sign in with your new password below.');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not update your password.');
    } finally {
      setForgotBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="text-2xl font-bold tracking-tight text-[#0C4F48] whitespace-nowrap shrink-0 font-display">
          VelaCare
        </span>
        <span className="text-xs font-medium text-[#47605C] whitespace-nowrap shrink-0">
          Simple Everyday Health &amp; Care Helper
        </span>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-4 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 glass-panel rounded-3xl p-7 lg:p-9 flex flex-col justify-between">
          <div>
            {/* Sign In / Sign Up Mode Switcher */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/80">
              <div>
                <p className="text-xs font-semibold text-[#0F766E]">
                  {forgotStep !== 'none'
                    ? 'Password Recovery'
                    : mode === 'signin'
                      ? 'Welcome Back'
                      : 'Create Your Health Account'}
                </p>
                <h1 className="text-2xl lg:text-3xl font-bold text-[#102421] tracking-tight mt-0.5">
                  {forgotStep !== 'none'
                    ? 'Reset your password'
                    : mode === 'signin'
                      ? 'Sign in to your care space'
                      : 'Sign up & create your Health ID'}
                </h1>
              </div>
              {forgotStep === 'none' && (
                <div className="liquid-glass-tabs flex items-center p-1 rounded-2xl shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setLocalError(null);
                      setLocalNotice(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      mode === 'signin'
                        ? 'liquid-glass-tab-active'
                        : 'text-[#47605C]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setLocalError(null);
                      setLocalNotice(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      mode === 'signup'
                        ? 'liquid-glass-tab-active'
                        : 'text-[#47605C]'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>

            {forgotStep === 'none' && (
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMethod('password');
                    setLocalError(null);
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    method === 'password'
                      ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm'
                      : 'bg-white/75 text-[#334155] border-white hover:bg-white'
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
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    method === 'google'
                      ? 'bg-[#4338CA] text-white border-[#4338CA] shadow-sm'
                      : 'bg-white/75 text-[#334155] border-white hover:bg-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Google Account
                </button>
              </div>
            )}

            {displayedError && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-xl bg-[#FEF2F2]/90 border border-[#FECACA] text-xs text-[#B91C1C] leading-relaxed"
              >
                {displayedError}
              </div>
            )}

            {localNotice && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#ECFDF5]/95 border border-[#BBF7D0] text-xs text-[#15803D] leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localNotice}</span>
              </div>
            )}

            <div className="mt-5">
              {forgotStep === 'request' && (
                <form onSubmit={handleRequestResetCode} className="space-y-3.5">
                  <p className="text-xs text-[#47605C] leading-relaxed">
                    Enter your registered email address (or login ID) and we will email you a 6-digit verification code to choose a new password.
                  </p>
                  <div>
                    <label
                      htmlFor="forgot-login-id"
                      className="block text-xs font-medium text-[#47605C] mb-1"
                    >
                      Email or Login ID
                    </label>
                    <input
                      id="forgot-login-id"
                      type="text"
                      value={resetLoginId}
                      onChange={(e) => setResetLoginId(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-white text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={forgotBusy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {forgotBusy ? 'Sending code...' : 'Send 6-Digit Email Code'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('none');
                        setLocalError(null);
                        setLocalNotice(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/80 border border-white text-xs font-semibold text-[#102421] hover:bg-white cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'verify' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
                  <p className="text-xs text-[#47605C]">
                    Enter the 6-digit code sent to <strong>{maskedEmail}</strong> and choose a new password.
                  </p>
                  <div>
                    <label
                      htmlFor="reset-code"
                      className="block text-xs font-medium text-[#47605C] mb-1"
                    >
                      6-Digit Email Code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-white text-sm font-mono tracking-widest text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-xs font-medium text-[#47605C] mb-1"
                    >
                      New Password (at least 6 characters)
                    </label>
                    <div className="relative">
                      <input
                        id="reset-new-password"
                        type={showResetPassword ? 'text' : 'password'}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="Enter new password"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white/90 border border-white text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((prev) => !prev)}
                        aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 inline-flex items-center text-[#47605C] hover:text-[#102421] cursor-pointer"
                      >
                        {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={forgotBusy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {forgotBusy ? 'Updating password...' : 'Save New Password'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('request');
                        setLocalError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/80 border border-white text-xs font-semibold text-[#102421] hover:bg-white cursor-pointer"
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'none' && method === 'password' && (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="auth-login-id"
                      className="block text-xs font-medium text-[#47605C] mb-1"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-white text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label
                        htmlFor="auth-password-input"
                        className="block text-xs font-medium text-[#47605C]"
                      >
                        Password (min 6 characters)
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setForgotStep('request');
                            setResetLoginId(loginId);
                            setLocalError(null);
                            setLocalNotice(null);
                          }}
                          className="text-xs font-semibold text-[#4338CA] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password-input"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white/90 border border-white text-sm text-[#102421] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 inline-flex items-center text-[#47605C] hover:text-[#102421] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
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
                  <p className="text-[11px] text-[#47605C]">
                    {mode === 'signup'
                      ? 'Your password stays safely protected. Next, fill in your personal Health ID.'
                      : 'Sign in with your email or login ID to open your saved health space.'}
                  </p>
                </form>
              )}

              {forgotStep === 'none' && method === 'google' && (
                <div className="space-y-4">
                  <p className="text-sm text-[#47605C] leading-relaxed">
                    {mode === 'signup'
                      ? 'Sign in with Google, then add your Name, Age, Date of Birth, Blood Group, Weight, and Height. You can also turn on Google Calendar medicine alerts.'
                      : 'Sign in with your Google account to open your saved prescriptions, medicines, chats, and care team.'}
                  </p>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#4338CA] text-white text-sm font-semibold hover:bg-[#3730A3] disabled:opacity-60 transition-colors cursor-pointer"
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

            <div className="mt-6 pt-5 border-t border-white/80 space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs text-[#47605C]">
                <Bot className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <span>Talk to VelaCare Bot (VC Bo) anytime with your reports and medicines ready</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#47605C]">
                <FileText className="w-4 h-4 text-[#4338CA] shrink-0 mt-0.5" />
                <span>Read prescriptions in plain English or हिन्दी with voice playback</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#47605C]">
                <Pill className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <span>Daily medicine check-ins, Google Calendar reminders, and instant SOS contacts</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/80 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDemo('new')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EEF2FF]/90 border border-[#C7D2FE] text-[#4338CA] text-xs font-semibold hover:bg-[#E0E7FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Try New Health ID Setup
            </button>
            <button
              type="button"
              onClick={() => onEnterDemo('existing')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/90 border border-white text-[#102421] text-xs font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore Demo Space
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-3xl overflow-hidden glass-card min-h-[360px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/aurora_glass_backdrop_1797426688262.jpg"
              alt="Soft daylight frosted glass health sanctuary waves"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#DDF4F0] to-[#EEF2FF]">
              <HeartHandshake className="w-12 h-12 text-[#0F766E] mb-4" />
              <p className="text-lg font-semibold text-[#102421]">Calm, plain-language care records</p>
              <p className="text-sm text-[#47605C] mt-1">
                Sign in with your password or Google account to keep your reports, medicines, and contacts together.
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#0C2623]/80 via-[#0C2623]/40 to-transparent">
            <p className="text-white text-sm font-medium leading-relaxed">
              Clear charts, simple everyday explanations, and your VelaCare Bot — all in one calm space.
            </p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-xs text-[#47605C] flex flex-wrap items-center justify-between gap-2">
        <span>VelaCare Personal Care Helper</span>
        <span>For everyday understanding and tracking — always confirm big health decisions with your doctor.</span>
      </footer>
    </div>
  );
};
