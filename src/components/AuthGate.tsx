import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HeartHandshake,
  KeyRound,
  Lock,
  Pill,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { forgotPasswordApi, resetPasswordApi } from '../lib/passwordAuth';
import { SITE_STRINGS, type AppLanguage } from '../utils/i18n';

interface AuthGateProps {
  appLanguage: AppLanguage;
  onChangeAppLanguage: (lang: AppLanguage) => void;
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
  appLanguage,
  onChangeAppLanguage,
  onGoogleSignIn,
  onPasswordAuth,
  onEnterDemo,
  authLoading,
  authError,
}) => {
  const t = SITE_STRINGS[appLanguage].auth;
  const lt = SITE_STRINGS[appLanguage].langToggle;

  const [imgFailed, setImgFailed] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [method, setMethod] = useState<AuthMethod>('password');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <span className="text-2xl font-bold tracking-tight text-[#5EEAD4] whitespace-nowrap shrink-0 font-display">
          VelaCare
        </span>

        <div className="flex items-center gap-4 shrink-0">
          <span className="hidden sm:inline text-xs font-medium text-[#9CD3CB] whitespace-nowrap">
            {t.headerSubtitle}
          </span>
          <div
            role="group"
            aria-label={lt.label}
            className="liquid-glass-tabs inline-flex items-center gap-1 p-1 rounded-full"
          >
            <Globe className="w-3.5 h-3.5 text-[#5EEAD4] ml-1.5 mr-0.5 hidden sm:block" />
            <button
              type="button"
              onClick={() => onChangeAppLanguage('en')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                appLanguage === 'en' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
              }`}
            >
              {lt.en}
            </button>
            <button
              type="button"
              onClick={() => onChangeAppLanguage('hi')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                appLanguage === 'hi' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
              }`}
            >
              {lt.hi}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-4 lg:py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 glass-panel rounded-3xl p-7 lg:p-9 flex flex-col justify-between">
          <div>
            {/* Sign In / Sign Up Mode Switcher */}
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div>
                <p className="text-xs font-semibold text-[#5EEAD4]">
                  {forgotStep !== 'none'
                    ? t.passwordRecovery
                    : mode === 'signin'
                      ? t.welcomeBack
                      : t.createHealthAccount}
                </p>
                <h1 className="text-2xl lg:text-3xl font-bold text-[#F0FDFA] tracking-tight mt-0.5">
                  {forgotStep !== 'none'
                    ? t.resetPasswordTitle
                    : mode === 'signin'
                      ? t.signInTitle
                      : t.signUpTitle}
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
                      mode === 'signin' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
                    }`}
                  >
                    {t.signIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setLocalError(null);
                      setLocalNotice(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      mode === 'signup' ? 'liquid-glass-tab-active' : 'text-[#CBE7E3]'
                    }`}
                  >
                    {t.signUp}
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
                      ? 'bg-[#0D9488] text-white border-[#2DD4BF]/60 shadow-sm'
                      : 'bg-white/8 text-[#CBE7E3] border-white/15 hover:bg-white/15'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  {t.passwordLogin}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('google');
                    setLocalError(null);
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    method === 'google'
                      ? 'bg-[#4F46E5] text-white border-[#818CF8]/60 shadow-sm'
                      : 'bg-white/8 text-[#CBE7E3] border-white/15 hover:bg-white/15'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {t.googleAccount}
                </button>
              </div>
            )}

            {displayedError && (
              <div
                role="alert"
                className="mt-4 p-3.5 rounded-xl bg-[#4C0519]/80 border border-[#FB7185]/35 text-xs text-[#FECDD3] leading-relaxed"
              >
                {displayedError}
              </div>
            )}

            {localNotice && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#064E3B]/75 border border-[#34D399]/35 text-xs text-[#A7F3D0] leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{localNotice}</span>
              </div>
            )}

            <div className="mt-5">
              {forgotStep === 'request' && (
                <form onSubmit={handleRequestResetCode} className="space-y-3.5">
                  <p className="text-xs text-[#CBE7E3] leading-relaxed">{t.forgotHelper}</p>
                  <div>
                    <label htmlFor="forgot-login-id" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                      {t.emailOrLoginId}
                    </label>
                    <input
                      id="forgot-login-id"
                      type="text"
                      value={resetLoginId}
                      onChange={(e) => setResetLoginId(e.target.value)}
                      placeholder="name@gmail.com"
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={forgotBusy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] text-white text-sm font-semibold hover:bg-[#14B8A6] disabled:opacity-60 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {forgotBusy ? t.sendingCode : t.sendCode}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('none');
                        setLocalError(null);
                        setLocalNotice(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-[#F0FDFA] hover:bg-white/20 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      {t.back}
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'verify' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
                  <p className="text-xs text-[#CBE7E3]">
                    {t.enterCodeSentTo} <strong className="text-[#F0FDFA]">{maskedEmail}</strong>
                  </p>
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                      {t.sixDigitCode}
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tracking-widest"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                      {t.newPasswordMin6}
                    </label>
                    <div className="relative">
                      <input
                        id="reset-new-password"
                        type={showResetPassword ? 'text' : 'password'}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder={t.enterPasswordPlaceholder}
                        className="glass-input w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((prev) => !prev)}
                        aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 inline-flex items-center text-[#9CD3CB] hover:text-[#F0FDFA] cursor-pointer"
                      >
                        {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={forgotBusy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] text-white text-sm font-semibold hover:bg-[#14B8A6] disabled:opacity-60 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      {forgotBusy ? t.updatingPassword : t.saveNewPassword}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('request');
                        setLocalError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-[#F0FDFA] hover:bg-white/20 cursor-pointer"
                    >
                      {t.back}
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'none' && method === 'password' && (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="auth-login-id" className="block text-xs font-medium text-[#CBE7E3] mb-1">
                      {t.emailOrLoginId}
                    </label>
                    <input
                      id="auth-login-id"
                      type="text"
                      autoComplete="username"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="name@gmail.com or aarav_care"
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label htmlFor="auth-password-input" className="block text-xs font-medium text-[#CBE7E3]">
                        {t.passwordMin6}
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
                          className="text-xs font-semibold text-[#A5B4FC] hover:underline cursor-pointer"
                        >
                          {t.forgotPassword}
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
                        placeholder={t.enterPasswordPlaceholder}
                        className="glass-input w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-2.5 inline-flex items-center text-[#9CD3CB] hover:text-[#F0FDFA] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {busy
                      ? mode === 'signup'
                        ? t.creatingAccount
                        : t.signingIn
                      : mode === 'signup'
                        ? t.createAccountCta
                        : t.signInWithPasswordCta}
                  </button>
                  <p className="text-[11px] text-[#9CD3CB]">
                    {mode === 'signup' ? t.signUpFootnote : t.signInFootnote}
                  </p>
                </form>
              )}

              {forgotStep === 'none' && method === 'google' && (
                <div className="space-y-4">
                  <p className="text-sm text-[#CBE7E3] leading-relaxed">
                    {mode === 'signup' ? t.googleSignUpText : t.googleSignInText}
                  </p>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#6366F1] text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {authLoading
                      ? t.connectingGoogle
                      : mode === 'signup'
                        ? t.googleSignUpBtn
                        : t.googleSignInBtn}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs text-[#CBE7E3]">
                <Bot className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                <span>{t.feature1}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#CBE7E3]">
                <FileText className="w-4 h-4 text-[#A5B4FC] shrink-0 mt-0.5" />
                <span>{t.feature2}</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-[#CBE7E3]">
                <Pill className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                <span>{t.feature3}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => onEnterDemo('new')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#312E81]/60 border border-[#818CF8]/35 text-[#E0E7FF] text-xs font-semibold hover:bg-[#312E81]/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {t.tryNewHealthId}
            </button>
            <button
              type="button"
              onClick={() => onEnterDemo('existing')}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 border border-white/20 text-[#F0FDFA] text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.exploreDemo}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-3xl overflow-hidden glass-card min-h-[360px]">
          {!imgFailed ? (
            <img
              src="/src/assets/images/sanctuary_aurora_waves_1797429797608.jpg"
              alt="Sculpted deep sapphire and emerald frosted glass sanctuary"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#0F3F44] to-[#1E1B4B]">
              <HeartHandshake className="w-12 h-12 text-[#5EEAD4] mb-4" />
              <p className="text-lg font-semibold text-[#F0FDFA]">{t.heroFallbackTitle}</p>
              <p className="text-sm text-[#CBE7E3] mt-1">{t.heroFallbackDesc}</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#051419]/90 via-[#051419]/50 to-transparent">
            <p className="text-[#F0FDFA] text-sm font-medium leading-relaxed">{t.heroOverlay}</p>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 text-xs text-[#9CD3CB] flex flex-wrap items-center justify-between gap-2">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>
    </div>
  );
};
