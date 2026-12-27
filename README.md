# Scale Agent

**Scale Agent** is a calm, mobile-friendly, bilingual (**English / Telugu**) AI voice operations platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, and **Firebase-ready** architecture.

## What's Included

- **Design System (`/design-system`)**
  - Deep ocean teal base (`#0d4f56`), warm coral accent (`#e56e57`) used sparingly, soft white surfaces, and full dark mode support.
  - Paired typography: **Plus Jakarta Sans** (English) and **Anek Telugu** (Telugu).
  - Reusable spacing, radius, shadows, buttons, inputs, selects, cards, tables, progress bars, modals, and status badges — previewed in both English and Telugu.
- **Bilingual Top Bar (`EN | తెలుగు`)**
  - Always visible on every page and saved in `localStorage`.
  - Complete translation dictionary in `src/i18n/translations.ts`.
- **Login Page (`/login`)**
  - ID & password authentication with show/hide password toggle, clear localized error messages, and HttpOnly signed session cookies.
- **Client Workspace (`/`, `/campaigns/new`, `/campaigns`, `/campaigns/[id]`, `/results`, `/settings`)**
  - Left sidebar on desktop, bottom navigation bar on mobile.
  - **Home**: remaining balance, spend this month, contacts called, interested count, active campaign banner, and recent batches.
  - **New campaign**: upload `.csv` / `.xlsx` / `.xls` (`name`, `phone`), automatic validation for invalid & duplicate numbers, one-click sample loader, per-row language dropdown + **Set all** selector (Telugu, English, Hindi, Tamil, Odia, Bengali), batch fields (seed line, available date), live cost estimate (`contacts × avg minutes × rate`), and balance guard that disables Start when balance is too low.
  - **Live campaign view**: one-by-one server-driven calling queue, live progress bar, counters (called, answered, interested, no answer), **Pause / Resume / Stop** controls, and live wallet deduction.
  - **Results**: topic-aware dynamic columns (aquaculture: packing date, salinity, quantity), filters, inline playable audio player, speaker-labeled transcript modal, and real Excel (`.xlsx`) export.
- **Multi-Sector Admin Console (`/admin`)**
  - Manage clients across sectors (Aquaculture, Real Estate, or any new sector).
  - Per client: create/edit **topics**, **AI scripts**, **custom extracted result columns**, **enabled call languages**, **per-minute rate**, **estimated minutes/call**, **wallet credit/debit**, and **account active status**.
- **Security & Privacy**
  - Zero third-party voice provider names or API keys appear anywhere in client-side code.
  - All calls dispatch strictly through the server adapter at `src/lib/server/voice-provider.ts` (`simulated` by default; `live` reads server-only env vars).
  - Production-grade `firestore.rules` included for Cloud Firestore enforcement.

## Demo Accounts

| Role | User ID | Password | Notes |
| :--- | :--- | :--- | :--- |
| Hatchery Client | `godavari_aqua` | `client123` | ₹2,450 balance, 6 languages, 2 topics |
| Low Balance Test | `coastal_seeds` | `client123` | ₹18 balance (triggers low-balance guard) |
| Platform Admin | `admin` | `admin123` | Multi-sector client, topic, script & billing console |

## Run Locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).
(Copy `.env.example` to `.env.local` when you are ready to connect Firebase or live server-side calling credentials.)
