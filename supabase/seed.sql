-- =============================================================================
-- WakiliGO CRM — Realistic Kenyan Legal Seed Data
-- Firm: Mwangi, Otieno & Associates Advocates (Upper Hill, Nairobi)
-- =============================================================================

INSERT INTO public.firms (id, name, physical_address, kra_pin, lsk_practice_no)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'Mwangi, Otieno & Associates Advocates',
  '5th Floor, Mara Chambers, Ragati Road, Upper Hill, Nairobi',
  'P051842910K',
  'LSK/FIRM/04821/2026'
)
ON CONFLICT (id) DO NOTHING;

-- Firm Advocates & Staff
INSERT INTO public.users (id, firm_id, full_name, role, phone, email, lsk_admission_no)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111111', 'Grace Wanjiku Mwangi, SC', 'Managing Partner', '+254722341890', 'grace@mwangiotieno.co.ke', 'P.105/7842/10'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111111', 'Brian Omondi Otieno', 'Associate', '+254712904512', 'brian@mwangiotieno.co.ke', 'P.105/14209/19'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111111', 'Amina Hassan Abdullahi', 'Associate', '+254733812405', 'amina@mwangiotieno.co.ke', 'P.105/16883/22'),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111111', 'Kevin Kiprop Tanui', 'Pupil', '+254701553219', 'kevin@mwangiotieno.co.ke', ''),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111111', 'Samuel Njoroge Karanja', 'Clerk', '+254720678114', 'clerk@mwangiotieno.co.ke', ''),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111111', 'Beatrice Muthoni Kihara', 'Accountant', '+254724910334', 'accounts@mwangiotieno.co.ke', '')
ON CONFLICT (id) DO NOTHING;

-- Contacts (Clients)
INSERT INTO public.contacts (id, firm_id, name, type, phone, email, id_or_reg_no, kra_pin, referral_source)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111111', 'Savannah Logistics Ltd', 'Corporate', '+254722881100', 'legal@savannahlogistics.co.ke', 'PVT-8EUK492', 'P051449201M', 'Returning Corporate Retainer'),
  ('33333333-3333-4333-8333-333333333302', '11111111-1111-4111-8111-111111111111', 'Esther Wanjiku Kamau', 'Individual', '+254718345902', 'esther.kamau@gmail.com', '24891033', 'A004918273L', 'Kiambu Land Valuer Referral'),
  ('33333333-3333-4333-8333-333333333303', '11111111-1111-4111-8111-111111111111', 'David Omondi Nyambok', 'Individual', '+254726901223', 'd.nyambok@outlook.com', '29114508', 'A008812394Q', 'LSK Website Directory'),
  ('33333333-3333-4333-8333-333333333304', '11111111-1111-4111-8111-111111111111', 'Athi River Hardware & Steel Ltd', 'Corporate', '+254734112290', 'finance@athisteel.co.ke', 'CPR/2014/148201', 'P051302944B', 'Partner Referral'),
  ('33333333-3333-4333-8333-333333333305', '11111111-1111-4111-8111-111111111111', 'Dr. Beatrice Chebet Korir', 'Individual', '+254721490812', 'b.korir@nairobihosp.org', '21904417', 'A003192844Z', 'Senior Counsel Referral')
ON CONFLICT (id) DO NOTHING;

