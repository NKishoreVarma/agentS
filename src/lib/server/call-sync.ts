import { COLLECTIONS } from '@/lib/firebase/admin';
import {
  applyCallResultAndBill,
  ensureFirestoreHydrated,
  generateId,
  mirrorDocToFirestore,
  saveDb,
} from '@/lib/server/store';
import {
  fetchRecentUpstreamCalls,
  isVoiceAnalyticsConfigured,
  mapUpstreamCallStatus,
  mapUpstreamExtractedFields,
  type UpstreamAnalyticsAttempt,
} from '@/lib/server/voice-provider';
import type { Campaign, CampaignContact, UserRole } from '@/types/domain';

let lastSyncMs = 0;
let inflightSync: Promise<number> | null = null;
const MIN_SYNC_INTERVAL_MS = 4_000;
const MATCH_LOOKBACK_MS = 120_000;

/**
 * Strips server-only pricing and upstream provider identifiers before returning
 * campaign data to non-admin client dashboards.
 */
export function sanitizeCampaignForRole(campaign: Campaign, role: UserRole) {
  if (role === 'admin') return campaign;
  const {
    providerCostInr: _pc,
    providerCampaignId: _pcid,
    contacts,
    ...rest
  } = campaign;
  const safeContacts: CampaignContact[] = contacts.map((cnt) => {
    const {
      providerCallId: _pcall,
      interactionId: _intId,
      dispatchedAt: _disp,
      ...safeCnt
    } = cnt;
    return safeCnt;
  });
  return { ...rest, contacts: safeContacts };
}

/**
 * Syncs any contacts stuck in `calling` (or `running` campaigns with zero queued/calling left)
 * against the server-only voice analytics API. Safe to call on GET /api/campaigns and
 * GET /api/campaigns/[id]: fast no-op when no calls are pending, throttled to once per 4s.
 */
