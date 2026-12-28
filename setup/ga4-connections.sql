-- Run only if the GA4 connection table is missing.
CREATE TABLE IF NOT EXISTS public.google_analytics_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  google_email text,
  access_token_encrypted text NOT NULL,
  refresh_token_encrypted text,
  token_expires_at timestamptz,
  scopes text,
  property_id text,
  property_name text,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.google_analytics_connections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.google_analytics_connections FROM anon, authenticated;
GRANT ALL ON public.google_analytics_connections TO service_role;
