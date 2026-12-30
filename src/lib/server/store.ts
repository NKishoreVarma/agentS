import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  computeBillableMinutes,
  type CallLanguage,
  type CallRecord,
  type Campaign,
  type ClientAccount,
  type ContactRecord,
  type DatabaseState,
  type ErrorLogRecord,
  type PlatformSettings,
  type SafeClientAccount,
  type TopicConfig,
  type TopicFieldDefinition,
  type UserRecord,
  type WalletTransaction,
} from '@/types/domain';
import { COLLECTIONS, getFirestoreAdmin } from '@/lib/firebase/admin';
import { hashPassword } from './auth';

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'scale-agent-db.json');

let memoryState: DatabaseState | null = null;
let firestoreHydrated = false;
let hydratingPromise: Promise<void> | null = null;

/**
 * Loads all collections from Cloud Firestore once per server instance cold-start
 * when Firebase Admin credentials are configured. Ensures Vercel serverless deploys
 * share durable live state across instances without relying on local disk.
 */
export async function ensureFirestoreHydrated(options?: {
  force?: boolean;
}): Promise<DatabaseState> {
  const fsDb = getFirestoreAdmin();
  const state = loadState();
  if (!fsDb) return state;
  if (firestoreHydrated && !options?.force) return state;

  if (!hydratingPromise) {
    hydratingPromise = (async () => {
      try {
        const [
          usersSnap,
          clientsSnap,
          topicsSnap,
          contactsSnap,
          campaignsSnap,
          callsSnap,
          ledgerSnap,
          settingsSnap,
          errorsSnap,
        ] = await Promise.all([
          fsDb.collection(COLLECTIONS.users).get(),
          fsDb.collection(COLLECTIONS.clients).get(),
          fsDb.collection(COLLECTIONS.topics).get(),
          fsDb.collection(COLLECTIONS.contacts).get(),
          fsDb.collection(COLLECTIONS.campaigns).get(),
          fsDb.collection(COLLECTIONS.calls).get(),
          fsDb.collection(COLLECTIONS.walletLedger).get(),
          fsDb.collection(COLLECTIONS.settings).doc('global').get(),
          fsDb.collection(COLLECTIONS.errorLogs).get(),
        ]);

        if (usersSnap.empty) {
          // Bootstrap only the admin user (never pushes mock clients when SEED_DEMO_DATA=false)
          for (const u of state.users) {
            await fsDb.collection(COLLECTIONS.users).doc(u.id).set(u, { merge: true });
          }
          await fsDb.collection(COLLECTIONS.settings).doc('global').set(state.settings, { merge: true });
          if (process.env.SEED_DEMO_DATA !== 'false') {
            for (const c of state.clients) await fsDb.collection(COLLECTIONS.clients).doc(c.id).set(c, { merge: true });
            for (const t of state.topics) await fsDb.collection(COLLECTIONS.topics).doc(t.id).set(t, { merge: true });
          }
        } else {
          state.users = usersSnap.docs.map((d) => d.data() as UserRecord);
          state.clients = clientsSnap.docs.map((d) => d.data() as ClientAccount);
          state.topics = topicsSnap.docs.map((d) => d.data() as TopicConfig);
          state.contacts = contactsSnap.docs.map((d) => d.data() as ContactRecord);
          state.campaigns = campaignsSnap.docs.map((d) => d.data() as Campaign);
          state.calls = callsSnap.docs.map((d) => d.data() as CallRecord);
          state.transactions = ledgerSnap.docs
            .map((d) => d.data() as WalletTransaction)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          state.errorLogs = errorsSnap.docs
            .map((d) => d.data() as ErrorLogRecord)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          if (settingsSnap.exists) {
            state.settings = settingsSnap.data() as PlatformSettings;
          }
          const adminUser = state.users.find((u) => u.role === 'admin');
          if (adminUser) {
            state.adminAccount = {
              id: adminUser.id,
              loginId: adminUser.loginId,
              passwordHash: adminUser.passwordHash,
              displayName: adminUser.displayName,
            };
          }
        }
        firestoreHydrated = true;
      } catch (err) {
        console.error('[ScaleAgent] Firestore hydration failed:', err);
      } finally {
        hydratingPromise = null;
      }
    })();
  }

  await hydratingPromise;
  return state;
}

