CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.talvo_workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  legal_name TEXT NOT NULL DEFAULT '',
  cnpj TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  billing_email TEXT NOT NULL DEFAULT '',
  fiscal_year_start INTEGER NOT NULL DEFAULT 1 CHECK (fiscal_year_start BETWEEN 1 AND 12),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency IN ('BRL', 'USD', 'EUR', 'GBP')),
  buffer_amount NUMERIC(14, 2) NOT NULL DEFAULT 50000.00,
  approval_threshold NUMERIC(14, 2) NOT NULL DEFAULT 10000.00,
  logo_url TEXT,
  logo_path TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.talvo_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  user_id UUID,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  job_title TEXT NOT NULL DEFAULT 'Membro',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'controller', 'member', 'viewer')),
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, email)
);
CREATE INDEX IF NOT EXISTS idx_talvo_memberships_user ON public.talvo_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_talvo_memberships_ws ON public.talvo_memberships(workspace_id);

CREATE OR REPLACE FUNCTION public.talvo_current_workspace_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT m.workspace_id FROM public.talvo_memberships m
  WHERE m.user_id = auth.uid() AND m.status = 'active'
    AND m.workspace_id = NULLIF((auth.jwt() -> 'app_metadata' ->> 'talvo_workspace_id'), '')::uuid
  LIMIT 1;
$$;

