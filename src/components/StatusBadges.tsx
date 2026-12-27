'use client';

import type { CallStatus, CampaignStatus } from '@/types/domain';
import { useLanguage } from './LanguageProvider';
import { Badge, type BadgeTone } from './ui/Badge';

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const { t } = useLanguage();
  const map: Record<CampaignStatus, { label: string; tone: BadgeTone; pulse?: boolean }> = {
    draft: { label: t.campaigns.statusDraft, tone: 'neutral' },
    running: { label: t.campaigns.statusRunning, tone: 'teal', pulse: true },
    paused: { label: t.campaigns.statusPaused, tone: 'warning' },
    stopped: { label: t.campaigns.statusStopped, tone: 'danger' },
    completed: { label: t.campaigns.statusCompleted, tone: 'success' },
  };
  const cfg = map[status];
  return (
    <Badge tone={cfg.tone} dot pulse={cfg.pulse}>
      {cfg.label}
    </Badge>
  );
}

export function CallStatusBadge({ status }: { status: CallStatus }) {
  const { t } = useLanguage();
  const map: Record<CallStatus, { label: string; tone: BadgeTone; pulse?: boolean }> = {
    queued: { label: t.live.statusQueued, tone: 'neutral' },
    calling: { label: t.live.statusCalling, tone: 'teal', pulse: true },
    answered: { label: t.live.statusAnswered, tone: 'info' },
    interested: { label: t.live.statusInterested, tone: 'success' },
    not_interested: { label: t.live.statusNotInterested, tone: 'warning' },
    no_answer: { label: t.live.statusNoAnswer, tone: 'danger' },
    failed: { label: t.live.statusFailed, tone: 'danger' },
  };
  const cfg = map[status];
  return (
    <Badge tone={cfg.tone} dot pulse={cfg.pulse}>
      {cfg.label}
    </Badge>
  );
}
