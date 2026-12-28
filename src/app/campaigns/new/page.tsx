'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Play,
  Plus,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  ALL_CALL_LANGUAGES,
  formatInr,
  normalizeIndianPhone,
  type CallLanguage,
} from '@/types/domain';

interface UploadedRow {
  rowId: string;
  name: string;
  rawPhone: string;
  normalizedPhone: string | null;
  language: CallLanguage;
  issue: 'none' | 'invalid_phone' | 'duplicate' | 'missing_name';
}

type InputMode = 'paste' | 'upload' | 'single';

const SAMPLE_HEADERS = 'name,phone,language';

function recomputeIssues(rows: UploadedRow[]): UploadedRow[] {
  const seen = new Set<string>();
  return rows.map((row) => {
    const normalized = normalizeIndianPhone(row.rawPhone);
    if (!row.name.trim()) {
      return { ...row, normalizedPhone: normalized, issue: 'missing_name' as const };
    }
    if (!normalized) {
      return { ...row, normalizedPhone: null, issue: 'invalid_phone' as const };
    }
    if (seen.has(normalized)) {
      return { ...row, normalizedPhone: normalized, issue: 'duplicate' as const };
    }
    seen.add(normalized);
    return { ...row, normalizedPhone: normalized, issue: 'none' as const };
  });
}

/**
 * Forgiving parser for pasted bulk lists from Excel, Google Sheets, or WhatsApp.
 * Handles:
 * - "Name, 9848011223"
 * - "Name\t9848011223"
 * - "9848011223, Name"
 * - "9848011223" (number only)
 */
function parseBulkText(text: string, defaultLang: CallLanguage, startIndex: number): UploadedRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: UploadedRow[] = [];

  lines.forEach((line, idx) => {
    // Skip obvious header row
    if (idx === 0 && /^(name|farmer|contact)\b/i.test(line) && /(phone|mobile|number)/i.test(line)) {
      return;
    }

    const parts = line.split(/[\t,;]+/).map((p) => p.trim()).filter(Boolean);
    let name = '';
    let rawPhone = '';

    if (parts.length === 1) {
      // Either a phone number alone or "Name 9848011223"
      const match = parts[0].match(/(\+?\d[\d\s\-()]{6,}\d)/);
      if (match) {
        rawPhone = match[1];
        name = parts[0].replace(match[0], '').replace(/[-:–]+$/, '').trim();
      } else {
        rawPhone = parts[0];
      }
      if (!name) name = `Contact ${startIndex + idx + 1}`;
    } else {
      const firstNorm = normalizeIndianPhone(parts[0]);
      const secondNorm = normalizeIndianPhone(parts[1]);
      if (firstNorm && !secondNorm) {
        rawPhone = parts[0];
        name = parts.slice(1).join(' ');
      } else if (secondNorm && !firstNorm) {
        name = parts[0];
        rawPhone = parts[1];
      } else if (/^\+?\d/.test(parts[0]) && !/^\+?\d/.test(parts[1])) {
        rawPhone = parts[0];
        name = parts[1];
      } else {
        name = parts[0];
        rawPhone = parts[1];
      }
    }

    parsed.push({
      rowId: `paste_${Date.now()}_${idx}`,
      name: name || `Contact ${startIndex + idx + 1}`,
      rawPhone,
      normalizedPhone: null,
      language: defaultLang,
      issue: 'none',
    });
  });

  return parsed;
}

