-- =============================================================================
-- WakiliGO CRM — Initial Postgres Schema, LSK Trust Guard, B/U Trigger & RLS
-- Target: Supabase (Postgres 15+ with auth.users and storage)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Core Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.firms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  physical_address TEXT NOT NULL DEFAULT '',
  kra_pin TEXT NOT NULL DEFAULT '',
  lsk_practice_no TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Managing Partner', 'Associate', 'Pupil', 'Clerk', 'Accountant')),
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  lsk_admission_no TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Individual', 'Corporate')),
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  id_or_reg_no TEXT NOT NULL DEFAULT '',
  kra_pin TEXT NOT NULL DEFAULT '',
  referral_source TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.matters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE RESTRICT,
  matter_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  case_number TEXT NOT NULL DEFAULT '',
  court_station TEXT NOT NULL DEFAULT '',
  practice_area TEXT NOT NULL CHECK (practice_area IN ('Litigation', 'Conveyancing', 'Commercial', 'Family', 'Employment')),
  stage TEXT NOT NULL DEFAULT 'Intake' CHECK (stage IN ('Intake', 'Pleadings', 'Pre-Trial', 'Hearing', 'Judgment', 'Closed')),
  opposing_party TEXT NOT NULL DEFAULT '',
  opposing_counsel TEXT NOT NULL DEFAULT '',
  assigned_advocate_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (firm_id, matter_ref)
);

