import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import {
  applyCallResultAndBill,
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

/**
 * Dispatches exactly ONE queued contact for a running campaign through the server-side
 * voice engine adapter. In simulated mode, finalizes outcome and bills connected minutes
 * rounded UP immediately; in async live mode, awaits /api/webhooks/voice-result.
 */
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const { id } = await context.params;
  const db = await ensureFirestoreHydrated();
  const campaign = db.campaigns.find((c) => c.id === id);
  if (!campaign) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (user.role !== 'admin' && campaign.clientId !== user.clientId) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const client = db.clients.find((c) => c.id === campaign.clientId);
  const topic = db.topics.find((t) => t.id === campaign.topicId);
  if (!client || !topic) {
    return NextResponse.json({ error: 'CONFIG_MISSING' }, { status: 400 });
  }

  if (campaign.status !== 'running') {
    await syncPendingCampaignCalls([campaign]);
    return NextResponse.json({
      campaign: sanitizeCampaignForRole(campaign, user.role),
      client: toSafeClient(client),
      processed: false,
    });
  }

  const nextIndex = campaign.contacts.findIndex((cnt) => cnt.callStatus === 'queued');
  const now = new Date().toISOString();

  if (nextIndex === -1) {
    await syncPendingCampaignCalls([campaign]);
    const stillCalling = campaign.contacts.some((cnt) => cnt.callStatus === 'calling');
    if (!stillCalling && campaign.status === 'running') {
      campaign.status = 'completed';
      campaign.completedAt = now;
      campaign.updatedAt = now;
      saveDb();
      await mirrorDocToFirestore(
        COLLECTIONS.campaigns,
        campaign.id,
        campaign as unknown as Record<string, unknown>,
      );
    }
    return NextResponse.json({
      campaign: sanitizeCampaignForRole(campaign, user.role),
      client: toSafeClient(client),
      processed: false,
      awaitingWebhook: stillCalling,
    });
  }

  // Stop gracefully if wallet balance cannot cover 1 minimum rounded-up minute
  if (client.balanceInr < campaign.ratePerMinuteInr) {
    campaign.status = 'paused';
    campaign.updatedAt = now;
    recordErrorLog({
      clientId: client.id,
      campaignId: campaign.id,
      source: 'billing',
      code: 'LOW_BALANCE_AUTO_PAUSE',
      message: `Paused campaign "${campaign.name}" — balance ${client.balanceInr} INR < 1 min rate ${campaign.ratePerMinuteInr} INR.`,
    });
    saveDb();
    return NextResponse.json({
      campaign,
      client: toSafeClient(client),
      processed: false,
      error: 'INSUFFICIENT_BALANCE',
    });
  }

  const contact = campaign.contacts[nextIndex];
  const callId = contact.callId || generateId('call');
  contact.callId = callId;

  const provider = getVoiceProvider();

  try {
    const result = await provider.placeCall({
      callId,
      campaignId: campaign.id,
      providerCampaignId: campaign.providerCampaignId,
      companyName: client.companyName,
      contactName: contact.name,
      phone: contact.phone,
      language: contact.language,
      voiceId: topic.voiceId || db.settings.defaultVoiceId || 'voice_warm_female',
      topic,
      metadata: campaign.metadata,
      seedLine: campaign.seedLine,
      availableDate: campaign.availableDate,
      contactIndex: nextIndex,
    });

    if (result.pendingWebhook) {
      contact.callStatus = 'calling';
      contact.providerCallId = result.providerCallId;
      contact.providerAppId = topic.providerAppId || null;
      contact.dispatchedAt = now;
      campaign.updatedAt = now;
      saveDb();
      await mirrorDocToFirestore(
        COLLECTIONS.campaigns,
        campaign.id,
        campaign as unknown as Record<string, unknown>,
      );
      return NextResponse.json({
        campaign: sanitizeCampaignForRole(campaign, user.role),
        client: toSafeClient(client),
        processed: false,
        awaitingWebhook: true,
        callId,
      });
    }

    const { callRecord, client: updatedClient } = applyCallResultAndBill({
      campaign,
      contactIndex: nextIndex,
      callStatus: result.callStatus,
      durationSeconds: result.durationSeconds,
      extractedFields: result.extractedFields,
      transcript: result.transcript,
      recordingUrl: result.recordingUrl,
      providerCallId: result.providerCallId,
    });

    return NextResponse.json({
      campaign: sanitizeCampaignForRole(campaign, user.role),
      client: toSafeClient(updatedClient),
      processed: true,
      lastContactId: contact.id,
      billableMinutes: callRecord.billableMinutes,
      chargedInr: callRecord.clientChargeInr,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'CALL_FAILED';
    applyCallResultAndBill({
      campaign,
      contactIndex: nextIndex,
      callStatus: 'failed',
      durationSeconds: 0,
      extractedFields: {},
      transcript: [],
      recordingUrl: null,
      errorMessage: errMsg,
    });
    return NextResponse.json(
      {
        error: errMsg,
        campaign: sanitizeCampaignForRole(campaign, user.role),
        client: toSafeClient(client),
      },
      { status: 500 },
    );
  }
}
