import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated, generateId, mirrorDocToFirestore, saveDb } from '@/lib/server/store';
import { COLLECTIONS } from '@/lib/firebase/admin';
import type { TopicConfig, TopicFieldDefinition } from '@/types/domain';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const clientId = String(body.clientId ?? '');
    const nameEn = String(body.nameEn ?? '').trim();
    if (!clientId || !nameEn) {
      return NextResponse.json({ error: 'MISSING_FIELDS' }, { status: 400 });
    }

    const db = await ensureFirestoreHydrated();
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) return NextResponse.json({ error: 'CLIENT_NOT_FOUND' }, { status: 404 });

    const now = new Date().toISOString();
    const fields: TopicFieldDefinition[] =
      Array.isArray(body.fields) && body.fields.length > 0
        ? body.fields
        : [
            { key: 'interested', labelEn: 'Interested', labelTe: 'ఆసక్తి', type: 'boolean', showInTable: true },
            { key: 'followUpDate', labelEn: 'Follow-up date', labelTe: 'ఫాలో-అప్ తేదీ', type: 'date', showInTable: true },
          ];

    const topic: TopicConfig = {
      id: generateId('topic'),
      clientId,
      nameEn,
      nameTe: String(body.nameTe ?? nameEn).trim(),
      descriptionEn: String(body.descriptionEn ?? '').trim(),
      descriptionTe: String(body.descriptionTe ?? '').trim(),
      script:
        String(body.script ?? '').trim() ||
        'Greet {{name}} warmly, ask the key questions for this topic, and close politely.',
      voiceId: String(body.voiceId || db.settings.defaultVoiceId || 'voice_warm_female'),
      fields,
      providerAppId:
        typeof body.providerAppId === 'string' && body.providerAppId.trim()
          ? body.providerAppId.trim()
          : null,
      providerAppVersion:
        body.providerAppVersion && Number(body.providerAppVersion) > 0
          ? Math.round(Number(body.providerAppVersion))
          : null,
      providerAgentVars:
        typeof body.providerAgentVars === 'string' && body.providerAgentVars.trim()
          ? body.providerAgentVars.trim()
          : null,
      providerFromNumber:
        typeof body.providerFromNumber === 'string' && body.providerFromNumber.trim()
          ? body.providerFromNumber.trim()
          : null,
      metadataFields: Array.isArray(body.metadataFields)
        ? body.metadataFields
        : [
            {
              key: 'referenceName',
              labelEn: 'Reference / Batch',
              labelTe: 'బ్యాచ్ / రిఫరెన్స్',
              type: 'text',
              placeholderEn: 'e.g. Cycle #2',
              placeholderTe: 'ఉదా. సైకిల్ #2',
              required: false,
            },
            {
              key: 'availableDate',
              labelEn: 'Target date',
              labelTe: 'లక్ష్య తేదీ',
              type: 'date',
              placeholderEn: '',
              placeholderTe: '',
              required: false,
            },
          ],
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    db.topics.push(topic);
    saveDb();
    await mirrorDocToFirestore(COLLECTIONS.topics, topic.id, topic as unknown as Record<string, unknown>);
    return NextResponse.json({ topic }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
