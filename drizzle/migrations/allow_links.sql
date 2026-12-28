BEGIN;

ALTER TABLE public.business_sources
DROP CONSTRAINT business_sources_source_type_check;

ALTER TABLE public.business_sources
ADD CONSTRAINT business_sources_source_type_check
CHECK (
  source_type IN (
    'website',
    'google_business_profile',
    'google_maps',
    'facebook',
    'linkedin',
    'youtube'
  )
);

COMMIT;