CREATE TABLE IF NOT EXISTS public.court_diary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  matter_id UUID NOT NULL REFERENCES public.matters(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('Mention', 'Hearing', 'Ruling/Judgment', 'Filing Deadline', 'Bring-Up (B/U)')),
  event_date TIMESTAMPTZ NOT NULL,
  courtroom_or_link TEXT NOT NULL DEFAULT '',
  outcome_notes TEXT NOT NULL DEFAULT '',
  bring_up_date DATE,
  bring_up_done BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed', 'Adjourned', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  matter_id UUID NOT NULL REFERENCES public.matters(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('OFFICE', 'CLIENT_TRUST')),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('DEPOSIT', 'FEE_NOTE', 'DISBURSEMENT', 'PAYMENT')),
  amount_kes NUMERIC(14, 2) NOT NULL CHECK (amount_kes > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('MPESA', 'EFT', 'CHEQUE', 'CASH')),
  reference_code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firm_id UUID NOT NULL REFERENCES public.firms(id) ON DELETE CASCADE,
  matter_id UUID NOT NULL REFERENCES public.matters(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Pleading', 'Correspondence', 'Court Order', 'Receipt')),
  file_url TEXT NOT NULL,
  storage_path TEXT NOT NULL DEFAULT '',
  file_size BIGINT NOT NULL DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. Indexes for Courtroom-Fast Queries
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_users_firm ON public.users(firm_id);
CREATE INDEX IF NOT EXISTS idx_contacts_firm ON public.contacts(firm_id);
CREATE INDEX IF NOT EXISTS idx_matters_firm_stage ON public.matters(firm_id, stage);
CREATE INDEX IF NOT EXISTS idx_matters_client ON public.matters(client_id);
CREATE INDEX IF NOT EXISTS idx_diary_firm_date ON public.court_diary(firm_id, event_date);
CREATE INDEX IF NOT EXISTS idx_diary_bring_up ON public.court_diary(firm_id, bring_up_date, bring_up_done);
CREATE INDEX IF NOT EXISTS idx_ledger_matter_acct ON public.ledger_entries(matter_id, account_type);
CREATE INDEX IF NOT EXISTS idx_documents_matter ON public.documents(matter_id);

-- -----------------------------------------------------------------------------
-- 3. Business Rule Triggers (B/U -3 Days & LSK Client Trust Balance Guard)
-- -----------------------------------------------------------------------------

-- Auto-compute Bring-Up (B/U) date 3 days before any court appearance (EAT / Africa/Nairobi)
CREATE OR REPLACE FUNCTION public.fn_auto_bring_up_date()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.event_type = 'Bring-Up (B/U)' THEN
    NEW.bring_up_date := COALESCE(NEW.bring_up_date, (NEW.event_date AT TIME ZONE 'Africa/Nairobi')::date);
  ELSE
    NEW.bring_up_date := ((NEW.event_date AT TIME ZONE 'Africa/Nairobi')::date - INTERVAL '3 days')::date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_bring_up_date ON public.court_diary;
CREATE TRIGGER trg_auto_bring_up_date
  BEFORE INSERT OR UPDATE OF event_date, event_type
  ON public.court_diary
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_auto_bring_up_date();

-- Enforce updated_at on matters
CREATE OR REPLACE FUNCTION public.fn_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_matters_updated_at ON public.matters;
CREATE TRIGGER trg_matters_updated_at
  BEFORE UPDATE ON public.matters
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_touch_updated_at();

-- LSK-Compliant Client Trust Balance Guard:
-- Disbursements paid from CLIENT_TRUST cannot exceed that matter's available trust balance.
CREATE OR REPLACE FUNCTION public.fn_enforce_client_trust_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_trust_balance NUMERIC(14, 2);
BEGIN
  IF NEW.account_type = 'CLIENT_TRUST' AND NEW.entry_type = 'DISBURSEMENT' THEN
    SELECT COALESCE(SUM(
      CASE
        WHEN entry_type = 'DEPOSIT' THEN amount_kes
        WHEN entry_type IN ('DISBURSEMENT', 'PAYMENT') THEN -amount_kes
        ELSE 0
      END
    ), 0)
    INTO v_trust_balance
    FROM public.ledger_entries
    WHERE matter_id = NEW.matter_id
      AND account_type = 'CLIENT_TRUST'
      AND (TG_OP = 'INSERT' OR id <> NEW.id);

    IF NEW.amount_kes > v_trust_balance THEN
      RAISE EXCEPTION 'LSK Trust Rule Violation: Disbursement of KES % exceeds available Client Trust balance of KES % for matter %.',
        NEW.amount_kes, v_trust_balance, NEW.matter_id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_client_trust_balance ON public.ledger_entries;
CREATE TRIGGER trg_enforce_client_trust_balance
  BEFORE INSERT OR UPDATE ON public.ledger_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_enforce_client_trust_balance();

-- -----------------------------------------------------------------------------
-- 4. Row-Level Security (RLS) Scoped Per firm_id
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_firm_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT firm_id
  FROM public.users
  WHERE auth_user_id = auth.uid() OR id = auth.uid()
  LIMIT 1;
$$;

ALTER TABLE public.firms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.court_diary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- Firms policies
CREATE POLICY "firms_select_own" ON public.firms
  FOR SELECT USING (id = public.current_firm_id());

CREATE POLICY "firms_update_own" ON public.firms
  FOR UPDATE USING (id = public.current_firm_id())
  WITH CHECK (id = public.current_firm_id());

-- Users policies
CREATE POLICY "users_firm_isolation" ON public.users
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- Contacts policies
CREATE POLICY "contacts_firm_isolation" ON public.contacts
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- Matters policies
CREATE POLICY "matters_firm_isolation" ON public.matters
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- Court Diary policies
CREATE POLICY "court_diary_firm_isolation" ON public.court_diary
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- Ledger Entries policies
CREATE POLICY "ledger_entries_firm_isolation" ON public.ledger_entries
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- Documents policies
CREATE POLICY "documents_firm_isolation" ON public.documents
  FOR ALL USING (firm_id = public.current_firm_id())
  WITH CHECK (firm_id = public.current_firm_id());

-- -----------------------------------------------------------------------------
-- 5. Storage Bucket & Policies for Matter Documents
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('matter-documents', 'matter-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "firm_storage_select" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'matter-documents'
    AND (storage.foldername(name))[1] = public.current_firm_id()::text
  );

CREATE POLICY "firm_storage_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'matter-documents'
    AND (storage.foldername(name))[1] = public.current_firm_id()::text
  );

CREATE POLICY "firm_storage_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'matter-documents'
    AND (storage.foldername(name))[1] = public.current_firm_id()::text
  );
