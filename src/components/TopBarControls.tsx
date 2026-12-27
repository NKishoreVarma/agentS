'use client';

import { Moon, Sun } from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useTheme } from './ThemeProvider';

export function LanguageSwitch() {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className="inline-flex items-center p-0.5 rounded-[var(--radius-full)] bg-[var(--surface-muted)] border border-[var(--border)] shrink-0"
      role="group"
      aria-label="Interface language"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`px-3 py-1.5 text-xs font-semibold rounded-[var(--radius-full)] transition-all cursor-pointer ${
          lang === 'en'
            ? 'bg-[var(--primary)] text-[var(--primary-text)] shadow-[var(--shadow-xs)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('te')}
        aria-pressed={lang === 'te'}
        className={`px-3 py-1.5 text-xs font-semibold font-telugu rounded-[var(--radius-full)] transition-all cursor-pointer ${
          lang === 'te'
            ? 'bg-[var(--primary)] text-[var(--primary-text)] shadow-[var(--shadow-xs)]'
            : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
        }`}
      >
        తెలుగు
      </button>
    </div>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={theme === 'light' ? t.switchToDark : t.switchToLight}
      aria-label={theme === 'light' ? t.switchToDark : t.switchToLight}
      className="h-9 w-9 rounded-[var(--radius-full)] inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
    >
      {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
  );
}