-- Matters
INSERT INTO public.matters (
  id, firm_id, client_id, matter_ref, title, case_number, court_station,
  practice_area, stage, opposing_party, opposing_counsel, assigned_advocate_id, notes
)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333301',
    'MOA/LIT/2026/041',
    'Savannah Logistics Ltd v. Rift Valley Hauliers Ltd',
    'HCCOMM/E412/2026',
    'Milimani Commercial & Tax Division',
    'Litigation',
    'Hearing',
    'Rift Valley Hauliers Ltd',
    'Kilonzo & Mutei Advocates LLP',
    '22222222-2222-4222-8222-222222222202',
    'Claim for KES 14.8M unpaid freight invoices and breach of fleet SLA. Witness statements filed and paginated.'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333302',
    'MOA/CON/2026/019',
    'Sale & Transfer of L.R. No. Kiambaa/Ruaka/4812 (Kamau to Muthoni)',
    'ARDHISASA/KMB/2026/8841',
    'Kiambu Lands Registry & ELC',
    'Conveyancing',
    'Pre-Trial',
    'Estate of J.K. Mbugua (Vendor)',
    'Waweru Gatonye & Co. Advocates',
    '22222222-2222-4222-8222-222222222201',
    '10% deposit held in Client Trust pending LCB consent, rates clearance certificate from Kiambu County, and stamp duty assessment.'
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333303',
    'MOA/EMP/2026/007',
    'David Omondi Nyambok v. Coastline Agro-Processors Ltd',
    'ELRC/E108/2026',
    'Milimani Employment & Labour Relations Court',
    'Employment',
    'Pleadings',
    'Coastline Agro-Processors Ltd',
    'Muriu Mungai & Co. Advocates',
    '22222222-2222-4222-8222-222222222203',
    'Unfair termination & unpaid terminal dues claim under Section 45 Employment Act. Memorandum of Claim served; awaiting Response.'
  ),
  (
    '44444444-4444-4444-8444-444444444404',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333304',
    'MOA/COM/2026/053',
    'Athi River Hardware Ltd — Series A Supply Facility & Debenture',
    'BRS/SEC/2026/3190',
    'Business Registration Service (BRS)',
    'Commercial',
    'Pre-Trial',
    'Apex Credit Microfinance Bank',
    'Hamilton Harrison & Mathews',
    '22222222-2222-4222-8222-222222222201',
    'Perfection of fixed and floating debenture over Machakos warehouse stock. Board resolution executed.'
  ),
  (
    '44444444-4444-4444-8444-444444444405',
    '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333305',
    'MOA/FAM/2026/012',
    'In re Estate of Prof. Kiprono Korir (Grant Confirmation)',
    'HC/SUCC/E229/2026',
    'Milimani Family Division',
    'Family',
    'Judgment',
    'N/A (Uncontested Succession)',
    'N/A',
    '22222222-2222-4222-8222-222222222203',
    'Kenya Gazette Notice published; 30-day statutory objection period lapsed. Summons for Confirmation of Grant ready for ruling.'
  )
ON CONFLICT (id) DO NOTHING;

-- Court Diary Entries (Trigger auto-sets bring_up_date = event_date - 3 days)
INSERT INTO public.court_diary (id, firm_id, matter_id, event_type, event_date, courtroom_or_link, outcome_notes, status)
VALUES
  (
    '55555555-5555-4555-8555-555555555501',
    '11111111-1111-4111-8111-111111111111',
    '44444444-4444-4444-8444-444444444401',
    'Hearing',
    '2026-12-08T09:00:00+03:00',
    'Milimani Commercial Courtroom 4 / https://meet.judiciary.go.ke/milimani-comm-4',
    'Plaintiff PW1 (Operations Director) scheduled for examination-in-chief.',
    'Scheduled'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '11111111-1111-4111-8111-111111111111',
    '44444444-4444-4444-8444-444444444403',
    'Mention',
    '2026-12-10T09:30:00+03:00',
    'ELRC Court 2 (Virtual) / https://meet.judiciary.go.ke/elrc-2',
    'Mention to confirm filing of Respondent Response and compliance with Order 11.',
    'Scheduled'
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    '11111111-1111-4111-8111-111111111111',
    '44444444-4444-4444-8444-444444444405',
    'Ruling/Judgment',
    '2026-12-11T10:00:00+03:00',
    'Milimani Family Division Court 1 (Physical)',
    'Ruling on Summons for Confirmation of Grant and Certificate of Confirmation.',
    'Scheduled'
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    '11111111-1111-4111-8111-111111111111',
    '44444444-4444-4444-8444-444444444402',
    'Filing Deadline',
    '2026-12-14T16:00:00+03:00',
    'Kiambu Lands Registry / Ardhisasa Portal',
    'Lodge Stamp Duty Valuation & Land Control Board Consent Form 1.',
    'Scheduled'
  ),
  (
    '55555555-5555-4555-8555-555555555505',
    '11111111-1111-4111-8111-111111111111',
    '44444444-4444-4444-8444-444444444401',
    'Mention',
    '2026-11-18T09:00:00+03:00',
    'Milimani Commercial Courtroom 4',
    'Pre-trial conference concluded. Court certified matter ready for hearing on 8 Dec 2026.',
    'Completed'
  )
ON CONFLICT (id) DO NOTHING;

