import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { sanitizeTopicsForRole } from '@/lib/server/call-sync';
import { ensureFirestoreHydrated, toSafeClient } from '@/lib/server/store';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, client: null, topics: [], transactions: [] }, { status: 200 });
  }

  const db = await ensureFirestoreHydrated();
  if (user.role === 'admin') {
    return NextResponse.json({
      user,
      client: null,
      topics: db.topics,
      clients: db.clients.map(toSafeClient),
      transactions: db.transactions.slice(0, 40),
    });
  }

  const client = db.clients.find((c) => c.id === user.clientId);
  if (!client) {
    return NextResponse.json({ user: null, client: null, topics: [], transactions: [] }, { status: 200 });
  }

  const topics = db.topics.filter((t) => t.clientId === client.id && t.active);
  const transactions = db.transactions
    .filter((tx) => tx.clientId === client.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);

  return NextResponse.json({
    user,
    client: toSafeClient(client),
    topics: sanitizeTopicsForRole(topics, user.role),
    transactions,
  });
}
