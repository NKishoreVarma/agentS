import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { generateId } from '@/lib/server/store';
import { getFirestoreAdmin } from '@/lib/firebase/admin';
import type { CallLanguage, DemoCallRecord, DemoTopicRecord } from '@/types/domain';

const DEMO_TOPICS_COL = 'demo_topics';
const DEMO_CALLS_COL = 'demo_calls';

// In-memory fallback only if Firestore Admin is not configured
const memTopics: DemoTopicRecord[] = [];
const memCalls: DemoCallRecord[] = [];

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const fsDb = getFirestoreAdmin();
  if (!fsDb) {
    return NextResponse.json({ topics: memTopics, calls: memCalls });
  }

  try {
    const [topicsSnap, callsSnap] = await Promise.all([
      fsDb.collection(DEMO_TOPICS_COL).get(),
      fsDb.collection(DEMO_CALLS_COL).get(),
    ]);
    const topics = topicsSnap.docs
      .map((d) => d.data() as DemoTopicRecord)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const calls = callsSnap.docs
      .map((d) => d.data() as DemoCallRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30);

    return NextResponse.json({ topics, calls });
  } catch (err) {
    console.error('[ScaleAgent] Failed to load demo data:', err);
    return NextResponse.json({ topics: [], calls: [] });
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const topicName = String(body.topicName ?? '').trim();
    const businessName = String(body.businessName ?? '').trim() || 'Scale Agent Demo';
    const sector = String(body.sector ?? '').trim() || 'General';
    const language = (String(body.language ?? 'te') as CallLanguage) || 'te';
    const rawSteps: unknown[] = Array.isArray(body.steps) ? (body.steps as unknown[]) : [];
    const steps: string[] = rawSteps.map((s) => String(s ?? '').trim()).filter(Boolean);

    if (!topicName || steps.length === 0) {
      return NextResponse.json(
        { error: 'Please enter a topic name and at least one speaking step.' },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const existingId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null;
    const id = existingId || generateId('demo');

    const record: DemoTopicRecord = {
      id,
      topicName,
      businessName,
      sector,
      language,
      steps,
      createdAt: typeof body.createdAt === 'string' ? body.createdAt : now,
      updatedAt: now,
    };

    const fsDb = getFirestoreAdmin();
    if (fsDb) {
      await fsDb.collection(DEMO_TOPICS_COL).doc(id).set(record, { merge: true });
    } else {
      const idx = memTopics.findIndex((t) => t.id === id);
      if (idx >= 0) memTopics[idx] = record;
      else memTopics.unshift(record);
    }

    return NextResponse.json({ topic: record }, { status: existingId ? 200 : 201 });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
