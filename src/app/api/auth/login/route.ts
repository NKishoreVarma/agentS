import { NextResponse } from 'next/server';
import { ensureFirestoreHydrated } from '@/lib/server/store';
import { setSessionCookie, verifyPassword } from '@/lib/server/auth';
import type { SessionUser } from '@/types/domain';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const loginId = String(body?.loginId ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!loginId || !password) {
      return NextResponse.json({ error: 'MISSING_CREDENTIALS' }, { status: 400 });
    }

    let db = await ensureFirestoreHydrated();

    // Primary lookup against canonical `users` collection (hashed passwords).
    // If not found or password changed on another serverless instance, force-refresh once from Firestore.
    let userRec = db.users.find((u) => u.loginId.toLowerCase() === loginId);
    if (!userRec || !verifyPassword(password, userRec.passwordHash)) {
      db = await ensureFirestoreHydrated({ force: true });
      userRec = db.users.find((u) => u.loginId.toLowerCase() === loginId);
    }

    if (!userRec || !verifyPassword(password, userRec.passwordHash)) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    if (!userRec.active) {
      return NextResponse.json({ error: 'ACCOUNT_DISABLED' }, { status: 403 });
    }

    if (userRec.role === 'client') {
      const client = db.clients.find((c) => c.id === userRec.clientId);
      if (!client || !client.active) {
        return NextResponse.json({ error: 'ACCOUNT_DISABLED' }, { status: 403 });
      }
    }

    const user: SessionUser = {
      id: userRec.id,
      loginId: userRec.loginId,
      role: userRec.role,
      displayName: userRec.displayName,
      clientId: userRec.clientId,
    };
    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 });
  }
}
