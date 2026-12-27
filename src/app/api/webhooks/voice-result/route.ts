import { NextResponse } from 'next/server';
import { applyCallResultAndBill, ensureFirestoreHydrated, recordErrorLog } from '@/lib/server/store';
import { verifyWebhookSignature } from '@/lib/server/voice-provider';
import type { CallStatus, TranscriptTurn } from '@/types/domain';

const ALLOWED_STATUSES: CallStatus[] = [
  'answered',
  'interested',
  'not_interested',
  'no_answer',
  'failed',
];

/**
 * Server-only webhook endpoint receiving completed call outcomes from the upstream
 * voice engine. Verifies HMAC-SHA256 signature, saves outcome/recording/transcript,
 * bills connected minutes rounded UP, records provider cost & margin, and appends
 * an immutable entry to wallet_ledger.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature =
    req.headers.get('x-webhook-signature') ||
    req.headers.get('x-signature') ||
    null;

  if (!verifyWebhookSignature(rawBody, signature)) {
    recordErrorLog({
      source: 'webhook',
      code: 'INVALID_SIGNATURE',
      message: 'Rejected unsigned or invalidly signed voice webhook payload.',
    });
    return NextResponse.json({ error: 'INVALID_SIGNATURE' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    recordErrorLog({
      source: 'webhook',
      code: 'MALFORMED_JSON',
      message: 'Received malformed JSON in voice webhook.',
    });
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 });
  }

  const campaignId = String(payload.campaignId ?? payload.externalCampaignId ?? '').trim();
  const externalCallId = String(payload.externalCallId ?? payload.callId ?? '').trim();
  const providerCallId = String(payload.providerCallId ?? payload.id ?? externalCallId).trim();
  const phone = String(payload.to ?? payload.phone ?? '').replace(/\D/g, '').slice(-10);

  const db = await ensureFirestoreHydrated();
  const campaign =
    db.campaigns.find((c) => c.id === campaignId || c.providerCampaignId === campaignId) ??
    db.campaigns.find((c) =>
      c.contacts.some((cnt) => (externalCallId && cnt.callId === externalCallId) || (phone && cnt.phone === phone)),
    );

  if (!campaign) {
    recordErrorLog({
      source: 'webhook',
      code: 'CAMPAIGN_NOT_FOUND',
      message: `Webhook could not match campaign (${campaignId || externalCallId || phone}).`,
    });
    return NextResponse.json({ error: 'CAMPAIGN_NOT_FOUND' }, { status: 404 });
  }

  const contactIndex = campaign.contacts.findIndex(
    (cnt) =>
      (externalCallId && cnt.callId === externalCallId) ||
      (phone && cnt.phone === phone),
  );

  if (contactIndex === -1) {
    recordErrorLog({
      clientId: campaign.clientId,
      campaignId: campaign.id,
      source: 'webhook',
      code: 'CONTACT_NOT_FOUND',
      message: `Webhook contact not found in campaign ${campaign.id} (${externalCallId || phone}).`,
    });
    return NextResponse.json({ error: 'CONTACT_NOT_FOUND' }, { status: 404 });
  }

  const rawStatus = String(payload.callStatus ?? payload.status ?? 'answered').toLowerCase() as CallStatus;
  const callStatus: CallStatus = ALLOWED_STATUSES.includes(rawStatus) ? rawStatus : 'answered';
  const durationSeconds = Number(payload.connectedSeconds ?? payload.durationSeconds ?? 0);
  const extractedFields =
    payload.extractedFields && typeof payload.extractedFields === 'object'
      ? (payload.extractedFields as Record<string, string | number | boolean | null>)
      : {};
  const transcript = Array.isArray(payload.transcript)
    ? (payload.transcript as TranscriptTurn[])
    : [];
  const recordingUrl =
    typeof payload.recordingUrl === 'string' && payload.recordingUrl.trim()
      ? payload.recordingUrl.trim()
      : null;
  const errorMessage =
    typeof payload.errorMessage === 'string' ? payload.errorMessage : null;

  try {
    const { callRecord } = applyCallResultAndBill({
      campaign,
      contactIndex,
      callStatus,
      durationSeconds,
      extractedFields,
      transcript,
      recordingUrl,
      providerCallId,
      errorMessage,
    });

    return NextResponse.json({
      ok: true,
      callId: callRecord.id,
      billableMinutes: callRecord.billableMinutes,
      chargedInr: callRecord.clientChargeInr,
    });
  } catch (err) {
    recordErrorLog({
      clientId: campaign.clientId,
      campaignId: campaign.id,
      source: 'billing',
      code: 'WEBHOOK_BILLING_ERROR',
      message: err instanceof Error ? err.message : 'Failed to process call webhook.',
    });
    return NextResponse.json({ error: 'PROCESSING_FAILED' }, { status: 500 });
  }
}
