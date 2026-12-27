# Scale Agent — Vercel Deployment Checklist

Repository: `https://github.com/NKishoreVarma/agentS.git`

## Before Deploying (do when keys are ready)

1. **Firebase Project**
   - Enable **Cloud Firestore** (Standard edition, recommended location: `asia-south1` Mumbai).
   - Create a **Service Account Key** (JSON) in Firebase Console → Project Settings → Service Accounts.
   - Deploy security rules from [firestore.rules](firestore.rules):
     ```bash
     npx -y firebase-tools@latest deploy --only firestore:rules --project <YOUR_PROJECT_ID>
     ```

2. **Vercel Project Import**
   - Import `NKishoreVarma/agentS` into Vercel (Next.js framework auto-detected; region locked to `bom1` Mumbai in [vercel.json](vercel.json)).
   - Add **all environment variables** from [.env.example](.env.example) under Vercel → Settings → Environment Variables.
   - Make sure:
     - `SEED_DEMO_DATA=false` (removes all mock clients, campaigns, and call logs).
     - `ADMIN_LOGIN_ID` & `ADMIN_INITIAL_PASSWORD` are set to your real private admin credentials.
     - `SESSION_SECRET` & `VOICE_PROVIDER_WEBHOOK_SECRET` are strong random strings.
     - `FORCE_SECURE_COOKIES=true`.
     - `APP_BASE_URL` matches your live HTTPS domain.

3. **Remove Local Demo Seed Data**
   - Once verified against live Cloud Firestore with `SEED_DEMO_DATA=false`, delete the local `.data/` folder on your computer if present (`.data/` is already in `.gitignore` and never committed to GitHub).
   - Optionally remove the fallback seed builder inside `src/lib/server/store.ts` after live Firestore migration is confirmed.

4. **Webhook Endpoint**
   - Configure your server-side voice provider webhook URL to:
     `https://<your-domain>/api/webhooks/voice-result`
   - Sign requests with HMAC-SHA256 using `VOICE_PROVIDER_WEBHOOK_SECRET` (`x-webhook-signature` header).
