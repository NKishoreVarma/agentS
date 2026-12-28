'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  PhoneCall,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  ALL_CALL_LANGUAGES,
  formatPhoneDisplay,
  LANGUAGE_BY_CODE,
  type CallLanguage,
  type DemoCallRecord,
  type DemoTopicRecord,
} from '@/types/domain';

const STARTER_TEMPLATES: Array<{
  label: string;
  topicName: string;
  businessName: string;
  sector: string;
  language: CallLanguage;
  steps: string[];
}> = [
  {
    label: 'Aquaculture',
    topicName: 'SPF Seed Availability',
    businessName: 'Godavari Hatcheries',
    sector: 'Aquaculture',
    language: 'te',
    steps: [
      'Greet the farmer politely and introduce the hatchery.',
      'Mention SPF Vannamei PL-12 stock is ready for packing this week.',
      'Ask if they are interested, preferred packing date, salinity (ppt), and lakh quantity.',
      'Confirm the details clearly and thank them before closing.',
    ],
  },
  {
    label: 'Real Estate',
    topicName: 'Weekend Site Visit',
    businessName: 'Deccan Meadows',
    sector: 'Real Estate',
    language: 'te',
    steps: [
      'Greet the prospect warmly and mention the new residential phase launch.',
      'Invite them for a complimentary weekend site visit.',
      'Ask their preferred day, budget range, and 2 BHK / 3 BHK / plot preference.',
      'Confirm the desk will share the location pin on WhatsApp and thank them.',
    ],
  },
  {
    label: 'Hospital',
    topicName: 'Appointment Confirmation',
    businessName: 'Sri Sai Clinics',
    sector: 'Healthcare',
    language: 'te',
    steps: [
      'Greet the patient politely and mention they have a doctor visit scheduled tomorrow.',
      'Ask whether they can confirm the morning or evening slot.',
      'Note if they need to reschedule or request a callback from reception.',
      'Remind them to bring previous reports and wish them good health.',
    ],
  },
  {
    label: 'Auto Service',
    topicName: 'Periodic Service Reminder',
    businessName: 'Coastal Motors',
    sector: 'Automotive',
    language: 'en',
    steps: [
      'Greet the customer and remind them their vehicle periodic service is due.',
      'Mention pickup and drop is available at no extra charge this week.',
      'Ask for their preferred service date and morning/afternoon slot.',
      'Thank them and confirm our service advisor will call to lock the slot.',
    ],
  },
];

const AGENT_PROMPT_SNIPPET = `You are calling {{prospect_name}} on behalf of {{client_name}} regarding {{topic_name}}.
Speak naturally, politely, and clearly. Follow these exact steps in order:
{{speaking_steps}}
Listen carefully, confirm the key details before ending, and keep replies brief.`;