CREATE TABLE IF NOT EXISTS public.talvo_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mask TEXT NOT NULL DEFAULT '0000',
  account_type TEXT NOT NULL CHECK (account_type IN ('operating', 'tax_reserve', 'treasury')),
  institution TEXT NOT NULL DEFAULT 'Banco Principal',
  balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  apy NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_accounts_ws ON public.talvo_accounts(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  holder_name TEXT NOT NULL,
  holder_initials TEXT NOT NULL,
  last4 TEXT NOT NULL,
  card_type TEXT NOT NULL DEFAULT 'virtual' CHECK (card_type IN ('physical', 'virtual')),
  theme TEXT NOT NULL DEFAULT 'ink' CHECK (theme IN ('ink', 'citron', 'lavender', 'sky', 'teal', 'rose')),
  exp_date TEXT NOT NULL DEFAULT '12/29',
  monthly_limit NUMERIC(14, 2) NOT NULL DEFAULT 5000.00,
  spent_month NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  frozen BOOLEAN NOT NULL DEFAULT false,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_cards_ws ON public.talvo_cards(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  account_id UUID REFERENCES public.talvo_accounts(id) ON DELETE SET NULL,
  account_label TEXT NOT NULL DEFAULT 'Conta Operacional',
  card_id UUID REFERENCES public.talvo_cards(id) ON DELETE SET NULL,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  sublabel TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Operacional',
  amount NUMERIC(14, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('posted', 'pending')),
  receipt_url TEXT,
  receipt_path TEXT,
  receipt_status TEXT NOT NULL DEFAULT 'not_required' CHECK (receipt_status IN ('attached', 'missing', 'not_required')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_transactions_ws_date ON public.talvo_transactions(workspace_id, tx_date DESC);

CREATE TABLE IF NOT EXISTS public.talvo_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_initials TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Operacional',
  due_date DATE NOT NULL,
  pay_on DATE,
  status TEXT NOT NULL DEFAULT 'to_review' CHECK (status IN ('to_review', 'needs_approval', 'scheduled', 'overdue', 'paid')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  attachment_url TEXT,
  attachment_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_bills_ws ON public.talvo_bills(workspace_id, due_date);

CREATE TABLE IF NOT EXISTS public.talvo_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_initials TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'sent', 'overdue', 'paid')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  last_reminded_at TIMESTAMPTZ,
  attachment_url TEXT,
  attachment_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_invoices_ws ON public.talvo_invoices(workspace_id, due_date);

CREATE TABLE IF NOT EXISTS public.talvo_payees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  initials TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'vendor' CHECK (kind IN ('vendor', 'customer')),
  category TEXT NOT NULL DEFAULT 'Geral',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'PIX / TED',
  total_volume NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_payees_ws ON public.talvo_payees(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL,
  category TEXT NOT NULL,
  group_name TEXT NOT NULL DEFAULT 'Operação',
  monthly_limit NUMERIC(14, 2) NOT NULL CHECK (monthly_limit >= 0),
  spent_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, month_key, category)
);
CREATE INDEX IF NOT EXISTS idx_talvo_budgets_ws ON public.talvo_budgets(workspace_id, month_key);

CREATE TABLE IF NOT EXISTS public.talvo_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lender TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'loan' CHECK (kind IN ('loan', 'credit_line')),
  borrowed_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  balance_left NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  credit_limit NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  monthly_payment NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  payments_made INTEGER NOT NULL DEFAULT 0,
  total_payments INTEGER NOT NULL DEFAULT 36,
  next_payment_date DATE,
  payoff_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_loans_ws ON public.talvo_loans(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_payroll_people (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  initials TEXT NOT NULL,
  role_title TEXT NOT NULL,
  pay_type TEXT NOT NULL DEFAULT 'salary' CHECK (pay_type IN ('salary', 'hourly')),
  annual_salary NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  default_hours NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_payroll_people_ws ON public.talvo_payroll_people(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  pay_date DATE NOT NULL,
  period_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'needs_approval' CHECK (status IN ('needs_approval', 'approved', 'paid')),
  gross_total NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  employer_tax_total NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  total_cash_out NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
  people_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_payroll_runs_ws ON public.talvo_payroll_runs(workspace_id, pay_date DESC);

CREATE TABLE IF NOT EXISTS public.talvo_close_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL,
  group_name TEXT NOT NULL,
  title TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_initials TEXT NOT NULL,
  due_label TEXT NOT NULL DEFAULT 'Em breve',
  done BOOLEAN NOT NULL DEFAULT false,
  done_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_close_tasks_ws ON public.talvo_close_tasks(workspace_id, month_key);

CREATE TABLE IF NOT EXISTS public.talvo_saved_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  metric TEXT NOT NULL,
  range_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_saved_reports_ws ON public.talvo_saved_reports(workspace_id);

CREATE TABLE IF NOT EXISTS public.talvo_activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  actor_name TEXT NOT NULL,
  actor_initials TEXT NOT NULL,
  message TEXT NOT NULL,
  target_route TEXT NOT NULL DEFAULT '/overview',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_talvo_activity_ws ON public.talvo_activity_log(workspace_id, created_at DESC);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['talvo_workspaces','talvo_memberships','talvo_accounts','talvo_cards','talvo_transactions','talvo_bills','talvo_invoices','talvo_payees','talvo_budgets','talvo_loans','talvo_payroll_people','talvo_payroll_runs','talvo_close_tasks','talvo_saved_reports','talvo_activity_log']
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

CREATE POLICY talvo_workspaces_select ON public.talvo_workspaces
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.talvo_memberships m
      WHERE m.workspace_id = talvo_workspaces.id AND m.user_id = auth.uid() AND m.status = 'active')
  );
CREATE POLICY talvo_workspaces_update ON public.talvo_workspaces
  FOR UPDATE TO authenticated USING (id = public.talvo_current_workspace_id());
CREATE POLICY talvo_memberships_select ON public.talvo_memberships
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR workspace_id = public.talvo_current_workspace_id());

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['talvo_accounts','talvo_cards','talvo_transactions','talvo_bills','talvo_invoices','talvo_payees','talvo_budgets','talvo_loans','talvo_payroll_people','talvo_payroll_runs','talvo_close_tasks','talvo_saved_reports','talvo_activity_log']
  LOOP
    EXECUTE format(
      'CREATE POLICY %I_tenant_isolation ON public.%I FOR ALL TO authenticated USING (workspace_id = public.talvo_current_workspace_id()) WITH CHECK (workspace_id = public.talvo_current_workspace_id())',
      tbl, tbl);
  END LOOP;
END $$;

CREATE POLICY talvo_media_tenant_read ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'talvo-media' AND (storage.foldername(name))[1] = public.talvo_current_workspace_id()::text);
CREATE POLICY talvo_media_tenant_write ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'talvo-media' AND (storage.foldername(name))[1] = public.talvo_current_workspace_id()::text);