CREATE TABLE public.google_analytics_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id UUID NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,

  google_email TEXT,

  access_token_encrypted TEXT NOT NULL,
  refresh_token_encrypted TEXT,

  token_expires_at TIMESTAMPTZ,
  scopes TEXT,

  property_id TEXT,
  property_name TEXT,

  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE (user_id)
);

ALTER TABLE public.google_analytics_connections
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.google_analytics_connections
FROM anon, authenticated;

GRANT ALL ON public.google_analytics_connections
TO service_role;