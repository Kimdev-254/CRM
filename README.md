# WakiliGO CRM

A modern legal practice and client management MVP built for Kenyan advocates and law firms.

## Core Features
1. **AI Pleading-to-Matter Auto-Intake**: Upload a PDF Plaint, Petition, Charge Sheet, or eCitizen Filing Receipt (or test with the built-in Kenyan sample PDFs) to pre-fill Matter Title, Case Number, Court Station, Parties, Opposing Advocate, and Next Court Date.
2. **One-Click WhatsApp Client Update Generator**: Composes a plain-English client status update (stage, latest court outcome, next appearance/link, and KES balance) ready to copy or open in WhatsApp.
3. **LSK-Compliant Dual Ledger (Office vs. Client Trust)**: Strictly segregates Firm Office Fees and Client Trust Accounts in KES, enforcing a hard guard (both in Postgres triggers and UI validation) preventing Client Trust disbursements from exceeding that matter's trust balance, with downloadable Fee Note + Disbursement PDFs.
4. **Court Diary + Bring-Up (B/U) Engine**: Categorizes Mentions, Hearings, Rulings/Judgments, Filing Deadlines, and Bring-Up dates, auto-creating a Bring-Up task 3 days prior to every scheduled court appearance.

## Quick Start
```bash
npm install
npm run dev
```

The app boots immediately in **Local Sandbox Mode** pre-seeded with realistic Kenyan legal data (Milimani Commercial suit, Kiambu Conveyancing matter, ELRC Employment claim, BRS Debenture, and Family Succession).

## Connecting Live Supabase (Postgres + Auth + Storage + RLS)
1. Create a Supabase project and run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) followed by [`supabase/seed.sql`](supabase/seed.sql) in the SQL Editor.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Optionally set `GEMINI_API_KEY` to augment the built-in Kenyan legal pleading parser.
