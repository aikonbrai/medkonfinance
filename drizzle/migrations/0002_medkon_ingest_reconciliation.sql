ALTER TABLE public.talvo_transactions
  ADD COLUMN IF NOT EXISTS source text,
  ADD COLUMN IF NOT EXISTS order_no bigint,
  ADD COLUMN IF NOT EXISTS event_kind text,
  ADD COLUMN IF NOT EXISTS amount_cents bigint,
  ADD COLUMN IF NOT EXISTS payload_hash text,
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS settled_at timestamptz,
  ADD COLUMN IF NOT EXISTS balance_applied boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS integration_issue text;
CREATE INDEX IF NOT EXISTS idx_talvo_tx_ws_order ON public.talvo_transactions(workspace_id, source, order_no);

CREATE TABLE public.talvo_integration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.talvo_workspaces(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'medkon',
  external_id text NOT NULL,
  order_no bigint,
  event_kind text,
  amount_cents bigint,
  result text NOT NULL CHECK (result IN ('created','duplicate','conflict','rejected')),
  detail text,
  transaction_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_talvo_int_events_ws ON public.talvo_integration_events(workspace_id, created_at DESC);
GRANT SELECT ON public.talvo_integration_events TO authenticated;
GRANT ALL ON public.talvo_integration_events TO service_role;
ALTER TABLE public.talvo_integration_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY talvo_integration_events_read ON public.talvo_integration_events
  FOR SELECT TO authenticated USING (workspace_id = public.talvo_current_workspace_id());

CREATE OR REPLACE FUNCTION public.medkon_ingest(
  p_workspace uuid, p_external_id text, p_order_no bigint, p_kind text, p_amount_cents bigint,
  p_date date, p_description text, p_sublabel text, p_category text, p_account_label text,
  p_status text, p_settled boolean, p_payment_method text, p_hash text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing record; v_sale record; v_acc uuid; v_acc_count int; v_issue text;
  v_refunded bigint; v_apply boolean; v_id uuid; v_amount numeric(14,2);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_workspace::text || ':' || p_external_id));

  SELECT id, payload_hash INTO v_existing FROM talvo_transactions
   WHERE workspace_id = p_workspace AND external_id = p_external_id;
  IF FOUND THEN
    IF v_existing.payload_hash IS NOT DISTINCT FROM p_hash THEN
      INSERT INTO talvo_integration_events(workspace_id, external_id, order_no, event_kind, amount_cents, result, transaction_id)
      VALUES (p_workspace, p_external_id, p_order_no, p_kind, p_amount_cents, 'duplicate', v_existing.id);
      RETURN jsonb_build_object('result','duplicate','transactionId',v_existing.id);
    END IF;
    INSERT INTO talvo_integration_events(workspace_id, external_id, order_no, event_kind, amount_cents, result, detail, transaction_id)
    VALUES (p_workspace, p_external_id, p_order_no, p_kind, p_amount_cents, 'conflict', 'Dados diferentes do lançamento original', v_existing.id);
    INSERT INTO talvo_activity_log(workspace_id, actor_name, actor_initials, message, target_route)
    VALUES (p_workspace, 'MEDKON', 'MK', 'Conflito de integração no pedido #' || p_order_no || ' — lançamento original mantido', '/integration');
    RETURN jsonb_build_object('result','conflict','transactionId',v_existing.id);
  END IF;

  SELECT count(*), min(id::text)::uuid INTO v_acc_count, v_acc FROM talvo_accounts
   WHERE workspace_id = p_workspace AND lower(btrim(name)) = lower(btrim(p_account_label));
  IF v_acc_count = 0 THEN v_acc := NULL; v_issue := 'account_not_found';
  ELSIF v_acc_count > 1 THEN v_acc := NULL; v_issue := 'account_ambiguous';
  END IF;

  v_apply := p_settled AND p_status = 'posted' AND v_acc IS NOT NULL;

  IF p_kind = 'refund' THEN
    SELECT id, amount_cents, balance_applied, account_id INTO v_sale FROM talvo_transactions
     WHERE workspace_id = p_workspace AND source = 'medkon' AND order_no = p_order_no AND event_kind = 'sale'
     LIMIT 1;
    IF NOT FOUND THEN
      INSERT INTO talvo_integration_events(workspace_id, external_id, order_no, event_kind, amount_cents, result, detail)
      VALUES (p_workspace, p_external_id, p_order_no, p_kind, p_amount_cents, 'rejected', 'sale_not_found');
      RETURN jsonb_build_object('result','rejected','reason','sale_not_found');
    END IF;
    SELECT coalesce(sum(-amount_cents),0) INTO v_refunded FROM talvo_transactions
     WHERE workspace_id = p_workspace AND source = 'medkon' AND order_no = p_order_no AND event_kind = 'refund';
    IF v_refunded + (-p_amount_cents) > v_sale.amount_cents THEN
      INSERT INTO talvo_integration_events(workspace_id, external_id, order_no, event_kind, amount_cents, result, detail)
      VALUES (p_workspace, p_external_id, p_order_no, p_kind, p_amount_cents, 'rejected', 'refund_exceeds_sale');
      RETURN jsonb_build_object('result','rejected','reason','refund_exceeds_sale');
    END IF;
    -- Cash only leaves when the sale's money actually entered; otherwise it cancels a receivable.
    v_apply := v_apply AND v_sale.balance_applied;
  END IF;

  v_amount := p_amount_cents::numeric / 100;
  INSERT INTO talvo_transactions(workspace_id, external_id, source, order_no, event_kind, amount_cents, payload_hash,
    payment_method, amount, tx_date, description, sublabel, category, account_label, account_id, status,
    receipt_status, settled_at, balance_applied, integration_issue)
  VALUES (p_workspace, p_external_id, 'medkon', p_order_no, p_kind, p_amount_cents, p_hash,
    p_payment_method, v_amount, p_date, p_description, p_sublabel, p_category, p_account_label, v_acc, p_status,
    'not_required', CASE WHEN p_settled THEN now() END, v_apply, v_issue)
  RETURNING id INTO v_id;

  IF v_apply THEN
    UPDATE talvo_accounts SET balance = balance + v_amount WHERE id = v_acc AND workspace_id = p_workspace;
  END IF;

  INSERT INTO talvo_activity_log(workspace_id, actor_name, actor_initials, message, target_route)
  VALUES (p_workspace, 'MEDKON', 'MK',
    CASE WHEN p_kind = 'refund' THEN 'Estorno' ELSE 'Venda' END || ' do pedido #' || p_order_no || ' sincronizado do MEDKON'
    || CASE WHEN v_issue IS NOT NULL THEN ' (sem conta definida)' ELSE '' END, '/integration');
  INSERT INTO talvo_integration_events(workspace_id, external_id, order_no, event_kind, amount_cents, result, detail, transaction_id)
  VALUES (p_workspace, p_external_id, p_order_no, p_kind, p_amount_cents, 'created', v_issue, v_id);

  RETURN jsonb_build_object('result','created','transactionId',v_id,'balanceApplied',v_apply,'issue',v_issue);
END $$;
REVOKE ALL ON FUNCTION public.medkon_ingest(uuid,text,bigint,text,bigint,date,text,text,text,text,text,boolean,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.medkon_ingest(uuid,text,bigint,text,bigint,date,text,text,text,text,text,boolean,text,text) TO service_role;