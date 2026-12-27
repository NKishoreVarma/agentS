import crypto from 'node:crypto';
import type {
  CallLanguage,
  CallStatus,
  TopicConfig,
  TranscriptTurn,
} from '@/types/domain';

export interface OutboundCallRequest {
  callId: string;
  campaignId: string;
  providerCampaignId?: string | null;
  contactName: string;
  phone: string;
  language: CallLanguage;
  voiceId: string;
  topic: TopicConfig;
  metadata: Record<string, string>;
  seedLine?: string;
  availableDate?: string;
  contactIndex: number;
}

export interface OutboundCallResult {
  providerCallId: string;
  callStatus: CallStatus;
  durationSeconds: number;
  extractedFields: Record<string, string | number | boolean | null>;
  transcript: TranscriptTurn[];
  recordingUrl: string | null;
  /** When true (async webhook mode), wait for /api/webhooks/voice-result to finalize billing. */
  pendingWebhook?: boolean;
}

export interface VoiceProviderAdapter {
  readonly mode: 'simulated' | 'live';
  createCampaign?(params: {
    campaignId: string;
    name: string;
    topic: TopicConfig;
    metadata: Record<string, string>;
  }): Promise<string | null>;
  placeCall(input: OutboundCallRequest): Promise<OutboundCallResult>;
}

/**
 * Verifies an incoming webhook HMAC-SHA256 signature against the server-only secret.
 * Uses constant-time comparison to prevent timing side-channels.
 */
