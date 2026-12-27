import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated, saveDb } from '@/lib/server/store';
import type { CampaignStatus } from '@/types/domain';

export async function GET(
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

  const topic = db.topics.find((t) => t.id === campaign.topicId) ?? null;
  if (user.role === 'admin') {
    return NextResponse.json({ campaign, topic });
  }
  const { providerCostInr: _pc, providerCampaignId: _pcid, ...safeCampaign } = campaign;
  return NextResponse.json({ campaign: safeCampaign, topic });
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
      return NextResponse.json({ campaign });
    }

    if (nextStatus === 'running') {
      const client = db.clients.find((c) => c.id === campaign.clientId);
      const remainingQueued = campaign.contacts.filter((cnt) => cnt.callStatus === 'queued').length;
      if (!client || remainingQueued === 0) {
        campaign.status = 'completed';
        campaign.completedAt = now;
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
    if (user.role === 'admin') {
      return NextResponse.json({ campaign });
    }
    const { providerCostInr: _pc, providerCampaignId: _pcid, ...safeCampaign } = campaign;
    return NextResponse.json({ campaign: safeCampaign });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