function id(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function makeToneWav(seed: number): string {
  const sampleRate = 8000;
  const durationSec = 3;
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
  const f1 = 230 + (seed % 50);
  const f2 = 290 + (seed % 40);
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const freq = Math.floor(t * 2) % 2 === 0 ? f1 : f2;
    const env = Math.sin(((t % 0.5) / 0.5) * Math.PI);
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.12 * env;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return `data:audio/wav;base64,${buffer.toString('base64')}`;
}

/** Fire-and-forget Firestore mirror for any document write when Admin SDK is configured. */
export async function mirrorDocToFirestore(
  collection: string,
  docId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const fsDb = getFirestoreAdmin();
  if (!fsDb) return;
  try {
    await fsDb.collection(collection).doc(docId).set(data, { merge: true });
  } catch (err) {
    console.error(`[ScaleAgent] Firestore write failed for ${collection}/${docId}:`, err);
  }
}

/** Append-only Firestore create (never overwrites existing wallet_ledger documents). */
export async function createDocInFirestore(
  collection: string,
  docId: string,
  data: Record<string, unknown>,
): Promise<void> {
  const fsDb = getFirestoreAdmin();
  if (!fsDb) return;
  try {
    await fsDb.collection(collection).doc(docId).create(data);
  } catch (err) {
    console.error(`[ScaleAgent] Firestore create failed for ${collection}/${docId}:`, err);
  }
}

function buildInitialState(): DatabaseState {
  const now = new Date();
  const iso = (daysAgo: number, hourOffset = 0) => {
    const d = new Date(now.getTime() - daysAgo * 86400_000 + hourOffset * 3600_000);
    return d.toISOString();
  };
  const dateOnly = (daysAhead: number) => {
    const d = new Date(now.getTime() + daysAhead * 86400_000);
    return d.toISOString().slice(0, 10);
  };

  const settings: PlatformSettings = {
    id: 'global',
    providerCostPerMinInr: Number(process.env.VOICE_PROVIDER_COST_PER_MIN_INR || 1.4),
    defaultRatePerMinInr: 3.5,
    defaultVoiceId: 'voice_warm_female',
    maxCallDurationSec: 300,
    updatedAt: iso(2),
  };

  const adminHash = hashPassword('admin123');
  const godavariHash = hashPassword('client123');
  const coastalHash = hashPassword('client123');
  const deccanHash = hashPassword('client123');

  const aquaSalesTopic: TopicConfig = {
    id: 'topic_aqua_sales',
    clientId: 'client_godavari',
    nameEn: 'Post-Larvae Sales',
    nameTe: 'పోస్ట్-లార్వే విక్రయాలు',
    descriptionEn: 'Call aquaculture farmers about upcoming seed batches and capture booking details.',
    descriptionTe: 'రాబోయే సీడ్ బ్యాచ్ గురించి రైతులకు కాల్ చేసి బుకింగ్ వివరాలను నమోదు చేయండి.',
    script:
      'Greet {{name}} warmly. Announce that {{seedLine}} stock is available from {{availableDate}}. Ask if they are interested in booking. If yes, collect preferred packing date, target salinity (ppt), and required quantity (in lakhs). Thank them and confirm a follow-up from the hatchery desk.',
    voiceId: 'voice_warm_female',
    fields: [
      { key: 'interested', labelEn: 'Interested', labelTe: 'ఆసక్తి', type: 'boolean', showInTable: true },
      { key: 'packingDate', labelEn: 'Packing date', labelTe: 'ప్యాకింగ్ తేదీ', type: 'date', showInTable: true },
      { key: 'salinity', labelEn: 'Salinity', labelTe: 'సెలనిటీ', type: 'text', showInTable: true },
      { key: 'quantity', labelEn: 'Quantity (lakhs)', labelTe: 'పరిమాణం (లక్షలు)', type: 'number', showInTable: true },
    ],
    metadataFields: [
      {
        key: 'seedLine',
        labelEn: 'Seed line',
        labelTe: 'సీడ్ లైన్',
        type: 'text',
        placeholderEn: 'e.g. SPF Vannamei PL-12',
        placeholderTe: 'ఉదా. SPF వనామీ PL-12',
        required: true,
      },
      {
        key: 'availableDate',
        labelEn: 'Available date',
        labelTe: 'అందుబాటు తేదీ',
        type: 'date',
        placeholderEn: '',
        placeholderTe: '',
        required: true,
      },
    ],
    active: true,
    createdAt: iso(35),
    updatedAt: iso(2),
  };

  const aquaPaymentTopic: TopicConfig = {
    id: 'topic_aqua_payment',
    clientId: 'client_godavari',
    nameEn: 'Payment Follow-up',
    nameTe: 'చెల్లింపు ఫాలో-అప్',
    descriptionEn: 'Polite automated reminders for pending hatchery invoices.',
    descriptionTe: 'పెండింగ్ హ్యాచరీ బిల్లుల కోసం మర్యాదపూర్వక రిమైండర్ కాల్స్.',
    script:
      'Greet {{name}} politely regarding invoice batch {{batchRef}} due on {{dueDate}}. Confirm whether payment is planned this week, preferred payment date, amount, and mode (UPI/RTGS).',
    voiceId: 'voice_calm_male',
    fields: [
      { key: 'promisedToPay', labelEn: 'Confirmed', labelTe: 'నిర్ధారించారు', type: 'boolean', showInTable: true },
      { key: 'paymentDate', labelEn: 'Payment date', labelTe: 'చెల్లింపు తేదీ', type: 'date', showInTable: true },
      { key: 'amountConfirmed', labelEn: 'Amount (₹)', labelTe: 'మొత్తం (₹)', type: 'number', showInTable: true },
      { key: 'paymentMode', labelEn: 'Mode', labelTe: 'విధానం', type: 'text', showInTable: true },
    ],
    metadataFields: [
      {
        key: 'batchRef',
        labelEn: 'Batch / Invoice ref',
        labelTe: 'బ్యాచ్ / ఇన్‌వాయిస్ నంబర్',
        type: 'text',
        placeholderEn: 'e.g. INV-2026-041',
        placeholderTe: 'ఉదా. INV-2026-041',
        required: true,
      },
      {
        key: 'dueDate',
        labelEn: 'Due date',
        labelTe: 'గడువు తేదీ',
        type: 'date',
        placeholderEn: '',
        placeholderTe: '',
        required: true,
      },
    ],
    active: true,
    createdAt: iso(20),
    updatedAt: iso(5),
  };

  const coastalSalesTopic: TopicConfig = {
    id: 'topic_coastal_sales',
    clientId: 'client_coastal',
    nameEn: 'Seed Availability Alerts',
    nameTe: 'సీడ్ అందుబాటు సమాచారం',
    descriptionEn: 'Quick stock notification calls for Nellore & Prakasam belt farmers.',
    descriptionTe: 'నెల్లూరు మరియు ప్రకాశం రైతులకు త్వరిత స్టాక్ సమాచారం కాల్స్.',
    script:
      'Inform {{name}} that {{seedLine}} will be ready on {{availableDate}}. Record interest, packing date, salinity, and lakh count.',
    voiceId: 'voice_clear_female',
    fields: [
      { key: 'interested', labelEn: 'Interested', labelTe: 'ఆసక్తి', type: 'boolean', showInTable: true },
      { key: 'packingDate', labelEn: 'Packing date', labelTe: 'ప్యాకింగ్ తేదీ', type: 'date', showInTable: true },
      { key: 'salinity', labelEn: 'Salinity', labelTe: 'సెలనిటీ', type: 'text', showInTable: true },
      { key: 'quantity', labelEn: 'Quantity (lakhs)', labelTe: 'పరిమాణం (లక్షలు)', type: 'number', showInTable: true },
    ],
    metadataFields: [
      {
        key: 'seedLine',
        labelEn: 'Seed line',
        labelTe: 'సీడ్ లైన్',
        type: 'text',
        placeholderEn: 'e.g. Black Tiger PL-15',
        placeholderTe: 'ఉదా. బ్లాక్ టైగర్ PL-15',
        required: true,
      },
      {
        key: 'availableDate',
        labelEn: 'Available date',
        labelTe: 'అందుబాటు తేదీ',
        type: 'date',
        placeholderEn: '',
        placeholderTe: '',
        required: true,
      },
    ],
    active: true,
    createdAt: iso(18),
    updatedAt: iso(4),
  };

  const realEstateTopic: TopicConfig = {
    id: 'topic_re_sitevisit',
    clientId: 'client_deccan',
    nameEn: 'Site Visit Booking',
    nameTe: 'సైట్ విజిట్ బుకింగ్',
    descriptionEn: 'Qualify residential leads and schedule weekend site visits.',
    descriptionTe: 'రియల్ ఎస్టేట్ లీడ్స్‌ను సంప్రదించి సైట్ విజిట్ బుక్ చేయండి.',
    script:
      'Greet {{name}} about {{projectName}} opening bookings on {{launchDate}}. Ask if they want a site visit, preferred date, budget range, and unit preference.',
    voiceId: 'voice_pro_male',
    fields: [
      { key: 'interested', labelEn: 'Interested', labelTe: 'ఆసక్తి', type: 'boolean', showInTable: true },
      { key: 'visitDate', labelEn: 'Visit date', labelTe: 'విజిట్ తేదీ', type: 'date', showInTable: true },
      { key: 'budgetRange', labelEn: 'Budget', labelTe: 'బడ్జెట్', type: 'text', showInTable: true },
      { key: 'unitType', labelEn: 'Unit type', labelTe: 'యూనిట్ రకం', type: 'text', showInTable: true },
    ],
    metadataFields: [
      {
        key: 'projectName',
        labelEn: 'Project name',
        labelTe: 'ప్రాజెక్ట్ పేరు',
        type: 'text',
        placeholderEn: 'e.g. Deccan Meadows Phase II',
        placeholderTe: 'ఉదా. డెక్కన్ మెడోస్ ఫేజ్ II',
        required: true,
      },
      {
        key: 'launchDate',
        labelEn: 'Launch date',
        labelTe: 'ప్రారంభ తేదీ',
        type: 'date',
        placeholderEn: '',
        placeholderTe: '',
        required: true,
      },
    ],
    active: true,
    createdAt: iso(14),
    updatedAt: iso(3),
  };

  const clients: ClientAccount[] = [
    {
      id: 'client_godavari',
      loginId: 'godavari_aqua',
      passwordHash: godavariHash,
      companyName: 'Godavari Hatcheries',
      sectorEn: 'Aquaculture',
      sectorTe: 'ఆక్వాకల్చర్',
      contactName: 'Ramesh Babu',
      phone: '9848011223',
      balanceInr: 2450,
      monthlySpendInr: 1386,
      ratePerMinuteInr: 3.5,
      avgMinutesPerCall: 1.5,
      enabledLanguages: ['te', 'en', 'hi', 'ta', 'or', 'bn'],
      activeTopicId: 'topic_aqua_sales',
      active: true,
      createdAt: iso(35),
      updatedAt: iso(1),
    },
    {
      id: 'client_coastal',
      loginId: 'coastal_seeds',
      passwordHash: coastalHash,
      companyName: 'Coastal Vannamei Seeds',
      sectorEn: 'Aquaculture',
      sectorTe: 'ఆక్వాకల్చర్',
      contactName: 'Srinivas Rao',
      phone: '9849022334',
      balanceInr: 18,
      monthlySpendInr: 924,
      ratePerMinuteInr: 3.5,
      avgMinutesPerCall: 1.5,
      enabledLanguages: ['te', 'en', 'hi'],
      activeTopicId: 'topic_coastal_sales',
      active: true,
      createdAt: iso(18),
      updatedAt: iso(2),
    },
    {
      id: 'client_deccan',
      loginId: 'deccan_homes',
      passwordHash: deccanHash,
      companyName: 'Deccan Homes',
      sectorEn: 'Real Estate',
      sectorTe: 'రియల్ ఎస్టేట్',
      contactName: 'Ananya Reddy',
      phone: '9989033445',
      balanceInr: 4200,
      monthlySpendInr: 680,
      ratePerMinuteInr: 4.0,
      avgMinutesPerCall: 2.0,
      enabledLanguages: ['en', 'te', 'hi'],
      activeTopicId: 'topic_re_sitevisit',
      active: true,
      createdAt: iso(14),
      updatedAt: iso(1),
    },
  ];

  const users: UserRecord[] = [
    {
      id: 'admin_root',
      loginId: 'admin',
      passwordHash: adminHash,
      role: 'admin',
      displayName: 'Scale Agent Admin',
      clientId: null,
      active: true,
      createdAt: iso(45),
      updatedAt: iso(1),
    },
    {
      id: 'usr_godavari',
      loginId: 'godavari_aqua',
      passwordHash: godavariHash,
      role: 'client',
      displayName: 'Godavari Hatcheries',
      clientId: 'client_godavari',
      active: true,
      createdAt: iso(35),
      updatedAt: iso(1),
    },
    {
      id: 'usr_coastal',
      loginId: 'coastal_seeds',
      passwordHash: coastalHash,
      role: 'client',
      displayName: 'Coastal Vannamei Seeds',
      clientId: 'client_coastal',
      active: true,
      createdAt: iso(18),
      updatedAt: iso(2),
    },
    {
      id: 'usr_deccan',
      loginId: 'deccan_homes',
      passwordHash: deccanHash,
      role: 'client',
      displayName: 'Deccan Homes',
      clientId: 'client_deccan',
      active: true,
      createdAt: iso(14),
      updatedAt: iso(1),
    },
  ];

  const completedCampaign: Campaign = {
    id: 'camp_godavari_01',
    clientId: 'client_godavari',
    topicId: 'topic_aqua_sales',
    topicNameEn: 'Post-Larvae Sales',
    topicNameTe: 'పోస్ట్-లార్వే విక్రయాలు',
    name: 'West Godavari — SPF PL-12 Batch',
    status: 'completed',
    metadata: { seedLine: 'SPF Vannamei PL-12', availableDate: dateOnly(3) },
    seedLine: 'SPF Vannamei PL-12',
    availableDate: dateOnly(3),
    avgMinutesPerCall: 1.5,
    ratePerMinuteInr: 3.5,
    estimatedCostInr: 31.5,
    actualCostInr: 31.5,
    providerCostInr: 12.6,
    createdAt: iso(3),
    startedAt: iso(3, 1),
    completedAt: iso(3, 2),
    updatedAt: iso(3, 2),
    contacts: [
      {
        id: 'cnt_101',
        name: 'Venkateswara Rao',
        phone: '9848123401',
        language: 'te',
        callStatus: 'interested',
        durationSeconds: 98,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: true, packingDate: dateOnly(4), salinity: '18 ppt', quantity: 6 },
        transcript: [
          { speaker: 'agent', text: 'నమస్కారం వెంకటేశ్వర రావు గారు. SPF Vannamei PL-12 సీడ్ సిద్ధంగా ఉంది. మీకు అవసరమా?', timeSec: 2 },
          { speaker: 'recipient', text: 'అవును, 18 ppt సెలనిటీతో 6 లక్షలు కావాలి. నాలుగు రోజుల్లో ప్యాకింగ్ చేయండి.', timeSec: 15 },
          { speaker: 'agent', text: 'ధన్యవాదాలు గారు. మీ ఆర్డర్‌ను నమోదు చేశాము.', timeSec: 28 },
        ],
        recordingUrl: makeToneWav(101),
        calledAt: iso(3, 1),
      },
      {
        id: 'cnt_102',
        name: 'Lakshmi Narayana',
        phone: '9848123402',
        language: 'te',
        callStatus: 'interested',
        durationSeconds: 84,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: true, packingDate: dateOnly(5), salinity: '20 ppt', quantity: 4 },
        transcript: [
          { speaker: 'agent', text: 'నమస్కారం లక్ష్మీ నారాయణ గారు. కొత్త PL-12 బ్యాచ్ అందుబాటులో ఉంది.', timeSec: 2 },
          { speaker: 'recipient', text: '20 ppt లో 4 లక్షలు పక్కన పెట్టండి.', timeSec: 14 },
          { speaker: 'agent', text: 'తప్పకుండా, ధన్యవాదాలు.', timeSec: 24 },
        ],
        recordingUrl: makeToneWav(102),
        calledAt: iso(3, 1),
      },
      {
        id: 'cnt_103',
        name: 'Rajesh Kumar',
        phone: '9849123403',
        language: 'hi',
        callStatus: 'interested',
        durationSeconds: 112,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: true, packingDate: dateOnly(3), salinity: '15 ppt', quantity: 8 },
        transcript: [
          { speaker: 'agent', text: 'नमस्ते राजेश कुमार जी, SPF Vannamei PL-12 स्टॉक उपलब्ध है।', timeSec: 2 },
          { speaker: 'recipient', text: 'हाँ, मुझे 15 ppt में 8 लाख चाहिए।', timeSec: 14 },
          { speaker: 'agent', text: 'धन्यवाद, हमने आपका ऑर्डर नोट कर लिया है।', timeSec: 26 },
        ],
        recordingUrl: makeToneWav(103),
        calledAt: iso(3, 1),
      },
      {
        id: 'cnt_104',
        name: 'Prasad Reddy',
        phone: '9989123404',
        language: 'en',
        callStatus: 'not_interested',
        durationSeconds: 42,
        billableMinutes: 1,
        costInr: 3.5,
        extractedFields: { interested: false, packingDate: null, salinity: null, quantity: null },
        transcript: [
          { speaker: 'agent', text: 'Hello Prasad Reddy, we have fresh SPF Vannamei PL-12 available.', timeSec: 2 },
          { speaker: 'recipient', text: 'Ponds are currently stocked. Please call me next cycle.', timeSec: 12 },
          { speaker: 'agent', text: 'Sure, thank you for your time.', timeSec: 20 },
        ],
        recordingUrl: makeToneWav(104),
        calledAt: iso(3, 1),
      },
      {
        id: 'cnt_105',
        name: 'Subba Rao',
        phone: '9701123405',
        language: 'te',
        callStatus: 'no_answer',
        durationSeconds: 0,
        billableMinutes: 0,
        costInr: 0,
        extractedFields: { interested: null, packingDate: null, salinity: null, quantity: null },
        transcript: [],
        recordingUrl: null,
        calledAt: iso(3, 1),
      },
      {
        id: 'cnt_106',
        name: 'Murugan Selvam',
        phone: '9443123406',
        language: 'ta',
        callStatus: 'interested',
        durationSeconds: 92,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: true, packingDate: dateOnly(6), salinity: '22 ppt', quantity: 5 },
        transcript: [
          { speaker: 'agent', text: 'வணக்கம் முருகன் அவர்களே, PL-12 விதை தயாராக உள்ளது.', timeSec: 2 },
          { speaker: 'recipient', text: 'ஆம், 22 ppt-ல் 5 லட்சம் வேண்டும்.', timeSec: 16 },
          { speaker: 'agent', text: 'நன்றி, பதிவு செய்துவிட்டோம்.', timeSec: 27 },
        ],
        recordingUrl: makeToneWav(106),
        calledAt: iso(3, 2),
      },
    ],
  };

  const activeCampaign: Campaign = {
    id: 'camp_godavari_02',
    clientId: 'client_godavari',
    topicId: 'topic_aqua_sales',
    topicNameEn: 'Post-Larvae Sales',
    topicNameTe: 'పోస్ట్-లార్వే విక్రయాలు',
    name: 'East Godavari — Monodon PL-15',
    status: 'paused',
    metadata: { seedLine: 'SPF Monodon PL-15', availableDate: dateOnly(7) },
    seedLine: 'SPF Monodon PL-15',
    availableDate: dateOnly(7),
    avgMinutesPerCall: 1.5,
    ratePerMinuteInr: 3.5,
    estimatedCostInr: 26.25,
    actualCostInr: 14.0,
    providerCostInr: 5.6,
    createdAt: iso(1),
    startedAt: iso(1, 1),
    completedAt: null,
    updatedAt: iso(0, -3),
    contacts: [
      {
        id: 'cnt_201',
        name: 'Kiran Kumar',
        phone: '9848223401',
        language: 'te',
        callStatus: 'interested',
        durationSeconds: 105,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: true, packingDate: dateOnly(8), salinity: '16 ppt', quantity: 3 },
        transcript: [
          { speaker: 'agent', text: 'నమస్కారం కిరణ్ కుమార్ గారు. SPF Monodon PL-15 అందుబాటులో ఉంది.', timeSec: 2 },
          { speaker: 'recipient', text: 'అవును, 16 ppt సెలనిటీతో 3 లక్షలు కావాలి.', timeSec: 13 },
          { speaker: 'agent', text: 'ధన్యవాదాలు గారు, వివరాలు సేవ్ చేశాము.', timeSec: 24 },
        ],
        recordingUrl: makeToneWav(201),
        calledAt: iso(1, 1),
      },
      {
        id: 'cnt_202',
        name: 'Debashis Das',
        phone: '9831223402',
        language: 'bn',
        callStatus: 'not_interested',
        durationSeconds: 77,
        billableMinutes: 2,
        costInr: 7.0,
        extractedFields: { interested: false, packingDate: null, salinity: null, quantity: null },
        transcript: [
          { speaker: 'agent', text: 'নমস্কার দেবাশীষ, SPF Monodon PL-15 সিড স্টক নিয়ে কল করছি।', timeSec: 2 },
          { speaker: 'recipient', text: 'এখন লাগবে না, পরে জানাবো।', timeSec: 14 },
        ],
        recordingUrl: makeToneWav(202),
        calledAt: iso(1, 1),
      },
      {
        id: 'cnt_203',
        name: 'Bhaskar Naidu',
        phone: '9949223403',
        language: 'te',
        callStatus: 'queued',
        durationSeconds: 0,
        costInr: 0,
        extractedFields: {},
        transcript: [],
        recordingUrl: null,
        calledAt: null,
      },
      {
        id: 'cnt_204',
        name: 'Suresh Mohanty',
        phone: '9437223404',
        language: 'or',
        callStatus: 'queued',
        durationSeconds: 0,
        costInr: 0,
        extractedFields: {},
        transcript: [],
        recordingUrl: null,
        calledAt: null,
      },
      {
        id: 'cnt_205',
        name: 'Padma Rao',
        phone: '9866223405',
        language: 'en',
        callStatus: 'queued',
        durationSeconds: 0,
        costInr: 0,
        extractedFields: {},
        transcript: [],
        recordingUrl: null,
        calledAt: null,
      },
    ],
  };

  const deccanCampaign: Campaign = {
    id: 'camp_deccan_01',
    clientId: 'client_deccan',
    topicId: 'topic_re_sitevisit',
    topicNameEn: 'Site Visit Booking',
    topicNameTe: 'సైట్ విజిట్ బుకింగ్',
    name: 'Weekend Open House — Phase II',
    status: 'completed',
    metadata: { projectName: 'Deccan Meadows Phase II', launchDate: dateOnly(4) },
    avgMinutesPerCall: 2,
    ratePerMinuteInr: 4,
    estimatedCostInr: 16,
    actualCostInr: 16,
    providerCostInr: 5.6,
    createdAt: iso(2),
    startedAt: iso(2, 1),
    completedAt: iso(2, 2),
    updatedAt: iso(2, 2),
    contacts: [
      {
        id: 'cnt_301',
        name: 'Harish Varma',
        phone: '9849333401',
        language: 'en',
        callStatus: 'interested',
        durationSeconds: 102,
        billableMinutes: 2,
        costInr: 8.0,
        extractedFields: { interested: true, visitDate: dateOnly(5), budgetRange: '₹60L – ₹85L', unitType: '3 BHK' },
        transcript: [
          { speaker: 'agent', text: 'Hello Harish, calling regarding Deccan Meadows Phase II open house.', timeSec: 2 },
          { speaker: 'recipient', text: 'Interested in a 3 BHK visit this weekend.', timeSec: 12 },
        ],
        recordingUrl: makeToneWav(301),
        calledAt: iso(2, 1),
      },
      {
        id: 'cnt_302',
        name: 'Kavitha Devi',
        phone: '9849333402',
        language: 'te',
        callStatus: 'not_interested',
        durationSeconds: 70,
        billableMinutes: 2,
        costInr: 8.0,
        extractedFields: { interested: false, visitDate: null, budgetRange: null, unitType: null },
        transcript: [
          { speaker: 'agent', text: 'నమస్కారం కవిత గారు, డెక్కన్ మెడోస్ ఫేజ్ II సైట్ విజిట్ గురించి కాల్ చేస్తున్నాము.', timeSec: 2 },
          { speaker: 'recipient', text: 'ప్రస్తుతం ప్లాన్ లేదు, ధన్యవాదాలు.', timeSec: 12 },
        ],
        recordingUrl: makeToneWav(302),
        calledAt: iso(2, 1),
      },
    ],
  };

  const campaigns = [activeCampaign, completedCampaign, deccanCampaign];
  const contacts: ContactRecord[] = [];
  const calls: CallRecord[] = [];

  for (const camp of campaigns) {
    for (const cnt of camp.contacts) {
      contacts.push({
        id: `contact_${cnt.id}`,
        clientId: camp.clientId,
        name: cnt.name,
        phone: cnt.phone,
        language: cnt.language,
        createdAt: camp.createdAt,
        updatedAt: camp.updatedAt,
      });

      if (cnt.callStatus !== 'queued') {
        const billableMinutes = computeBillableMinutes(cnt.durationSeconds);
        const clientChargeInr = Number((billableMinutes * camp.ratePerMinuteInr).toFixed(2));
        const providerCostInr = Number((billableMinutes * settings.providerCostPerMinInr).toFixed(2));
        calls.push({
          id: `call_${cnt.id}`,
          campaignId: camp.id,
          clientId: camp.clientId,
          contactId: cnt.id,
          contactName: cnt.name,
          phone: cnt.phone,
          language: cnt.language,
          callStatus: cnt.callStatus,
          connectedSeconds: cnt.durationSeconds,
          billableMinutes,
          ratePerMinuteInr: camp.ratePerMinuteInr,
          clientChargeInr,
          providerCostInr,
          marginInr: Number((clientChargeInr - providerCostInr).toFixed(2)),
          extractedFields: cnt.extractedFields,
          transcript: cnt.transcript,
          recordingUrl: cnt.recordingUrl,
          providerCallId: `demo_${cnt.id}`,
          errorMessage: null,
          webhookProcessed: true,
          calledAt: cnt.calledAt,
          createdAt: camp.createdAt,
          updatedAt: camp.updatedAt,
        });
      }
    }
  }

  const transactions: WalletTransaction[] = [
    { id: 'tx_01', clientId: 'client_godavari', type: 'credit', amountInr: 3000, balanceBeforeInr: 0, balanceAfterInr: 3000, description: 'Wallet top-up (UPI)', createdBy: 'admin', createdAt: iso(12) },
    { id: 'tx_02', clientId: 'client_godavari', type: 'debit', amountInr: 504.5, balanceBeforeInr: 3000, balanceAfterInr: 2495.5, description: 'Monthly call batches', createdBy: 'system', createdAt: iso(6) },
    { id: 'tx_03', clientId: 'client_godavari', type: 'debit', amountInr: 31.5, balanceBeforeInr: 2495.5, balanceAfterInr: 2464, description: 'Campaign: West Godavari — SPF PL-12 Batch (9 billable min)', campaignId: 'camp_godavari_01', createdBy: 'system', createdAt: iso(3) },
    { id: 'tx_04', clientId: 'client_godavari', type: 'debit', amountInr: 14.0, balanceBeforeInr: 2464, balanceAfterInr: 2450, description: 'Campaign: East Godavari — Monodon PL-15 (4 billable min)', campaignId: 'camp_godavari_02', createdBy: 'system', createdAt: iso(1) },
    { id: 'tx_05', clientId: 'client_coastal', type: 'credit', amountInr: 1000, balanceBeforeInr: 0, balanceAfterInr: 1000, description: 'Initial wallet credit', createdBy: 'admin', createdAt: iso(18) },
    { id: 'tx_06', clientId: 'client_coastal', type: 'debit', amountInr: 982, balanceBeforeInr: 1000, balanceAfterInr: 18, description: 'Nellore hatchery batches', createdBy: 'system', createdAt: iso(5) },
    { id: 'tx_07', clientId: 'client_deccan', type: 'credit', amountInr: 5000, balanceBeforeInr: 0, balanceAfterInr: 5000, description: 'Monthly retainer credit', createdBy: 'admin', createdAt: iso(14) },
  ];

  const errorLogs: ErrorLogRecord[] = [
    {
      id: 'err_01',
      clientId: 'client_coastal',
      campaignId: null,
      callId: null,
      source: 'billing',
      code: 'LOW_BALANCE_BLOCK',
      message: 'Blocked batch launch for Coastal Vannamei Seeds (balance ₹18.00 < estimated ₹42.00).',
      createdAt: iso(2),
    },
    {
      id: 'err_02',
      clientId: 'client_godavari',
      campaignId: 'camp_godavari_01',
      callId: 'call_cnt_105',
      source: 'provider',
      code: 'NO_ANSWER_TIMEOUT',
      message: 'Recipient +91 97011 23405 did not answer within 30s ring timeout (₹0 charged).',
      createdAt: iso(3, 1),
    },
  ];

  return {
    adminAccount: {
      id: 'admin_root',
      loginId: 'admin',
      passwordHash: adminHash,
      displayName: 'Scale Agent Admin',
    },
    users,
    clients,
    topics: [aquaSalesTopic, aquaPaymentTopic, coastalSalesTopic, realEstateTopic],
    contacts,
    campaigns,
    calls,
    transactions,
    settings,
    errorLogs,
  };
}