export function AdminDemoStudio({ onNotify }: { onNotify: (msg: string) => void }) {
  const [savedTopics, setSavedTopics] = useState<DemoTopicRecord[]>([]);
  const [recentCalls, setRecentCalls] = useState<DemoCallRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [topicName, setTopicName] = useState('SPF Seed Availability');
  const [businessName, setBusinessName] = useState('Scale Agent Demo');
  const [sector, setSector] = useState('Aquaculture');
  const [language, setLanguage] = useState<CallLanguage>('te');
  const [steps, setSteps] = useState<string[]>([
    'Greet the customer politely and state why you are calling.',
    'Share the key offer or update clearly in one short sentence.',
    'Ask whether they are interested and capture their preferred date or requirement.',
    'Confirm the details, thank them warmly, and close the call.',
  ]);

  const [prospectName, setProspectName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [dialing, setDialing] = useState(false);
  const [callBanner, setCallBanner] = useState<{
    tone: 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadDemos = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/demos', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data.topics)) setSavedTopics(data.topics);
      if (Array.isArray(data.calls)) setRecentCalls(data.calls);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDemos();
  }, [loadDemos]);

  const loadTemplate = (tpl: (typeof STARTER_TEMPLATES)[number]) => {
    setEditingId(null);
    setTopicName(tpl.topicName);
    setBusinessName(tpl.businessName);
    setSector(tpl.sector);
    setLanguage(tpl.language);
    setSteps([...tpl.steps]);
    setCallBanner(null);
  };

  const loadSavedTopic = (rec: DemoTopicRecord) => {
    setEditingId(rec.id);
    setTopicName(rec.topicName);
    setBusinessName(rec.businessName);
    setSector(rec.sector);
    setLanguage(rec.language);
    setSteps([...rec.steps]);
    setCallBanner(null);
  };

  const updateStep = (idx: number, val: string) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? val : s)));
  };

  const addStep = () => {
    setSteps((prev) => [...prev, '']);
  };

  const removeStep = (idx: number) => {
    setSteps((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSaveTopic = async () => {
    const cleanSteps = steps.map((s) => s.trim()).filter(Boolean);
    if (!topicName.trim() || cleanSteps.length === 0) {
      setCallBanner({ tone: 'danger', text: 'Enter a topic name and at least one step.' });
      return;
    }
    setSaving(true);
    setCallBanner(null);
    try {
      const res = await fetch('/api/admin/demos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          topicName,
          businessName,
          sector,
          language,
          steps: cleanSteps,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallBanner({ tone: 'danger', text: data.error || 'Could not save demo topic.' });
        return;
      }
      setEditingId(data.topic.id);
      setSavedTopics((prev) => [data.topic, ...prev.filter((t) => t.id !== data.topic.id)]);
      onNotify('Demo topic saved to Firestore');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTopic = async (id: string) => {
    await fetch(`/api/admin/demos/${id}`, { method: 'DELETE' });
    setSavedTopics((prev) => prev.filter((t) => t.id !== id));
    if (editingId === id) setEditingId(null);
    onNotify('Demo topic removed');
  };

  const handleDialDemo = async () => {
    const cleanSteps = steps.map((s) => s.trim()).filter(Boolean);
    if (!topicName.trim() || cleanSteps.length === 0) {
      setCallBanner({ tone: 'danger', text: 'Enter a topic name and at least one step.' });
      return;
    }
    if (!phone.trim()) {
      setCallBanner({ tone: 'danger', text: 'Enter the prospect mobile number to dial.' });
      return;
    }
    setDialing(true);
    setCallBanner(null);
    try {
      const res = await fetch('/api/admin/demos/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: editingId,
          topicName,
          businessName,
          prospectName: prospectName.trim() || 'Sir/Madam',
          phone: phone.trim(),
          language,
          steps: cleanSteps,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallBanner({ tone: 'danger', text: data.error || 'Demo call failed.' });
        if (data.call) setRecentCalls((prev) => [data.call, ...prev]);
        return;
      }
      if (data.call) setRecentCalls((prev) => [data.call, ...prev]);
      setCallBanner({
        tone: data.dynamicVarsSent ? 'success' : 'warning',
        text: data.dynamicVarsSent
          ? `Call ringing on +91 ${data.call.phone} with your custom topic & steps! (ID: ${data.call.attemptId})`
          : `Call ringing on +91 ${data.call.phone} (ID: ${data.call.attemptId}). To have the agent speak these dynamic steps live, complete the 1-time 4-variable setup below.`,
      });
    } catch {
      setCallBanner({ tone: 'danger', text: 'Network error while dialing demo.' });
    } finally {
      setDialing(false);
    }
  };

  const handleCopyPrompt = () => {
    void navigator.clipboard.writeText(AGENT_PROMPT_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Quick Starter Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">
          Quick starters:
        </span>
        {STARTER_TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => loadTemplate(tpl)}
            className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-xs font-semibold text-[var(--text-secondary)] transition-colors cursor-pointer"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Saved Demo Topics Library */}
        <Card className="lg:col-span-4">
          <CardHeader
            title="Saved demo topics"
            subtitle="Click any pitch to load and dial."
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingId(null);
                  setTopicName('');
                  setSteps(['']);
                  setCallBanner(null);
                }}
              >
                New
              </Button>
            }
          />
          <CardBody className="p-3 space-y-2">
            {loading ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">Loading...</p>
            ) : savedTopics.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                No saved demos yet. Pick a starter or type a topic and click Save topic.
              </p>
            ) : (
              savedTopics.map((rec) => {
                const active = editingId === rec.id;
                return (
                  <div
                    key={rec.id}
                    className={`p-3 rounded-[var(--radius-md)] border transition-colors ${
                      active
                        ? 'bg-[var(--primary-soft)] border-[var(--primary)]'
                        : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadSavedTopic(rec)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-[var(--text)] truncate">
                          {rec.topicName}
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          {rec.businessName} · {rec.steps.length} steps ·{' '}
                          {LANGUAGE_BY_CODE[rec.language]?.nativeName || rec.language}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(rec.id)}
                        aria-label="Delete demo topic"
                        className="h-7 w-7 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>

        {/* Right: Topic + Ordered Steps Builder + Live Demo Dialer */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader
              title="Build demo topic & steps to speak"
              subtitle="Write what the AI should say in simple step-by-step order."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  loading={saving}
                  icon={<Save className="h-3.5 w-3.5" />}
                  onClick={handleSaveTopic}
                >
                  Save topic
                </Button>
              }
            />
            <CardBody className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Topic name">
                  <Input
                    placeholder="e.g. Hospital Appointment Reminder"
                    value={topicName}
                    onChange={(e) => setTopicName(e.target.value)}
                  />
                </Field>
                <Field label="Business / client name">
                  <Input
                    placeholder="e.g. Sri Sai Clinics"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </Field>
                <Field label="Sector">
                  <Input
                    placeholder="e.g. Healthcare, Real Estate"
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                  />
                </Field>
                <Field label="Call language">
                  <Select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as CallLanguage)}
                  >
                    {ALL_CALL_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName} · {l.labelEn}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              {/* Ordered Speaking Steps */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    Steps the AI should speak (in order)
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={addStep}
                  >
                    Add step
                  </Button>
                </div>

                <div className="space-y-2">
                  {steps.map((step, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="h-8 w-8 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-mono font-semibold text-[var(--text-secondary)] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <Input
                        value={step}
                        placeholder={`Step ${idx + 1} instruction...`}
                        onChange={(e) => updateStep(idx, e.target.value)}
                        className="!h-10 flex-1"
                      />
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveStep(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move step up"
                          className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStep(idx, 1)}
                          disabled={idx === steps.length - 1}
                          aria-label="Move step down"
                          className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(idx)}
                          disabled={steps.length === 1}
                          aria-label="Remove step"
                          className="h-8 w-8 rounded-[var(--radius-xs)] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Instant Prospect Demo Dialer */}
              <div className="p-4 rounded-[var(--radius-md)] bg-[var(--surface-muted)] border border-[var(--border)] space-y-3">
                <div className="text-xs font-semibold text-[var(--text)]">
                  Dial a live demo call now
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <Field label="Prospect name" className="sm:col-span-4">
                    <Input
                      placeholder="e.g. Raju Garu"
                      value={prospectName}
                      onChange={(e) => setProspectName(e.target.value)}
                    />
                  </Field>
                  <Field label="Mobile number" className="sm:col-span-5">
                    <Input
                      placeholder="10-digit number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="font-mono"
                    />
                  </Field>
                  <Button
                    variant="primary"
                    loading={dialing}
                    icon={<PhoneCall className="h-4 w-4" />}
                    className="sm:col-span-3 h-11"
                    onClick={handleDialDemo}
                  >
                    Call demo
                  </Button>
                </div>

                {callBanner ? (
                  <div
                    role="status"
                    className={`p-3 rounded-[var(--radius-sm)] border text-xs font-medium ${
                      callBanner.tone === 'success'
                        ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
                        : callBanner.tone === 'warning'
                          ? 'bg-[var(--warning-bg)] border-[var(--warning-border)] text-[var(--warning-text)]'
                          : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                    }`}
                  >
                    {callBanner.text}
                  </div>
                ) : null}
              </div>
            </CardBody>
          </Card>

          {/* 1-Time Agent Variable Setup */}
          <Card>
            <CardHeader
              title="One-time setup to make the live voice speak any new topic"
              subtitle="Add these 4 variables once in your published Voice Agent so every demo above is spoken dynamically."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  onClick={handleCopyPrompt}
                >
                  {copied ? 'Copied' : 'Copy prompt'}
                </Button>
              }
            />
            <CardBody className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {['topic_name', 'speaking_steps', 'client_name', 'prospect_name'].map((v) => (
                  <span
                    key={v}
                    className="px-2 py-1 rounded-[var(--radius-xs)] bg-[var(--surface-muted)] border border-[var(--border)] font-mono text-[11px] font-medium text-[var(--text)]"
                  >
                    {`{{${v}}}`}
                  </span>
                ))}
              </div>
              <pre className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)] border border-[var(--border)] font-mono text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {AGENT_PROMPT_SNIPPET}
              </pre>
              <p className="text-[11px] text-[var(--text-muted)]">
                After publishing the updated agent version, set{' '}
                <code className="font-mono">
                  VOICE_PROVIDER_AGENT_VARS=topic_name,speaking_steps,client_name,prospect_name
                </code>{' '}
                and bump <code className="font-mono">VOICE_PROVIDER_APP_VERSION</code> in{' '}
                <code className="font-mono">.env.local</code>.
              </p>
            </CardBody>
          </Card>

          {/* Recent Demo Call History */}
          {recentCalls.length > 0 ? (
            <Card>
              <CardHeader title="Recent demo calls" />
              <CardBody>
                <div className="md:hidden divide-y divide-[var(--border)] -mx-5 -my-5">
                  {recentCalls.map((call) => (
                    <div key={`mob-${call.id}`} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text)] truncate">
                            {call.topicName}
                          </div>
                          <div className="text-xs font-mono text-[var(--text-muted)]">
                            {call.prospectName} · {formatPhoneDisplay(call.phone)}
                          </div>
                        </div>
                        <Badge tone={call.status === 'initiated' ? 'success' : 'danger'} dot>
                          {call.status}
                        </Badge>
                      </div>
                      {call.attemptId ? (
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          ID: {call.attemptId}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="hidden md:block sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Topic</th>
                        <th>Prospect</th>
                        <th>Phone</th>
                        <th>Language</th>
                        <th>Status</th>
                        <th>Attempt ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentCalls.map((call) => (
                        <tr key={call.id}>
                          <td className="text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
                            {new Date(call.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="font-semibold text-[var(--text)]">{call.topicName}</td>
                          <td className="text-[var(--text-secondary)]">{call.prospectName}</td>
                          <td className="font-mono text-xs tabular-nums">
                            {formatPhoneDisplay(call.phone)}
                          </td>
                          <td>{LANGUAGE_BY_CODE[call.language]?.nativeName || call.language}</td>
                          <td>
                            <Badge tone={call.status === 'initiated' ? 'success' : 'danger'} dot>
                              {call.status}
                            </Badge>
                          </td>
                          <td className="font-mono text-[11px] text-[var(--text-muted)] max-w-[160px] truncate">
                            {call.attemptId || '—'}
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
      </div>
    </div>
  );
}
