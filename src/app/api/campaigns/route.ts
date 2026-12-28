import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import {
  ensureFirestoreHydrated,
  generateId,
  mirrorDocToFirestore,
  recordErrorLog,
  saveDb,
  toSafeClient,
} from '@/lib/server/store';
import { COLLECTIONS } from '@/lib/firebase/admin';
import { sanitizeCampaignForRole, syncPendingCampaignCalls } from '@/lib/server/call-sync';
import { getVoiceProvider } from '@/lib/server/voice-provider';
import {
  normalizeIndianPhone,
  type CallLanguage,
  type Campaign,
  type CampaignContact,
  type ContactRecord,
} from '@/types/domain';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const db = await ensureFirestoreHydrated();
  const url = new URL(req.url);
  const clientIdFilter = url.searchParams.get('clientId');

  // Clients strictly see only their own campaigns and never receive providerCostInr or upstream IDs
  const filteredCampaigns = db.campaigns
    .filter((c) => {
      if (user.role === 'admin') {
        return clientIdFilter ? c.clientId === clientIdFilter : true;
      }
      return c.clientId === user.clientId;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  await syncPendingCampaignCalls(filteredCampaigns);

  const campaigns = filteredCampaigns.map((c) => sanitizeCampaignForRole(c, user.role));
  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const db = await ensureFirestoreHydrated();
    const targetClientId =
      user.role === 'admin' && body.clientId ? String(body.clientId) : user.clientId;
    const client = db.clients.find((c) => c.id === targetClientId);
    if (!client) {
      return NextResponse.json({ error: 'CLIENT_NOT_FOUND' }, { status: 404 });
    }
    if (!client.active) {
      return NextResponse.json({ error: 'ACCOUNT_DISABLED' }, { status: 403 });
    }

    const topicId = String(body.topicId || client.activeTopicId);
    const topic = db.topics.find((t) => t.id === topicId && t.clientId === client.id);
    if (!topic) {
      return NextResponse.json({ error: 'TOPIC_NOT_FOUND' }, { status: 404 });
    }

    const rawContacts = Array.isArray(body.contacts) ? body.contacts : [];
    const seenPhones = new Set<string>();
    const validContacts: CampaignContact[] = [];
    const now = new Date().toISOString();

    const pendingContactWrites: Promise<void>[] = [];

    for (const row of rawContacts) {
      const name = String(row?.name ?? '').trim();
      const normalized = normalizeIndianPhone(String(row?.phone ?? ''));
      if (!name || !normalized || seenPhones.has(normalized)) continue;
      seenPhones.add(normalized);

      const requestedLang = String(row?.language ?? 'te') as CallLanguage;
      const language: CallLanguage = client.enabledLanguages.includes(requestedLang)
        ? requestedLang
        : client.enabledLanguages[0] || 'te';

      const contactRecordId = generateId('contact');
      const contactRec: ContactRecord = {
        id: contactRecordId,
        clientId: client.id,
        name,
        phone: normalized,
        language,
        createdAt: now,
        updatedAt: now,
      };
      db.contacts.push(contactRec);
      pendingContactWrites.push(
        mirrorDocToFirestore(
          COLLECTIONS.contacts,
          contactRecordId,
          contactRec as unknown as Record<string, unknown>,
        ),
      );

      validContacts.push({
        id: generateId('cnt'),
        contactRecordId,
        callId: generateId('call'),
        name,
        phone: normalized,
        language,
        callStatus: 'queued',
        durationSeconds: 0,
        costInr: 0,
        extractedFields: {},
        transcript: [],
        recordingUrl: null,
        calledAt: null,
      });
    }

    if (validContacts.length === 0) {
      return NextResponse.json({ error: 'NO_VALID_CONTACTS' }, { status: 400 });
    }

    const estimatedCostInr = Number(
      (validContacts.length * client.avgMinutesPerCall * client.ratePerMinuteInr).toFixed(2),
    );

    if (estimatedCostInr > client.balanceInr) {
      recordErrorLog({
        clientId: client.id,
        source: 'billing',
        code: 'LOW_BALANCE_BLOCK',
        message: `Blocked campaign launch for ${client.companyName} (balance ₹${client.balanceInr.toFixed(2)} < estimate ₹${estimatedCostInr.toFixed(2)}).`,
      });
      return NextResponse.json(
        {
          error: 'INSUFFICIENT_BALANCE',
          estimatedCostInr,
          balanceInr: client.balanceInr,
        },
        { status: 402 },
      );
    }

    const metadata: Record<string, string> = {};
    if (body.metadata && typeof body.metadata === 'object') {
      for (const [key, val] of Object.entries(body.metadata)) {
        metadata[key] = String(val ?? '').trim();
      }
    }
    const seedLine = String(body.seedLine ?? metadata.seedLine ?? '').trim();
    const availableDate = String(body.availableDate ?? metadata.availableDate ?? '').trim();
    if (seedLine) metadata.seedLine = seedLine;
    if (availableDate) metadata.availableDate = availableDate;

    const campaignId = generateId('camp');
    const campaignName =
      String(body.name ?? '').trim() ||
      (seedLine ? `${seedLine} — ${availableDate || now.slice(0, 10)}` : `${topic.nameEn} — ${now.slice(0, 10)}`);

    // Register campaign on upstream voice server adapter if supported
    let providerCampaignId: string | null = null;
    try {
      const provider = getVoiceProvider();
      if (provider.createCampaign) {
        providerCampaignId = await provider.createCampaign({
          campaignId,
          name: campaignName,
          topic,
          metadata,
        });
      }
    } catch (err) {
      recordErrorLog({
        clientId: client.id,
        campaignId,
        source: 'provider',
        code: 'PROVIDER_CAMPAIGN_INIT_ERROR',
        message: err instanceof Error ? err.message : 'Could not register upstream campaign.',
      });
    }

    const campaign: Campaign = {
      id: campaignId,
      clientId: client.id,
      topicId: topic.id,
      topicNameEn: topic.nameEn,
      topicNameTe: topic.nameTe,
      name: campaignName,
      status: body.startImmediately === false ? 'draft' : 'running',
      metadata,
      seedLine: seedLine || undefined,
      availableDate: availableDate || undefined,
      avgMinutesPerCall: client.avgMinutesPerCall,
      ratePerMinuteInr: client.ratePerMinuteInr,
      estimatedCostInr,
      actualCostInr: 0,
      providerCostInr: 0,
      providerCampaignId,
      contacts: validContacts,
      createdAt: now,
      startedAt: body.startImmediately === false ? null : now,
      completedAt: null,
      updatedAt: now,
    };

    db.campaigns.unshift(campaign);
    saveDb();
    await Promise.all([
      ...pendingContactWrites,
      mirrorDocToFirestore(
        COLLECTIONS.campaigns,
        campaign.id,
        campaign as unknown as Record<string, unknown>,
      ),
    ]);

    const { providerCostInr: _pc, providerCampaignId: _pcid, ...safeCampaign } = campaign;
    return NextResponse.json({
      campaign: user.role === 'admin' ? campaign : safeCampaign,
      client: toSafeClient(client),
    });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
