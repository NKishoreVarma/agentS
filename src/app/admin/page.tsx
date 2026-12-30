'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  Check,
  Database,
  IndianRupee,
  Languages,
  Layers,
  Mic,
  Plus,
  Settings2,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { CampaignStatusBadge } from '@/components/StatusBadges';
import { AdminDemoStudio } from '@/components/AdminDemoStudio';
import {
  ALL_CALL_LANGUAGES,
  formatInr,
  getCampaignCounts,
  VOICE_OPTIONS,
  type CallLanguage,
  type Campaign,
  type ErrorLogRecord,
  type FieldType,
  type PlatformSettings,
  type SafeClientAccount,
  type TopicConfig,
  type TopicFieldDefinition,
  type WalletTransaction,
} from '@/types/domain';

interface UsageRow {
  clientId: string;
  companyName: string;
  sectorEn: string;
  sectorTe: string;
  totalCalls: number;
  connectedCalls: number;
  billableMinutes: number;
  ratePerMinuteInr: number;
  revenueInr: number;
  providerCostInr: number;
  marginInr: number;
  marginPct: number;
  balanceInr: number;
  monthlySpendInr: number;
}

interface MarginTotals {
  totalCalls: number;
  connectedCalls: number;
  billableMinutes: number;
  revenueInr: number;
  providerCostInr: number;
  marginInr: number;
  marginPct: number;
}

