import { NextResponse } from 'next/server';
import { COLLECTIONS } from '@/lib/firebase/admin';
import { getSessionUser } from '@/lib/server/auth';
import {
  sanitizeCampaignForRole,
  sanitizeTopicForRole,
  syncPendingCampaignCalls,
} from '@/lib/server/call-sync';
import { ensureFirestoreHydrated, mirrorDocToFirestore, saveDb } from '@/lib/server/store';
import type { CampaignStatus } from '@/types/domain';

export async function GET(
  req: Request,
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

  const url = new URL(req.url);
  const forceSync = url.searchParams.get('sync') === '1';
  await syncPendingCampaignCalls([campaign], { force: forceSync });

  const topic = db.topics.find((t) => t.id === campaign.topicId) ?? null;
  return NextResponse.json({
    campaign: sanitizeCampaignForRole(campaign, user.role),
    topic: sanitizeTopicForRole(topic, user.role),
  });
}

export async function PATCH(
  req: Request,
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

  try {
    const body = await req.json();
    const action = String(body?.action ?? '');
    const now = new Date().toISOString();

    const allowedActions: Record<string, CampaignStatus> = {
      start: 'running',
      resume: 'running',
      pause: 'paused',
      stop: 'stopped',
    };

    const nextStatus = allowedActions[action];
    if (!nextStatus) {
      return NextResponse.json({ error: 'INVALID_ACTION' }, { status: 400 });
    }

    if (campaign.status === 'completed' || campaign.status === 'stopped') {
      return NextResponse.json({ campaign: sanitizeCampaignForRole(campaign, user.role) });
    }

    if (nextStatus === 'running') {
      const client = db.clients.find((c) => c.id === campaign.clientId);
      const remainingQueued = campaign.contacts.filter((cnt) => cnt.callStatus === 'queued').length;
      const remainingCalling = campaign.contacts.filter((cnt) => cnt.callStatus === 'calling').length;
      if (!client || (remainingQueued === 0 && remainingCalling === 0)) {
        campaign.status = 'completed';
        campaign.completedAt = now;
      } else if (remainingQueued === 0 && remainingCalling > 0) {
        campaign.status = 'running';
        if (!campaign.startedAt) campaign.startedAt = now;
      } else {
        const minCallCost = campaign.ratePerMinuteInr * 0.5;
        if (client.balanceInr < minCallCost) {
          return NextResponse.json({ error: 'INSUFFICIENT_BALANCE' }, { status: 402 });
        }
        campaign.status = 'running';
        if (!campaign.startedAt) campaign.startedAt = now;
      }
    } else {
      campaign.status = nextStatus;
      if (nextStatus === 'stopped') {
        campaign.completedAt = now;
      }
    }

    campaign.updatedAt = now;
    saveDb();
    await mirrorDocToFirestore(
      COLLECTIONS.campaigns,
      campaign.id,
      campaign as unknown as Record<string, unknown>,
    );
    return NextResponse.json({ campaign: sanitizeCampaignForRole(campaign, user.role) });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
