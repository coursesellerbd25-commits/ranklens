-- Remove the legacy subscription catalogue and plan-based account fields.
-- Audit and saved-location access is no longer restricted by account plans.
DROP TRIGGER IF EXISTS profiles_protect_plan ON public.profiles;
DROP FUNCTION IF EXISTS public.protect_profile_plan();
DROP FUNCTION IF EXISTS public.audits_used_this_month(uuid);
DROP TABLE IF EXISTS public.plans;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS plan;
DROP TYPE IF EXISTS public.plan_key;
