'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { BrandMark } from '@/components/BrandMark';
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
    <div className="min-h-screen flex flex-col bg-[var(--bg)]">
      {/* Clean Production Top Bar */}
      <header className="h-16 px-4 sm:px-8 flex items-center justify-between bg-[var(--surface)] border-b border-[var(--border)]">
        <Link href="/" className="shrink-0">
          <BrandMark size="sm" />
        </Link>
        <div className="flex items-center gap-2.5">
          <LanguageSwitch />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-[var(--radius-xl)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          {/* Flat Architectural Left Panel */}
          <section className="hidden lg:flex lg:col-span-5 flex-col justify-between p-9 bg-[#141413] text-[#f3f3ef]">
            <div className="space-y-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#86efac]">
                {t.brand} &middot; Operations
              </div>
              <h1 className="text-[28px] font-semibold leading-[1.18] tracking-tight text-white">
                {t.login.heroTitle}
              </h1>
              <p className="text-sm leading-relaxed text-[#bab8ae]">
                {t.login.heroSubtitle}
              </p>
            </div>

            <div className="pt-8 mt-8 border-t border-white/12 space-y-3">
              {[
                { k: 'LANGUAGES', v: 'Telugu · English · Hindi · Tamil · Odia · Bengali' },
                { k: 'BILLING', v: 'Connected minutes · Prepaid INR ledger' },
                { k: 'OUTPUT', v: 'Structured rows · Audio · Transcript · Excel' },
              ].map((item) => (
                <div key={item.k} className="space-y-0.5">
                  <div className="font-mono text-[10px] tracking-[0.14em] text-[#8d8b81]">
                    {item.k}
                  </div>
                  <div className="text-xs font-medium text-[#e9e8e2]">{item.v}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Sign-In Form */}
          <section className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="w-full max-w-sm mx-auto space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight text-[var(--text)]">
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
