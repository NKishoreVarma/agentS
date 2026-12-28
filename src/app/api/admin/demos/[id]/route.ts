import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { getFirestoreAdmin } from '@/lib/firebase/admin';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const { id } = await context.params;
  const fsDb = getFirestoreAdmin();
  if (fsDb) {
    await fsDb.collection('demo_topics').doc(id).delete();
  }
  return NextResponse.json({ ok: true });
}
