export type UILanguage = 'en' | 'te';

export type CallLanguage = 'te' | 'en' | 'hi' | 'ta' | 'or' | 'bn';

export interface LanguageOption {
  code: CallLanguage;
  labelEn: string;
  labelTe: string;
  nativeName: string;
}

export const ALL_CALL_LANGUAGES: LanguageOption[] = [
  { code: 'te', labelEn: 'Telugu', labelTe: 'తెలుగు', nativeName: 'తెలుగు' },
  { code: 'en', labelEn: 'English', labelTe: 'ఇంగ్లీష్', nativeName: 'English' },
  { code: 'hi', labelEn: 'Hindi', labelTe: 'హిందీ', nativeName: 'हिन्दी' },
  { code: 'ta', labelEn: 'Tamil', labelTe: 'తమిళం', nativeName: 'தமிழ்' },
  { code: 'or', labelEn: 'Odia', labelTe: 'ఒడియా', nativeName: 'ଓଡ଼ିଆ' },
  { code: 'bn', labelEn: 'Bengali', labelTe: 'బెంగాలీ', nativeName: 'বাংলা' },
];

export const LANGUAGE_BY_CODE: Record<CallLanguage, LanguageOption> = ALL_CALL_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<CallLanguage, LanguageOption>,
);

/** Neutral, client-safe voice profile presets (mapped to provider IDs strictly server-side). */
export interface VoiceOption {
  id: string;
  label: string;
  tone: string;
  gender: 'female' | 'male';
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'voice_warm_female', label: 'Ananya — Warm Female', tone: 'Friendly & calm', gender: 'female' },
  { id: 'voice_clear_female', label: 'Kavya — Clear Female', tone: 'Crisp & polite', gender: 'female' },
  { id: 'voice_calm_male', label: 'Arjun — Calm Male', tone: 'Steady & reassuring', gender: 'male' },
  { id: 'voice_pro_male', label: 'Vikram — Professional Male', tone: 'Confident & formal', gender: 'male' },
];

export type UserRole = 'admin' | 'client';

/** Collection: users */
export interface UserRecord {
  id: string;
  loginId: string;
  passwordHash: string;
  role: UserRole;
  displayName: string;
  clientId: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  loginId: string;
  role: UserRole;
  displayName: string;
  clientId: string | null;
}

export type FieldType = 'boolean' | 'text' | 'date' | 'number';

export interface TopicFieldDefinition {
  key: string;
  labelEn: string;
  labelTe: string;
  type: FieldType;
  showInTable: boolean;
}

export interface TopicMetadataField {
  key: string;
  labelEn: string;
  labelTe: string;
  type: 'text' | 'date';
  placeholderEn: string;
  placeholderTe: string;
  required: boolean;
}

