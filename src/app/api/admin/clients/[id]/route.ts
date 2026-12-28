import { NextResponse } from 'next/server';
import { getSessionUser, hashPassword } from '@/lib/server/auth';
import {
  appendWalletLedgerEntry,
  deleteClientCascade,
  ensureFirestoreHydrated,
  mirrorDocToFirestore,
  saveDb,
  toSafeClient,
} from '@/lib/server/store';
import { COLLECTIONS } from '@/lib/firebase/admin';
import type { CallLanguage } from '@/types/domain';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = await ensureFirestoreHydrated({ force: true });
  const client = db.clients.find((c) => c.id === id);
  if (!client) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  try {
    const body = await req.json();
    const now = new Date().toISOString();

    if (typeof body.ratePerMinuteInr === 'number' && body.ratePerMinuteInr > 0) {
      client.ratePerMinuteInr = Number(body.ratePerMinuteInr.toFixed(2));
    }
    if (typeof body.avgMinutesPerCall === 'number' && body.avgMinutesPerCall > 0) {
      client.avgMinutesPerCall = Number(body.avgMinutesPerCall.toFixed(2));
    }
    if (Array.isArray(body.enabledLanguages) && body.enabledLanguages.length > 0) {
      client.enabledLanguages = body.enabledLanguages as CallLanguage[];
    }

    const pendingWrites: Promise<void>[] = [];
    const userRec = db.users.find((u) => u.clientId === client.id);
    if (typeof body.active === 'boolean') {
      client.active = body.active;
      if (userRec) {
        userRec.active = body.active;
        userRec.updatedAt = now;
        pendingWrites.push(
          mirrorDocToFirestore(COLLECTIONS.users, userRec.id, userRec as unknown as Record<string, unknown>),
        );
      }
    }
    if (typeof body.activeTopicId === 'string') {
      const exists = db.topics.some((t) => t.id === body.activeTopicId && t.clientId === client.id);
      if (exists) client.activeTopicId = body.activeTopicId;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.length >= 6) {
      const newHash = hashPassword(body.newPassword);
      client.passwordHash = newHash;
      if (userRec) {
        userRec.passwordHash = newHash;
        userRec.updatedAt = now;
        pendingWrites.push(
          mirrorDocToFirestore(COLLECTIONS.users, userRec.id, userRec as unknown as Record<string, unknown>),
        );
      }
    }

    if (typeof body.adjustAmountInr === 'number' && body.adjustAmountInr !== 0) {
      const delta = Number(body.adjustAmountInr.toFixed(2));
      const tx = appendWalletLedgerEntry({
        client,
        type: delta >= 0 ? 'credit' : 'debit',
        amountInr: Math.abs(delta),
        description:
          String(body.adjustReason ?? '').trim() ||
          (delta >= 0 ? 'Admin wallet top-up' : 'Admin wallet adjustment'),
        createdBy: user.loginId,
      });
      pendingWrites.push(
        mirrorDocToFirestore(COLLECTIONS.walletLedger, tx.id, tx as unknown as Record<string, unknown>),
        mirrorDocToFirestore(COLLECTIONS.clients, client.id, client as unknown as Record<string, unknown>),
      );
    } else {
      client.updatedAt = now;
      saveDb();
      pendingWrites.push(
        mirrorDocToFirestore(COLLECTIONS.clients, client.id, client as unknown as Record<string, unknown>),
      );
    }
    await Promise.all(pendingWrites);

    return NextResponse.json({
      client: toSafeClient(client),
      transactions: db.transactions
        .filter((tx) => tx.clientId === client.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 30),
    });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'INVALID_CLIENT_ID' }, { status: 400 });
  }

  try {
    const db = await ensureFirestoreHydrated({ force: true });
    const exists = db.clients.some((c) => c.id === id);
    if (!exists) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const result = await deleteClientCascade(id);
    if (!result.deleted) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      deletedClientId: id,
      counts: result.counts,
    });
  } catch (err) {
    console.error('[ScaleAgent] Failed to delete client:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
