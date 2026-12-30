'use client';

import { Bot, User } from 'lucide-react';
import {
  formatPhoneDisplay,
  LANGUAGE_BY_CODE,
  type CampaignContact,
  type TopicConfig,
} from '@/types/domain';
import { useLanguage } from './LanguageProvider';
import { Modal } from './ui/Modal';
import { CallStatusBadge } from './StatusBadges';
import { AudioPlayer } from './AudioPlayer';

export function TranscriptModal({
  contact,
  topic,
  onClose,
}: {
  contact: CampaignContact | null;
  topic: TopicConfig | null;
  onClose: () => void;
}) {
  const { lang, t } = useLanguage();

  if (!contact) return null;

  const langInfo = LANGUAGE_BY_CODE[contact.language];

  return (
    <Modal
      open={Boolean(contact)}
      onClose={onClose}
      title={`${contact.name} — ${t.results.transcriptTitle}`}
      subtitle={`${formatPhoneDisplay(contact.phone)} · ${langInfo?.nativeName || contact.language}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Top bar inside modal */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[var(--radius-sm)] bg-[var(--surface-muted)]">
          <div className="flex items-center gap-2.5">
            <CallStatusBadge status={contact.callStatus} />
            <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              {contact.durationSeconds}s
            </span>
          </div>
          <AudioPlayer src={contact.recordingUrl} durationSeconds={contact.durationSeconds} />
        </div>

        {/* Extracted Summary Fields */}
        {topic && topic.fields.length > 0 ? (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t.results.extractedSummary}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {topic.fields.map((field) => {
                const rawVal = contact.extractedFields?.[field.key];
                const display =
                  typeof rawVal === 'boolean'
                    ? rawVal
                      ? t.yes
                      : t.no
                    : rawVal === null || rawVal === undefined || rawVal === ''
                      ? t.none
                      : String(rawVal);
                return (
                  <div
                    key={field.key}
                    className="p-2.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
                  >
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {lang === 'te' ? field.labelTe : field.labelEn}
                    </div>
                    <div className="text-sm font-semibold text-[var(--text)] mt-0.5 tabular-nums">
                      {display}
                    </div>
                  </div>
                );
              })}
            </div>
            {contact.extractedFields?.callSummary ? (
              <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-muted)] text-xs text-[var(--text-secondary)] leading-relaxed">
                {String(contact.extractedFields.callSummary)}
              </div>
            ) : null}
            {/* Show any additional captured cross-sector fields (loans, appointments, sales) */}
            {(() => {
              const shownKeys = new Set([
                ...(topic?.fields.map((f) => f.key) ?? []),
                'callSummary',
                'recordStatus',
              ]);
              const extras = Object.entries(contact.extractedFields || {}).filter(
                ([k, v]) => !shownKeys.has(k) && v !== null && v !== undefined && v !== '',
              );
              if (extras.length === 0) return null;
              const pretty = (k: string) =>
                k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {extras.map(([k, v]) => (
                    <div
                      key={k}
                      className="p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)]"
                    >
                      <div className="text-[10px] text-[var(--text-muted)]">{pretty(k)}</div>
                      <div className="text-xs font-semibold text-[var(--text)] mt-0.5 tabular-nums break-words">
                        {typeof v === 'boolean' ? (v ? t.yes : t.no) : String(v)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        ) : null}

        {/* Transcript Conversation */}
        <div className="space-y-3">
          {contact.transcript.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--text-muted)]">
              {t.results.noAudio}
            </div>
          ) : (
            contact.transcript.map((turn, idx) => {
              const isAgent = turn.speaker === 'agent';
              return (
                <div
                  key={`${turn.timeSec}-${idx}`}
                  className={`flex gap-3 ${isAgent ? '' : 'flex-row-reverse'}`}
                >
                  <div
                    className={`h-8 w-8 rounded-[var(--radius-full)] flex items-center justify-center shrink-0 ${
                      isAgent
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'bg-[var(--coral-50)] text-[var(--coral-600)]'
                    }`}
                  >
                    {isAgent ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </div>
                  <div
                    className={`max-w-[82%] p-3 rounded-[var(--radius-md)] text-sm leading-relaxed ${
                      isAgent
                        ? 'bg-[var(--surface-muted)] text-[var(--text)] rounded-tl-sm'
                        : 'bg-[var(--primary)] text-[var(--primary-text)] rounded-tr-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-75 mb-1 font-semibold">
                      <span>{isAgent ? t.results.agentLabel : t.results.recipientLabel}</span>
                      <span className="tabular-nums">{turn.timeSec}s</span>
                    </div>
                    <p className="m-0">{turn.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