export default function AdminDashboardPage() {
  const { lang, t } = useLanguage();

  const [clients, setClients] = useState<SafeClientAccount[]>([]);
  const [topics, setTopics] = useState<TopicConfig[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [usageByClient, setUsageByClient] = useState<UsageRow[]>([]);
  const [marginTotals, setMarginTotals] = useState<MarginTotals>({
    totalCalls: 0,
    connectedCalls: 0,
    billableMinutes: 0,
    revenueInr: 0,
    providerCostInr: 0,
    marginInr: 0,
    marginPct: 0,
  });
  const [errorLogs, setErrorLogs] = useState<ErrorLogRecord[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [costPerMinDraft, setCostPerMinDraft] = useState('1.4');
  const [dbBackend, setDbBackend] = useState<string>('local-demo-mirror');
  const [voiceMode, setVoiceMode] = useState<string>('simulated');

  const [activeTab, setActiveTab] = useState<'clients' | 'demos' | 'margin' | 'errors'>('clients');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('');

  // Editable pricing & wallet state
  const [rateDraft, setRateDraft] = useState('3.5');
  const [avgMinDraft, setAvgMinDraft] = useState('1.5');
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [langDraft, setLangDraft] = useState<CallLanguage[]>([]);

  // Editable topic state
  const [scriptDraft, setScriptDraft] = useState('');
  const [voiceDraft, setVoiceDraft] = useState('voice_warm_female');
  const [fieldsDraft, setFieldsDraft] = useState<TopicFieldDefinition[]>([]);
  const [appIdDraft, setAppIdDraft] = useState('');
  const [appVersionDraft, setAppVersionDraft] = useState('');
  const [agentVarsDraft, setAgentVarsDraft] = useState('');
  const [fromNumberDraft, setFromNumberDraft] = useState('');
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<FieldType>('text');

  // Modals
  const [showAddClient, setShowAddClient] = useState(false);
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [showDeleteClient, setShowDeleteClient] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingClient, setDeletingClient] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clientFormError, setClientFormError] = useState<string | null>(null);
  const [topicFormError, setTopicFormError] = useState<string | null>(null);

  // Add client form
  const [ncCompany, setNcCompany] = useState('');
  const [ncSectorEn, setNcSectorEn] = useState('');
  const [ncSectorTe, setNcSectorTe] = useState('');
  const [ncContact, setNcContact] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [ncLoginId, setNcLoginId] = useState('');
  const [ncPassword, setNcPassword] = useState('client123');
  const [ncBalance, setNcBalance] = useState('1000');
  const [ncRate, setNcRate] = useState('3.5');
  const [ncTopic, setNcTopic] = useState('');

  // Add topic form
  const [ntNameEn, setNtNameEn] = useState('');
  const [ntNameTe, setNtNameTe] = useState('');
  const [ntScript, setNtScript] = useState('');
  const [ntVoiceId, setNtVoiceId] = useState('voice_warm_female');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.clients)) {
        setClients(data.clients);
        if (!selectedClientId && data.clients.length > 0) {
          setSelectedClientId(data.clients[0].id);
        }
      }
      if (Array.isArray(data.topics)) setTopics(data.topics);
      if (Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
      if (Array.isArray(data.transactions)) setTransactions(data.transactions);
      if (Array.isArray(data.usageByClient)) setUsageByClient(data.usageByClient);
      if (data.marginTotals) setMarginTotals(data.marginTotals);
      if (Array.isArray(data.errorLogs)) setErrorLogs(data.errorLogs);
      if (data.settings) {
        setSettings(data.settings);
        setCostPerMinDraft(String(data.settings.providerCostPerMinInr));
      }
      if (data.databaseBackend) setDbBackend(data.databaseBackend);
      if (data.voiceEngineMode) setVoiceMode(data.voiceEngineMode);
    } finally {
      setLoading(false);
    }
  }, [selectedClientId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? clients[0] ?? null,
    [clients, selectedClientId],
  );

  const clientTopics = useMemo(
    () => topics.filter((tp) => tp.clientId === selectedClient?.id),
    [topics, selectedClient],
  );

  const selectedTopic = useMemo(
    () => clientTopics.find((tp) => tp.id === selectedTopicId) ?? clientTopics[0] ?? null,
    [clientTopics, selectedTopicId],
  );

  const clientCampaigns = useMemo(
    () => campaigns.filter((c) => c.clientId === selectedClient?.id),
    [campaigns, selectedClient],
  );

  const clientTransactions = useMemo(
    () => transactions.filter((tx) => tx.clientId === selectedClient?.id).slice(0, 12),
    [transactions, selectedClient],
  );

  useEffect(() => {
    if (!selectedClient) return;
    setRateDraft(String(selectedClient.ratePerMinuteInr));
    setAvgMinDraft(String(selectedClient.avgMinutesPerCall));
    setLangDraft(selectedClient.enabledLanguages);
    const firstTopic = topics.find((tp) => tp.clientId === selectedClient.id);
    if (
      firstTopic &&
      !topics.some((tp) => tp.id === selectedTopicId && tp.clientId === selectedClient.id)
    ) {
      setSelectedTopicId(firstTopic.id);
    }
  }, [selectedClient, topics, selectedTopicId]);

  useEffect(() => {
    if (!selectedTopic) return;
    setScriptDraft(selectedTopic.script);
    setVoiceDraft(selectedTopic.voiceId || 'voice_warm_female');
    setFieldsDraft(selectedTopic.fields);
    setAppIdDraft(selectedTopic.providerAppId || '');
    setAppVersionDraft(
      selectedTopic.providerAppVersion ? String(selectedTopic.providerAppVersion) : '',
    );
    setAgentVarsDraft(selectedTopic.providerAgentVars || '');
    setFromNumberDraft(selectedTopic.providerFromNumber || '');
  }, [selectedTopic]);

  const handleSaveGlobalSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerCostPerMinInr: Number(costPerMinDraft),
        }),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        showToast('Unit cost saved');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSavePricing = async () => {
    if (!selectedClient) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/clients/${selectedClient.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratePerMinuteInr: Number(rateDraft),
          avgMinutesPerCall: Number(avgMinDraft),
        }),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setClients((prev) => prev.map((c) => (c.id === data.client.id ? data.client : c)));
        showToast('Pricing updated');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustWallet = async (sign: 1 | -1) => {
    if (!selectedClient) return;
    const num = Math.abs(Number(adjustAmount));
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/clients/${selectedClient.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adjustAmountInr: sign * num,
          adjustReason: adjustReason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setClients((prev) => prev.map((c) => (c.id === data.client.id ? data.client : c)));
        if (Array.isArray(data.transactions)) {
          setTransactions((prev) => [
            ...data.transactions,
            ...prev.filter((tx) => tx.clientId !== selectedClient.id),
          ]);
        }
        setAdjustAmount('');
        setAdjustReason('');
        showToast(sign > 0 ? 'Wallet credited (ledger appended)' : 'Wallet deducted (ledger appended)');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLang = (code: CallLanguage) => {
    setLangDraft((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((l) => l !== code)
          : prev
        : [...prev, code],
    );
  };

  const handleSaveLanguages = async () => {
    if (!selectedClient) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/clients/${selectedClient.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabledLanguages: langDraft }),
      });
      const data = await res.json();
      if (res.ok && data.client) {
        setClients((prev) => prev.map((c) => (c.id === data.client.id ? data.client : c)));
        showToast('Languages saved');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!selectedClient) return;
    const res = await fetch(`/api/admin/clients/${selectedClient.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !selectedClient.active }),
    });
    const data = await res.json();
    if (res.ok && data.client) {
      setClients((prev) => prev.map((c) => (c.id === data.client.id ? data.client : c)));
      showToast(data.client.active ? 'Client activated' : 'Client paused');
    }
  };

  const handleDeleteClient = async () => {
    if (!selectedClient) return;
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE to confirm permanent removal.');
      return;
    }

    setDeletingClient(true);
    setDeleteError(null);
    const removedId = selectedClient.id;
    const removedName = selectedClient.companyName;

    try {
      const res = await fetch(`/api/admin/clients/${encodeURIComponent(removedId)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === 'FORBIDDEN') {
          setDeleteError('Your admin session expired. Please sign in again.');
        } else if (data.error === 'NOT_FOUND') {
          setDeleteError('This client was already deleted.');
        } else {
          setDeleteError('Could not delete client. Please try again.');
        }
        return;
      }

      const remaining = clients.filter((c) => c.id !== removedId);
      setClients(remaining);
      setTopics((prev) => prev.filter((tp) => tp.clientId !== removedId));
      setCampaigns((prev) => prev.filter((cp) => cp.clientId !== removedId));
      setUsageByClient((prev) => prev.filter((row) => row.clientId !== removedId));
      setSelectedClientId(remaining[0]?.id ?? '');
      setSelectedTopicId('');
      setShowDeleteClient(false);
      setDeleteConfirmText('');
      setDeleteError(null);
      showToast(`Deleted "${removedName}"`);
      void loadOverview();
    } catch {
      setDeleteError('Network error while deleting client. Please try again.');
    } finally {
      setDeletingClient(false);
    }
  };

  const handleAddField = () => {
    const label = newColLabel.trim();
    if (!label) return;
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    if (!key || fieldsDraft.some((f) => f.key === key)) return;
    setFieldsDraft((prev) => [
      ...prev,
      { key, labelEn: label, labelTe: label, type: newColType, showInTable: true },
    ]);
    setNewColLabel('');
  };

  const handleSaveTopic = async () => {
    if (!selectedTopic) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/topics/${selectedTopic.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptDraft,
          voiceId: voiceDraft,
          fields: fieldsDraft,
          providerAppId: appIdDraft.trim() || null,
          providerAppVersion: appVersionDraft.trim() ? Number(appVersionDraft) : null,
          providerAgentVars: agentVarsDraft.trim() || null,
          providerFromNumber: fromNumberDraft.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.topic) {
        setTopics((prev) => prev.map((tp) => (tp.id === data.topic.id ? data.topic : tp)));
        showToast(t.admin.topicSaved);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateClient = async () => {
    setClientFormError(null);
    const missing: string[] = [];
    if (!ncCompany.trim()) missing.push('Company name');
    if (!ncSectorEn.trim()) missing.push('Sector (English)');
    if (!ncLoginId.trim()) missing.push('Login ID');
    if (!ncPassword.trim()) missing.push('Password');
    if (missing.length > 0) {
      setClientFormError(`Please fill in: ${missing.join(', ')}.`);
      return;
    }
    if (ncPassword.length < 4) {
      setClientFormError('Password must be at least 4 characters.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: ncCompany.trim(),
          sectorEn: ncSectorEn.trim(),
          sectorTe: ncSectorTe.trim() || ncSectorEn.trim(),
          contactName: ncContact.trim() || ncCompany.trim(),
          phone: ncPhone.trim(),
          loginId: ncLoginId.trim().toLowerCase(),
          password: ncPassword,
          balanceInr: Number(ncBalance || 0),
          ratePerMinuteInr: Number(ncRate || 3.5),
          avgMinutesPerCall: 1.5,
          enabledLanguages: ['te', 'en', 'hi'],
          topicNameEn: ncTopic.trim() || 'General Follow-up',
          topicNameTe: ncTopic.trim() || 'సాధారణ ఫాలో-అప్',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === 'LOGIN_ID_TAKEN') {
          setClientFormError('That Login ID is already in use. Choose a different Login ID.');
        } else if (data.error === 'MISSING_FIELDS') {
          setClientFormError('Please fill in all required fields.');
        } else if (data.error === 'WEAK_PASSWORD') {
          setClientFormError('Password must be at least 4 characters.');
        } else if (data.error === 'FORBIDDEN') {
          setClientFormError('Your admin session expired. Please sign in again.');
        } else {
          setClientFormError('Could not save client. Please try again.');
        }
        return;
      }
      if (data.client) {
        setClients((prev) => [...prev, data.client]);
        if (data.topic) {
          setTopics((prev) => [...prev, data.topic]);
          setSelectedTopicId(data.topic.id);
        }
        setSelectedClientId(data.client.id);
        setShowAddClient(false);
        setClientFormError(null);
        setNcCompany('');
        setNcSectorEn('');
        setNcSectorTe('');
        setNcContact('');
        setNcPhone('');
        setNcLoginId('');
        setNcPassword('client123');
        setNcTopic('');
        void loadOverview();
        showToast('New client & login created');
      }
    } catch {
      setClientFormError('Network error while creating client. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTopic = async () => {
    setTopicFormError(null);
    if (!selectedClient || !ntNameEn.trim()) {
      setTopicFormError('Please enter a topic name (English).');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: selectedClient.id,
          nameEn: ntNameEn.trim(),
          nameTe: ntNameTe.trim() || ntNameEn.trim(),
          script: ntScript,
          voiceId: ntVoiceId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTopicFormError(data.error === 'FORBIDDEN' ? 'Admin session expired.' : 'Could not create topic.');
        return;
      }
      if (data.topic) {
        setTopics((prev) => [...prev, data.topic]);
        setSelectedTopicId(data.topic.id);
        setShowAddTopic(false);
        setTopicFormError(null);
        setNtNameEn('');
        setNtNameTe('');
        setNtScript('');
        showToast('Topic created');
      }
    } catch {
      setTopicFormError('Network error while creating topic.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell requireRole="admin">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="success" dot>
                <Database className="h-3 w-3" />
                {dbBackend === 'firestore' ? 'Firestore connected' : 'Local storage'}
              </Badge>
              {voiceMode === 'live' ? (
                <Badge tone="success" dot>
                  Calling active
                </Badge>
              ) : null}
            </div>
            <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
              {t.admin.title}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">{t.admin.subtitle}</p>
          </div>
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={() => setShowAddClient(true)}
          >
            {t.admin.addClient}
          </Button>
        </div>

        {/* Toast */}
        {toast ? (
          <div className="fixed bottom-20 lg:bottom-6 right-6 z-50 px-4 py-2.5 rounded-[var(--radius-full)] bg-[var(--teal-900)] text-white text-xs font-semibold shadow-[var(--shadow-lg)] inline-flex items-center gap-2 animate-slide-up">
            <Check className="h-3.5 w-3.5 text-[var(--coral-400)]" />
            {toast}
          </div>
        ) : null}

        {/* Platform Revenue / My Cost / Margin KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: t.admin.totalClients,
              value: `${clients.filter((c) => c.active).length} (${marginTotals.billableMinutes} min)`,
              icon: Users,
              accent: false,
            },
            {
              label: 'Revenue billed',
              value: formatInr(marginTotals.revenueInr),
              icon: IndianRupee,
              accent: false,
            },
            {
              label: 'My cost (upstream)',
              value: formatInr(marginTotals.providerCostInr),
              icon: Settings2,
              accent: false,
            },
            {
              label: `My margin (${marginTotals.marginPct}%)`,
              value: formatInr(marginTotals.marginInr),
              icon: TrendingUp,
              accent: true,
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label} className={kpi.accent ? 'border-[var(--teal-500)]' : ''}>
                <CardBody className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-muted)] truncate">
                      {kpi.label}
                    </div>
                    <div
                      className={`text-lg sm:text-2xl font-bold tabular-nums mt-1 ${
                        kpi.accent ? 'text-[var(--success-text)]' : 'text-[var(--text)]'
                      }`}
                    >
                      {kpi.value}
                    </div>
                  </div>
                  <div
                    className={`h-9 w-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 ${
                      kpi.accent
                        ? 'bg-[var(--success-bg)] text-[var(--success-text)]'
                        : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>

        {/* Admin Section Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
          {[
            { key: 'clients' as const, label: 'Clients, Scripts & Voices' },
            { key: 'demos' as const, label: 'Demo Calls' },
            { key: 'margin' as const, label: 'Usage, Cost & Margin' },
            {
              key: 'errors' as const,
              label: `Errors (${errorLogs.length})`,
              danger: errorLogs.length > 0,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-sm)] text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-[var(--primary)] text-[var(--primary-text)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] border border-[var(--border)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {tab.danger ? <AlertTriangle className="h-3.5 w-3.5 text-[var(--coral-400)]" /> : null}
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-[var(--text-muted)]">{t.loading}</div>
        ) : activeTab === 'demos' ? (
          <AdminDemoStudio onNotify={showToast} />
        ) : activeTab === 'margin' ? (
          <div className="space-y-6">
            {/* Global Cost Settings */}
            <Card>
              <CardHeader
                title="Unit cost setting (Admin only)"
                subtitle="Used to calculate your upstream cost and margin on every connected billable minute."
              />
              <CardBody className="flex flex-wrap items-end gap-4">
                <Field label="My upstream cost / min (₹)" className="w-56">
                  <Input
                    type="number"
                    step="0.1"
                    value={costPerMinDraft}
                    onChange={(e) => setCostPerMinDraft(e.target.value)}
                  />
                </Field>
                <Button variant="primary" size="sm" loading={saving} onClick={handleSaveGlobalSettings}>
                  Save cost rate
                </Button>
                {settings ? (
                  <span className="text-xs text-[var(--text-muted)]">
                    Active setting: {formatInr(settings.providerCostPerMinInr)} / min
                  </span>
                ) : null}
              </CardBody>
            </Card>

            {/* Per-Client Usage, Cost & Margin Table */}
            <Card>
              <CardHeader title="Usage, cost & margin by client" />
              <CardBody>
                <div className="sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th>Sector</th>
                        <th>Calls</th>
                        <th>Billable min</th>
                        <th>Rate / min</th>
                        <th>Revenue</th>
                        <th>My cost</th>
                        <th>My margin</th>
                        <th>Margin %</th>
                        <th>Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usageByClient.map((row) => (
                        <tr key={row.clientId}>
                          <td className="font-semibold text-[var(--text)]">{row.companyName}</td>
                          <td className="text-xs text-[var(--text-secondary)]">
                            {lang === 'te' ? row.sectorTe : row.sectorEn}
                          </td>
                          <td className="tabular-nums">
                            {row.connectedCalls}/{row.totalCalls}
                          </td>
                          <td className="tabular-nums font-semibold">{row.billableMinutes} min</td>
                          <td className="tabular-nums">{formatInr(row.ratePerMinuteInr)}</td>
                          <td className="tabular-nums font-semibold">{formatInr(row.revenueInr)}</td>
                          <td className="tabular-nums text-[var(--text-secondary)]">
                            {formatInr(row.providerCostInr)}
                          </td>
                          <td className="tabular-nums font-semibold text-[var(--success-text)]">
                            {formatInr(row.marginInr)}
                          </td>
                          <td>
                            <Badge tone={row.marginPct >= 40 ? 'success' : 'warning'}>
                              {row.marginPct}%
                            </Badge>
                          </td>
                          <td
                            className={`tabular-nums font-semibold ${
                              row.balanceInr < 100 ? 'text-[var(--coral-600)]' : 'text-[var(--text)]'
                            }`}
                          >
                            {formatInr(row.balanceInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>
          </div>
        ) : activeTab === 'errors' ? (
          <Card>
            <CardHeader
              title="System & call error log"
              subtitle="Failed calls, webhook verification failures, low-balance blocks, and upstream errors (admin-only)."
            />
            <CardBody>
              {errorLogs.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                  No errors recorded.
                </p>
              ) : (
                <div className="sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>Source</th>
                        <th>Code</th>
                        <th>Client</th>
                        <th>Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {errorLogs.map((err) => {
                        const cl = clients.find((c) => c.id === err.clientId);
                        return (
                          <tr key={err.id}>
                            <td className="text-xs text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                              {new Date(err.createdAt).toLocaleString('en-IN')}
                            </td>
                            <td>
                              <Badge
                                tone={
                                  err.source === 'webhook'
                                    ? 'danger'
                                    : err.source === 'billing'
                                      ? 'warning'
                                      : 'coral'
                                }
                              >
                                {err.source}
                              </Badge>
                            </td>
                            <td className="font-mono text-xs font-semibold text-[var(--text)]">
                              {err.code}
                            </td>
                            <td className="text-xs text-[var(--text-secondary)]">
                              {cl?.companyName || '—'}
                            </td>
                            <td className="text-xs text-[var(--text)]">{err.message}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Client Selector Rail */}
            <Card className="lg:col-span-4">
              <CardHeader title={t.admin.clientsList} />
              <CardBody className="space-y-2 p-3">
                {clients.map((c) => {
                  const active = c.id === selectedClient?.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedClientId(c.id)}
                      className={`w-full text-left p-3.5 rounded-[var(--radius-md)] border transition-all cursor-pointer space-y-1.5 ${
                        active
                          ? 'bg-[var(--primary-soft)] border-[var(--primary)]'
                          : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[var(--text)] truncate">
                          {c.companyName}
                        </span>
                        <Badge tone={c.active ? 'success' : 'warning'} dot>
                          {c.active ? t.admin.activeStatus : t.admin.pausedStatus}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {lang === 'te' ? c.sectorTe : c.sectorEn}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            c.balanceInr < 100 ? 'text-[var(--coral-600)]' : 'text-[var(--text)]'
                          }`}
                        >
                          {formatInr(c.balanceInr)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">{c.loginId}</div>
                    </button>
                  );
                })}
              </CardBody>
            </Card>

            {/* Right Workspace for Selected Client */}
            {selectedClient ? (
              <div className="lg:col-span-8 space-y-6">
                {/* Selected Client Header + Status Toggle */}
                <Card>
                  <CardBody className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-[var(--text)]">
                          {selectedClient.companyName}
                        </h2>
                        <Badge tone="teal">
                          {lang === 'te' ? selectedClient.sectorTe : selectedClient.sectorEn}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {selectedClient.contactName} · ID:{' '}
                        <span className="font-mono">{selectedClient.loginId}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant={selectedClient.active ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={handleToggleActive}
                      >
                        {selectedClient.active ? 'Pause account' : 'Activate account'}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setDeleteConfirmText('');
                          setDeleteError(null);
                          setShowDeleteClient(true);
                        }}
                      >
                        Delete client
                      </Button>
                    </div>
                  </CardBody>
                </Card>

                {/* Topics, Script, Voice & Custom Result Columns */}
                <Card>
                  <CardHeader
                    title={t.admin.topicsTitle}
                    action={
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => setShowAddTopic(true)}
                      >
                        {t.admin.addTopic}
                      </Button>
                    }
                  />
                  <CardBody className="space-y-5">
                    <div className="flex flex-wrap gap-2">
                      {clientTopics.map((tp) => {
                        const isSel = tp.id === selectedTopic?.id;
                        return (
                          <button
                            key={tp.id}
                            type="button"
                            onClick={() => setSelectedTopicId(tp.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer transition-colors ${
                              isSel
                                ? 'bg-[var(--primary)] text-[var(--primary-text)] border-transparent'
                                : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] border-[var(--border)] hover:text-[var(--text)]'
                            }`}
                          >
                            <Layers className="h-3.5 w-3.5" />
                            {lang === 'te' ? tp.nameTe : tp.nameEn}
                          </button>
                        );
                      })}
                    </div>

                    {selectedTopic ? (
                      <div className="space-y-5">
                        <Field label="Agent voice" htmlFor="topic-voice">
                          <div className="flex items-center gap-2.5">
                            <Mic className="h-4 w-4 text-[var(--primary)] shrink-0" />
                            <Select
                              id="topic-voice"
                              value={voiceDraft}
                              onChange={(e) => setVoiceDraft(e.target.value)}
                            >
                              {VOICE_OPTIONS.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.label} — {v.tone}
                                </option>
                              ))}
                            </Select>
                          </div>
                        </Field>

                        <Field label={t.admin.editScript} helper={t.admin.scriptHint}>
                          <Textarea
                            value={scriptDraft}
                            onChange={(e) => setScriptDraft(e.target.value)}
                            className="font-normal leading-relaxed"
                          />
                        </Field>

                        {/* Admin-only Agent Routing Override (blank = default Universal Agent) */}
                        <div className="p-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-muted)] space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-[var(--text)]">
                                Agent routing (admin-only · optional)
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                Leave blank to automatically use your default Universal Agent with this topic&apos;s script. Fill in to route this topic to a dedicated voice agent.
                              </p>
                            </div>
                            <Badge tone={appIdDraft.trim() ? 'coral' : 'neutral'}>
                              {appIdDraft.trim() ? 'Dedicated agent' : 'Default Universal'}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <Field label="Agent App ID">
                              <Input
                                value={appIdDraft}
                                onChange={(e) => setAppIdDraft(e.target.value)}
                                placeholder="Leave blank for default agent"
                                className="font-mono text-xs"
                              />
                            </Field>
                            <Field label="Agent Version">
                              <Input
                                type="number"
                                min="1"
                                value={appVersionDraft}
                                onChange={(e) => setAppVersionDraft(e.target.value)}
                                placeholder="e.g. 2"
                                className="font-mono text-xs"
                              />
                            </Field>
                            <Field label="Allowed Variables (comma-separated)">
                              <Input
                                value={agentVarsDraft}
                                onChange={(e) => setAgentVarsDraft(e.target.value)}
                                placeholder="company_name,topic_name,contact_name,language_name,script_instructions,call_context"
                                className="font-mono text-xs"
                              />
                            </Field>
                            <Field label="Caller Number Override">
                              <Input
                                value={fromNumberDraft}
                                onChange={(e) => setFromNumberDraft(e.target.value)}
                                placeholder="Leave blank for default +91..."
                                className="font-mono text-xs"
                              />
                            </Field>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="text-xs font-semibold text-[var(--text-secondary)]">
                            {t.admin.resultColumnsTitle}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {fieldsDraft.map((field) => (
                              <div
                                key={field.key}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-full)] bg-[var(--surface-muted)] border border-[var(--border)] text-xs"
                              >
                                <span className="font-semibold text-[var(--text)]">
                                  {field.labelEn}
                                </span>
                                <span className="text-[var(--text-muted)]">({field.type})</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFieldsDraft((prev) => prev.filter((f) => f.key !== field.key))
                                  }
                                  className="text-[var(--text-muted)] hover:text-[var(--danger-text)] cursor-pointer"
                                  aria-label={`Remove ${field.labelEn}`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <Input
                              placeholder="New column label (e.g. Acreage)"
                              value={newColLabel}
                              onChange={(e) => setNewColLabel(e.target.value)}
                              className="!h-9 w-56 text-xs"
                            />
                            <Select
                              value={newColType}
                              onChange={(e) => setNewColType(e.target.value as FieldType)}
                              className="!h-9 !w-32 text-xs"
                            >
                              <option value="text">Text</option>
                              <option value="number">Number</option>
                              <option value="date">Date</option>
                              <option value="boolean">Yes / No</option>
                            </Select>
                            <Button variant="secondary" size="sm" onClick={handleAddField}>
                              {t.admin.addColumn}
                            </Button>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <Button variant="primary" size="sm" loading={saving} onClick={handleSaveTopic}>
                            {t.admin.saveTopic}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </CardBody>
                </Card>

                {/* Pricing, Wallet & Enabled Languages */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader title={t.admin.pricingTitle} />
                    <CardBody className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <Field label={t.admin.rateLabel}>
                          <Input
                            type="number"
                            step="0.25"
                            value={rateDraft}
                            onChange={(e) => setRateDraft(e.target.value)}
                          />
                        </Field>
                        <Field label={t.admin.avgMinLabel}>
                          <Input
                            type="number"
                            step="0.25"
                            value={avgMinDraft}
                            onChange={(e) => setAvgMinDraft(e.target.value)}
                          />
                        </Field>
                      </div>
                      <Button variant="secondary" size="sm" loading={saving} onClick={handleSavePricing}>
                        {t.admin.savePricing}
                      </Button>

                      <div className="pt-4 border-t border-[var(--border)] space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--text-secondary)]">
                            {t.admin.adjustBalanceLabel}
                          </span>
                          <span className="font-bold tabular-nums text-[var(--text)]">
                            {formatInr(selectedClient.balanceInr)}
                          </span>
                        </div>
                        <Input
                          type="number"
                          placeholder="Amount in ₹ (e.g. 1500)"
                          value={adjustAmount}
                          onChange={(e) => setAdjustAmount(e.target.value)}
                        />
                        <Input
                          placeholder={t.admin.adjustReasonPlaceholder}
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            loading={saving}
                            onClick={() => handleAdjustWallet(1)}
                          >
                            {t.admin.topUpButton}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            loading={saving}
                            onClick={() => handleAdjustWallet(-1)}
                          >
                            {t.admin.deductButton}
                          </Button>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Every credit/debit appends an immutable entry to <code>wallet_ledger</code>.
                        </p>
                      </div>
                    </CardBody>
                  </Card>

                  <Card>
                    <CardHeader
                      title={t.admin.languagesTitle}
                      action={<Languages className="h-4 w-4 text-[var(--text-muted)]" />}
                    />
                    <CardBody className="space-y-4">
                      <div className="grid grid-cols-2 gap-2.5">
                        {ALL_CALL_LANGUAGES.map((l) => {
                          const checked = langDraft.includes(l.code);
                          return (
                            <button
                              key={l.code}
                              type="button"
                              onClick={() => handleToggleLang(l.code)}
                              className={`flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[var(--primary-soft)] border-[var(--primary)] text-[var(--primary)]'
                                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <span>
                                {l.nativeName}{' '}
                                <span className="opacity-70 font-normal">({l.labelEn})</span>
                              </span>
                              {checked ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                            </button>
                          );
                        })}
                      </div>
                      <Button variant="primary" size="sm" loading={saving} onClick={handleSaveLanguages}>
                        {t.admin.saveLanguages}
                      </Button>
                    </CardBody>
                  </Card>
                </div>

                {/* Selected Client Campaigns */}
                <Card>
                  <CardHeader title={t.admin.clientCampaigns} />
                  <CardBody>
                    {clientCampaigns.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">{t.home.emptyCampaigns}</p>
                    ) : (
                      <div className="sa-table-wrap">
                        <table className="sa-table">
                          <thead>
                            <tr>
                              <th>{t.campaigns.colName}</th>
                              <th>{t.campaigns.colTopic}</th>
                              <th>{t.campaigns.colProgress}</th>
                              <th>{t.campaigns.colStatus}</th>
                              <th>{t.campaigns.colAction}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientCampaigns.map((camp) => {
                              const counts = getCampaignCounts(camp);
                              return (
                                <tr key={camp.id}>
                                  <td className="font-semibold text-[var(--text)]">{camp.name}</td>
                                  <td className="text-[var(--text-secondary)]">
                                    {lang === 'te' ? camp.topicNameTe : camp.topicNameEn}
                                  </td>
                                  <td className="tabular-nums text-xs">
                                    {counts.called}/{counts.total} ({counts.interested} int.)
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
                    )}
                  </CardBody>
                </Card>

                {/* Append-Only Wallet Ledger */}
                {clientTransactions.length > 0 ? (
                  <Card>
                    <CardHeader
                      title={t.admin.recentTransactions}
                      subtitle="Append-only ledger — entries are never edited or deleted."
                    />
                    <CardBody>
                      <div className="sa-table-wrap">
                        <table className="sa-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Description</th>
                              <th className="text-right">Before</th>
                              <th className="text-right">Amount</th>
                              <th className="text-right">After</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientTransactions.map((tx) => (
                              <tr key={tx.id}>
                                <td className="text-xs text-[var(--text-muted)] tabular-nums">
                                  {new Date(tx.createdAt).toLocaleDateString('en-IN')}
                                </td>
                                <td className="text-xs text-[var(--text)]">{tx.description}</td>
                                <td className="text-right text-xs text-[var(--text-muted)] tabular-nums">
                                  {tx.balanceBeforeInr !== undefined ? formatInr(tx.balanceBeforeInr) : '—'}
                                </td>
                                <td
                                  className={`text-right text-xs font-semibold tabular-nums ${
                                    tx.type === 'credit'
                                      ? 'text-[var(--success-text)]'
                                      : 'text-[var(--text)]'
                                  }`}
                                >
                                  {tx.type === 'credit' ? '+' : '-'}
                                  {formatInr(tx.amountInr)}
                                </td>
                                <td className="text-right text-xs font-semibold tabular-nums text-[var(--text)]">
                                  {tx.balanceAfterInr !== undefined ? formatInr(tx.balanceAfterInr) : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardBody>
                  </Card>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Add Client Modal */}
      <Modal
        open={showAddClient}
        onClose={() => {
          setShowAddClient(false);
          setClientFormError(null);
        }}
        title={t.admin.newClientTitle}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {clientFormError ? (
            <div className="sm:col-span-2 p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
              {clientFormError}
            </div>
          ) : null}
          <Field label={`${t.admin.companyName} *`}>
            <Input value={ncCompany} onChange={(e) => setNcCompany(e.target.value)} placeholder="e.g. Sri Sai Clinics" />
          </Field>
          <Field label={`${t.admin.sectorEn} *`}>
            <Input value={ncSectorEn} onChange={(e) => setNcSectorEn(e.target.value)} placeholder="e.g. Healthcare" />
          </Field>
          <Field label={t.admin.sectorTe}>
            <Input value={ncSectorTe} onChange={(e) => setNcSectorTe(e.target.value)} placeholder="ఉదా. ఆరోగ్య సేవలు" />
          </Field>
          <Field label={t.admin.contactName}>
            <Input value={ncContact} onChange={(e) => setNcContact(e.target.value)} />
          </Field>
          <Field label={`${t.admin.loginId} *`}>
            <Input value={ncLoginId} onChange={(e) => setNcLoginId(e.target.value)} placeholder="sri_sai_clinic" />
          </Field>
          <Field label={`${t.admin.password} *`}>
            <Input value={ncPassword} onChange={(e) => setNcPassword(e.target.value)} />
          </Field>
          <Field label={t.admin.openingBalance}>
            <Input type="number" value={ncBalance} onChange={(e) => setNcBalance(e.target.value)} />
          </Field>
          <Field label={t.admin.rateLabel}>
            <Input type="number" step="0.25" value={ncRate} onChange={(e) => setNcRate(e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t.admin.initialTopic}>
              <Input value={ncTopic} onChange={(e) => setNcTopic(e.target.value)} placeholder="e.g. Appointment Confirmation" />
            </Field>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowAddClient(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" loading={saving} onClick={handleCreateClient}>
              {t.admin.createClientSubmit}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Client Confirmation Modal */}
      <Modal
        open={showDeleteClient && Boolean(selectedClient)}
        onClose={() => {
          if (deletingClient) return;
          setShowDeleteClient(false);
          setDeleteConfirmText('');
          setDeleteError(null);
        }}
        title="Delete client permanently?"
        subtitle={
          selectedClient
            ? `${selectedClient.companyName} · Login ID: ${selectedClient.loginId}`
            : undefined
        }
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)] space-y-1.5 leading-relaxed">
            <p className="font-semibold">This action cannot be undone.</p>
            <p>
              This permanently removes the client profile, login account, topics &amp; scripts,
              contacts, campaigns, and call logs from Firestore. Immutable wallet ledger entries
              remain preserved for audit history.
            </p>
          </div>

          {deleteError ? (
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
              {deleteError}
            </div>
          ) : null}

          <Field label='Type DELETE to confirm'>
            <Input
              value={deleteConfirmText}
              onChange={(e) => {
                setDeleteConfirmText(e.target.value);
                if (deleteError) setDeleteError(null);
              }}
              placeholder="DELETE"
              autoComplete="off"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              disabled={deletingClient}
              onClick={() => {
                setShowDeleteClient(false);
                setDeleteConfirmText('');
                setDeleteError(null);
              }}
            >
              {t.cancel}
            </Button>
            <Button
              variant="danger"
              loading={deletingClient}
              disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={handleDeleteClient}
            >
              Delete permanently
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Topic Modal */}
      <Modal
        open={showAddTopic}
        onClose={() => {
          setShowAddTopic(false);
          setTopicFormError(null);
        }}
        title={t.admin.addTopic}
      >
        <div className="space-y-4">
          {topicFormError ? (
            <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
              {topicFormError}
            </div>
          ) : null}
          <Field label="Topic name (English) *">
            <Input value={ntNameEn} onChange={(e) => setNtNameEn(e.target.value)} placeholder="e.g. Renewal Reminder" />
          </Field>
          <Field label="Topic name (Telugu)">
            <Input value={ntNameTe} onChange={(e) => setNtNameTe(e.target.value)} placeholder="ఉదా. పునరుద్ధరణ రిమైండర్" />
          </Field>
          <Field label="Agent voice">
            <Select value={ntVoiceId} onChange={(e) => setNtVoiceId(e.target.value)}>
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.tone}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.admin.editScript}>
            <Textarea value={ntScript} onChange={(e) => setNtScript(e.target.value)} placeholder="Greet {{name}} warmly..." />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowAddTopic(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" loading={saving} onClick={handleCreateTopic}>
              {t.admin.addTopic}
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