export default function NewCampaignPage() {
  const { client, topics, setClient } = useAuth();
  const { lang, t } = useLanguage();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enabledLangCodes: CallLanguage[] = client?.enabledLanguages?.length
    ? client.enabledLanguages
    : ['te', 'en', 'hi'];
  const enabledLangOptions = ALL_CALL_LANGUAGES.filter((l) => enabledLangCodes.includes(l.code));

  const [inputMode, setInputMode] = useState<InputMode>('paste');
  const [pasteText, setPasteText] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleLang, setSingleLang] = useState<CallLanguage>(enabledLangCodes[0] || 'te');

  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    client?.activeTopicId || topics[0]?.id || '',
  );

  useEffect(() => {
    if (!selectedTopicId && (client?.activeTopicId || topics[0]?.id)) {
      setSelectedTopicId(client?.activeTopicId || topics[0]?.id || '');
    }
  }, [client?.activeTopicId, topics, selectedTopicId]);

  const [campaignName, setCampaignName] = useState('');
  const [metadata, setMetadata] = useState<Record<string, string>>({
    seedLine: 'SPF Vannamei PL-12',
    availableDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
  });
  const [rows, setRows] = useState<UploadedRow[]>([]);
  const [bulkLang, setBulkLang] = useState<CallLanguage>(enabledLangCodes[0] || 'te');
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const activeTopic =
    topics.find((tp) => tp.id === selectedTopicId) ??
    topics.find((tp) => tp.id === client?.activeTopicId) ??
    topics[0];

  const stats = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let duplicate = 0;
    for (const r of rows) {
      if (r.issue === 'none') valid += 1;
      else if (r.issue === 'duplicate') duplicate += 1;
      else invalid += 1;
    }
    return { valid, invalid, duplicate };
  }, [rows]);

  const ratePerMin = client?.ratePerMinuteInr ?? 3.5;
  const avgMinutes = client?.avgMinutesPerCall ?? 1.5;
  const balanceInr = client?.balanceInr ?? 0;
  const estimatedCost = Number((stats.valid * avgMinutes * ratePerMin).toFixed(2));
  const balanceAfter = Number((balanceInr - estimatedCost).toFixed(2));
  const isBalanceTooLow = stats.valid > 0 && estimatedCost > balanceInr;

  const handleAddPasted = () => {
    setFileError(null);
    if (!pasteText.trim()) return;
    const added = parseBulkText(pasteText, bulkLang, rows.length);
    if (added.length === 0) return;
    setRows((prev) => recomputeIssues([...prev, ...added]));
    setPasteText('');
  };

  const handleAddSingle = () => {
    setFileError(null);
    if (!singlePhone.trim()) return;
    const newRow: UploadedRow = {
      rowId: `single_${Date.now()}`,
      name: singleName.trim() || `Contact ${rows.length + 1}`,
      rawPhone: singlePhone.trim(),
      normalizedPhone: null,
      language: singleLang,
      issue: 'none',
    };
    setRows((prev) => recomputeIssues([...prev, newRow]));
    setSingleName('');
    setSinglePhone('');
  };

  const parseUploadedFile = async (file: File) => {
    setFileError(null);
    setSubmitError(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        setFileError(t.newCampaign.fileError);
        return;
      }
      const sheet = workbook.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      if (!json.length) {
        setFileError(t.newCampaign.fileError);
        return;
      }

      const defaultLang = enabledLangCodes[0] || 'te';
      const parsed: UploadedRow[] = json.map((item, idx) => {
        const lowerMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(item)) {
          lowerMap[k.trim().toLowerCase()] = String(v ?? '').trim();
        }
        const name =
          lowerMap.name ||
          lowerMap['farmer name'] ||
          lowerMap['contact name'] ||
          lowerMap['full name'] ||
          Object.values(lowerMap)[0] ||
          '';
        const rawPhone =
          lowerMap.phone ||
          lowerMap.mobile ||
          lowerMap['phone number'] ||
          lowerMap.number ||
          lowerMap.contact ||
          Object.values(lowerMap)[1] ||
          '';
        const langRaw = (lowerMap.language || '').toLowerCase();
        const matchedLang = enabledLangOptions.find(
          (l) => l.code === langRaw || l.labelEn.toLowerCase() === langRaw,
        )?.code;

        return {
          rowId: `row_${Date.now()}_${idx}`,
          name,
          rawPhone,
          normalizedPhone: null,
          language: matchedLang || defaultLang,
          issue: 'none',
        };
      });

      setRows((prev) => recomputeIssues([...prev, ...parsed]));
    } catch {
      setFileError(t.newCampaign.fileError);
    }
  };

  const handleDownloadSample = () => {
    const csv = [
      SAMPLE_HEADERS,
      'Venkateswara Rao,9848123401,te',
      'Lakshmi Narayana,9848123402,te',
      'Rajesh Kumar,9849123403,hi',
      'Prasad Reddy,9989123404,en',
      'Murugan Selvam,9443123406,ta',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scale-agent-sample-contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSetAllLang = () => {
    setRows((prev) => prev.map((r) => ({ ...r, language: bulkLang })));
  };

  const handleRowEdit = (rowId: string, field: 'name' | 'rawPhone' | 'language', value: string) => {
    setRows((prev) =>
      recomputeIssues(prev.map((r) => (r.rowId === rowId ? { ...r, [field]: value } : r))),
    );
  };

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => recomputeIssues(prev.filter((r) => r.rowId !== rowId)));
  };

  const handleRemoveIssues = () => {
    setRows((prev) => recomputeIssues(prev.filter((r) => r.issue === 'none')));
  };

  const handleStartCampaign = async () => {
    setSubmitError(null);
    const validContacts = rows
      .filter((r) => r.issue === 'none' && r.normalizedPhone)
      .map((r) => ({
        name: r.name.trim(),
        phone: r.normalizedPhone!,
        language: r.language,
      }));

    if (validContacts.length === 0 || isBalanceTooLow) return;

    setStarting(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: activeTopic?.id,
          name: campaignName.trim(),
          metadata,
          seedLine: metadata.seedLine,
          availableDate: metadata.availableDate,
          contacts: validContacts,
          startImmediately: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'INSUFFICIENT_BALANCE') {
          setSubmitError(t.newCampaign.lowBalanceWarning);
        } else {
          setSubmitError(data.error || t.login.errorGeneric);
        }
        return;
      }
      if (data.client) setClient(data.client);
      router.push(`/campaigns/${data.campaign.id}`);
    } catch {
      setSubmitError(t.login.errorGeneric);
    } finally {
      setStarting(false);
    }
  };

  return (
    <AppShell requireRole="client">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-[var(--text)]">
            {t.newCampaign.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Paste numbers directly from Excel or WhatsApp, upload a file, or add contacts one by one.
          </p>
        </div>

        {/* Simple 3-Step Visual Bar */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { num: '1', label: lang === 'te' ? 'నంబర్లు జోడించండి' : 'Add contacts', done: stats.valid > 0 },
            {
              num: '2',
              label: lang === 'te' ? 'భాష & బ్యాచ్' : 'Language & batch',
              done: stats.valid > 0 && Boolean(metadata.seedLine || metadata.availableDate || campaignName),
            },
            { num: '3', label: lang === 'te' ? 'ఖర్చు చూసి ప్రారంభించండి' : 'Estimate & start', done: stats.valid > 0 && !isBalanceTooLow },
          ].map((step) => (
            <div
              key={step.num}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-md)] border text-xs font-semibold ${
                step.done
                  ? 'bg-[var(--primary-soft)] border-[var(--indigo-200)] text-[var(--teal-badge-text)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  step.done ? 'bg-[var(--primary)] text-white' : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {step.num}
              </span>
              <span className="truncate">{step.label}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Left Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1: Effortless Bulk Contact Entry */}
            <Card>
              <CardHeader
                title={lang === 'te' ? '1. కాంటాక్ట్ జాబితాను జోడించండి' : '1. Add contacts (bulk or single)'}
                subtitle="Auto-cleans +91, spaces, dashes, and highlights duplicates or typos right in the table."
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Download className="h-3.5 w-3.5" />}
                    onClick={handleDownloadSample}
                  >
                    {t.newCampaign.downloadSample}
                  </Button>
                }
              />
              <CardBody className="space-y-4">
                {/* 3 Easy Input Mode Tabs */}
                <div className="inline-flex flex-wrap p-1 rounded-[var(--radius-md)] bg-[var(--surface-muted)] border border-[var(--border)] gap-1">
                  {[
                    { key: 'paste' as const, label: 'Paste bulk list', icon: ClipboardPaste },
                    { key: 'upload' as const, label: 'Upload Excel / CSV', icon: FileSpreadsheet },
                    { key: 'single' as const, label: 'Quick add', icon: UserPlus },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = inputMode === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setInputMode(tab.key)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-sm)] text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-xs)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Mode 1: Paste Bulk Names & Numbers */}
                {inputMode === 'paste' ? (
                  <div className="space-y-3">
                    <Textarea
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      className="min-h-[140px] font-mono text-xs leading-relaxed"
                      placeholder={`Copy directly from Excel, Google Sheets, or WhatsApp — one per line:\n\nVenkateswara Rao, 9848123401\nLakshmi Narayana\t+91 98481 23402\n9849123403, Rajesh Kumar\n9989123404`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[var(--text-muted)]">
                        Supports Name + Phone, Phone + Name, or phone numbers only.
                      </span>
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<Plus className="h-4 w-4" />}
                        disabled={!pasteText.trim()}
                        onClick={handleAddPasted}
                      >
                        Add to list
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* Mode 2: File Upload */}
                {inputMode === 'upload' ? (
                  <div
                    className="p-6 rounded-[var(--radius-md)] border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)]/60 flex flex-col sm:flex-row items-center justify-between gap-4"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file) void parseUploadedFile(file);
                    }}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="h-11 w-11 rounded-[var(--radius-md)] bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="h-5 w-5" />
                      </div>
                      <div className="text-sm">
                        <div className="font-semibold text-[var(--text)]">
                          Drop .CSV, .XLSX, or .XLS here
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          Columns auto-detected: Name / Farmer, Phone / Mobile
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,.xlsx,.xls"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void parseUploadedFile(file);
                          e.target.value = '';
                        }}
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        icon={<Upload className="h-4 w-4" />}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {t.newCampaign.uploadButton}
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* Mode 3: Quick Add Single Row */}
                {inputMode === 'single' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end p-4 rounded-[var(--radius-md)] bg-[var(--surface-muted)]">
                    <Field label="Name" className="sm:col-span-4">
                      <Input
                        placeholder="e.g. Suresh Naidu"
                        value={singleName}
                        onChange={(e) => setSingleName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddSingle()}
                      />
                    </Field>
                    <Field label="Mobile number" className="sm:col-span-4">
                      <Input
                        placeholder="10-digit number"
                        value={singlePhone}
                        onChange={(e) => setSinglePhone(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddSingle()}
                      />
                    </Field>
                    <Field label="Language" className="sm:col-span-2">
                      <Select
                        value={singleLang}
                        onChange={(e) => setSingleLang(e.target.value as CallLanguage)}
                      >
                        {enabledLangOptions.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.labelEn}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button
                      variant="primary"
                      icon={<Plus className="h-4 w-4" />}
                      className="sm:col-span-2 h-11"
                      disabled={!singlePhone.trim()}
                      onClick={handleAddSingle}
                    >
                      Add
                    </Button>
                  </div>
                ) : null}

                {fileError ? (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
                    {fileError}
                  </div>
                ) : null}

                {/* Inline-Editable Preview Table */}
                {rows.length > 0 ? (
                  <div className="space-y-3 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="success" dot>
                          {stats.valid} {t.newCampaign.validCountLabel}
                        </Badge>
                        {stats.invalid > 0 ? (
                          <Badge tone="danger" dot>
                            {stats.invalid} {t.newCampaign.invalidCountLabel}
                          </Badge>
                        ) : null}
                        {stats.duplicate > 0 ? (
                          <Badge tone="warning" dot>
                            {stats.duplicate}{' '}
                            {lang === 'en' && stats.duplicate === 1
                              ? 'duplicate'
                              : t.newCampaign.duplicateCountLabel}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={bulkLang}
                          onChange={(e) => setBulkLang(e.target.value as CallLanguage)}
                          className="!h-9 !w-auto min-w-[132px] text-xs whitespace-nowrap"
                          aria-label={t.newCampaign.setAllLang}
                        >
                          {enabledLangOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.nativeName} · {opt.labelEn}
                            </option>
                          ))}
                        </Select>
                        <Button variant="secondary" size="sm" onClick={handleSetAllLang}>
                          {t.newCampaign.applyAll}
                        </Button>
                        {stats.invalid > 0 || stats.duplicate > 0 ? (
                          <Button variant="danger" size="sm" onClick={handleRemoveIssues}>
                            {t.newCampaign.removeIssues}
                          </Button>
                        ) : null}
                        <Button variant="ghost" size="sm" onClick={() => setRows([])}>
                          {t.newCampaign.clearList}
                        </Button>
                      </div>
                    </div>

                    {stats.invalid > 0 || stats.duplicate > 0 ? (
                      <div className="flex items-start gap-2.5 p-3 rounded-[var(--radius-sm)] bg-[var(--warning-bg)] border border-[var(--warning-border)] text-xs text-[var(--warning-text)]">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>
                          Click any name or phone cell below to fix typos directly — or remove flagged rows in one click.
                        </span>
                      </div>
                    ) : null}

                    {/* Mobile Contact Cards (zero horizontal scroll on phones) */}
                    <div className="md:hidden space-y-2.5">
                      {rows.map((row) => (
                        <div
                          key={`mob-${row.rowId}`}
                          className={`p-3 rounded-[var(--radius-md)] border space-y-2.5 ${
                            row.issue !== 'none'
                              ? 'bg-[var(--danger-bg)]/35 border-[var(--danger-border)]'
                              : 'bg-[var(--surface)] border-[var(--border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            {row.issue === 'none' ? (
                              <Badge tone="success" dot>{t.newCampaign.checkValid}</Badge>
                            ) : row.issue === 'duplicate' ? (
                              <Badge tone="warning" dot>{t.newCampaign.checkDuplicate}</Badge>
                            ) : row.issue === 'missing_name' ? (
                              <Badge tone="danger" dot>{t.newCampaign.checkMissingName}</Badge>
                            ) : (
                              <Badge tone="danger" dot>{t.newCampaign.checkInvalid}</Badge>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row.rowId)}
                              aria-label={t.delete}
                              className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2">
                            <input
                              value={row.name}
                              onChange={(e) => handleRowEdit(row.rowId, 'name', e.target.value)}
                              className="w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-sm font-medium text-[var(--text)]"
                              aria-label="Edit name"
                              placeholder="Name"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                value={row.rawPhone}
                                onChange={(e) => handleRowEdit(row.rowId, 'rawPhone', e.target.value)}
                                className={`w-full h-10 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-xs font-mono tabular-nums ${
                                  row.issue === 'invalid_phone'
                                    ? 'text-[var(--danger-text)] font-semibold'
                                    : 'text-[var(--text)]'
                                }`}
                                aria-label="Edit phone number"
                                placeholder="Phone"
                              />
                              <Select
                                value={row.language}
                                onChange={(e) => handleRowEdit(row.rowId, 'language', e.target.value)}
                                className="!h-10 text-xs"
                              >
                                {enabledLangOptions.map((opt) => (
                                  <option key={opt.code} value={opt.code}>
                                    {opt.nativeName}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block sa-table-wrap">
                      <table className="sa-table">
                        <thead>
                          <tr>
                            <th className="!px-3">{t.newCampaign.colName}</th>
                            <th className="!px-3">{t.newCampaign.colPhone}</th>
                            <th className="!px-3">{t.newCampaign.colLanguage}</th>
                            <th className="!px-3">{t.newCampaign.colCheck}</th>
                            <th className="w-10 !px-2" />
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row) => (
                            <tr
                              key={row.rowId}
                              className={row.issue !== 'none' ? 'bg-[var(--danger-bg)]/30' : ''}
                            >
                              <td className="!px-2 !py-2">
                                <input
                                  value={row.name}
                                  onChange={(e) => handleRowEdit(row.rowId, 'name', e.target.value)}
                                  className="w-full min-w-[125px] h-9 px-2 rounded-[var(--radius-xs)] bg-transparent hover:bg-[var(--surface)] focus:bg-[var(--surface)] border border-transparent focus:border-[var(--primary)] text-sm font-medium text-[var(--text)] outline-none"
                                  aria-label="Edit name"
                                />
                              </td>
                              <td className="!px-2 !py-2">
                                <input
                                  value={row.rawPhone}
                                  onChange={(e) =>
                                    handleRowEdit(row.rowId, 'rawPhone', e.target.value)
                                  }
                                  className={`w-full min-w-[138px] h-9 px-2 rounded-[var(--radius-xs)] bg-transparent hover:bg-[var(--surface)] focus:bg-[var(--surface)] border border-transparent focus:border-[var(--primary)] text-xs font-mono tabular-nums outline-none ${
                                    row.issue === 'invalid_phone'
                                      ? 'text-[var(--danger-text)] font-semibold'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                  aria-label="Edit phone number"
                                />
                              </td>
                              <td className="!px-2 !py-2">
                                <Select
                                  value={row.language}
                                  onChange={(e) =>
                                    handleRowEdit(row.rowId, 'language', e.target.value)
                                  }
                                  className="!h-9 min-w-[104px] text-xs"
                                >
                                  {enabledLangOptions.map((opt) => (
                                    <option key={opt.code} value={opt.code}>
                                      {opt.nativeName}
                                    </option>
                                  ))}
                                </Select>
                              </td>
                              <td className="!px-2 !py-2">
                                {row.issue === 'none' ? (
                                  <Badge tone="success" dot>
                                    {t.newCampaign.checkValid}
                                  </Badge>
                                ) : row.issue === 'duplicate' ? (
                                  <Badge tone="warning" dot>
                                    {t.newCampaign.checkDuplicate}
                                  </Badge>
                                ) : row.issue === 'missing_name' ? (
                                  <Badge tone="danger" dot>
                                    {t.newCampaign.checkMissingName}
                                  </Badge>
                                ) : (
                                  <Badge tone="danger" dot>
                                    {t.newCampaign.checkInvalid}
                                  </Badge>
                                )}
                              </td>
                              <td className="!px-2 !py-2">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRow(row.rowId)}
                                  aria-label={t.delete}
                                  className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] text-center py-2">
                    Paste names & numbers above, upload an Excel/CSV file, or add a contact one by one.
                  </p>
                )}
              </CardBody>
            </Card>

            {/* Step 2: Topic & Batch Fields */}
            <Card>
              <CardHeader
                title={lang === 'te' ? '2. బ్యాచ్ & టాపిక్ వివరాలు' : '2. Topic & batch details'}
              />
              <CardBody className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {topics.length > 0 ? (
                  <Field label={t.newCampaign.topicLabel} htmlFor="topic-select">
                    <Select
                      id="topic-select"
                      value={activeTopic?.id || ''}
                      onChange={(e) => setSelectedTopicId(e.target.value)}
                    >
                      {topics.map((tp) => (
                        <option key={tp.id} value={tp.id}>
                          {lang === 'te' ? tp.nameTe : tp.nameEn}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : null}

                <Field label={t.newCampaign.campaignNameLabel} htmlFor="campaign-name">
                  <Input
                    id="campaign-name"
                    placeholder={t.newCampaign.campaignNamePlaceholder}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                  />
                </Field>

                {(activeTopic?.metadataFields?.length
                  ? activeTopic.metadataFields
                  : [
                      {
                        key: 'seedLine',
                        labelEn: t.newCampaign.seedLineLabel,
                        labelTe: t.newCampaign.seedLineLabel,
                        type: 'text' as const,
                        placeholderEn: t.newCampaign.seedLinePlaceholder,
                        placeholderTe: t.newCampaign.seedLinePlaceholder,
                        required: true,
                      },
                      {
                        key: 'availableDate',
                        labelEn: t.newCampaign.availableDateLabel,
                        labelTe: t.newCampaign.availableDateLabel,
                        type: 'date' as const,
                        placeholderEn: '',
                        placeholderTe: '',
                        required: true,
                      },
                    ]
                ).map((mf) => (
                  <Field
                    key={mf.key}
                    label={lang === 'te' ? mf.labelTe : mf.labelEn}
                    htmlFor={`meta-${mf.key}`}
                  >
                    <Input
                      id={`meta-${mf.key}`}
                      type={mf.type}
                      placeholder={lang === 'te' ? mf.placeholderTe : mf.placeholderEn}
                      value={metadata[mf.key] || ''}
                      onChange={(e) =>
                        setMetadata((prev) => ({ ...prev, [mf.key]: e.target.value }))
                      }
                    />
                  </Field>
                ))}
              </CardBody>
            </Card>
          </div>

          {/* Sticky Right Column: Step 3 Live Cost Estimate */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <Card elevated>
              <CardHeader
                title={lang === 'te' ? '3. ఖర్చు అంచనా & ప్రారంభం' : '3. Cost estimate & launch'}
              />
              <CardBody className="space-y-4">
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t.newCampaign.validContacts}</span>
                    <span className="font-semibold tabular-nums text-[var(--text)]">
                      {stats.valid}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t.newCampaign.avgMinutes}</span>
                    <span className="font-semibold tabular-nums text-[var(--text)]">
                      {avgMinutes} min
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t.newCampaign.ratePerMin}</span>
                    <span className="font-semibold tabular-nums text-[var(--text)]">
                      {formatInr(ratePerMin)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-[var(--text)]">
                      {t.newCampaign.estimatedCost}
                    </span>
                    <span className="text-2xl font-bold tabular-nums text-[var(--text)]">
                      {formatInr(estimatedCost)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {stats.valid} × {avgMinutes} min × {formatInr(ratePerMin)}
                  </p>
                </div>

                <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t.newCampaign.currentBalance}</span>
                    <span className="font-semibold tabular-nums text-[var(--text)]">
                      {formatInr(balanceInr)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">{t.newCampaign.balanceAfter}</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        balanceAfter < 0 ? 'text-[var(--danger-text)]' : 'text-[var(--success-text)]'
                      }`}
                    >
                      {formatInr(balanceAfter)}
                    </span>
                  </div>
                </div>

                {isBalanceTooLow ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{t.newCampaign.lowBalanceWarning}</span>
                  </div>
                ) : stats.valid > 0 ? (
                  <div className="flex items-center gap-2 p-3 rounded-[var(--radius-sm)] bg-[var(--success-bg)] border border-[var(--success-border)] text-xs font-medium text-[var(--success-text)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {stats.valid} {stats.valid === 1 ? 'call' : 'calls'} ready to launch
                    </span>
                  </div>
                ) : null}

                {submitError ? (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-xs font-medium text-[var(--danger-text)]">
                    {submitError}
                  </div>
                ) : null}

                <Button
                  size="lg"
                  variant={isBalanceTooLow ? 'secondary' : 'primary'}
                  icon={<Play className="h-4 w-4" />}
                  loading={starting}
                  disabled={stats.valid === 0 || isBalanceTooLow}
                  onClick={handleStartCampaign}
                  className="w-full"
                >
                  {starting ? t.newCampaign.starting : t.newCampaign.startButton}
                </Button>
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