/** Collection: topics */
export interface TopicConfig {
  id: string;
  clientId: string;
  nameEn: string;
  nameTe: string;
  descriptionEn: string;
  descriptionTe: string;
  script: string;
  voiceId: string;
  fields: TopicFieldDefinition[];
  metadataFields: TopicMetadataField[];
  /** Server-only per-topic voice agent routing overrides (stripped for client responses). */
  providerAppId?: string | null;
  providerAppVersion?: number | null;
  providerAgentVars?: string | null;
  providerFromNumber?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Collection: clients */
export interface ClientAccount {
  id: string;
  loginId: string;
  passwordHash: string;
  companyName: string;
  sectorEn: string;
  sectorTe: string;
  contactName: string;
  phone: string;
  balanceInr: number;
  monthlySpendInr: number;
  ratePerMinuteInr: number;
  avgMinutesPerCall: number;
  enabledLanguages: CallLanguage[];
  activeTopicId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SafeClientAccount = Omit<ClientAccount, 'passwordHash'>;

/** Collection: contacts */
export interface ContactRecord {
  id: string;
  clientId: string;
  name: string;
  phone: string;
  language: CallLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptTurn {
  speaker: 'agent' | 'recipient';
  text: string;
  timeSec: number;
}

export type CallStatus =
  | 'queued'
  | 'calling'
  | 'answered'
  | 'interested'
  | 'not_interested'
  | 'no_answer'
  | 'failed';

export interface CampaignContact {
  id: string;
  contactRecordId?: string;
  callId?: string;
  name: string;
  phone: string;
  language: CallLanguage;
  callStatus: CallStatus;
  durationSeconds: number;
  billableMinutes?: number;
  costInr: number;
  extractedFields: Record<string, string | number | boolean | null>;
  transcript: TranscriptTurn[];
  recordingUrl: string | null;
  providerCallId?: string | null;
  providerAppId?: string | null;
  interactionId?: string | null;
  dispatchedAt?: string | null;
  calledAt: string | null;
}

/** Collection: calls (canonical call log with server-only cost & margin fields) */
export interface CallRecord {
  id: string;
  campaignId: string;
  clientId: string;
  contactId: string;
  contactName: string;
  phone: string;
  language: CallLanguage;
  callStatus: CallStatus;
  connectedSeconds: number;
  billableMinutes: number;
  ratePerMinuteInr: number;
  clientChargeInr: number;
  providerCostInr: number;
  marginInr: number;
  extractedFields: Record<string, string | number | boolean | null>;
  transcript: TranscriptTurn[];
  recordingUrl: string | null;
  providerCallId: string | null;
  providerAppId?: string | null;
  interactionId?: string | null;
  errorMessage: string | null;
  webhookProcessed: boolean;
  calledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CampaignStatus = 'draft' | 'running' | 'paused' | 'stopped' | 'completed';

/** Collection: campaigns */
export interface Campaign {
  id: string;
  clientId: string;
  topicId: string;
  topicNameEn: string;
  topicNameTe: string;
  name: string;
  status: CampaignStatus;
  metadata: Record<string, string>;
  seedLine?: string;
  availableDate?: string;
  avgMinutesPerCall: number;
  ratePerMinuteInr: number;
  estimatedCostInr: number;
  actualCostInr: number;
  providerCostInr?: number;
  providerCampaignId?: string | null;
  contacts: CampaignContact[];
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

/** Collection: wallet_ledger (strictly append-only) */
export interface WalletTransaction {
  id: string;
  clientId: string;
  type: 'credit' | 'debit';
  amountInr: number;
  balanceBeforeInr?: number;
  balanceAfterInr?: number;
  description: string;
  campaignId?: string | null;
  callId?: string | null;
  createdBy?: string;
  createdAt: string;
}

/** Collection: settings (global platform configuration, admin-only) */
export interface PlatformSettings {
  id: string;
  providerCostPerMinInr: number;
  defaultRatePerMinInr: number;
  defaultVoiceId: string;
  maxCallDurationSec: number;
  updatedAt: string;
}

/** Collection: error_logs (admin-only error audit stream) */
export interface ErrorLogRecord {
  id: string;
  clientId: string | null;
  campaignId: string | null;
  callId: string | null;
  source: 'provider' | 'webhook' | 'billing' | 'system';
  code: string;
  message: string;
  createdAt: string;
}

/** Collection: demo_topics (admin-only reusable sales demo pitches) */
export interface DemoTopicRecord {
  id: string;
  topicName: string;
  businessName: string;
  sector: string;
  language: CallLanguage;
  steps: string[];
  createdAt: string;
  updatedAt: string;
}

/** Collection: demo_calls (admin-only demo call log) */
export interface DemoCallRecord {
  id: string;
  topicId: string | null;
  topicName: string;
  businessName: string;
  prospectName: string;
  phone: string;
  language: CallLanguage;
  steps: string[];
  status: 'initiated' | 'failed';
  attemptId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface DatabaseState {
  adminAccount: {
    id: string;
    loginId: string;
    passwordHash: string;
    displayName: string;
  };
  users: UserRecord[];
  clients: ClientAccount[];
  topics: TopicConfig[];
  contacts: ContactRecord[];
  campaigns: Campaign[];
  calls: CallRecord[];
  transactions: WalletTransaction[];
  settings: PlatformSettings;
  errorLogs: ErrorLogRecord[];
}

/** Connected minutes rounded UP to the next whole minute (0 if not connected). */
export function computeBillableMinutes(connectedSeconds: number): number {
  if (!Number.isFinite(connectedSeconds) || connectedSeconds <= 0) return 0;
  return Math.ceil(connectedSeconds / 60);
}

export function getCampaignCounts(campaign: Campaign) {
  let called = 0;
  let answered = 0;
  let interested = 0;
  let noAnswer = 0;
  let notInterested = 0;
  let queued = 0;
  let calling = 0;

  for (const contact of campaign.contacts) {
    if (contact.callStatus === 'queued') {
      queued += 1;
    } else if (contact.callStatus === 'calling') {
      calling += 1;
    } else {
      called += 1;
      if (contact.callStatus === 'interested') {
        answered += 1;
        interested += 1;
      } else if (contact.callStatus === 'not_interested') {
        answered += 1;
        notInterested += 1;
      } else if (contact.callStatus === 'answered') {
        answered += 1;
      } else if (contact.callStatus === 'no_answer' || contact.callStatus === 'failed') {
        noAnswer += 1;
      }
    }
  }

  return {
    total: campaign.contacts.length,
    called,
    answered,
    interested,
    noAnswer,
    notInterested,
    queued,
    calling,
    progressPct:
      campaign.contacts.length === 0 ? 0 : Math.round((called / campaign.contacts.length) * 100),
  };
}

export function formatInr(amount: number, maximumFractionDigits = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits,
  }).format(safe);
}

export function normalizeIndianPhone(raw: string): string | null {
  const digits = String(raw || '').replace(/\D/g, '');
  let local = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    local = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    local = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(local)) {
    return local;
  }
  return null;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}
