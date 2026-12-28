import { NextResponse } from 'next/server';
import { COLLECTIONS } from '@/lib/firebase/admin';
import { getSessionUser } from '@/lib/server/auth';
import {
  createClientWithTopic,
  ensureFirestoreHydrated,
  mirrorDocToFirestore,
  toSafeClient,
} from '@/lib/server/store';
import type { CallLanguage, TopicFieldDefinition } from '@/types/domain';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const loginId = String(body.loginId ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const companyName = String(body.companyName ?? '').trim();
    const sectorEn = String(body.sectorEn ?? '').trim();

    if (!loginId || !password || !companyName || !sectorEn) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json({ error: 'WEAK_PASSWORD' }, { status: 400 });
    }

    const db = await ensureFirestoreHydrated({ force: true });
    if (
      loginId === db.adminAccount.loginId.toLowerCase() ||
      db.users.some((u) => u.loginId.toLowerCase() === loginId) ||
      db.clients.some((c) => c.loginId.toLowerCase() === loginId)
    ) {
      return NextResponse.json({ error: 'LOGIN_ID_TAKEN' }, { status: 409 });
    }

    const enabledLanguages: CallLanguage[] = Array.isArray(body.enabledLanguages)
      ? (body.enabledLanguages as CallLanguage[])
      : ['te', 'en', 'hi'];

    const fields: TopicFieldDefinition[] =
      Array.isArray(body.fields) && body.fields.length > 0
        ? body.fields
        : [
            { key: 'interested', labelEn: 'Interested', labelTe: 'ఆసక్తి', type: 'boolean', showInTable: true },
            { key: 'followUpDate', labelEn: 'Follow-up date', labelTe: 'ఫాలో-అప్ తేదీ', type: 'date', showInTable: true },
            { key: 'notes', labelEn: 'Summary', labelTe: 'సారాంశం', type: 'text', showInTable: true },
          ];

    const { client, user: newUser, topic } = createClientWithTopic({
      loginId,
      password,
      companyName,
      sectorEn,
      sectorTe: String(body.sectorTe ?? sectorEn),
      contactName: String(body.contactName ?? companyName),
      phone: String(body.phone ?? ''),
      balanceInr: Number(body.balanceInr ?? 0),
      ratePerMinuteInr: Number(body.ratePerMinuteInr ?? 3.5),
      avgMinutesPerCall: Number(body.avgMinutesPerCall ?? 1.5),
      enabledLanguages,
      topicNameEn: String(body.topicNameEn ?? 'General Outreach'),
      topicNameTe: String(body.topicNameTe ?? body.topicNameEn ?? 'సాధారణ కాల్స్'),
      script:
        String(body.script ?? '').trim() ||
        'Greet {{name}} warmly, explain the purpose of the call clearly, capture interest and key preferences, and close politely.',
      fields,
    });

    // Await durable Firestore persistence before returning on serverless (Vercel)
    const writes: Promise<void>[] = [
      mirrorDocToFirestore(COLLECTIONS.clients, client.id, client as unknown as Record<string, unknown>),
      mirrorDocToFirestore(COLLECTIONS.users, newUser.id, newUser as unknown as Record<string, unknown>),
      mirrorDocToFirestore(COLLECTIONS.topics, topic.id, topic as unknown as Record<string, unknown>),
    ];
    const openingTx = db.transactions.find(
      (tx) => tx.clientId === client.id && tx.description === 'Opening wallet balance',
    );
    if (openingTx) {
      writes.push(
        mirrorDocToFirestore(
          COLLECTIONS.walletLedger,
          openingTx.id,
          openingTx as unknown as Record<string, unknown>,
        ),
      );
    }
    await Promise.all(writes);

    return NextResponse.json({ client: toSafeClient(client), topic }, { status: 201 });
  } catch (err) {
    console.error('[ScaleAgent] Failed to create client:', err);
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
