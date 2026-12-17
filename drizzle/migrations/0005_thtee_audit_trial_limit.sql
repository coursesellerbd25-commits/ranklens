-- Give every account three lifetime trial audits shared by both audit products.
-- The counter is intentionally not decremented when reports are deleted.
CREATE TABLE IF NOT EXISTS public.audit_trial_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  audits_used integer NOT NULL DEFAULT 0 CHECK (audits_used >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.audit_trial_usage FROM anon, authenticated;
GRANT ALL ON public.audit_trial_usage TO service_role;
ALTER TABLE public.audit_trial_usage ENABLE ROW LEVEL SECURITY;

-- Preserve usage from audits that already exist when this migration is applied.
INSERT INTO public.audit_trial_usage (user_id, audits_used)
SELECT user_id, COUNT(*)::integer
FROM (
  SELECT user_id FROM public.audits
  UNION ALL
  SELECT user_id FROM public.website_audits
) AS all_audits
GROUP BY user_id
ON CONFLICT (user_id) DO UPDATE
SET audits_used = GREATEST(public.audit_trial_usage.audits_used, EXCLUDED.audits_used),
    updated_at = now();

CREATE OR REPLACE FUNCTION public.consume_audit_trial()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used integer;
BEGIN
  INSERT INTO public.audit_trial_usage (user_id, audits_used, updated_at)
  VALUES (NEW.user_id, 1, now())
  ON CONFLICT (user_id) DO UPDATE
    SET audits_used = public.audit_trial_usage.audits_used + 1,
        updated_at = now()
    WHERE public.audit_trial_usage.audits_used < 3
  RETURNING audits_used INTO v_used;

  IF v_used IS NULL THEN
    RAISE EXCEPTION 'AUDIT_TRIAL_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_audit_trial_limit ON public.audits;
CREATE TRIGGER enforce_audit_trial_limit
BEFORE INSERT ON public.audits
FOR EACH ROW EXECUTE FUNCTION public.consume_audit_trial();

DROP TRIGGER IF EXISTS enforce_website_audit_trial_limit ON public.website_audits;
CREATE TRIGGER enforce_website_audit_trial_limit
BEFORE INSERT ON public.website_audits
FOR EACH ROW EXECUTE FUNCTION public.consume_audit_trial();