-- Dual Ledger Entries (Office Account vs. Client Trust Account)
INSERT INTO public.ledger_entries (id, firm_id, matter_id, account_type, entry_type, amount_kes, payment_method, reference_code, description, created_at)
VALUES
  -- Matter 1: Savannah Logistics (Office Fee Notes + Partial Payment + Trust Deposit)
  ('66666666-6666-4666-8666-666666666601', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'CLIENT_TRUST', 'DEPOSIT', 150000.00, 'EFT', 'KCB-EFT-994120', 'Client Trust deposit for court filing fees & expert witness facilitation', '2026-10-12T10:15:00+03:00'),
  ('66666666-6666-4666-8666-666666666602', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'CLIENT_TRUST', 'DISBURSEMENT', 72450.00, 'MPESA', 'ECITIZEN-772819', 'High Court Plaint filing assessment & eCitizen court fee', '2026-10-14T14:20:00+03:00'),
  ('66666666-6666-4666-8666-666666666603', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'OFFICE', 'FEE_NOTE', 450000.00, 'EFT', 'FN-2026-041-A', 'Instruction fees & Pleadings drafting (Advocates Remuneration Order)', '2026-10-20T09:00:00+03:00'),
  ('66666666-6666-4666-8666-666666666604', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'OFFICE', 'PAYMENT', 250000.00, 'EFT', 'NCBA-RTGS-33019', 'Part-payment on Fee Note FN-2026-041-A', '2026-11-05T11:30:00+03:00'),

  -- Matter 2: Kiambu Conveyancing (Large Client Trust Purchase Deposit + Stamp Duty Fee Note)
  ('66666666-6666-4666-8666-666666666605', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444402', 'CLIENT_TRUST', 'DEPOSIT', 1850000.00, 'EFT', 'EQB-RTGS-551029', '10% Purchase Price stakeholder deposit held in Client Trust (Ruaka Plot)', '2026-11-02T15:00:00+03:00'),
  ('66666666-6666-4666-8666-666666666606', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444402', 'CLIENT_TRUST', 'DISBURSEMENT', 15500.00, 'MPESA', 'ARDHI-SRCH-2091', 'Ardhisasa official search, LCB application & Kiambu rates clearance fee', '2026-11-10T11:45:00+03:00'),
  ('66666666-6666-4666-8666-666666666607', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444402', 'OFFICE', 'FEE_NOTE', 220000.00, 'EFT', 'FN-2026-019-A', 'Conveyancing scale fees (Transfer & Charge documentation)', '2026-11-15T16:10:00+03:00'),

  -- Matter 3: ELRC Employment
  ('66666666-6666-4666-8666-666666666608', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444403', 'CLIENT_TRUST', 'DEPOSIT', 35000.00, 'MPESA', 'UC84K9P2L1', 'M-Pesa Paybill deposit for ELRC filing & process server service', '2026-11-19T08:40:00+03:00'),
  ('66666666-6666-4666-8666-666666666609', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444403', 'CLIENT_TRUST', 'DISBURSEMENT', 6500.00, 'MPESA', 'ECITIZEN-884012', 'ELRC Memorandum of Claim filing & Summons service', '2026-11-20T12:15:00+03:00'),
  ('66666666-6666-4666-8666-666666666610', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444403', 'OFFICE', 'FEE_NOTE', 95000.00, 'MPESA', 'FN-2026-007-A', 'Initial litigation retainer & drafting Memorandum of Claim', '2026-11-22T10:00:00+03:00'),
  ('66666666-6666-4666-8666-666666666611', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444403', 'OFFICE', 'PAYMENT', 50000.00, 'MPESA', 'UD19M4T8Q2', 'M-Pesa partial settlement of FN-2026-007-A', '2026-11-28T17:05:00+03:00'),

  -- Matter 4: Commercial Debenture
  ('66666666-6666-4666-8666-666666666612', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444404', 'OFFICE', 'FEE_NOTE', 310000.00, 'EFT', 'FN-2026-053-A', 'Debenture drafting, BRS registration & legal opinion', '2026-11-25T13:20:00+03:00'),
  ('66666666-6666-4666-8666-666666666613', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444404', 'OFFICE', 'PAYMENT', 310000.00, 'EFT', 'SBK-EFT-100842', 'Full settlement of Fee Note FN-2026-053-A', '2026-12-01T10:30:00+03:00')
ON CONFLICT (id) DO NOTHING;

-- Matter Documents
INSERT INTO public.documents (id, firm_id, matter_id, title, category, file_url, storage_path, file_size, uploaded_at)
VALUES
  ('77777777-7777-4777-8777-777777777701', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'Plaint & Verifying Affidavit (HCCOMM/E412/2026)', 'Pleading', '/api/sample-pdf?type=plaint', '', 284120, '2026-10-14T15:00:00+03:00'),
  ('77777777-7777-4777-8777-777777777702', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444401', 'eCitizen Court Filing Receipt #772819', 'Receipt', '/api/sample-pdf?type=ecitizen', '', 112400, '2026-10-14T15:05:00+03:00'),
  ('77777777-7777-4777-8777-777777777703', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444402', 'Sale Agreement — L.R. Kiambaa/Ruaka/4812', 'Correspondence', '/api/sample-pdf?type=plaint', '', 341000, '2026-11-01T11:20:00+03:00'),
  ('77777777-7777-4777-8777-777777777704', '11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444403', 'Memorandum of Claim (ELRC/E108/2026)', 'Pleading', '/api/sample-pdf?type=ecitizen', '', 219500, '2026-11-20T13:10:00+03:00')
ON CONFLICT (id) DO NOTHING;
