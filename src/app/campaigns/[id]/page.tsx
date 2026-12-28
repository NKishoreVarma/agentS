'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Pause,
  PhoneCall,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader, ProgressBar } from '@/components/ui/Card';
import { CampaignStatusBadge, CallStatusBadge } from '@/components/StatusBadges';
import { AudioPlayer } from '@/components/AudioPlayer';
import { TranscriptModal } from '@/components/TranscriptModal';
import {
  formatInr,
  formatPhoneDisplay,
  getCampaignCounts,
  LANGUAGE_BY_CODE,
  type Campaign,
  type CampaignContact,
  type TopicConfig,
} from '@/types/domain';

export default function LiveCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { refresh: refreshAuth, setClient } = useAuth();
  const { lang, t } = useLanguage();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [topic, setTopic] = useState<TopicConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [controlling, setControlling] = useState(false);
  const [activeContact, setActiveContact] = useState<CampaignContact | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevCallingCountRef = useRef<number>(0);

  const loadCampaign = useCallback(
    async (opts?: { forceSync?: boolean; silent?: boolean }) => {
      if (!opts?.silent) setSyncing(true);
      try {
        const qs = opts?.forceSync ? '?sync=1' : '';
        const res = await fetch(`/api/campaigns/${id}${qs}`, { cache: 'no-store' });
        if (!res.ok) {
          if (!opts?.silent) setErrorMsg('Campaign not found.');
          return;
        }
        const data = await res.json();
        const nextCamp: Campaign | null = data.campaign ?? null;
        if (nextCamp) {
          const nextCalling = nextCamp.contacts.filter((c) => c.callStatus === 'calling').length;
          // Refresh wallet balance whenever a calling contact transitions to completed
          if (prevCallingCountRef.current > nextCalling) {
            void refreshAuth();
          }
          prevCallingCountRef.current = nextCalling;
        }
        setCampaign(nextCamp);
        setTopic(data.topic ?? null);
      } catch {
        if (!opts?.silent) setErrorMsg(t.login.errorGeneric);
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [id, refreshAuth, t.login.errorGeneric],
  );

  useEffect(() => {
    void loadCampaign({ forceSync: true, silent: true });
  }, [loadCampaign]);

  // Poll live analytics/webhook updates whenever any call is currently in `calling` state
  const hasCallingContact = Boolean(
    campaign?.contacts.some((cnt) => cnt.callStatus === 'calling'),
  );

  useEffect(() => {
    if (!campaign || !hasCallingContact) return;
    pollRef.current = setTimeout(() => {
      void loadCampaign({ silent: true });
    }, 4000);
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [campaign, hasCallingContact, loadCampaign]);

  // One-by-one server-driven execution loop while campaign.status === 'running'
  // Waits until any currently `calling` contact finishes before dispatching the next queued one.
  useEffect(() => {
    if (!campaign || campaign.status !== 'running' || stepping || hasCallingContact) return;
    const nextQueued = campaign.contacts.find((cnt) => cnt.callStatus === 'queued');
    if (!nextQueued) return;

    timerRef.current = setTimeout(async () => {
      setStepping(true);
      try {
        const res = await fetch(`/api/campaigns/${id}/step`, { method: 'POST' });
        const data = await res.json();
        if (data.campaign) {
          const nextCamp = data.campaign as Campaign;
          prevCallingCountRef.current = nextCamp.contacts.filter(
            (c) => c.callStatus === 'calling',
          ).length;
          setCampaign(nextCamp);
        }
        if (data.client) setClient(data.client);
        if (data.error === 'INSUFFICIENT_BALANCE') {
          setErrorMsg(t.newCampaign.lowBalanceWarning);
        }
      } catch {
        // keep current state
      } finally {
        setStepping(false);
      }
    }, 1800);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [campaign, hasCallingContact, id, setClient, stepping, t.newCampaign.lowBalanceWarning]);

  const handleControl = async (action: 'pause' | 'resume' | 'stop') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setControlling(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok && data.error === 'INSUFFICIENT_BALANCE') {
        setErrorMsg(t.newCampaign.lowBalanceWarning);
      }
      if (data.campaign) setCampaign(data.campaign);
    } finally {
      setControlling(false);
    }
  };

  const handleExportExcel = () => {
    if (!campaign) return;
    const rows = campaign.contacts.map((cnt) => {
      const base: Record<string, string | number> = {
        Name: cnt.name,
        Phone: formatPhoneDisplay(cnt.phone),
        Language: LANGUAGE_BY_CODE[cnt.language]?.labelEn || cnt.language,
        Status: cnt.callStatus,
        'Duration (sec)': cnt.durationSeconds,
        'Cost (INR)': cnt.costInr,
      };
      if (topic) {
        for (const f of topic.fields) {
          const val = cnt.extractedFields?.[f.key];
          base[f.labelEn] =
            typeof val === 'boolean' ? (val ? 'Yes' : 'No') : val === null || val === undefined ? '' : String(val);
        }
      }
      if (cnt.extractedFields?.callSummary) {
        base.Summary = String(cnt.extractedFields.callSummary);
      }
      return base;
    });

    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Results');
    XLSX.writeFile(wb, `${campaign.name.replace(/[^\w-]+/g, '_')}_results.xlsx`);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="py-20 text-center text-sm text-[var(--text-muted)]">{t.loading}</div>
      </AppShell>
    );
  }

  if (!campaign) {
    return (
      <AppShell>
        <div className="py-20 text-center space-y-4">
          <p className="text-sm text-[var(--danger-text)]">{errorMsg || 'Not found'}</p>
          <Link href="/campaigns">
            <Button variant="secondary">{t.back}</Button>
          </Link>
        </div>
      </AppShell>
    );
  }

  const counts = getCampaignCounts(campaign);
  const activeCall = campaign.contacts.find((cnt) => cnt.callStatus === 'calling');
  const currentQueued =
    !activeCall && campaign.status === 'running'
      ? campaign.contacts.find((cnt) => cnt.callStatus === 'queued')
      : undefined;
  const activeBannerContact = activeCall || currentQueued;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              href="/campaigns"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.nav.campaigns}
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
                {campaign.name}
              </h1>
              <CampaignStatusBadge status={campaign.status} />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {lang === 'te' ? campaign.topicNameTe : campaign.topicNameEn}
              {campaign.seedLine ? ` · ${campaign.seedLine}` : ''}
              {campaign.availableDate ? ` · ${campaign.availableDate}` : ''}
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {hasCallingContact || campaign.status === 'running' ? (
              <Button
                variant="secondary"
                loading={syncing}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void loadCampaign({ forceSync: true })}
              >
                {syncing ? t.live.syncing : t.live.refresh}
              </Button>
            ) : null}

            {campaign.status === 'running' ? (
              <Button
                variant="secondary"
                loading={controlling}
                icon={<Pause className="h-4 w-4" />}
                onClick={() => handleControl('pause')}
              >
                {t.live.pause}
              </Button>
            ) : null}

            {campaign.status === 'paused' || campaign.status === 'draft' ? (
              <Button
                variant="primary"
                loading={controlling}
                icon={<Play className="h-4 w-4" />}
                onClick={() => handleControl('resume')}
              >
                {t.live.resume}
              </Button>
            ) : null}

            {campaign.status === 'running' || campaign.status === 'paused' ? (
              <Button
                variant="danger"
                loading={controlling}
                icon={<Square className="h-3.5 w-3.5" />}
                onClick={() => handleControl('stop')}
              >
                {t.live.stop}
              </Button>
            ) : null}

            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              onClick={handleExportExcel}
            >
              {t.live.downloadExcel}
            </Button>
          </div>
        </div>

        {/* Status Message Banner */}
        {errorMsg ? (
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--coral-50)] border border-[var(--coral-100)] text-xs font-semibold text-[var(--coral-700)]">
            {errorMsg}
          </div>
        ) : null}

        {activeBannerContact ? (
          <div className="sa-card p-4 border-l-4 border-l-[var(--primary)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-[var(--radius-full)] bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                <PhoneCall className="h-4.5 w-4.5 animate-pulse-soft" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--primary)]">
                  {t.live.callingNow}
                </div>
                <div className="text-sm font-semibold text-[var(--text)]">
                  {activeBannerContact.name} ·{' '}
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {formatPhoneDisplay(activeBannerContact.phone)}
                  </span>{' '}
                  · {LANGUAGE_BY_CODE[activeBannerContact.language]?.nativeName}
                </div>
              </div>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {activeCall ? t.live.awaitingResult : t.live.waitingNext}
            </span>
          </div>
        ) : campaign.status === 'paused' ? (
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--warning-bg)] border border-[var(--warning-border)] text-xs font-medium text-[var(--warning-text)]">
            {t.live.pausedMessage}
          </div>
        ) : campaign.status === 'stopped' ? (
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
            {t.live.stoppedMessage}
          </div>
        ) : campaign.status === 'completed' ? (
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--success-bg)] border border-[var(--success-border)] text-xs font-medium text-[var(--success-text)] flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {t.live.completedMessage}
            </span>
            <Link href="/results" className="font-semibold underline">
              {t.live.viewAllResults}
            </Link>
          </div>
        ) : null}

        {/* Progress + Live Counters */}
        <Card>
          <CardBody className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[var(--text)]">{t.live.progressLabel}</span>
                <span className="font-bold tabular-nums text-[var(--primary)]">
                  {counts.progressPct}% ({counts.called}/{counts.total})
                </span>
              </div>
              <ProgressBar value={counts.progressPct} accent={campaign.status === 'paused'} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: t.live.calledCount, value: counts.called, color: 'text-[var(--text)]' },
                { label: t.live.answeredCount, value: counts.answered, color: 'text-[var(--info-text)]' },
                { label: t.live.interestedCount, value: counts.interested, color: 'text-[var(--success-text)]' },
                { label: t.live.noAnswerCount, value: counts.noAnswer, color: 'text-[var(--danger-text)]' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-[var(--radius-md)] bg-[var(--surface-muted)]"
                >
                  <div className="text-xs font-medium text-[var(--text-muted)]">{stat.label}</div>
                  <div className={`text-2xl font-bold tabular-nums mt-1 ${stat.color}`}>
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Queue & Live Results Table */}
        <Card>
          <CardHeader
            title={`${t.results.title} (${formatInr(campaign.actualCostInr)})`}
          />
          <CardBody>
            {/* Mobile Queue Cards */}
            <div className="md:hidden divide-y divide-[var(--border)] -mx-5 -my-5">
              {campaign.contacts.map((cnt) => {
                const isActive = activeBannerContact?.id === cnt.id;
                const displayStatus = cnt.callStatus === 'calling' ? 'calling' : isActive && !activeCall ? 'calling' : cnt.callStatus;
                return (
                  <div
                    key={`mob-${cnt.id}`}
                    className={`p-4 space-y-2.5 ${isActive ? 'bg-[var(--primary-soft)]/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text)] truncate">{cnt.name}</div>
                        <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                          {formatPhoneDisplay(cnt.phone)} · {LANGUAGE_BY_CODE[cnt.language]?.nativeName || cnt.language}
                        </div>
                      </div>
                      <CallStatusBadge status={displayStatus} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-mono tabular-nums">
                      <span>{cnt.durationSeconds > 0 ? `${cnt.durationSeconds}s` : '—'}</span>
                      <span>{cnt.costInr > 0 ? formatInr(cnt.costInr) : '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <AudioPlayer src={cnt.recordingUrl} durationSeconds={cnt.durationSeconds} />
                      {cnt.transcript.length > 0 ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<FileText className="h-3.5 w-3.5" />}
                          onClick={() => setActiveContact(cnt)}
                        >
                          {t.live.read}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr>
                    <th>{t.live.colName}</th>
                    <th>{t.live.colPhone}</th>
                    <th>{t.live.colLanguage}</th>
                    <th>{t.live.colStatus}</th>
                    <th>{t.live.colDuration}</th>
                    <th>{t.live.colCost}</th>
                    <th>{t.live.colRecording}</th>
                    <th>{t.live.colTranscript}</th>
                  </tr>
                </thead>
                <tbody>
                  {campaign.contacts.map((cnt) => {
                    const isActive = activeBannerContact?.id === cnt.id;
                    const displayStatus = cnt.callStatus === 'calling' ? 'calling' : isActive && !activeCall ? 'calling' : cnt.callStatus;
                    return (
                      <tr key={cnt.id} className={isActive ? 'bg-[var(--primary-soft)]/50' : ''}>
                        <td className="font-semibold text-[var(--text)]">{cnt.name}</td>
                        <td className="tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                          {formatPhoneDisplay(cnt.phone)}
                        </td>
                        <td>{LANGUAGE_BY_CODE[cnt.language]?.nativeName || cnt.language}</td>
                        <td>
                          <CallStatusBadge status={displayStatus} />
                        </td>
                        <td className="tabular-nums text-[var(--text-secondary)]">
                          {cnt.durationSeconds > 0 ? `${cnt.durationSeconds}s` : '—'}
                        </td>
                        <td className="tabular-nums text-[var(--text-secondary)]">
                          {cnt.costInr > 0 ? formatInr(cnt.costInr) : '—'}
                        </td>
                        <td>
                          <AudioPlayer src={cnt.recordingUrl} durationSeconds={cnt.durationSeconds} />
                        </td>
                        <td>
                          {cnt.transcript.length > 0 ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<FileText className="h-3.5 w-3.5" />}
                              onClick={() => setActiveContact(cnt)}
                            >
                              {t.live.read}
                            </Button>
                          ) : (
                            <span className="text-xs text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardBody>
        </Card>
      </div>

      <TranscriptModal
        contact={activeContact}
        topic={topic}
        onClose={() => setActiveContact(null)}
      />
    </AppShell>
  );
}