export async function syncPendingCampaignCalls(
  campaigns: Campaign[],
  options?: { force?: boolean },
): Promise<number> {
  if (campaigns.length === 0) return 0;

  // First close any running campaign that genuinely has zero queued & zero calling contacts
  const now = new Date().toISOString();
  let closedCount = 0;
  for (const camp of campaigns) {
    if (camp.status === 'running') {
      const hasPending = camp.contacts.some(
        (cnt) => cnt.callStatus === 'queued' || cnt.callStatus === 'calling',
      );
      if (!hasPending) {
        camp.status = 'completed';
        camp.completedAt = camp.completedAt || now;
        camp.updatedAt = now;
        closedCount += 1;
        saveDb();
        await mirrorDocToFirestore(
          COLLECTIONS.campaigns,
          camp.id,
          camp as unknown as Record<string, unknown>,
        );
      }
    }
  }

  // Collect all contacts currently waiting for outcome
  const pendingTargets: Array<{ campaign: Campaign; contactIndex: number; refMs: number }> = [];
  for (const camp of campaigns) {
    camp.contacts.forEach((cnt, idx) => {
      if (cnt.callStatus === 'calling') {
        const refRaw = cnt.dispatchedAt || camp.startedAt || camp.createdAt;
        const parsedRef = Date.parse(refRaw);
        pendingTargets.push({
          campaign: camp,
          contactIndex: idx,
          refMs: Number.isFinite(parsedRef) ? parsedRef : Date.now(),
        });
      }
    });
  }

  if (pendingTargets.length === 0) return closedCount;
  if (!isVoiceAnalyticsConfigured()) return closedCount;

  const currentMs = Date.now();
  if (!options?.force && currentMs - lastSyncMs < MIN_SYNC_INTERVAL_MS) {
    return closedCount;
  }

  if (inflightSync) {
    return inflightSync;
  }

  inflightSync = (async () => {
    lastSyncMs = Date.now();
    let updated = closedCount;
    try {
      const db = await ensureFirestoreHydrated();
      const earliestRef = Math.min(...pendingTargets.map((t) => t.refMs));
      const fromIso = new Date(earliestRef - 60 * 60 * 1000).toISOString();
      const toIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      const attempts = await fetchRecentUpstreamCalls(fromIso, toIso);
      if (attempts.length === 0) return updated;

      // Track attempts already claimed by existing finalized calls or during this pass
      const claimedAttemptIds = new Set<string>();
      const claimedInteractionIds = new Set<string>();
      for (const call of db.calls) {
        if (call.webhookProcessed) {
          if (call.providerCallId) claimedAttemptIds.add(call.providerCallId);
          if (call.interactionId) claimedInteractionIds.add(call.interactionId);
        }
      }

      // Sort oldest-first so repeated calls to the same number match chronologically 1-to-1
      pendingTargets.sort((a, b) => a.refMs - b.refMs);

      const usedInPass = new Set<UpstreamAnalyticsAttempt>();
      const pickAttempt = (target: (typeof pendingTargets)[number]): UpstreamAnalyticsAttempt | null => {
        const contact = target.campaign.contacts[target.contactIndex];
        // 1. Exact match by providerCallId (attempt_id)
        if (contact.providerCallId) {
          const exact = attempts.find(
            (a) =>
              !usedInPass.has(a) &&
              (a.attemptId === contact.providerCallId || a.interactionId === contact.providerCallId),
          );
          if (exact) return exact;
        }

        // 2. Fallback for legacy calls missing providerCallId: match normalized phone + closest timestamp
        const contactLast10 = contact.phone.replace(/\D/g, '').slice(-10);
        if (!contactLast10) return null;

        const candidates = attempts.filter((a) => {
          if (usedInPass.has(a)) return false;
          if (a.attemptId && claimedAttemptIds.has(a.attemptId)) return false;
          if (a.interactionId && claimedInteractionIds.has(a.interactionId)) return false;
          if (a.phoneLast10 !== contactLast10) return false;
          if (a.attemptedAtMs > 0 && a.attemptedAtMs < target.refMs - MATCH_LOOKBACK_MS) {
            return false;
          }
          // Avoid stealing an attempt dispatched much later (> 2h) unless exact providerCallId matches
          if (a.attemptedAtMs > 0 && a.attemptedAtMs > target.refMs + 2 * 60 * 60 * 1000) {
            return false;
          }
          return true;
        });

        if (candidates.length === 0) return null;
        candidates.sort(
          (a, b) => Math.abs(a.attemptedAtMs - target.refMs) - Math.abs(b.attemptedAtMs - target.refMs),
        );
        return candidates[0];
      };

      for (const target of pendingTargets) {
        const match = pickAttempt(target);
        if (!match) continue;

        const mappedStatus = mapUpstreamCallStatus(
          match.connectivityStatus,
          match.agentVariables,
          match.durationSeconds,
        );
        if (!mappedStatus) continue; // still in progress

        usedInPass.add(match);
        if (match.attemptId) claimedAttemptIds.add(match.attemptId);
        if (match.interactionId) claimedInteractionIds.add(match.interactionId);

        const contact = target.campaign.contacts[target.contactIndex];
        const callId = contact.callId || generateId('call');
        contact.callId = callId;

        const extractedFields = mapUpstreamExtractedFields(match.agentVariables);
        const recordingUrl = match.interactionId
          ? `/api/calls/recording/${encodeURIComponent(callId)}`
          : null;

        const { callRecord } = applyCallResultAndBill({
          campaign: target.campaign,
          contactIndex: target.contactIndex,
          callStatus: mappedStatus,
          durationSeconds: match.durationSeconds,
          extractedFields,
          transcript: match.transcript,
          recordingUrl,
          providerCallId: match.attemptId || contact.providerCallId || null,
          interactionId: match.interactionId,
          errorMessage: match.failureReason,
        });

        await Promise.all([
          mirrorDocToFirestore(
            COLLECTIONS.calls,
            callRecord.id,
            callRecord as unknown as Record<string, unknown>,
          ),
          mirrorDocToFirestore(
            COLLECTIONS.campaigns,
            target.campaign.id,
            target.campaign as unknown as Record<string, unknown>,
          ),
        ]);
        updated += 1;
      }
    } catch (err) {
      console.error('[ScaleAgent] Call analytics sync failed:', err);
    } finally {
      inflightSync = null;
    }
    return updated;
  })();

  return inflightSync;
}