export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.VOICE_PROVIDER_WEBHOOK_SECRET;
  if (!secret) {
    // Reject unsigned webhooks in live mode; allow explicit dev simulation only when secret is unset in non-live mode.
    return process.env.VOICE_PROVIDER_MODE !== 'live';
  }
  if (!signatureHeader) return false;

  const cleaned = signatureHeader.trim().replace(/^sha256=/i, '');
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');

  const a = Buffer.from(cleaned, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Maps internal neutral voice IDs to upstream voice identifiers strictly on the server. */
function resolveUpstreamVoice(voiceId: string): string {
  const map: Record<string, string> = {
    voice_warm_female: 'ananya',
    voice_clear_female: 'kavya',
    voice_calm_male: 'arjun',
    voice_pro_male: 'vikram',
  };
  return map[voiceId] || 'ananya';
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function addDays(baseDate: string | undefined, offset: number): string {
  const d = baseDate ? new Date(`${baseDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + offset);
    return fallback.toISOString().slice(0, 10);
  }
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function buildDemoRecordingUrl(contactIdHash: number, status: CallStatus): string | null {
  if (status === 'no_answer' || status === 'failed') return null;
  const sampleRate = 8000;
  const durationSec = 4;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const freqs = [220 + (contactIdHash % 60), 277 + (contactIdHash % 40), 247 + (contactIdHash % 50)];
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const segment = Math.floor(t * 2.5) % freqs.length;
    const env = Math.min(1, Math.sin(((t % 0.4) / 0.4) * Math.PI));
    const cadence = Math.floor(t * 1.4) % 2 === 0 ? 1 : 0.35;
    const val = Math.sin(2 * Math.PI * freqs[segment] * t) * 0.14 * env * cadence;
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }

  return `data:audio/wav;base64,${buffer.toString('base64')}`;
}

function buildAquaTranscript(
  language: CallLanguage,
  name: string,
  seedLine: string,
  packingDate: string,
  salinity: string,
  quantity: number,
  status: CallStatus,
): TranscriptTurn[] {
  if (status === 'no_answer') return [];
  const isInterested = status === 'interested';

  if (language === 'te') {
    return isInterested
      ? [
          { speaker: 'agent', text: `నమస్కారం ${name} గారు. మేము ${seedLine} సీడ్ అందుబాటులో ఉందని తెలియజేయడానికి కాల్ చేస్తున్నాము. మీకు ఇప్పుడు అవసరమా?`, timeSec: 2 },
          { speaker: 'recipient', text: `అవును, నా చెరువు సిద్ధంగా ఉంది. ప్యాకింగ్ ఎప్పుడు ఉంటుంది?`, timeSec: 11 },
          { speaker: 'agent', text: `${packingDate} తేదీన ప్యాకింగ్ సిద్ధంగా ఉంటుంది. మీకు ఎంత సెలనిటీ మరియు ఎన్ని లక్షలు కావాలి?`, timeSec: 19 },
          { speaker: 'recipient', text: `${salinity} ppt సెలనిటీతో ${quantity} లక్షలు కావాలి. ఆర్డర్ కన్ఫర్మ్ చేయండి.`, timeSec: 31 },
          { speaker: 'agent', text: `ధన్యవాదాలు ${name} గారు. ${packingDate} న ${quantity} లక్షల ${seedLine} (${salinity} ppt) నమోదు చేశాము.`, timeSec: 44 },
        ]
      : [
          { speaker: 'agent', text: `నమస్కారం ${name} గారు. ${seedLine} సీడ్ స్టాక్ అందుబాటులో ఉంది. ఈ వారం ప్లాన్ చేస్తున్నారా?`, timeSec: 2 },
          { speaker: 'recipient', text: `ఈ సారి అవసరం లేదు, వచ్చే నెలలో మళ్ళీ సంప్రదిస్తాను.`, timeSec: 13 },
          { speaker: 'agent', text: `తప్పకుండా ${name} గారు. మీ సమయానికి ధన్యవాదాలు.`, timeSec: 21 },
        ];
  }

  if (language === 'hi') {
    return isInterested
      ? [
          { speaker: 'agent', text: `नमस्ते ${name} जी, ${seedLine} स्टॉक उपलब्ध है। क्या आप इस बैच के लिए रुचि रखते हैं?`, timeSec: 2 },
          { speaker: 'recipient', text: `हाँ, तालाब तैयार है। ${packingDate} को पैकिंग हो जाएगी क्या?`, timeSec: 12 },
          { speaker: 'agent', text: `जी हाँ। कृपया अपनी सेलिनीटी और मात्रा बताइए।`, timeSec: 20 },
          { speaker: 'recipient', text: `${salinity} ppt और ${quantity} लाख चाहिए।`, timeSec: 29 },
          { speaker: 'agent', text: `धन्यवाद ${name} जी, हमने आपका ऑर्डर नोट कर लिया है।`, timeSec: 40 },
        ]
      : [
          { speaker: 'agent', text: `नमस्ते ${name} जी, ${seedLine} उपलब्ध है। क्या आप लेना चाहेंगे?`, timeSec: 2 },
          { speaker: 'recipient', text: `अभी नहीं, अगले महीने देखूंगा।`, timeSec: 11 },
        ];
  }

  if (language === 'ta') {
    return isInterested
      ? [
          { speaker: 'agent', text: `வணக்கம் ${name} அவர்களே, ${seedLine} விதை தயாராக உள்ளது. இந்த வாரம் தேவையா?`, timeSec: 2 },
          { speaker: 'recipient', text: `ஆம், ${packingDate} அன்று ${salinity} ppt-ல் ${quantity} லட்சம் வேண்டும்.`, timeSec: 15 },
          { speaker: 'agent', text: `நன்றி ${name} அவர்களே. உங்கள் விவரங்களை பதிவு செய்துவிட்டோம்.`, timeSec: 28 },
        ]
      : [
          { speaker: 'agent', text: `வணக்கம் ${name} அவர்களே, ${seedLine} விதை கிடைக்கும். தேவையா?`, timeSec: 2 },
          { speaker: 'recipient', text: `இப்போது தேவையில்லை, அடுத்த மாதம் பார்க்கலாம்.`, timeSec: 13 },
        ];
  }

  if (language === 'or') {
    return isInterested
      ? [
          { speaker: 'agent', text: `ନମସ୍କାର ${name} ଜୀ, ${seedLine} ସିଡ୍ ଉପଲବ୍ଧ ଅଛି | ଆପଣଙ୍କୁ ଆବଶ୍ୟକ କି?`, timeSec: 2 },
          { speaker: 'recipient', text: `ହଁ, ${packingDate} ରେ ${salinity} ppt ସହିତ ${quantity} ଲକ୍ଷ ଦରକାର |`, timeSec: 16 },
        ]
      : [
          { speaker: 'agent', text: `ନମସ୍କାର ${name} ଜୀ, ${seedLine} ସିଡ୍ ବିଷୟରେ କଲ୍ କରୁଛୁ |`, timeSec: 2 },
          { speaker: 'recipient', text: `ବର୍ତ୍ତମାନ ଦରକାର ନାହିଁ |`, timeSec: 11 },
        ];
  }

  if (language === 'bn') {
    return isInterested
      ? [
          { speaker: 'agent', text: `নমস্কার ${name}, ${seedLine} সিড এখন পাওয়া যাচ্ছে। আপনার কি প্রয়োজন?`, timeSec: 2 },
          { speaker: 'recipient', text: `হ্যাঁ, ${packingDate} তারিখে ${salinity} ppt তে ${quantity} লাখ লাগবে।`, timeSec: 16 },
        ]
      : [
          { speaker: 'agent', text: `নমস্কার ${name}, ${seedLine} সিড স্টক নিয়ে ফোন করছি।`, timeSec: 2 },
          { speaker: 'recipient', text: `এখন লাগবে না, পরে জানাবো।`, timeSec: 12 },
        ];
  }

  return isInterested
    ? [
        { speaker: 'agent', text: `Hello ${name}, ${seedLine} stock is ready. Are you looking to book this cycle?`, timeSec: 2 },
        { speaker: 'recipient', text: `Yes, please reserve ${quantity} lakhs at ${salinity} ppt for ${packingDate}.`, timeSec: 15 },
        { speaker: 'agent', text: `Thank you ${name}. Your request is recorded.`, timeSec: 27 },
      ]
    : [
        { speaker: 'agent', text: `Hello ${name}, calling about ${seedLine} stock availability.`, timeSec: 2 },
        { speaker: 'recipient', text: `Not this cycle, thank you.`, timeSec: 11 },
      ];
}

function buildGenericTranscript(
  language: CallLanguage,
  name: string,
  topic: TopicConfig,
  status: CallStatus,
): TranscriptTurn[] {
  if (status === 'no_answer') return [];
  const interested = status === 'interested';
  if (language === 'te') {
    return interested
      ? [
          { speaker: 'agent', text: `నమస్కారం ${name} గారు. ${topic.nameTe} గురించి కాల్ చేస్తున్నాము.`, timeSec: 2 },
          { speaker: 'recipient', text: `అవును, నాకు ఆసక్తి ఉంది.`, timeSec: 11 },
        ]
      : [
          { speaker: 'agent', text: `నమస్కారం ${name} గారు. ${topic.nameTe} గురించి మాట్లాడుతున్నాము.`, timeSec: 2 },
          { speaker: 'recipient', text: `ప్రస్తుతం అవసరం లేదు.`, timeSec: 10 },
        ];
  }
  return interested
    ? [
        { speaker: 'agent', text: `Hello ${name}, calling regarding ${topic.nameEn}.`, timeSec: 2 },
        { speaker: 'recipient', text: `Yes, I am interested. Please share details.`, timeSec: 12 },
      ]
    : [
        { speaker: 'agent', text: `Hello ${name}, calling regarding ${topic.nameEn}.`, timeSec: 2 },
        { speaker: 'recipient', text: `Thanks, not looking for this right now.`, timeSec: 11 },
      ];
}

class SimulatedVoiceProvider implements VoiceProviderAdapter {
  readonly mode = 'simulated' as const;

  async createCampaign(params: { campaignId: string }): Promise<string> {
    return `sim_camp_${params.campaignId}`;
  }

  async placeCall(input: OutboundCallRequest): Promise<OutboundCallResult> {
    const seed = hashSeed(`${input.phone}-${input.topic.id}-${input.contactIndex}`);
    const bucket = seed % 10;
    const callStatus: CallStatus =
      bucket <= 4 ? 'interested' : bucket <= 7 ? 'not_interested' : 'no_answer';

    const durationSeconds =
      callStatus === 'no_answer'
        ? 0
        : callStatus === 'interested'
          ? 65 + (seed % 75)
          : 28 + (seed % 34);

    const extractedFields: Record<string, string | number | boolean | null> = {};
    const seedLine = input.seedLine || input.metadata.seedLine || 'SPF Vannamei PL-12';
    const baseDate = input.availableDate || input.metadata.availableDate;
    const packingDate = addDays(baseDate, seed % 4);
    const salinities = ['12', '15', '18', '20', '22', '25'];
    const salinity = `${salinities[seed % salinities.length]} ppt`;
    const quantity = (seed % 8) + 2;
    const isAqua = input.topic.fields.some((f) => f.key === 'salinity');

    for (const field of input.topic.fields) {
      if (callStatus === 'no_answer') {
        extractedFields[field.key] = null;
        continue;
      }
      if (field.key === 'interested' || field.key === 'confirmed' || field.key === 'promisedToPay') {
        extractedFields[field.key] = callStatus === 'interested';
      } else if (callStatus !== 'interested') {
        extractedFields[field.key] = field.type === 'boolean' ? false : null;
      } else if (field.key === 'packingDate') {
        extractedFields[field.key] = packingDate;
      } else if (field.key === 'salinity') {
        extractedFields[field.key] = salinity;
      } else if (field.key === 'quantity') {
        extractedFields[field.key] = quantity;
      } else if (field.type === 'date') {
        extractedFields[field.key] = addDays(baseDate, (seed % 5) + 1);
      } else if (field.type === 'number') {
        extractedFields[field.key] = ((seed % 6) + 1) * 10000;
      } else if (field.type === 'boolean') {
        extractedFields[field.key] = true;
      } else {
        extractedFields[field.key] = 'Confirmed';
      }
    }

    const transcript = isAqua
      ? buildAquaTranscript(
          input.language,
          input.contactName,
          seedLine,
          packingDate,
          salinities[seed % salinities.length],
          quantity,
          callStatus,
        )
      : buildGenericTranscript(input.language, input.contactName, input.topic, callStatus);

    return {
      providerCallId: `sim_${input.callId}`,
      callStatus,
      durationSeconds,
      extractedFields,
      transcript,
      recordingUrl: buildDemoRecordingUrl(seed, callStatus),
    };
  }
}

class LiveVoiceProvider implements VoiceProviderAdapter {
  readonly mode = 'live' as const;

  private getConfig() {
    const apiKey = process.env.VOICE_PROVIDER_API_KEY;
    const baseUrl = process.env.VOICE_PROVIDER_BASE_URL;
    const orgId = process.env.VOICE_PROVIDER_ORG_ID;
    const workspaceId = process.env.VOICE_PROVIDER_WORKSPACE_ID;
    const appId = process.env.VOICE_PROVIDER_APP_ID;
    const appVersion = Number(process.env.VOICE_PROVIDER_APP_VERSION || 1);
    const deploymentId = process.env.VOICE_PROVIDER_DEPLOYMENT_ID;
    const connectionId = process.env.VOICE_PROVIDER_CONNECTION_ID;
    const fromNumber = process.env.VOICE_PROVIDER_FROM_NUMBER;

    if (!apiKey) {
      throw new Error('Server voice engine API key is not configured.');
    }

    const webhookBase = process.env.APP_BASE_URL?.replace(/\/$/, '');
    const webhookUrl =
      webhookBase && webhookBase.startsWith('https://')
        ? `${webhookBase}/api/webhooks/voice-result`
        : undefined;

    return {
      apiKey,
      baseUrl: baseUrl ? baseUrl.replace(/\/$/, '') : '',
      orgId,
      workspaceId,
      appId,
      appVersion,
      deploymentId,
      connectionId,
      fromNumber,
      webhookUrl,
    };
  }

  async createCampaign(params: {
    campaignId: string;
    name: string;
    topic: TopicConfig;
    metadata: Record<string, string>;
  }): Promise<string | null> {
    const cfg = this.getConfig();
    if (!cfg.baseUrl || (cfg.orgId && cfg.workspaceId)) {
      // Instant outbound dispatches per call; no separate campaign endpoint required.
      return params.campaignId;
    }
    const res = await fetch(`${cfg.baseUrl}/campaigns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        externalId: params.campaignId,
        name: params.name,
        from: cfg.fromNumber,
        voice: resolveUpstreamVoice(params.topic.voiceId),
        script: params.topic.script,
        metadata: params.metadata,
        captureFields: params.topic.fields.map((f) => f.key),
        webhookUrl: cfg.webhookUrl,
      }),
    });
    if (!res.ok) {
      throw new Error(`Upstream campaign creation failed (${res.status})`);
    }
    const data = await res.json();
    return String(data.id || data.campaignId || params.campaignId);
  }

  async placeCall(input: OutboundCallRequest): Promise<OutboundCallResult> {
    const cfg = this.getConfig();

    // Instant Outbound API format (uses org/workspace/app/connection IDs from server env)
    if (cfg.baseUrl && cfg.orgId && cfg.workspaceId && cfg.appId && cfg.connectionId && cfg.fromNumber) {
      const endpoint = `${cfg.baseUrl}/api/outbounds/v1/orgs/${encodeURIComponent(cfg.orgId)}/workspaces/${encodeURIComponent(cfg.workspaceId)}/outbounds`;

      // Only send agent_variables explicitly allowed by VOICE_PROVIDER_AGENT_VARS
      // (strict agent schemas reject undeclared variable keys with HTTP 422).
      const allowedVarsRaw = (process.env.VOICE_PROVIDER_AGENT_VARS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const candidateVars: Record<string, string> = {
        name: input.contactName,
        farmer_name: input.contactName,
        language: input.language,
        seed_line: input.seedLine || input.metadata.seedLine || '',
        available_date: input.availableDate || input.metadata.availableDate || '',
        call_summary: `${input.contactName} — ${input.seedLine || input.metadata.seedLine || ''} (${input.availableDate || input.metadata.availableDate || ''})`,
        ...input.metadata,
      };
      const agentVariables: Record<string, string> = {};
      for (const k of allowedVarsRaw) {
        if (candidateVars[k] !== undefined) agentVariables[k] = String(candidateVars[k]);
      }

      const body: Record<string, unknown> = {
        app_config: {
          app_id: cfg.appId,
          app_version: cfg.appVersion,
          app_type: 'agent',
          connection_config: {
            connection_id: cfg.connectionId,
            agent_phone_number: cfg.fromNumber,
          },
          ...(Object.keys(agentVariables).length > 0 ? { agent_variables: agentVariables } : {}),
        },
        user_config: {
          user_phone_number: `+91${input.phone}`,
        },
      };

      if (cfg.webhookUrl) {
        body.webhook_config = {
          url: cfg.webhookUrl,
        };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': cfg.apiKey,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        let detail = '';
        try {
          const text = (await response.text()).slice(0, 600).replace(/\s+/g, ' ').trim();
          if (text) detail = ` — ${text}`;
        } catch {
          // ignore body read error
        }
        throw new Error(`Outbound voice dispatch failed (${response.status})${detail}`);
      }

      const data = await response.json();
      return {
        providerCallId: String(data.attempt_id || data.id || data.outbound_id || data.call_id || input.callId),
        callStatus: 'calling',
        durationSeconds: 0,
        extractedFields: {},
        transcript: [],
        recordingUrl: null,
        pendingWebhook: true,
      };
    }

    if (!cfg.baseUrl) {
      throw new Error('Server voice engine identifiers are incomplete in environment config.');
    }

    const response = await fetch(`${cfg.baseUrl}/calls`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        externalCallId: input.callId,
        campaignId: input.providerCampaignId || input.campaignId,
        to: `+91${input.phone}`,
        from: cfg.fromNumber,
        language: input.language,
        voice: resolveUpstreamVoice(input.voiceId),
        script: input.topic.script,
        variables: {
          name: input.contactName,
          seedLine: input.seedLine || input.metadata.seedLine || '',
          availableDate: input.availableDate || input.metadata.availableDate || '',
          ...input.metadata,
        },
        captureFields: input.topic.fields.map((f) => f.key),
        webhookUrl: cfg.webhookUrl,
      }),
    });

    if (!response.ok) {
      throw new Error(`Outbound voice dispatch failed (${response.status})`);
    }

    const data = await response.json();
    const isAsync = data.status === 'queued' || data.status === 'initiated' || Boolean(data.async);
    return {
      providerCallId: String(data.id || data.callId || input.callId),
      callStatus: isAsync ? 'calling' : (data.callStatus ?? 'answered'),
      durationSeconds: Number(data.durationSeconds ?? data.connectedSeconds ?? 0),
      extractedFields: data.extractedFields ?? {},
      transcript: Array.isArray(data.transcript) ? data.transcript : [],
      recordingUrl: data.recordingUrl ?? null,
      pendingWebhook: isAsync,
    };
  }
}

export function getVoiceProvider(): VoiceProviderAdapter {
  const mode = process.env.VOICE_PROVIDER_MODE === 'live' ? 'live' : 'simulated';
  return mode === 'live' ? new LiveVoiceProvider() : new SimulatedVoiceProvider();
}
