# Scale Agent

**Scale Agent** is a mobile-first, bilingual (**English / Telugu**) outbound voice operations platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, and **Firebase Cloud Firestore**.

## What's Included

- **Brand & Visual System**
  - Warm matte stone surfaces (`#f6f5f2`), crisp `1px` hairlines, deep charcoal ink (`#141413`), and Forest Green (`#166534`) primary accent, with full dark mode support.
  - Paired typography: **DM Sans** (UI), **JetBrains Mono** (tabular `₹` amounts, counts, and phone numbers), and **Noto Sans Telugu** (Telugu UI).
  - Bespoke 3-bar geometric **Scale Agent** monogram and matching `src/app/icon.svg` favicon.
- **Bilingual Top Bar (`EN | తెలుగు`)**
  - Always visible on every page and saved in `localStorage`.
  - Complete translation dictionary in `src/i18n/translations.ts`.
- **Authentication (`/login`)**
  - ID & password authentication with show/hide password toggle, localized validation errors, salted `scrypt` password hashes, and signed HttpOnly session cookies.
- **Client Workspace (`/`, `/campaigns/new`, `/campaigns`, `/campaigns/[id]`, `/results`, `/settings`)**
  - Desktop left sidebar and mobile safe-area bottom navigation with responsive card lists on small screens (`< 768px`).
  - **Home**: compact `2×2` mobile / `4-col` desktop KPIs (remaining balance, spend this month, contacts called, interested count), quick-launch strip, active campaign banner, and recent batches.
  - **New campaign**: 3 effortless contact entry modes (**Paste bulk list** from Excel/Sheets/WhatsApp, **Upload `.csv`/`.xlsx`/`.xls`**, and **Quick add**), automatic cleanup & validation for invalid/duplicate numbers, **inline table editing**, per-row language dropdown + **Apply to all** (`Telugu`, `English`, `Hindi`, `Tamil`, `Odia`, `Bengali`), dynamic batch fields, live cost estimate (`contacts × avg minutes × rate`), and balance guard.
  - **Live campaign view**: one-by-one server-driven queue, live progress bar, counters (called, answered, interested, no answer), **Pause / Resume / Stop** controls, and live rounded-up connected-minute billing.
  - **Results**: topic-aware dynamic columns, filters, inline recording player, speaker-labeled transcript modal, and real Excel (`.xlsx`) export.
- **Multi-Sector Admin Console (`/admin`)**
  - Manage clients across sectors, create/edit topics, **AI scripts & agent voices**, custom extracted result columns, enabled call languages, per-minute rate, immutable `wallet_ledger` top-ups/deductions, upstream unit cost & **margin reporting**, and system **error logs**.
- **Security & Privacy**
  - Zero third-party voice provider names or API keys appear in client-side code.
  - All outbound calls and HMAC-SHA256 verified webhooks run strictly server-side (`src/lib/server/voice-provider.ts` and `/api/webhooks/voice-result`).
  - Strict tenant isolation and append-only `wallet_ledger` rules in `firestore.rules`.

## Run Locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the GitHub → Vercel → Firebase setup checklist (including setting `SEED_DEMO_DATA=false` to run with zero mock data).