function hydrateLegacyState(parsed: DatabaseState): DatabaseState {
  if (!Array.isArray(parsed.users)) {
    parsed.users = [
      {
        id: parsed.adminAccount.id,
        loginId: parsed.adminAccount.loginId,
        passwordHash: parsed.adminAccount.passwordHash,
        role: 'admin',
        displayName: parsed.adminAccount.displayName,
        clientId: null,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      ...parsed.clients.map((c) => ({
        id: `usr_${c.id}`,
        loginId: c.loginId,
        passwordHash: c.passwordHash,
        role: 'client' as const,
        displayName: c.companyName,
        clientId: c.id,
        active: c.active,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    ];
  }
  if (!Array.isArray(parsed.contacts)) parsed.contacts = [];
  if (!Array.isArray(parsed.calls)) parsed.calls = [];
  if (!Array.isArray(parsed.errorLogs)) parsed.errorLogs = [];
  if (!parsed.settings) {
    parsed.settings = {
      id: 'global',
      providerCostPerMinInr: Number(process.env.VOICE_PROVIDER_COST_PER_MIN_INR || 1.4),
      defaultRatePerMinInr: 3.5,
      defaultVoiceId: 'voice_warm_female',
      maxCallDurationSec: 300,
      updatedAt: new Date().toISOString(),
    };
  }
  for (const tp of parsed.topics) {
    if (!tp.voiceId) tp.voiceId = 'voice_warm_female';
  }
  return parsed;
}

function buildEmptyProductionState(): DatabaseState {
  const now = new Date().toISOString();
  const adminLoginId = (process.env.ADMIN_LOGIN_ID || 'admin').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'change-me-immediately';
  const adminHash = hashPassword(adminPassword);

  return {
    adminAccount: {
      id: 'admin_root',
      loginId: adminLoginId,
      passwordHash: adminHash,
      displayName: 'Scale Agent Admin',
    },
    users: [
      {
        id: 'admin_root',
        loginId: adminLoginId,
        passwordHash: adminHash,
        role: 'admin',
        displayName: 'Scale Agent Admin',
        clientId: null,
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    clients: [],
    topics: [],
    contacts: [],
    campaigns: [],
    calls: [],
    transactions: [],
    settings: {
      id: 'global',
      providerCostPerMinInr: Number(process.env.VOICE_PROVIDER_COST_PER_MIN_INR || 1.4),
      defaultRatePerMinInr: 3.5,
      defaultVoiceId: 'voice_warm_female',
      maxCallDurationSec: 300,
      updatedAt: now,
    },
    errorLogs: [],
  };
}

function loadState(): DatabaseState {
  if (memoryState) return memoryState;
  const allowSeed = process.env.SEED_DEMO_DATA !== 'false';
  try {
    if (allowSeed && fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && parsed.adminAccount && Array.isArray(parsed.clients)) {
        memoryState = hydrateLegacyState(parsed);
        return memoryState;
      }
    }
  } catch {
    // Fall through to clean init
  }
  memoryState = allowSeed ? buildInitialState() : buildEmptyProductionState();
  if (allowSeed) persistState();
  return memoryState;
}

function persistState(): void {
  if (!memoryState) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(memoryState, null, 2), 'utf8');
  } catch {
    // Continue in memory if filesystem is read-only
  }
}

export function getDb(): DatabaseState {
  return loadState();
}

export function saveDb(): void {
  persistState();
}

export function toSafeClient(client: ClientAccount): SafeClientAccount {
  const { passwordHash: _passwordHash, ...safe } = client;
  return safe;
}

export function generateId(prefix: string): string {
  return id(prefix);
}

/**
 * Strictly append-only wallet ledger entry. Updates client balance & monthly spend
 * atomically in state and mirrors the immutable ledger doc to Cloud Firestore.
 */
export function appendWalletLedgerEntry(params: {
  client: ClientAccount;
  type: 'credit' | 'debit';
  amountInr: number;
  description: string;
  campaignId?: string | null;
  callId?: string | null;
  createdBy: string;
}): WalletTransaction {
  const db = getDb();
  const now = new Date().toISOString();
  const safeAmount = Math.max(0, Number(params.amountInr.toFixed(2)));
  const balanceBefore = Number(params.client.balanceInr.toFixed(2));
  const balanceAfter =
    params.type === 'credit'
      ? Number((balanceBefore + safeAmount).toFixed(2))
      : Number(Math.max(0, balanceBefore - safeAmount).toFixed(2));

  params.client.balanceInr = balanceAfter;
  if (params.type === 'debit') {
    params.client.monthlySpendInr = Number((params.client.monthlySpendInr + safeAmount).toFixed(2));
  }
  params.client.updatedAt = now;

  const entry: WalletTransaction = {
    id: generateId('tx'),
    clientId: params.client.id,
    type: params.type,
    amountInr: safeAmount,
    balanceBeforeInr: balanceBefore,
    balanceAfterInr: balanceAfter,
    description: params.description,
    campaignId: params.campaignId ?? null,
    callId: params.callId ?? null,
    createdBy: params.createdBy,
    createdAt: now,
  };

  db.transactions.unshift(entry);
  saveDb();

  void createDocInFirestore(COLLECTIONS.walletLedger, entry.id, entry as unknown as Record<string, unknown>);
  void mirrorDocToFirestore(COLLECTIONS.clients, params.client.id, params.client as unknown as Record<string, unknown>);
  return entry;
}

/** Append an audit error log entry visible only in the Admin Console. */
export function recordErrorLog(params: {
  clientId?: string | null;
  campaignId?: string | null;
  callId?: string | null;
  source: ErrorLogRecord['source'];
  code: string;
  message: string;
}): ErrorLogRecord {
  const db = getDb();
  const record: ErrorLogRecord = {
    id: generateId('err'),
    clientId: params.clientId ?? null,
    campaignId: params.campaignId ?? null,
    callId: params.callId ?? null,
    source: params.source,
    code: params.code,
    message: params.message,
    createdAt: new Date().toISOString(),
  };
  db.errorLogs.unshift(record);
  if (db.errorLogs.length > 200) db.errorLogs.length = 200;
  saveDb();
  void createDocInFirestore(COLLECTIONS.errorLogs, record.id, record as unknown as Record<string, unknown>);
  return record;
}

/**
 * Permanently deletes a client and all of its owned operational records
 * (client login user, topics, contacts, campaigns, calls) from memory and
 * Cloud Firestore using chunked WriteBatch deletes. Never touches admin users
 * or the append-only wallet_ledger audit collection.
 */
export async function deleteClientCascade(clientId: string): Promise<{
  deleted: boolean;
  counts: { users: number; topics: number; contacts: number; campaigns: number; calls: number };
}> {
  const db = getDb();
  const target = db.clients.find((c) => c.id === clientId);
  if (!target) {
    return {
      deleted: false,
      counts: { users: 0, topics: 0, contacts: 0, campaigns: 0, calls: 0 },
    };
  }

  const userIds = db.users
    .filter((u) => u.role === 'client' && u.clientId === clientId)
    .map((u) => u.id);
  const topicIds = db.topics.filter((t) => t.clientId === clientId).map((t) => t.id);
  const contactIds = db.contacts.filter((c) => c.clientId === clientId).map((c) => c.id);
  const campaignIds = db.campaigns.filter((c) => c.clientId === clientId).map((c) => c.id);
  const callIds = db.calls.filter((c) => c.clientId === clientId).map((c) => c.id);

  const fsDb = getFirestoreAdmin();
  if (fsDb) {
    const refs = [
      fsDb.collection(COLLECTIONS.clients).doc(clientId),
      ...userIds.map((docId) => fsDb.collection(COLLECTIONS.users).doc(docId)),
      ...topicIds.map((docId) => fsDb.collection(COLLECTIONS.topics).doc(docId)),
      ...contactIds.map((docId) => fsDb.collection(COLLECTIONS.contacts).doc(docId)),
      ...campaignIds.map((docId) => fsDb.collection(COLLECTIONS.campaigns).doc(docId)),
      ...callIds.map((docId) => fsDb.collection(COLLECTIONS.calls).doc(docId)),
    ];

    const CHUNK = 400;
    for (let i = 0; i < refs.length; i += CHUNK) {
      const batch = fsDb.batch();
      for (const ref of refs.slice(i, i + CHUNK)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  }

  db.clients = db.clients.filter((c) => c.id !== clientId);
  db.users = db.users.filter((u) => !(u.role === 'client' && u.clientId === clientId));
  db.topics = db.topics.filter((t) => t.clientId !== clientId);
  db.contacts = db.contacts.filter((c) => c.clientId !== clientId);
  db.campaigns = db.campaigns.filter((c) => c.clientId !== clientId);
  db.calls = db.calls.filter((c) => c.clientId !== clientId);
  saveDb();

  return {
    deleted: true,
    counts: {
      users: userIds.length,
      topics: topicIds.length,
      contacts: contactIds.length,
      campaigns: campaignIds.length,
      calls: callIds.length,
    },
  };
}

export function createClientWithTopic(params: {
  loginId: string;
  password: string;
  companyName: string;
  sectorEn: string;
  sectorTe: string;
  contactName: string;
  phone: string;
  balanceInr: number;
  ratePerMinuteInr: number;
  avgMinutesPerCall: number;
  enabledLanguages: CallLanguage[];
  topicNameEn: string;
  topicNameTe: string;
  script: string;
  voiceId?: string;
  fields: TopicFieldDefinition[];
}): { client: ClientAccount; user: UserRecord; topic: TopicConfig } {
  const db = getDb();
  const now = new Date().toISOString();
  const clientId = generateId('client');
  const topicId = generateId('topic');
  const userId = generateId('usr');
  const passwordHash = hashPassword(params.password);
  const normalizedLogin = params.loginId.trim().toLowerCase();

  const topic: TopicConfig = {
    id: topicId,
    clientId,
    nameEn: params.topicNameEn,
    nameTe: params.topicNameTe || params.topicNameEn,
    descriptionEn: `${params.sectorEn} automated voice campaign.`,
    descriptionTe: `${params.sectorTe || params.sectorEn} ఆటోమేటెడ్ వాయిస్ క్యాంపెయిన్.`,
    script: params.script,
    voiceId: params.voiceId || db.settings.defaultVoiceId || 'voice_warm_female',
    fields: params.fields,
    metadataFields: [
      {
        key: 'referenceName',
        labelEn: 'Batch / Campaign reference',
        labelTe: 'బ్యాచ్ / క్యాంపెయిన్ వివరాలు',
        type: 'text',
        placeholderEn: 'e.g. Batch #1',
        placeholderTe: 'ఉదా. బ్యాచ్ #1',
        required: false,
      },
      {
        key: 'availableDate',
        labelEn: 'Target date',
        labelTe: 'లక్ష్య తేదీ',
        type: 'date',
        placeholderEn: '',
        placeholderTe: '',
        required: false,
      },
    ],
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const client: ClientAccount = {
    id: clientId,
    loginId: normalizedLogin,
    passwordHash,
    companyName: params.companyName.trim(),
    sectorEn: params.sectorEn.trim(),
    sectorTe: params.sectorTe.trim() || params.sectorEn.trim(),
    contactName: params.contactName.trim(),
    phone: params.phone.trim(),
    balanceInr: 0,
    monthlySpendInr: 0,
    ratePerMinuteInr: Number(params.ratePerMinuteInr) || db.settings.defaultRatePerMinInr || 3.5,
    avgMinutesPerCall: Number(params.avgMinutesPerCall) || 1.5,
    enabledLanguages: params.enabledLanguages.length ? params.enabledLanguages : ['te', 'en', 'hi'],
    activeTopicId: topicId,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  const user: UserRecord = {
    id: userId,
    loginId: normalizedLogin,
    passwordHash,
    role: 'client',
    displayName: client.companyName,
    clientId,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  db.clients.push(client);
  db.users.push(user);
  db.topics.push(topic);

  void mirrorDocToFirestore(COLLECTIONS.clients, client.id, client as unknown as Record<string, unknown>);
  void mirrorDocToFirestore(COLLECTIONS.users, user.id, user as unknown as Record<string, unknown>);
  void mirrorDocToFirestore(COLLECTIONS.topics, topic.id, topic as unknown as Record<string, unknown>);

  const opening = Number(params.balanceInr) || 0;
  if (opening > 0) {
    appendWalletLedgerEntry({
      client,
      type: 'credit',
      amountInr: opening,
      description: 'Opening wallet balance',
      createdBy: 'admin',
    });
  } else {
    saveDb();
  }

  return { client, user, topic };
}

/**
 * Shared processor for applying a completed call result (from either direct simulation
 * OR the verified server webhook). Enforces idempotency, connected-minutes-rounded-up
 * billing, provider cost/margin calculation, and immutable wallet_ledger append.
 */
export function applyCallResultAndBill(params: {
  campaign: Campaign;
  contactIndex: number;
  callStatus: CallRecord['callStatus'];
  durationSeconds: number;
  extractedFields: Record<string, string | number | boolean | null>;
  transcript: CallRecord['transcript'];
  recordingUrl: string | null;
  providerCallId?: string | null;
  providerAppId?: string | null;
  interactionId?: string | null;
  errorMessage?: string | null;
}): { callRecord: CallRecord; ledgerEntry: WalletTransaction | null; client: ClientAccount } {
  const db = getDb();
  const client = db.clients.find((c) => c.id === params.campaign.clientId);
  if (!client) {
    throw new Error('CLIENT_NOT_FOUND');
  }
  const contact = params.campaign.contacts[params.contactIndex];
  if (!contact) {
    throw new Error('CONTACT_NOT_FOUND');
  }

  const now = new Date().toISOString();
  const connectedSeconds =
    params.callStatus === 'no_answer' || params.callStatus === 'failed'
      ? 0
      : Math.max(0, Math.round(params.durationSeconds));

  // Connected minutes rounded UP to the next whole minute (0 if not connected)
  const billableMinutes = computeBillableMinutes(connectedSeconds);
  const rawCharge = Number((billableMinutes * params.campaign.ratePerMinuteInr).toFixed(2));
  const clientChargeInr = Math.min(rawCharge, Math.max(0, Number(client.balanceInr.toFixed(2))));
  const providerCostInr = Number((billableMinutes * db.settings.providerCostPerMinInr).toFixed(2));
  const marginInr = Number((clientChargeInr - providerCostInr).toFixed(2));

  const callId = contact.callId || generateId('call');
  const existingCall = db.calls.find((c) => c.id === callId);
  if (existingCall?.webhookProcessed) {
    return { callRecord: existingCall, ledgerEntry: null, client };
  }

  contact.callId = callId;
  contact.callStatus = params.callStatus;
  contact.durationSeconds = connectedSeconds;
  contact.billableMinutes = billableMinutes;
  contact.costInr = clientChargeInr;
  contact.extractedFields = params.extractedFields;
  contact.transcript = params.transcript;
  contact.recordingUrl = params.recordingUrl;
  if (params.providerCallId !== undefined) {
    contact.providerCallId = params.providerCallId;
  }
  if (params.providerAppId !== undefined) {
    contact.providerAppId = params.providerAppId;
  }
  if (params.interactionId !== undefined) {
    contact.interactionId = params.interactionId;
  }
  contact.calledAt = now;

  params.campaign.actualCostInr = Number((params.campaign.actualCostInr + clientChargeInr).toFixed(2));
  params.campaign.providerCostInr = Number(
    ((params.campaign.providerCostInr ?? 0) + providerCostInr).toFixed(2),
  );

  let ledgerEntry: WalletTransaction | null = null;
  if (clientChargeInr > 0) {
    ledgerEntry = appendWalletLedgerEntry({
      client,
      type: 'debit',
      amountInr: clientChargeInr,
      description: `Call: ${contact.name} (${billableMinutes} min @ ${params.campaign.ratePerMinuteInr}/min)`,
      campaignId: params.campaign.id,
      callId,
      createdBy: 'system',
    });
  }

  const callRecord: CallRecord = {
    id: callId,
    campaignId: params.campaign.id,
    clientId: client.id,
    contactId: contact.id,
    contactName: contact.name,
    phone: contact.phone,
    language: contact.language,
    callStatus: params.callStatus,
    connectedSeconds,
    billableMinutes,
    ratePerMinuteInr: params.campaign.ratePerMinuteInr,
    clientChargeInr,
    providerCostInr,
    marginInr,
    extractedFields: params.extractedFields,
    transcript: params.transcript,
    recordingUrl: params.recordingUrl,
    providerCallId: params.providerCallId ?? contact.providerCallId ?? null,
    providerAppId: params.providerAppId ?? contact.providerAppId ?? null,
    interactionId: params.interactionId ?? contact.interactionId ?? null,
    errorMessage: params.errorMessage ?? null,
    webhookProcessed: true,
    calledAt: now,
    createdAt: existingCall?.createdAt ?? now,
    updatedAt: now,
  };

  if (existingCall) {
    const idx = db.calls.findIndex((c) => c.id === callId);
    db.calls[idx] = callRecord;
  } else {
    db.calls.unshift(callRecord);
  }

  const stillPending = params.campaign.contacts.some(
    (cnt) => cnt.callStatus === 'queued' || cnt.callStatus === 'calling',
  );
  if (!stillPending && params.campaign.status === 'running') {
    params.campaign.status = 'completed';
    params.campaign.completedAt = now;
  }
  params.campaign.updatedAt = now;

  if (params.callStatus === 'failed') {
    recordErrorLog({
      clientId: client.id,
      campaignId: params.campaign.id,
      callId,
      source: 'provider',
      code: 'CALL_FAILED',
      message: params.errorMessage || `Call failed for ${contact.name} (${contact.phone}).`,
    });
  }

  saveDb();
  void mirrorDocToFirestore(COLLECTIONS.calls, callRecord.id, callRecord as unknown as Record<string, unknown>);
  void mirrorDocToFirestore(
    COLLECTIONS.campaigns,
    params.campaign.id,
    params.campaign as unknown as Record<string, unknown>,
  );

  return { callRecord, ledgerEntry, client };
}
