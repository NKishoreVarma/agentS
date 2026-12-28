'use client';

import { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, FileText, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { CallStatusBadge } from '@/components/StatusBadges';
import { AudioPlayer } from '@/components/AudioPlayer';
import { TranscriptModal } from '@/components/TranscriptModal';
import {
  ALL_CALL_LANGUAGES,
  formatPhoneDisplay,
  LANGUAGE_BY_CODE,
  type Campaign,
  type CampaignContact,
  type TopicConfig,
} from '@/types/domain';

interface ResultRow {
  contact: CampaignContact;
  campaign: Campaign;
  topic: TopicConfig | null;
}

export default function ResultsPage() {
  const { topics } = useAuth();
  const { lang, t } = useLanguage();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [selected, setSelected] = useState<ResultRow | null>(null);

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

  // Poll automatically while any call is still in `calling` state
  useEffect(() => {
    const hasCalling = campaigns.some((c) => c.contacts.some((x) => x.callStatus === 'calling'));
    if (!hasCalling) return;
    const timer = setTimeout(() => {
      fetch('/api/campaigns', { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data.campaigns)) {
            setCampaigns(data.campaigns);
          }
        })
        .catch(() => {});
    }, 6000);
    return () => clearTimeout(timer);
  }, [campaigns]);

  const allRows = useMemo<ResultRow[]>(() => {
    const out: ResultRow[] = [];
    for (const camp of campaigns) {
      const topic = topics.find((tp) => tp.id === camp.topicId) ?? null;
      for (const contact of camp.contacts) {
        if (contact.callStatus === 'queued') continue;
        out.push({ contact, campaign: camp, topic });
      }
    }
    return out;
  }, [campaigns, topics]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((row) => {
      if (statusFilter !== 'all' && row.contact.callStatus !== statusFilter) return false;
      if (langFilter !== 'all' && row.contact.language !== langFilter) return false;
      if (campaignFilter !== 'all' && row.campaign.id !== campaignFilter) return false;
      if (topicFilter !== 'all' && row.campaign.topicId !== topicFilter) return false;
      if (q) {
        const matchName = row.contact.name.toLowerCase().includes(q);
        const matchPhone = row.contact.phone.includes(q);
        if (!matchName && !matchPhone) return false;
      }
      return true;
    });
  }, [allRows, query, statusFilter, langFilter, campaignFilter, topicFilter]);

  // Dynamic topic columns based on filtered rows (defaults to aquaculture columns)
  const dynamicColumns = useMemo(() => {
    const firstTopic = filtered.find((r) => r.topic)?.topic ?? topics[0] ?? null;
    if (firstTopic && firstTopic.fields.length > 0) {
      return firstTopic.fields.filter((f) => f.showInTable && f.key !== 'interested' && f.key !== 'confirmed' && f.key !== 'promisedToPay');
    }
    return [
      { key: 'packingDate', labelEn: t.results.colPackingDate, labelTe: t.results.colPackingDate, type: 'date' as const, showInTable: true },
      { key: 'salinity', labelEn: t.results.colSalinity, labelTe: t.results.colSalinity, type: 'text' as const, showInTable: true },
      { key: 'quantity', labelEn: t.results.colQuantity, labelTe: t.results.colQuantity, type: 'number' as const, showInTable: true },
    ];
  }, [filtered, topics, t.results.colPackingDate, t.results.colQuantity, t.results.colSalinity]);

  const handleDownloadExcel = () => {
    const data = filtered.map((row) => {
      const record: Record<string, string | number> = {
        Name: row.contact.name,
        Phone: formatPhoneDisplay(row.contact.phone),
        Campaign: row.campaign.name,
        Status: row.contact.callStatus,
        Language: LANGUAGE_BY_CODE[row.contact.language]?.labelEn || row.contact.language,
      };
      for (const col of dynamicColumns) {
        const val = row.contact.extractedFields?.[col.key];
        record[col.labelEn] =
          typeof val === 'boolean' ? (val ? 'Yes' : 'No') : val === null || val === undefined ? '' : String(val);
      }
      record['Duration (s)'] = row.contact.durationSeconds;
      record['Cost (INR)'] = row.contact.costInr;
      record['Transcript'] = row.contact.transcript
        .map((turn) => `${turn.speaker === 'agent' ? 'AI' : 'Contact'}: ${turn.text}`)
        .join(' | ');
      return record;
    });

    const sheet = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Call Results');
    XLSX.writeFile(wb, `scale-agent-results-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
              {t.results.title}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{t.results.subtitle}</p>
          </div>
          <Button
            variant="primary"
            icon={<Download className="h-4 w-4" />}
            disabled={filtered.length === 0}
            onClick={handleDownloadExcel}
          >
            {t.results.downloadExcel}
          </Button>
        </div>

        {/* Filters */}
        <Card>
          <CardBody className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 relative">
              <Input
                placeholder={t.results.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                rightSlot={<Search className="h-4 w-4 text-[var(--text-muted)] mr-1" />}
              />
            </div>

            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">{t.results.allStatuses}</option>
              <option value="interested">{t.live.statusInterested}</option>
              <option value="answered">{t.live.statusAnswered}</option>
              <option value="not_interested">{t.live.statusNotInterested}</option>
              <option value="no_answer">{t.live.statusNoAnswer}</option>
              <option value="calling">{t.live.statusCalling}</option>
              <option value="failed">{t.live.statusFailed}</option>
            </Select>

            <Select value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
              <option value="all">{t.results.allLanguages}</option>
              {ALL_CALL_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.labelEn})
                </option>
              ))}
            </Select>

            <Select value={campaignFilter} onChange={(e) => setCampaignFilter(e.target.value)}>
              <option value="all">{t.results.allCampaigns}</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            {topics.length > 1 ? (
              <Select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)}>
                <option value="all">{t.results.allTopics}</option>
                {topics.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {lang === 'te' ? tp.nameTe : tp.nameEn}
                  </option>
                ))}
              </Select>
            ) : null}
          </CardBody>
        </Card>

        {/* Results Table */}
        <Card>
          <CardBody className="space-y-3">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {t.results.showingCount} <span className="font-semibold text-[var(--text)] tabular-nums">{filtered.length}</span> {t.results.of} <span className="tabular-nums">{allRows.length}</span> {t.results.callsSuffix}
            </div>

            {loading ? (
              <div className="py-10 text-center text-sm text-[var(--text-muted)]">{t.loading}</div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                {t.results.empty}
              </div>
            ) : (
              <>
                {/* Mobile Card List (zero horizontal scroll struggle on phones) */}
                <div className="md:hidden divide-y divide-[var(--border)] -mx-5 -mb-5 border-t border-[var(--border)]">
                  {filtered.map((row) => (
                    <div key={`mob-${row.campaign.id}-${row.contact.id}`} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text)] truncate">
                            {row.contact.name}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                            {formatPhoneDisplay(row.contact.phone)} ·{' '}
                            {LANGUAGE_BY_CODE[row.contact.language]?.nativeName || row.contact.language}
                          </div>
                        </div>
                        <CallStatusBadge status={row.contact.callStatus} />
                      </div>

                      {dynamicColumns.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-muted)]">
                          {dynamicColumns.map((col) => {
                            const val = row.contact.extractedFields?.[col.key];
                            const text =
                              typeof val === 'boolean'
                                ? val
                                  ? t.yes
                                  : t.no
                                : val === null || val === undefined || val === ''
                                  ? t.none
                                  : String(val);
                            return (
                              <div key={col.key} className="min-w-0">
                                <div className="text-[10px] font-medium text-[var(--text-muted)] truncate">
                                  {lang === 'te' ? col.labelTe : col.labelEn}
                                </div>
                                <div className="text-xs font-mono font-semibold text-[var(--text)] truncate mt-0.5">
                                  {text}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <AudioPlayer
                          src={row.contact.recordingUrl}
                          durationSeconds={row.contact.durationSeconds}
                        />
                        {row.contact.transcript.length > 0 ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<FileText className="h-3.5 w-3.5" />}
                            onClick={() => setSelected(row)}
                          >
                            {t.results.viewTranscript}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>{t.results.colName}</th>
                        <th>{t.results.colPhone}</th>
                        <th>{t.results.colStatus}</th>
                        {dynamicColumns.map((col) => (
                          <th key={col.key}>{lang === 'te' ? col.labelTe : col.labelEn}</th>
                        ))}
                        <th>{t.results.colLanguage}</th>
                        <th>{t.results.colRecording}</th>
                        <th>{t.results.colTranscript}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => (
                        <tr key={`${row.campaign.id}-${row.contact.id}`}>
                          <td className="font-semibold text-[var(--text)]">{row.contact.name}</td>
                          <td className="font-mono text-xs tabular-nums whitespace-nowrap text-[var(--text-secondary)]">
                            {formatPhoneDisplay(row.contact.phone)}
                          </td>
                          <td>
                            <CallStatusBadge status={row.contact.callStatus} />
                          </td>
                          {dynamicColumns.map((col) => {
                            const val = row.contact.extractedFields?.[col.key];
                            const text =
                              typeof val === 'boolean'
                                ? val
                                  ? t.yes
                                  : t.no
                                : val === null || val === undefined || val === ''
                                  ? t.none
                                  : String(val);
                            return (
                              <td key={col.key} className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                                {text}
                              </td>
                            );
                          })}
                          <td>{LANGUAGE_BY_CODE[row.contact.language]?.nativeName || row.contact.language}</td>
                          <td>
                            <AudioPlayer
                              src={row.contact.recordingUrl}
                              durationSeconds={row.contact.durationSeconds}
                            />
                          </td>
                          <td>
                            {row.contact.transcript.length > 0 ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                icon={<FileText className="h-3.5 w-3.5" />}
                                onClick={() => setSelected(row)}
                              >
                                {t.results.viewTranscript}
                              </Button>
                            ) : (
                              <span className="text-xs text-[var(--text-muted)]">{t.none}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      <TranscriptModal
        contact={selected?.contact ?? null}
        topic={selected?.topic ?? null}
        onClose={() => setSelected(null)}
      />
    </AppShell>
  );
}
