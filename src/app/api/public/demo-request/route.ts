import { NextResponse } from 'next/server';
import { getFirestoreAdmin } from '@/lib/firebase/admin';
import { generateId } from '@/lib/server/store';
import { normalizeIndianPhone } from '@/types/domain';

/** Public callback request endpoint (stores lead safely in Firestore; never dials unauthenticated). */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim().slice(0, 120);
    const company = String(body.company ?? '').trim().slice(0, 120);
    const sector = String(body.sector ?? 'General').trim().slice(0, 80);
    const phone = normalizeIndianPhone(String(body.phone ?? ''));

    if (!phone) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit Indian mobile number.' },
        { status: 400 },
      );
    }

    const id = generateId('lead');
    const record = {
      id,
      name: name || 'Website Visitor',
      company: company || '—',
      sector: sector || 'General',
      phone,
      source: 'public_home',
      createdAt: new Date().toISOString(),
    };

    const fsDb = getFirestoreAdmin();
    if (fsDb) {
      await fsDb.collection('demo_requests').doc(id).set(record);
    }

    return NextResponse.json({ ok: true, id });
  } catch {
    return NextResponse.json({ error: 'Unable to submit request right now.' }, { status: 500 });
  }
}
