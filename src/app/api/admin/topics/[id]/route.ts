import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated, mirrorDocToFirestore, saveDb } from '@/lib/server/store';
import { COLLECTIONS } from '@/lib/firebase/admin';
import type { TopicFieldDefinition } from '@/types/domain';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await context.params;
  const db = await ensureFirestoreHydrated();
  const topic = db.topics.find((t) => t.id === id);
  if (!topic) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });

  try {
    const body = await req.json();
    if (typeof body.nameEn === 'string' && body.nameEn.trim()) topic.nameEn = body.nameEn.trim();
    if (typeof body.nameTe === 'string') topic.nameTe = body.nameTe.trim();
    if (typeof body.descriptionEn === 'string') topic.descriptionEn = body.descriptionEn.trim();
    if (typeof body.descriptionTe === 'string') topic.descriptionTe = body.descriptionTe.trim();
    if (typeof body.script === 'string') topic.script = body.script;
    if (typeof body.voiceId === 'string' && body.voiceId.trim()) topic.voiceId = body.voiceId.trim();
    if (typeof body.active === 'boolean') topic.active = body.active;
    if (Array.isArray(body.fields)) {
      topic.fields = body.fields as TopicFieldDefinition[];
    }
    topic.updatedAt = new Date().toISOString();
    saveDb();
    await mirrorDocToFirestore(COLLECTIONS.topics, topic.id, topic as unknown as Record<string, unknown>);
    return NextResponse.json({ topic });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
