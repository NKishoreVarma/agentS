'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { ScaleLogo } from '@/components/ScaleLogo';
import { CosmicBackdrop } from '@/components/CosmicBackdrop';
import { LanguageSwitch, ThemeToggle } from '@/components/TopBarControls';
import { useLanguage } from '@/components/LanguageProvider';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';

export default function LoginPage() {
  const { t } = useLanguage();
  const { refresh } = useAuth();
  const router = useRouter();

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginId.trim()) {
      setError(t.login.errorEmptyId);
      return;
    }
    if (!password) {
      setError(t.login.errorEmptyPassword);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.error === 'INVALID_CREDENTIALS') {
          setError(t.login.errorInvalid);
        } else if (data.error === 'ACCOUNT_DISABLED') {
          setError(t.login.errorDisabled);
        } else {
          setError(t.login.errorGeneric);
        }
        return;
      }

      await refresh();
      if (data.user?.role === 'admin') {
        router.replace('/admin');
      } else {
        router.replace('/dashboard');
      }
    } catch {
      setError(t.login.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen flex flex-col">
      <CosmicBackdrop intensity="login" />

      {/* Floating Glass Pill Top Bar (matching public home) */}
      <header className="relative z-20 px-3 sm:px-6 pt-3 pb-2">
        <div className="max-w-5xl mx-auto h-[62px] sm:h-[68px] pl-3 pr-3 sm:pl-4 sm:pr-4.5 rounded-[var(--radius-full)] bg-[var(--surface)] backdrop-blur-2xl border border-[var(--border-strong)] shadow-[var(--specular),var(--shadow-sm)] flex items-center justify-between gap-3 overflow-visible">
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex items-center justify-center shrink-0">
              <span
                className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.3)_0%,rgba(253,186,116,0.12)_55%,transparent_75%)] blur-md scale-125"
                aria-hidden="true"
              />
              <ScaleLogo size={48} className="-my-1.5" />
            </div>
            <Link
              href="/"
              className="text-[16px] leading-none tracking-[-0.03em] whitespace-nowrap"
            >
              <span className="font-bold text-[var(--text)]">Scale</span>
              <span className="font-medium text-[var(--text-muted)] ml-[2px]">Agent</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center h-9 px-3.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              Home
            </Link>
            <LanguageSwitch />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-[var(--radius-xl)] border border-[var(--border-strong)] bg-[var(--surface)] backdrop-blur-2xl shadow-[var(--specular),var(--shadow-lg)] overflow-hidden">
          {/* Editorial Portal Left Panel (Cosmic Prism in Dark · Surreal Cloud Doorway in Light) */}
          <section className="relative hidden lg:flex lg:col-span-5 flex-col justify-between p-9 border-r border-[var(--border)] bg-gradient-to-br from-[#060b16]/85 via-[#0a1830]/65 to-[#0b0e16]/88 text-[#f5f7fb] overflow-hidden">
            {/* Light-mode poetic doorway into halftone clouds */}
            <img
              src="/images/light-doorway.jpg"
              alt=""
              aria-hidden="true"
              className="only-light pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-bottom"
            />
            <div
              className="only-light pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0c253d]/82 via-[#0f2942]/36 to-[#0e2012]/76"
              aria-hidden="true"
            />

            {/* Dark-mode prism glows */}
            <div
              className="only-dark pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#38bdf8]/20 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="only-dark pointer-events-none absolute -left-20 bottom-6 h-52 w-52 rounded-full bg-[#fdba74]/16 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative z-10 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#071525]/55 backdrop-blur-md border border-white/20 font-mono text-[10px] uppercase tracking-[0.16em] text-[#e0f2fe]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7dd3fc]" />
                {t.brand} &middot; Operations
              </div>
              <h1 className="font-display text-[38px] leading-[1.06] tracking-[-0.02em] text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.42)]">
                {t.login.heroTitle}
              </h1>
              <p className="text-sm leading-relaxed text-white/90 drop-shadow-[0_1px_10px_rgba(0,0,0,0.4)]">
                {t.login.heroSubtitle}
              </p>
            </div>

            <div className="relative z-10 pt-6 mt-8 border-t border-white/20 space-y-3">
              {[
                { k: 'LANGUAGES', v: 'Telugu · English · Hindi · Tamil · Odia · Bengali' },
                { k: 'BILLING', v: 'Connected minutes · Prepaid INR ledger' },
                { k: 'OUTPUT', v: 'Structured rows · Audio · Transcript · Excel' },
              ].map((item) => (
                <div key={item.k} className="space-y-0.5">
                  <div className="font-mono text-[10px] tracking-[0.14em] text-[#bae6fd] drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]">
                    {item.k}
                  </div>
                  <div className="text-xs font-medium text-white drop-shadow-[0_1px_8px_rgba(0,0,0,0.5)]">
                    {item.v}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Sign-In Form */}
          <section className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="w-full max-w-sm mx-auto space-y-6">
              <div className="space-y-1.5">
                <h2 className="font-display text-3xl tracking-[-0.02em] text-[var(--text)]">
                  {t.login.title}
                </h2>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  {t.login.subtitle}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Field label={t.login.idLabel} htmlFor="login-id">
                  <Input
                    id="login-id"
                    name="loginId"
                    autoComplete="username"
                    placeholder={t.login.idPlaceholder}
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    hasError={Boolean(error && !loginId.trim())}
                  />
                </Field>

                <Field label={t.login.passwordLabel} htmlFor="login-password">
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t.login.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    hasError={Boolean(error && !password)}
                    rightSlot={
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
                        className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                  />
                </Field>

                {error ? (
                  <div
                    role="alert"
                    className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]"
                  >
                    {error}
                  </div>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  loading={submitting}
                  icon={<Lock className="h-4 w-4" />}
                  className="w-full"
                >
                  {submitting ? t.login.signingIn : t.login.submit}
                </Button>
              </form>

              <p className="text-[11px] text-[var(--text-muted)] text-center">
                Need access or a wallet top-up? Contact your Scale Agent administrator.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
