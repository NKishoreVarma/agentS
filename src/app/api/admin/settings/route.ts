import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated, mirrorDocToFirestore, saveDb } from '@/lib/server/store';
import { COLLECTIONS } from '@/lib/firebase/admin';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const db = await ensureFirestoreHydrated();
  return NextResponse.json({ settings: db.settings });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const db = await ensureFirestoreHydrated();
    if (typeof body.providerCostPerMinInr === 'number' && body.providerCostPerMinInr >= 0) {
      db.settings.providerCostPerMinInr = Number(body.providerCostPerMinInr.toFixed(2));
    }
    if (typeof body.defaultRatePerMinInr === 'number' && body.defaultRatePerMinInr > 0) {
      db.settings.defaultRatePerMinInr = Number(body.defaultRatePerMinInr.toFixed(2));
    }
    if (typeof body.defaultVoiceId === 'string' && body.defaultVoiceId.trim()) {
      db.settings.defaultVoiceId = body.defaultVoiceId.trim();
    }
    if (typeof body.maxCallDurationSec === 'number' && body.maxCallDurationSec >= 30) {
      db.settings.maxCallDurationSec = Math.round(body.maxCallDurationSec);
    }
    db.settings.updatedAt = new Date().toISOString();
    saveDb();
    await mirrorDocToFirestore(
      COLLECTIONS.settings,
      db.settings.id,
      db.settings as unknown as Record<string, unknown>,
    );
    return NextResponse.json({ settings: db.settings });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
