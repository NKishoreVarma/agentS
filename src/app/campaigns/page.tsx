'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, ProgressBar } from '@/components/ui/Card';
import { CampaignStatusBadge } from '@/components/StatusBadges';
import { formatInr, getCampaignCounts, type Campaign } from '@/types/domain';

export default function CampaignsListPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/campaigns', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.campaigns)) {
          setCampaigns(data.campaigns);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = campaigns.filter((c) => (filter === 'all' ? true : c.status === filter));

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
              {t.campaigns.title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.campaigns.subtitle}</p>
          </div>
          {user?.role === 'client' ? (
            <Link href="/campaigns/new">
              <Button variant="primary" icon={<PlusCircle className="h-4 w-4" />}>
                {t.campaigns.createButton}
              </Button>
            </Link>
          ) : null}
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: t.all },
            { key: 'running', label: t.campaigns.statusRunning },
            { key: 'paused', label: t.campaigns.statusPaused },
            { key: 'completed', label: t.campaigns.statusCompleted },
            { key: 'stopped', label: t.campaigns.statusStopped },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`px-3.5 py-1.5 rounded-[var(--radius-full)] text-xs font-semibold border transition-colors cursor-pointer ${
                filter === item.key
                  ? 'bg-[var(--primary)] text-[var(--primary-text)] border-transparent'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <Card>
          <CardBody>
            {loading ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">{t.loading}</div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">
                {t.campaigns.empty}
              </div>
            ) : (
              <>
                {/* Mobile Card View */}
                <div className="md:hidden divide-y divide-[var(--border)] -mx-5 -my-5">
                  {filtered.map((camp) => {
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

                {/* Desktop Table View */}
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
                      {filtered.map((camp) => {
                        const counts = getCampaignCounts(camp);
                        return (
                          <tr key={camp.id}>
                            <td className="font-semibold text-[var(--text)]">{camp.name}</td>
                            <td className="text-[var(--text-secondary)]">
                              {lang === 'te' ? camp.topicNameTe : camp.topicNameEn}
                            </td>
                            <td className="min-w-[150px]">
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
