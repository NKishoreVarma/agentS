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
  companyName?: string;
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
    const clean = (v: string | undefined) =>
      (v || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();

    const apiKey = clean(process.env.VOICE_PROVIDER_API_KEY);
    const baseUrl = clean(process.env.VOICE_PROVIDER_BASE_URL).replace(/\/$/, '');
    const orgId = clean(process.env.VOICE_PROVIDER_ORG_ID);
    const workspaceId = clean(process.env.VOICE_PROVIDER_WORKSPACE_ID);
    const appId = clean(process.env.VOICE_PROVIDER_APP_ID);
    const appVersion = Number(clean(process.env.VOICE_PROVIDER_APP_VERSION) || 1);
    const deploymentId = clean(process.env.VOICE_PROVIDER_DEPLOYMENT_ID);
    const connectionId = clean(process.env.VOICE_PROVIDER_CONNECTION_ID);
    const fromNumber = clean(process.env.VOICE_PROVIDER_FROM_NUMBER);

    if (!apiKey) {
      throw new Error('Server voice engine API key is not configured (missing VOICE_PROVIDER_API_KEY).');
    }

    const webhookBase = clean(process.env.APP_BASE_URL).replace(/\/$/, '');
    const webhookUrl =
      webhookBase && webhookBase.startsWith('https://')
        ? `${webhookBase}/api/webhooks/voice-result`
        : undefined;

    return {
      apiKey,
      baseUrl,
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

    const clean = (v: string | null | undefined) =>
      (v || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();

    const effectiveAppId = clean(input.topic.providerAppId) || cfg.appId;
    const effectiveAppVersion =
      typeof input.topic.providerAppVersion === 'number' && input.topic.providerAppVersion > 0
        ? Math.round(input.topic.providerAppVersion)
        : cfg.appVersion;
    const effectiveFromNumber = clean(input.topic.providerFromNumber) || cfg.fromNumber;

    // Instant Outbound API format (uses per-topic overrides, falling back to server env defaults)
    if (cfg.baseUrl && cfg.orgId && cfg.workspaceId && effectiveAppId && cfg.connectionId && effectiveFromNumber) {
      const endpoint = `${cfg.baseUrl}/api/outbounds/v1/orgs/${encodeURIComponent(cfg.orgId)}/workspaces/${encodeURIComponent(cfg.workspaceId)}/outbounds`;

      // Only send agent_variables explicitly allowed by topic.providerAgentVars or VOICE_PROVIDER_AGENT_VARS
      // (strict agent schemas reject undeclared variable keys with HTTP 422).
      const allowedVarsSource =
        clean(input.topic.providerAgentVars) || clean(process.env.VOICE_PROVIDER_AGENT_VARS);
      const allowedVarsRaw = allowedVarsSource
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const languageNameMap: Record<CallLanguage, string> = {
        te: 'Telugu',
        en: 'English',
        hi: 'Hindi',
        ta: 'Tamil',
        or: 'Odia',
        bn: 'Bengali',
      };
      const languageName = languageNameMap[input.language] || 'English';

      // Substitute {{name}} and any campaign metadata placeholders inside the topic script
      let renderedScript = input.topic.script || '';
      renderedScript = renderedScript.replace(/\{\{\s*name\s*\}\}/gi, input.contactName);
      for (const [mk, mv] of Object.entries(input.metadata || {})) {
        renderedScript = renderedScript.replace(new RegExp(`\\{\\{\\s*${mk}\\s*\\}\\}`, 'gi'), mv);
      }

      const contextParts = [
        input.seedLine || input.metadata.seedLine ? `Item: ${input.seedLine || input.metadata.seedLine}` : '',
        input.availableDate || input.metadata.availableDate ? `Date: ${input.availableDate || input.metadata.availableDate}` : '',
        ...Object.entries(input.metadata || {})
          .filter(([k, v]) => Boolean(v) && k !== 'seedLine' && k !== 'availableDate')
          .map(([k, v]) => `${k}: ${v}`),
      ].filter(Boolean);
      const callContext = contextParts.join(' | ');

      const candidateVars: Record<string, string> = {
        // Core universal identity & instructions
        name: input.contactName,
        contact_name: input.contactName,
        customer_name: input.contactName,
        farmer_name: input.contactName,
        patient_name: input.contactName,
        borrower_name: input.contactName,
        company_name: input.companyName || input.metadata.companyName || '',
        agent_name: input.metadata.agentName || input.metadata.agent_name || 'Ananya',
        topic_name: input.topic.nameEn || '',
        language: input.language,
        language_name: languageName,
        script_instructions: renderedScript,
        call_context: callContext,
        // Aquaculture
        seed_line: input.seedLine || input.metadata.seedLine || input.metadata.seed_line || '',
        available_date: input.availableDate || input.metadata.availableDate || input.metadata.available_date || '',
        packing_date: input.metadata.packingDate || input.metadata.packing_date || '',
        salinity: input.metadata.salinity || '',
        quantity: input.metadata.quantity || '',
        // Loans & Collections
        loan_amount: input.metadata.loanAmount || input.metadata.loan_amount || '',
        emi_amount: input.metadata.emiAmount || input.metadata.emi_amount || '',
        outstanding_amount: input.metadata.outstandingAmount || input.metadata.outstanding_amount || '',
        due_date: input.metadata.dueDate || input.metadata.due_date || '',
        promised_pay_date: input.metadata.promisedPayDate || input.metadata.promised_pay_date || '',
        reference_number: input.metadata.referenceNumber || input.metadata.reference_number || '',
        // Healthcare / Appointments
        appointment_date: input.metadata.appointmentDate || input.metadata.appointment_date || '',
        appointment_time: input.metadata.appointmentTime || input.metadata.appointment_time || '',
        doctor_name: input.metadata.doctorName || input.metadata.doctor_name || '',
        department: input.metadata.department || '',
        branch_location: input.metadata.branchLocation || input.metadata.branch_location || '',
        // Sales / Real estate / Products & Inventory
        product_name: input.metadata.productName || input.metadata.product_name || '',
        products_available: input.metadata.productsAvailable || input.metadata.products_available || '',
        product_list: input.metadata.productList || input.metadata.product_list || '',
        quantity_list: input.metadata.quantityList || input.metadata.quantity_list || '',
        stock_status: input.metadata.stockStatus || input.metadata.stock_status || '',
        unit_price: input.metadata.unitPrice || input.metadata.unit_price || '',
        order_amount: input.metadata.orderAmount || input.metadata.order_amount || '',
        total_amount: input.metadata.totalAmount || input.metadata.total_amount || '',
        delivery_date: input.metadata.deliveryDate || input.metadata.delivery_date || '',
        budget: input.metadata.budget || '',
        preferred_location: input.metadata.preferredLocation || input.metadata.preferred_location || '',
        interest_rate: input.metadata.interestRate || input.metadata.interest_rate || '',
        tenure_months: input.metadata.tenureMonths || input.metadata.tenure_months || '',
        penalty_amount: input.metadata.penaltyAmount || input.metadata.penalty_amount || '',
        account_number: input.metadata.accountNumber || input.metadata.account_number || '',
        call_summary: `${input.companyName ? `${input.companyName} — ` : ''}${input.topic.nameEn || 'Outreach'} for ${input.contactName}${callContext ? ` (${callContext})` : ''}. Instructions: ${renderedScript}`,
        ...input.metadata,
      };
      const agentVariables: Record<string, string> = {};
      for (const k of allowedVarsRaw) {
        if (candidateVars[k] !== undefined) agentVariables[k] = String(candidateVars[k]);
      }

      const body: Record<string, unknown> = {
        app_config: {
          app_id: effectiveAppId,
          app_version: effectiveAppVersion,
          app_type: 'agent',
          connection_config: {
            connection_id: cfg.connectionId,
            agent_phone_number: effectiveFromNumber,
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

    if (!cfg.baseUrl || !cfg.orgId || !cfg.workspaceId || !effectiveAppId || !cfg.connectionId || !effectiveFromNumber) {
      const missing: string[] = [];
      if (!cfg.baseUrl) missing.push('VOICE_PROVIDER_BASE_URL');
      if (!cfg.orgId) missing.push('VOICE_PROVIDER_ORG_ID');
      if (!cfg.workspaceId) missing.push('VOICE_PROVIDER_WORKSPACE_ID');
      if (!effectiveAppId) missing.push('VOICE_PROVIDER_APP_ID');
      if (!cfg.connectionId) missing.push('VOICE_PROVIDER_CONNECTION_ID');
      if (!effectiveFromNumber) missing.push('VOICE_PROVIDER_FROM_NUMBER');
      throw new Error(
        `Server voice engine identifiers are incomplete (missing: ${missing.join(', ')}).`,
      );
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

export interface UpstreamAnalyticsAttempt {
  attemptId: string;
  interactionId: string | null;
  phoneLast10: string;
  connectivityStatus: string;
  failureReason: string | null;
  durationSeconds: number;
  attemptedAtMs: number;
  agentVariables: Record<string, unknown>;
  transcript: TranscriptTurn[];
}

function getAnalyticsConfig(appIdOverride?: string | null) {
  const clean = (v: string | null | undefined) =>
    (v || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();

  const apiKey = clean(process.env.VOICE_PROVIDER_API_KEY);
  const baseUrl = clean(process.env.VOICE_PROVIDER_BASE_URL).replace(/\/$/, '');
  const orgId = clean(process.env.VOICE_PROVIDER_ORG_ID);
  const workspaceId = clean(process.env.VOICE_PROVIDER_WORKSPACE_ID);
  const appId = clean(appIdOverride) || clean(process.env.VOICE_PROVIDER_APP_ID);
  if (!apiKey || !baseUrl || !orgId || !workspaceId || !appId) {
    return null;
  }
  return {
    apiKey,
    baseUrl,
    orgId,
    workspaceId,
    appId,
    analyticsBase: `${baseUrl}/api/analytics/v1/${encodeURIComponent(orgId)}/${encodeURIComponent(workspaceId)}/${encodeURIComponent(appId)}`,
  };
}

export function isVoiceAnalyticsConfigured(): boolean {
  return process.env.VOICE_PROVIDER_MODE === 'live' && getAnalyticsConfig() !== null;
}

/** Parses upstream timestamps (often UTC without trailing "Z") safely as UTC ms. */
export function parseUpstreamUtcMs(raw: unknown): number {
  if (typeof raw !== 'string' || !raw.trim()) return 0;
  const trimmed = raw.trim();
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = Date.parse(hasTz ? trimmed : `${trimmed}Z`);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizeUpstreamTranscript(raw: unknown): TranscriptTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: TranscriptTurn[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const text = String(obj.text ?? obj.content ?? obj.message ?? '').trim();
    if (!text) continue;
    const role = String(obj.role ?? obj.speaker ?? '').toLowerCase();
    const speaker: TranscriptTurn['speaker'] =
      role === 'agent' || role === 'assistant' || role === 'bot' ? 'agent' : 'recipient';
    const timeSec = Number(obj.timeSec ?? obj.time_sec ?? obj.timestamp_sec ?? i * 5);
    out.push({
      speaker,
      text,
      timeSec: Number.isFinite(timeSec) && timeSec >= 0 ? Math.round(timeSec) : i * 5,
    });
  }
  return out;
}

export function mapUpstreamExtractedFields(
  rawVars: unknown,
): Record<string, string | number | boolean | null> {
  if (!rawVars || typeof rawVars !== 'object') return {};
  const v = rawVars as Record<string, unknown>;
  const str = (key: string): string => {
    const val = v[key];
    return val === null || val === undefined ? '' : String(val).trim();
  };

  const out: Record<string, string | number | boolean | null> = {};
  const recordStatus = str('record_status') || str('status') || str('interest_status');
  if (recordStatus) {
    const low = recordStatus.toLowerCase();
    if (low.includes('not') && low.includes('interest')) {
      out.interested = false;
    } else if (
      low.includes('interest') ||
      low === 'yes' ||
      low === 'confirmed' ||
      low.includes('promise') ||
      low.includes('booked') ||
      low.includes('paid')
    ) {
      out.interested = true;
    } else if (low === 'no' || low === 'declined' || low === 'rejected' || low.includes('refus')) {
      out.interested = false;
    }
    out.recordStatus = recordStatus;
  } else if (typeof v.interested === 'boolean') {
    out.interested = v.interested;
  }

  // Known cross-sector field aliases (snake_case -> camelCase)
  const keyMap: Array<{ from: string[]; to: string; numeric?: boolean }> = [
    // Aquaculture
    { from: ['packing_date', 'packingDate'], to: 'packingDate' },
    { from: ['salinity'], to: 'salinity' },
    { from: ['quantity'], to: 'quantity', numeric: true },
    { from: ['seed_line', 'seedLine'], to: 'seedLine' },
    // Loans & Collections
    { from: ['loan_amount', 'loanAmount'], to: 'loanAmount', numeric: true },
    { from: ['emi_amount', 'emiAmount'], to: 'emiAmount', numeric: true },
    { from: ['outstanding_amount', 'outstandingAmount'], to: 'outstandingAmount', numeric: true },
    { from: ['penalty_amount', 'penaltyAmount'], to: 'penaltyAmount', numeric: true },
    { from: ['interest_rate', 'interestRate'], to: 'interestRate' },
    { from: ['tenure_months', 'tenureMonths'], to: 'tenureMonths', numeric: true },
    { from: ['dpd_days', 'dpdDays', 'overdue_days'], to: 'overdueDays', numeric: true },
    { from: ['account_number', 'accountNumber', 'loan_id', 'loanId'], to: 'accountNumber' },
    { from: ['due_date', 'dueDate'], to: 'dueDate' },
    { from: ['promised_pay_date', 'promisedPayDate', 'promised_to_pay_date', 'payment_date'], to: 'promisedPayDate' },
    { from: ['promised_pay_time', 'promisedPayTime'], to: 'promisedPayTime' },
    { from: ['paid_amount', 'paidAmount'], to: 'paidAmount', numeric: true },
    { from: ['payment_method', 'paymentMethod'], to: 'paymentMethod' },
    { from: ['payment_status', 'paymentStatus'], to: 'paymentStatus' },
    { from: ['payment_reason', 'non_payment_reason'], to: 'paymentReason' },
    { from: ['reference_number', 'referenceNumber'], to: 'referenceNumber' },
    // Healthcare / Appointments
    { from: ['appointment_date', 'appointmentDate'], to: 'appointmentDate' },
    { from: ['appointment_time', 'appointmentTime', 'time_slot', 'slot'], to: 'appointmentTime' },
    { from: ['doctor_name', 'doctorName'], to: 'doctorName' },
    { from: ['department'], to: 'department' },
    { from: ['visit_reason', 'visitReason'], to: 'visitReason' },
    { from: ['branch_location', 'branchLocation'], to: 'branchLocation' },
    // Products, Inventory, Orders & Real Estate
    { from: ['product_name', 'productName'], to: 'productName' },
    { from: ['products_available', 'productsAvailable'], to: 'productsAvailable' },
    { from: ['product_list', 'productList', 'order_items'], to: 'productList' },
    { from: ['quantity_list', 'quantityList'], to: 'quantityList' },
    { from: ['stock_status', 'stockStatus'], to: 'stockStatus' },
    { from: ['unit_price', 'unitPrice'], to: 'unitPrice', numeric: true },
    { from: ['order_amount', 'orderAmount'], to: 'orderAmount', numeric: true },
    { from: ['total_amount', 'totalAmount'], to: 'totalAmount', numeric: true },
    { from: ['delivery_date', 'deliveryDate'], to: 'deliveryDate' },
    { from: ['budget'], to: 'budget' },
    { from: ['property_type', 'propertyType'], to: 'propertyType' },
    { from: ['site_visit_date', 'siteVisitDate'], to: 'siteVisitDate' },
    { from: ['preferred_location', 'preferredLocation'], to: 'preferredLocation' },
    { from: ['follow_up_date', 'followUpDate', 'callback_date', 'callbackDate'], to: 'followUpDate' },
    { from: ['follow_up_time', 'followUpTime', 'callback_time', 'callbackTime'], to: 'followUpTime' },
    { from: ['village'], to: 'village' },
    { from: ['city'], to: 'city' },
    { from: ['call_summary', 'callSummary'], to: 'callSummary' },
    { from: ['remarks', 'notes'], to: 'remarks' },
  ];

  const consumed = new Set<string>([
    'user_name',
    'farmer_name',
    'contact_name',
    'customer_name',
    'record_status',
    'status',
    'interest_status',
    'script_instructions',
    'call_context',
    'language_name',
    'company_name',
    'topic_name',
    'agent_name',
  ]);

  for (const mapping of keyMap) {
    for (const k of mapping.from) consumed.add(k);
    for (const k of mapping.from) {
      const val = str(k);
      if (!val) continue;
      if (mapping.numeric) {
        const cleanedNum = Number(val.replace(/,/g, ''));
        out[mapping.to] = Number.isFinite(cleanedNum) && val !== '' ? cleanedNum : val;
      } else {
        out[mapping.to] = val;
      }
      break;
    }
  }

  // Preserve any other custom topic fields sent back in non-empty form
  for (const [key, val] of Object.entries(v)) {
    if (val === null || val === undefined || val === '') continue;
    if (consumed.has(key) || key in out) continue;
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      out[key] = val;
    }
  }

  return out;
}

/**
 * Maps upstream connectivity_status + record_status into internal CallStatus.
 * Returns null if the call appears to still be in progress.
 */
export function mapUpstreamCallStatus(
  connectivityStatusRaw: unknown,
  agentVariables?: unknown,
  durationSeconds?: number,
): CallStatus | null {
  const conn = String(connectivityStatusRaw ?? '').toLowerCase().trim();
  if (!conn || conn === 'initiated' || conn === 'ringing' || conn === 'in_progress' || conn === 'pending' || conn === 'queued') {
    return null;
  }

  if (conn === 'failed' || conn === 'error' || conn === 'invalid_number') {
    return 'failed';
  }
  if (
    conn === 'no_answer' ||
    conn === 'busy' ||
    conn === 'unanswered' ||
    conn === 'not_connected' ||
    conn === 'voicemail' ||
    conn === 'declined' ||
    conn === 'rejected' ||
    conn === 'unreachable' ||
    conn === 'cancelled' ||
    conn === 'canceled'
  ) {
    return 'no_answer';
  }

  const vars =
    agentVariables && typeof agentVariables === 'object'
      ? (agentVariables as Record<string, unknown>)
      : {};
  const recordStatus = String(vars.record_status ?? vars.interest_status ?? '').toLowerCase().trim();

  if (conn === 'interested') return 'interested';
  if (conn === 'not_interested') return 'not_interested';

  if (recordStatus.includes('not') && recordStatus.includes('interest')) return 'not_interested';
  if (recordStatus.includes('interest') || recordStatus === 'yes' || recordStatus === 'confirmed') {
    return 'interested';
  }
  if (recordStatus === 'no' || recordStatus === 'declined' || recordStatus === 'rejected') {
    return 'not_interested';
  }
  if (vars.interested === true) return 'interested';
  if (vars.interested === false) return 'not_interested';

  if (conn === 'connected' || conn === 'completed' || conn === 'answered' || (durationSeconds ?? 0) > 0) {
    return 'answered';
  }
  return 'no_answer';
}

/**
 * Fetches recent outbound call attempts + transcripts from the server-side analytics API.
 * Strictly server-only — uses env credentials and never exposes upstream domains/keys.
 */
export async function fetchRecentUpstreamCalls(
  fromIso: string,
  toIso: string,
  appIdOverride?: string | null,
): Promise<UpstreamAnalyticsAttempt[]> {
  const cfg = getAnalyticsConfig(appIdOverride);
  if (!cfg) return [];

  const qs = new URLSearchParams({
    start_datetime: fromIso,
    end_datetime: toIso,
    limit: '100',
    offset: '0',
  });
  const intQs = new URLSearchParams({
    start_datetime: fromIso,
    end_datetime: toIso,
    limit: '100',
    offset: '0',
    include_transcript: 'true',
  });

  const headers = {
    'X-API-Key': cfg.apiKey,
    Accept: 'application/json',
  };

  const [attRes, intRes] = await Promise.all([
    fetch(`${cfg.analyticsBase}/attempts?${qs.toString()}`, { headers, cache: 'no-store' }),
    fetch(`${cfg.analyticsBase}/interactions?${intQs.toString()}`, { headers, cache: 'no-store' }),
  ]);

  if (!attRes.ok) {
    throw new Error(`Analytics attempts fetch failed (${attRes.status})`);
  }

  const attJson = (await attRes.json()) as { items?: Array<Record<string, unknown>> };
  const attItems = Array.isArray(attJson.items) ? attJson.items : [];

  const transcriptByInteraction = new Map<string, TranscriptTurn[]>();
  const transcriptByJob = new Map<string, TranscriptTurn[]>();
  if (intRes.ok) {
    const intJson = (await intRes.json()) as { items?: Array<Record<string, unknown>> };
    const intItems = Array.isArray(intJson.items) ? intJson.items : [];
    for (const item of intItems) {
      const turns = normalizeUpstreamTranscript(
        Array.isArray(item.original_transcript) && item.original_transcript.length > 0
          ? item.original_transcript
          : item.translate_transcript,
      );
      if (turns.length === 0) continue;
      const intId = typeof item.interaction_id === 'string' ? item.interaction_id : '';
      const jobId = typeof item.job_id === 'string' ? item.job_id : '';
      if (intId) transcriptByInteraction.set(intId, turns);
      if (jobId && jobId !== 'NO_JOB_ID') transcriptByJob.set(jobId, turns);
    }
  }

  const out: UpstreamAnalyticsAttempt[] = [];
  for (const item of attItems) {
    const attemptId = String(item.attempt_id ?? item.job_id ?? '').trim();
    const interactionId =
      typeof item.interaction_id === 'string' && item.interaction_id.trim()
        ? item.interaction_id.trim()
        : null;
    const rawContact = String(item.user_contact ?? item.user_contact_masked ?? '');
    const phoneDigits = rawContact.replace(/\D/g, '');
    const phoneLast10 = phoneDigits.slice(-10);
    const durationRaw = Number(item.duration_in_seconds ?? 0);
    const durationSeconds = Number.isFinite(durationRaw) && durationRaw > 0 ? Math.round(durationRaw) : 0;
    const attemptedAtMs =
      parseUpstreamUtcMs(item.attempted_at) || parseUpstreamUtcMs(item.start_datetime);
    const failureReasonRaw = String(item.failure_reason ?? '').trim();
    const failureReason =
      failureReasonRaw && failureReasonRaw !== 'NO_FAILURE_REASON' ? failureReasonRaw : null;

    const transcript =
      (interactionId && transcriptByInteraction.get(interactionId)) ||
      (attemptId && attemptId !== 'NO_JOB_ID' ? transcriptByJob.get(attemptId) : undefined) ||
      [];

    out.push({
      attemptId: attemptId && attemptId !== 'NO_JOB_ID' ? attemptId : interactionId || '',
      interactionId,
      phoneLast10,
      connectivityStatus: String(item.connectivity_status ?? ''),
      failureReason,
      durationSeconds,
      attemptedAtMs,
      agentVariables:
        item.agent_variables && typeof item.agent_variables === 'object'
          ? (item.agent_variables as Record<string, unknown>)
          : {},
      transcript,
    });
  }

  return out;
}

/**
 * Downloads the raw WAV audio recording for an interaction from the server-only
 * analytics API. Returns null if not available yet or upstream returns 404.
 */
export async function fetchCallRecordingAudio(
  interactionId: string,
  appIdOverride?: string | null,
): Promise<{ data: ArrayBuffer; contentType: string } | null> {
  const cfg = getAnalyticsConfig(appIdOverride);
  if (!cfg || !interactionId.trim()) return null;

  const url = `${cfg.analyticsBase}/recordings/${encodeURIComponent(interactionId.trim())}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'X-API-Key': cfg.apiKey },
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) {
        if (res.status >= 500 && attempt === 0) continue;
        return null;
      }
      const contentType = res.headers.get('content-type') || 'audio/wav';
      const data = await res.arrayBuffer();
      if (data.byteLength === 0) return null;
      return { data, contentType };
    } catch {
      if (attempt === 1) return null;
    }
  }
  return null;
}
