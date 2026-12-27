import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let adminApp: App | null = null;
let adminDb: Firestore | null = null;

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
    if (getApps().length > 0) {
      adminApp = getApps()[0];
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      adminApp = initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || process.env.FIREBASE_PROJECT_ID,
      });
    } else {
      adminApp = initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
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
