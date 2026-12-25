-- Temporary OAuth state records
CREATE TABLE IF NOT EXISTS public.google_oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state_hash text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS google_oauth_states_expires_idx
ON public.google_oauth_states (expires_at);

-- Google Search Console credentials
CREATE TABLE IF NOT EXISTS public.google_search_console_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_access_token text,
  encrypted_refresh_token text NOT NULL,
  token_expires_at timestamptz,
  scopes text[] NOT NULL DEFAULT '{}',
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- These tables are accessed only by trusted server-side code.
ALTER TABLE public.google_oauth_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_search_console_connections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.google_oauth_states FROM anon, authenticated;
REVOKE ALL ON public.google_search_console_connections FROM anon, authenticated;

GRANT ALL ON public.google_oauth_states TO service_role;
GRANT ALL ON public.google_search_console_connections TO service_role;