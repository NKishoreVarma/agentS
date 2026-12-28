'use client';

import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { LanguageSwitch, ThemeToggle } from '@/components/TopBarControls';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatInr, LANGUAGE_BY_CODE } from '@/types/domain';

export default function SettingsPage() {
  const { client, transactions } = useAuth();
  const { lang, t } = useLanguage();

  return (
    <AppShell requireRole="client">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
            {t.settings.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t.settings.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Account Info */}
          <Card className="lg:col-span-7">
            <CardHeader title={t.settings.profileTitle} />
            <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.company}</div>
                <div className="font-semibold text-[var(--text)] mt-0.5">{client?.companyName}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.sector}</div>
                <div className="font-semibold text-[var(--text)] mt-0.5">
                  {lang === 'te' ? client?.sectorTe : client?.sectorEn}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.loginId}</div>
                <div className="font-mono text-xs font-semibold text-[var(--text)] mt-1">
                  {client?.loginId}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.contact}</div>
                <div className="font-semibold text-[var(--text)] mt-0.5">{client?.contactName}</div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.rate}</div>
                <div className="font-semibold tabular-nums text-[var(--text)] mt-0.5">
                  {formatInr(client?.ratePerMinuteInr ?? 0)} {t.home.perMinute}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--text-muted)]">{t.settings.avgDuration}</div>
                <div className="font-semibold tabular-nums text-[var(--text)] mt-0.5">
                  {client?.avgMinutesPerCall ?? 1.5} min
                </div>
              </div>
              <div className="sm:col-span-2 pt-2">
                <div className="text-xs text-[var(--text-muted)] mb-2">
                  {t.settings.enabledLanguages}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(client?.enabledLanguages ?? []).map((code) => (
                    <Badge key={code} tone="teal">
                      {LANGUAGE_BY_CODE[code]?.nativeName} ({LANGUAGE_BY_CODE[code]?.labelEn})
                    </Badge>
                  ))}
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Preferences */}
          <Card className="lg:col-span-5">
            <CardHeader title={t.settings.preferencesTitle} />
            <CardBody className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-[var(--text)]">
                  {t.settings.interfaceLang}
                </span>
                <LanguageSwitch />
              </div>
              <div className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border)]">
                <span className="text-sm font-medium text-[var(--text)]">
                  {t.settings.themeLabel}
                </span>
                <ThemeToggle />
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Wallet Transactions */}
        <Card>
          <CardHeader title={t.settings.walletTitle} />
          <CardBody>
            {transactions.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-6 text-center">
                {t.settings.noTx}
              </p>
            ) : (
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th>Type</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="tabular-nums text-xs text-[var(--text-muted)]">
                          {new Date(tx.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="text-[var(--text)]">{tx.description}</td>
                        <td>
                          {tx.type === 'credit' ? (
                            <Badge tone="success">
                              <ArrowDownLeft className="h-3 w-3" />
                              {t.settings.txCredit}
                            </Badge>
                          ) : (
                            <Badge tone="neutral">
                              <ArrowUpRight className="h-3 w-3" />
                              {t.settings.txDebit}
                            </Badge>
                          )}
                        </td>
                        <td
                          className={`text-right font-semibold tabular-nums ${
                            tx.type === 'credit'
                              ? 'text-[var(--success-text)]'
                              : 'text-[var(--text)]'
                          }`}
                        >
                          {tx.type === 'credit' ? '+' : '-'}
                          {formatInr(tx.amountInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
