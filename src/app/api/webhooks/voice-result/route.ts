import { NextResponse } from 'next/server';
import { COLLECTIONS } from '@/lib/firebase/admin';
import {
  applyCallResultAndBill,
  ensureFirestoreHydrated,
  generateId,
  mirrorDocToFirestore,
  recordErrorLog,
} from '@/lib/server/store';
import {
  mapUpstreamCallStatus,
  mapUpstreamExtractedFields,
  normalizeUpstreamTranscript,
  verifyWebhookSignature,
} from '@/lib/server/voice-provider';

/**
 * Server-only webhook endpoint receiving completed call outcomes from the upstream
 * voice engine. Supports both our internal normalized payload and the upstream
 * attempt webhook payload (attempt_id, interaction_id, connectivity_status,
 * duration, final_agent_variables, interaction_transcript).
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

  const campaignId = String(payload.campaignId ?? payload.externalCampaignId ?? payload.campaign_id ?? '').trim();
  const externalCallId = String(payload.externalCallId ?? payload.callId ?? '').trim();
  const attemptId = String(payload.attempt_id ?? payload.providerCallId ?? payload.id ?? externalCallId).trim();
  const interactionId =
    typeof payload.interaction_id === 'string' && payload.interaction_id.trim()
      ? payload.interaction_id.trim()
      : null;

  const rawPhone = String(
    payload.to ?? payload.phone ?? payload.user_phone_number ?? payload.user_contact ?? '',
  );
  const phone = rawPhone.replace(/\D/g, '').slice(-10);

  const db = await ensureFirestoreHydrated();
  const matchContact = (cnt: { callId?: string; providerCallId?: string | null; phone: string }) =>
    (externalCallId && cnt.callId === externalCallId) ||
    (attemptId && cnt.providerCallId === attemptId) ||
    (phone && cnt.phone.replace(/\D/g, '').slice(-10) === phone);

  const campaign =
    db.campaigns.find((c) => c.id === campaignId || (campaignId && c.providerCampaignId === campaignId)) ??
    // Prefer a campaign with a contact still marked `calling` when matching by phone
    db.campaigns.find((c) => c.contacts.some((cnt) => cnt.callStatus === 'calling' && matchContact(cnt))) ??
    db.campaigns.find((c) => c.contacts.some(matchContact));

  if (!campaign) {
    recordErrorLog({
      source: 'webhook',
      code: 'CAMPAIGN_NOT_FOUND',
      message: `Webhook could not match campaign (${campaignId || attemptId || externalCallId || phone}).`,
    });
    return NextResponse.json({ error: 'CAMPAIGN_NOT_FOUND' }, { status: 404 });
  }

  let contactIndex = campaign.contacts.findIndex(
    (cnt) =>
      (externalCallId && cnt.callId === externalCallId) ||
      (attemptId && cnt.providerCallId === attemptId),
  );
  if (contactIndex === -1 && phone) {
    contactIndex = campaign.contacts.findIndex(
      (cnt) => cnt.callStatus === 'calling' && cnt.phone.replace(/\D/g, '').slice(-10) === phone,
    );
  }
  if (contactIndex === -1 && phone) {
    contactIndex = campaign.contacts.findIndex(
      (cnt) => cnt.phone.replace(/\D/g, '').slice(-10) === phone,
    );
  }

  if (contactIndex === -1) {
    recordErrorLog({
      clientId: campaign.clientId,
      campaignId: campaign.id,
      source: 'webhook',
      code: 'CONTACT_NOT_FOUND',
      message: `Webhook contact not found in campaign ${campaign.id} (${attemptId || externalCallId || phone}).`,
    });
    return NextResponse.json({ error: 'CONTACT_NOT_FOUND' }, { status: 404 });
  }

  const rawVars =
    payload.final_agent_variables ?? payload.agent_variables ?? payload.extractedFields ?? {};
  const durationSeconds = Number(
    payload.connectedSeconds ?? payload.durationSeconds ?? payload.duration_in_seconds ?? payload.duration ?? 0,
  );
  const rawStatus = payload.callStatus ?? payload.connectivity_status ?? payload.status ?? 'answered';
  const mappedStatus = mapUpstreamCallStatus(rawStatus, rawVars, durationSeconds);

  // If upstream sends an intermediate ringing/in_progress event, acknowledge without billing
  if (!mappedStatus) {
    return NextResponse.json({ ok: true, pending: true });
  }

  const extractedFields = mapUpstreamExtractedFields(rawVars);
  const transcript = normalizeUpstreamTranscript(
    payload.transcript ?? payload.interaction_transcript ?? payload.original_transcript,
  );

  const contact = campaign.contacts[contactIndex];
  const callId = contact.callId || generateId('call');
  contact.callId = callId;

  const directRecordingUrl =
    typeof payload.recordingUrl === 'string' && payload.recordingUrl.trim()
      ? payload.recordingUrl.trim()
      : null;
  const recordingUrl =
    directRecordingUrl || (interactionId ? `/api/calls/recording/${encodeURIComponent(callId)}` : null);

  const errorMessageRaw = String(payload.errorMessage ?? payload.failure_reason ?? '').trim();
  const errorMessage =
    errorMessageRaw && errorMessageRaw !== 'NO_FAILURE_REASON' ? errorMessageRaw : null;

  try {
    const { callRecord } = applyCallResultAndBill({
      campaign,
      contactIndex,
      callStatus: mappedStatus,
      durationSeconds,
      extractedFields,
      transcript,
      recordingUrl,
      providerCallId: attemptId || contact.providerCallId || null,
      interactionId,
      errorMessage,
    });

    await Promise.all([
      mirrorDocToFirestore(
        COLLECTIONS.calls,
        callRecord.id,
        callRecord as unknown as Record<string, unknown>,
      ),
      mirrorDocToFirestore(
        COLLECTIONS.campaigns,
        campaign.id,
        campaign as unknown as Record<string, unknown>,
      ),
    ]);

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
