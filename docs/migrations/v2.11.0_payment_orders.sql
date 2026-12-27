-- v2.11.0_payment_orders.sql
-- Payments for the Pro plan, each settled once. Idempotent.

CREATE TABLE IF NOT EXISTS payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT NOT NULL,
  family_id UUID REFERENCES families(id) ON DELETE SET NULL ON UPDATE CASCADE,
  provider TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'pro',
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  provider_ref TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS payment_orders_order_ref_key ON payment_orders (order_ref);
CREATE INDEX IF NOT EXISTS payment_orders_family_id_created_at_idx ON payment_orders (family_id, created_at);

-- The deployment's AI quota is the subscription without a family. This function
-- (v1.8.4) took any active row, so it could count against a family's plan.
CREATE OR REPLACE FUNCTION public.check_and_increment_ai_quota()
RETURNS TABLE(allowed boolean, remaining integer, reason text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sub public.subscriptions%ROWTYPE;
BEGIN
  SELECT * INTO sub FROM public.subscriptions
  WHERE is_active = true AND family_id IS NULL
  LIMIT 1 FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0,
      'No subscription found. Please configure your own API key (BYOK) or contact admin.'::text;
  ELSIF sub.ai_requests_limit = -1 THEN
    RETURN QUERY SELECT true, -1, NULL::text;
  ELSIF sub.ai_requests_used >= sub.ai_requests_limit THEN
    RETURN QUERY SELECT false, 0,
      'AI quota exhausted (' || sub.ai_requests_used || '/' || sub.ai_requests_limit || '). Resets next month.';
  ELSE
    UPDATE public.subscriptions
    SET ai_requests_used = ai_requests_used + 1, updated_at = now()
    WHERE id = sub.id;
    RETURN QUERY SELECT true, sub.ai_requests_limit - sub.ai_requests_used - 1, NULL::text;
  END IF;
END;
$$;
