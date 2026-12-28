import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let adminApp: App | null = null;
let adminDb: Firestore | null = null;

function stripOuterQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseServiceAccountJson(rawEnv: string): Record<string, unknown> {
  const cleaned = stripOuterQuotes(rawEnv);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

/**
 * Checks whether Firebase Admin SDK credentials are configured in server env.
 * Never exposes any keys to client bundles.
 */
export function isFirestoreAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
      (process.env.GOOGLE_APPLICATION_CREDENTIALS &&
        (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)),
  );
}

export function getFirestoreAdmin(): Firestore | null {
  if (!isFirestoreAdminConfigured()) return null;
  if (adminDb) return adminDb;

  try {
    const projectIdEnv = stripOuterQuotes(
      process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    );
    if (getApps().length > 0) {
      adminApp = getApps()[0];
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const parsed = parseServiceAccountJson(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      adminApp = initializeApp({
        credential: cert(parsed),
        projectId:
          (typeof parsed.project_id === 'string' && parsed.project_id) || projectIdEnv || undefined,
      });
    } else {
      adminApp = initializeApp({
        projectId: projectIdEnv || undefined,
      });
    }
    adminDb = getFirestore(adminApp);
    return adminDb;
  } catch (err) {
    console.error('[ScaleAgent] Failed to initialize Firestore Admin:', err);
    return null;
  }
}

export const COLLECTIONS = {
  users: 'users',
  clients: 'clients',
  topics: 'topics',
  contacts: 'contacts',
  campaigns: 'campaigns',
  calls: 'calls',
  walletLedger: 'wallet_ledger',
  settings: 'settings',
  errorLogs: 'error_logs',
} as const;
