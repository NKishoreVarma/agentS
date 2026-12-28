import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated, toSafeClient } from '@/lib/server/store';
import { isFirestoreAdminConfigured } from '@/lib/firebase/admin';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const db = await ensureFirestoreHydrated({ force: true });
  const providerCostPerMin = db.settings.providerCostPerMinInr;

  // Aggregate usage, revenue (client charges), upstream cost, and margin per client
  const usageByClient = db.clients.map((client) => {
    const clientCalls = db.calls.filter((call) => call.clientId === client.id);
    const totalCalls = clientCalls.length;
    const connectedCalls = clientCalls.filter((call) => call.connectedSeconds > 0).length;
    const billableMinutes = clientCalls.reduce((sum, call) => sum + call.billableMinutes, 0);
    const revenueInr = Number(
      clientCalls.reduce((sum, call) => sum + call.clientChargeInr, 0).toFixed(2),
    );
    const providerCostInr = Number(
      clientCalls.reduce((sum, call) => sum + call.providerCostInr, 0).toFixed(2),
    );
    const marginInr = Number((revenueInr - providerCostInr).toFixed(2));
    const marginPct = revenueInr > 0 ? Number(((marginInr / revenueInr) * 100).toFixed(1)) : 0;

    return {
      clientId: client.id,
      companyName: client.companyName,
      sectorEn: client.sectorEn,
      sectorTe: client.sectorTe,
      totalCalls,
      connectedCalls,
      billableMinutes,
      ratePerMinuteInr: client.ratePerMinuteInr,
      revenueInr,
      providerCostInr,
      marginInr,
      marginPct,
      balanceInr: client.balanceInr,
      monthlySpendInr: client.monthlySpendInr,
    };
  });

  const totals = usageByClient.reduce(
    (acc, row) => {
      acc.totalCalls += row.totalCalls;
      acc.connectedCalls += row.connectedCalls;
      acc.billableMinutes += row.billableMinutes;
      acc.revenueInr = Number((acc.revenueInr + row.revenueInr).toFixed(2));
      acc.providerCostInr = Number((acc.providerCostInr + row.providerCostInr).toFixed(2));
      acc.marginInr = Number((acc.revenueInr - acc.providerCostInr).toFixed(2));
      return acc;
    },
    {
      totalCalls: 0,
      connectedCalls: 0,
      billableMinutes: 0,
      revenueInr: 0,
      providerCostInr: 0,
      marginInr: 0,
      marginPct: 0,
    },
  );
  totals.marginPct =
    totals.revenueInr > 0 ? Number(((totals.marginInr / totals.revenueInr) * 100).toFixed(1)) : 0;

  return NextResponse.json({
    clients: db.clients.map(toSafeClient),
    topics: db.topics,
    campaigns: [...db.campaigns].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    transactions: [...db.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 80),
    settings: db.settings,
    providerCostPerMin,
    usageByClient,
    marginTotals: totals,
    errorLogs: [...db.errorLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 60),
    databaseBackend: isFirestoreAdminConfigured() ? 'firestore' : 'local-demo-mirror',
    voiceEngineMode: process.env.VOICE_PROVIDER_MODE === 'live' ? 'live' : 'simulated',
  });
}
