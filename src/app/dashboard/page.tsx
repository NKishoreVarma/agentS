'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ClipboardPaste,
  FileSpreadsheet,
  IndianRupee,
  PhoneCall,
  PlusCircle,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, ProgressBar } from '@/components/ui/Card';
import { CampaignStatusBadge } from '@/components/StatusBadges';
import { formatInr, getCampaignCounts, type Campaign } from '@/types/domain';

export default function HomePage() {
  const { user, client, topics } = useAuth();
  const { lang, t } = useLanguage();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch('/api/campaigns', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { campaigns: [] }))
      .then((data) => {
        if (active && Array.isArray(data.campaigns)) {
          setCampaigns(data.campaigns);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const totals = campaigns.reduce(
    (acc, camp) => {
      const c = getCampaignCounts(camp);
      acc.called += c.called;
      acc.interested += c.interested;
      return acc;
    },
    { called: 0, interested: 0 },
  );

  const conversionRate =
    totals.called > 0 ? Math.round((totals.interested / totals.called) * 100) : 0;

  const activeCampaign = campaigns.find((c) => c.status === 'running' || c.status === 'paused');
  const activeTopic = topics.find((tp) => tp.id === client?.activeTopicId) ?? topics[0];
  const isLowBalance = (client?.balanceInr ?? 0) < 100;

  return (
    <AppShell requireRole="client">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
              {t.home.greeting}, {client?.contactName || client?.companyName}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {t.home.subtitle}{' '}
              {activeTopic ? (
                <span className="font-semibold text-[var(--text-secondary)]">
                  · {lang === 'te' ? activeTopic.nameTe : activeTopic.nameEn}
                </span>
              ) : null}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/results">
              <Button variant="secondary">{t.home.viewResults}</Button>
            </Link>
            <Link href="/campaigns/new">
              <Button variant="primary" icon={<PlusCircle className="h-4 w-4" />}>
                {t.home.startCampaign}
              </Button>
            </Link>
          </div>
        </div>

        {/* Quick Access Strip for Non-Technical Operators */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/campaigns/new"
            className="sa-card p-4 flex items-center gap-3.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] transition-all group"
          >
            <div className="h-10 w-10 rounded-full bg-[var(--info-bg)] border border-[var(--info-border)] text-[var(--info-text)] flex items-center justify-center shrink-0">
              <ClipboardPaste className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                {lang === 'te' ? 'బల్క్ నంబర్లు పేస్ట్ చేయండి' : 'Paste bulk numbers'}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                Copy from Excel or WhatsApp
              </div>
            </div>
          </Link>

          <Link
            href="/campaigns/new"
            className="sa-card p-4 flex items-center gap-3.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] transition-all group"
          >
            <div className="h-10 w-10 rounded-full bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning-text)] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                {lang === 'te' ? 'Excel / CSV అప్‌లోడ్' : 'Upload Excel / CSV'}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                Auto-checks typos & duplicates
              </div>
            </div>
          </Link>

          <Link
            href="/results"
            className="sa-card p-4 flex items-center gap-3.5 hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] transition-all group"
          >
            <div className="h-10 w-10 rounded-full bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] flex items-center justify-center shrink-0">
              <PhoneCall className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                {lang === 'te' ? 'ఫలితాలు & Excel డౌన్‌లోడ్' : 'Results & Excel export'}
              </div>
              <div className="text-xs text-[var(--text-muted)] truncate">
                Recordings, transcripts & orders
              </div>
            </div>
          </Link>
        </div>

        {/* Active / Paused Campaign Live Banner */}
        {activeCampaign ? (
          <div className="sa-card p-4 sm:p-5 border-l-4 border-l-[var(--coral-500)] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[var(--coral-700)]">
                  {activeCampaign.status === 'running'
                    ? t.home.activeBannerTitle
                    : t.home.activeBannerPaused}
                </span>
                <CampaignStatusBadge status={activeCampaign.status} />
              </div>
              <div className="text-base font-semibold text-[var(--text)] truncate">
                {activeCampaign.name}
              </div>
              <div className="flex items-center gap-3 pt-1 max-w-sm">
                <ProgressBar value={getCampaignCounts(activeCampaign).progressPct} accent />
                <span className="text-xs font-semibold tabular-nums text-[var(--text-secondary)] shrink-0">
                  {getCampaignCounts(activeCampaign).called}/{getCampaignCounts(activeCampaign).total}
                </span>
              </div>
            </div>
            <Link href={`/campaigns/${activeCampaign.id}`}>
              <Button variant="accent" icon={<ArrowRight className="h-4 w-4" />}>
                {t.home.resumeNow}
              </Button>
            </Link>
          </div>
        ) : null}

        {/* 4 Key KPI Cards — compact 2x2 grid on mobile, 4-col on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className={isLowBalance ? 'border-[var(--danger-border)]' : ''}>
            <CardBody className="p-3.5 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] truncate">
                  {t.home.balanceLabel}
                </span>
                <Wallet className={`h-3.5 w-3.5 shrink-0 ${isLowBalance ? 'text-[var(--danger-text)]' : 'text-[var(--text-muted)]'}`} />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight tabular-nums text-[var(--text)]">
                {formatInr(client?.balanceInr ?? 0)}
              </div>
              <p className={`text-[11px] sm:text-xs leading-snug ${isLowBalance ? 'text-[var(--danger-text)] font-medium' : 'text-[var(--text-muted)]'}`}>
                {isLowBalance
                  ? t.home.lowBalanceNote
                  : `${formatInr(client?.ratePerMinuteInr ?? 0)} ${t.home.perMinute}`}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-3.5 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] truncate">
                  {t.home.monthlySpendLabel}
                </span>
                <IndianRupee className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight tabular-nums text-[var(--text)]">
                {formatInr(client?.monthlySpendInr ?? 0)}
              </div>
              <p className="text-[11px] sm:text-xs text-[var(--text-muted)] font-mono tabular-nums">
                {client?.avgMinutesPerCall ?? 1.5} min / call
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-3.5 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] truncate">
                  {t.home.farmersCalledLabel}
                </span>
                <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight tabular-nums text-[var(--text)]">
                {totals.called}
              </div>
              <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                {campaigns.length} {t.nav.campaigns.toLowerCase()}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-3.5 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] truncate">
                  {t.home.interestedLabel}
                </span>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--success-text)]" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight tabular-nums text-[var(--text)]">
                {totals.interested}
              </div>
              <p className="text-[11px] sm:text-xs text-[var(--success-text)] font-medium inline-flex items-center gap-1 font-mono tabular-nums">
                <TrendingUp className="h-3 w-3 shrink-0" />
                {conversionRate}%
              </p>
            </CardBody>
          </Card>
        </div>

        {/* Recent Campaigns Table */}
        <Card>
          <CardHeader
            title={t.home.recentCampaigns}
            action={
              <Link
                href="/campaigns"
                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
              >
                {t.home.viewAllCampaigns}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardBody>
            {loadingData ? (
              <div className="py-8 text-center text-sm text-[var(--text-muted)]">{t.loading}</div>
            ) : campaigns.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-[var(--text-muted)]">{t.home.emptyCampaigns}</p>
                <Link href="/campaigns/new">
                  <Button variant="primary" size="sm" icon={<PlusCircle className="h-4 w-4" />}>
                    {t.home.startCampaign}
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-[var(--border)] -mx-5 -my-5">
                  {campaigns.slice(0, 6).map((camp) => {
                    const counts = getCampaignCounts(camp);
                    return (
                      <Link
                        key={camp.id}
                        href={`/campaigns/${camp.id}`}
                        className="block p-4 hover:bg-[var(--surface-hover)] transition-colors space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--text)] truncate">
                              {camp.name}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] mt-0.5">
                              {lang === 'te' ? camp.topicNameTe : camp.topicNameEn}
                            </div>
                          </div>
                          <CampaignStatusBadge status={camp.status} />
                        </div>
                        <div className="flex items-center gap-2.5">
                          <ProgressBar value={counts.progressPct} />
                          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            {counts.called}/{counts.total}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="text-[var(--success-text)] font-semibold font-mono tabular-nums">
                            {counts.interested} {t.campaigns.colInterested.toLowerCase()}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatInr(camp.actualCostInr || camp.estimatedCostInr)}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>{t.campaigns.colName}</th>
                        <th>{t.campaigns.colTopic}</th>
                        <th>{t.campaigns.colProgress}</th>
                        <th>{t.campaigns.colInterested}</th>
                        <th>{t.campaigns.colCost}</th>
                        <th>{t.campaigns.colStatus}</th>
                        <th>{t.campaigns.colAction}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {campaigns.slice(0, 6).map((camp) => {
                        const counts = getCampaignCounts(camp);
                        return (
                          <tr key={camp.id}>
                            <td className="font-semibold text-[var(--text)]">{camp.name}</td>
                            <td className="text-[var(--text-secondary)]">
                              {lang === 'te' ? camp.topicNameTe : camp.topicNameEn}
                            </td>
                            <td className="min-w-[140px]">
                              <div className="flex items-center gap-2">
                                <ProgressBar value={counts.progressPct} />
                                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                                  {counts.called}/{counts.total}
                                </span>
                              </div>
                            </td>
                            <td className="font-semibold font-mono tabular-nums text-[var(--success-text)]">
                              {counts.interested}
                            </td>
                            <td className="font-mono tabular-nums text-[var(--text-secondary)]">
                              {formatInr(camp.actualCostInr || camp.estimatedCostInr)}
                            </td>
                            <td>
                              <CampaignStatusBadge status={camp.status} />
                            </td>
                            <td>
                              <Link href={`/campaigns/${camp.id}`}>
                                <Button variant="secondary" size="sm">
                                  {t.campaigns.openLive}
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>
    </AppShell>
  );
}
