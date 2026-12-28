'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  FileSpreadsheet,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  PhoneOutgoing,
  PlusCircle,
  Settings,
  Wallet,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { CosmicBackdrop } from './CosmicBackdrop';
import { ScaleLogo } from './ScaleLogo';
import { LanguageSwitch, ThemeToggle } from './TopBarControls';
import { useAuth } from './AuthProvider';
import { useLanguage } from './LanguageProvider';
import { formatInr } from '@/types/domain';
import { Badge } from './ui/Badge';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  match: (pathname: string) => boolean;
}

export function AppShell({
  children,
  requireRole,
}: {
  children: ReactNode;
  requireRole?: 'admin' | 'client';
}) {
  const { user, client, loading, logout } = useAuth();
  const { lang, t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (requireRole && user.role !== requireRole) {
      router.replace(user.role === 'admin' ? '/admin' : '/dashboard');
    }
  }, [loading, user, requireRole, router]);

  if (loading || !user || (requireRole && user.role !== requireRole)) {
    return (
      <div className="relative isolate min-h-screen flex flex-col items-center justify-center gap-3">
        <CosmicBackdrop intensity="app" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <BrandMark size="md" />
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            {t.loading}
          </div>
        </div>
      </div>
    );
  }

  const clientNav: NavItem[] = [
    { href: '/dashboard', label: t.nav.home, icon: Home, match: (p) => p === '/dashboard' },
    {
      href: '/campaigns/new',
      label: t.nav.newCampaign,
      icon: PlusCircle,
      match: (p) => p.startsWith('/campaigns/new'),
    },
    {
      href: '/campaigns',
      label: t.nav.campaigns,
      icon: PhoneOutgoing,
      match: (p) => p === '/campaigns' || (p.startsWith('/campaigns/') && !p.startsWith('/campaigns/new')),
    },
    {
      href: '/results',
      label: t.nav.results,
      icon: FileSpreadsheet,
      match: (p) => p.startsWith('/results'),
    },
    {
      href: '/settings',
      label: t.nav.settings,
      icon: Settings,
      match: (p) => p.startsWith('/settings'),
    },
  ];

  const adminNav: NavItem[] = [
    {
      href: '/admin',
      label: t.nav.adminOverview,
      icon: LayoutGrid,
      match: (p) => p === '/admin',
    },
    {
      href: '/campaigns',
      label: t.nav.campaigns,
      icon: PhoneOutgoing,
      match: (p) => p.startsWith('/campaigns'),
    },
    {
      href: '/results',
      label: t.nav.results,
      icon: FileSpreadsheet,
      match: (p) => p.startsWith('/results'),
    },
  ];

  const navItems = user.role === 'admin' ? adminNav : clientNav;
  const isLowBalance = client ? client.balanceInr < 100 : false;

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="relative isolate min-h-screen flex">
      <CosmicBackdrop intensity="app" />

      {/* Desktop Left Frosted Glass Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-[var(--surface)] backdrop-blur-2xl border-r border-[var(--border)] shadow-[var(--specular)]">
        <div className="h-[78px] px-4 flex items-center gap-2.5 border-b border-[var(--border)] overflow-visible">
          <div className="relative flex items-center justify-center shrink-0">
            <span
              className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.28)_0%,rgba(253,186,116,0.1)_60%,transparent_78%)] blur-md scale-125"
              aria-hidden="true"
            />
            <ScaleLogo size={52} />
          </div>
          <Link
            href={user.role === 'admin' ? '/admin' : '/dashboard'}
            className="text-[16.5px] leading-none tracking-[-0.03em] whitespace-nowrap"
          >
            <span className="font-bold text-[var(--text)]">Scale</span>
            <span className="font-medium text-[var(--text-muted)] ml-[2px]">Agent</span>
          </Link>
        </div>

        <div className="px-4 py-4 flex-1 flex flex-col gap-1.5 overflow-y-auto">
          <div className="px-2 pb-2">
            <Badge tone={user.role === 'admin' ? 'coral' : 'teal'}>
              {user.role === 'admin'
                ? t.adminPortal
                : lang === 'te'
                  ? client?.sectorTe || t.clientPortal
                  : client?.sectorEn || t.clientPortal}
            </Badge>
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-full)] text-sm font-medium transition-all ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-text)] shadow-[0_6px_20px_rgba(0,0,0,0.22)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Footer user card */}
        <div className="p-4 border-t border-[var(--border)]">
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--text)] truncate">
                {user.displayName}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                {user.loginId}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title={t.logout}
              aria-label={t.logout}
              className="h-8 w-8 rounded-[var(--radius-full)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Floating Frosted Glass Top Bar */}
        <header className="sticky top-0 z-20 px-3 sm:px-6 lg:px-8 pt-2.5 pb-1.5">
          <div className="h-[58px] sm:h-[62px] pl-2.5 pr-2.5 sm:px-5 rounded-[var(--radius-full)] bg-[var(--surface)] backdrop-blur-2xl border border-[var(--border-strong)] shadow-[var(--specular),var(--shadow-sm)] flex items-center justify-between gap-2 max-w-6xl mx-auto overflow-visible">
            <div className="flex items-center gap-2 min-w-0 shrink-0">
              <div className="lg:hidden flex items-center gap-1.5 shrink-0">
                <ScaleLogo size={40} className="-my-1" />
                <Link
                  href={user.role === 'admin' ? '/admin' : '/dashboard'}
                  aria-label="Scale Agent"
                  className="hidden sm:inline text-[15px] leading-none tracking-[-0.03em] whitespace-nowrap"
                >
                  <span className="font-bold text-[var(--text)]">Scale</span>
                  <span className="font-medium text-[var(--text-muted)] ml-[2px]">Agent</span>
                </Link>
              </div>
              <div className="hidden lg:flex items-center gap-2 text-sm font-medium text-[var(--text)] truncate">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_10px_var(--accent)]" aria-hidden="true" />
                <span className="truncate">{user.displayName}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {client ? (
                <Link
                  href="/settings"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-full)] border text-xs font-mono font-semibold tabular-nums transition-colors ${
                    isLowBalance
                      ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                      : 'bg-[var(--surface-muted)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Wallet className="h-3.5 w-3.5 shrink-0 hidden sm:inline text-[var(--accent)]" />
                  <span>{formatInr(client.balanceInr)}</span>
                </Link>
              ) : null}

              <LanguageSwitch />
              <ThemeToggle />

              <button
                type="button"
                onClick={handleLogout}
                title={t.logout}
                aria-label={t.logout}
                className="lg:hidden h-9 w-9 rounded-[var(--radius-full)] inline-flex items-center justify-center bg-[var(--surface-muted)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--danger-text)] cursor-pointer shrink-0"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body (respects iOS bottom home indicator safe area) */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[calc(88px+env(safe-area-inset-bottom,0px))] lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Frosted Glass Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--surface-elevated)] backdrop-blur-2xl border-t border-[var(--border)] flex items-stretch justify-around px-1"
        style={{
          height: 'calc(62px + env(safe-area-inset-bottom, 0px))',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        aria-label="Primary mobile navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-1 flex-1 min-w-0 px-1 text-[10px] font-semibold transition-colors ${
                active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {active ? (
                <span
                  className="absolute top-0 inset-x-3 h-[2px] bg-[var(--accent)] rounded-b-full shadow-[0_0_8px_var(--accent)]"
                  aria-hidden="true"
                />
              ) : null}
              <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={active ? 2.3 : 1.8} />
              <span className="truncate max-w-[68px] leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
