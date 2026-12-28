# RankLens update
Preserves the uploaded project, including GSC, GA4, audits and SEO Opportunities.
Git history, dependencies and local environment files are excluded.

The uploaded GA4 properties route already uses decryptToken, not the previously
reported undefined decryptRefreshToken. Reports now require the saved property.
The optional ga4-connections.sql creates the GA4 table if missing; do not run
it unnecessarily on an existing database. OAuth state storage must already
exist as in the working GSC integration.

Back up your project and database. Copy project files into your existing
repository (do not replace .git or local .env). Keep existing Vercel variables.
GA4 uses GOOGLE_GSC_CLIENT_ID, GOOGLE_GSC_CLIENT_SECRET,
GOOGLE_GSC_TOKEN_ENCRYPTION_KEY and GOOGLE_GA4_REDIRECT_URI. Configure the
matching callback URL in Google Cloud and enable Analytics Admin and Data APIs.
Run bun install, bun run build and bun run test before deploying.
After deployment, open Google Analytics, load properties, save a property,
and generate a report. Check SEO Opportunities and Search Console as well.

No live Google/Supabase credentials or deployment were available for testing.
GBP, Places, backlink/competitor integrations and combined GA4/GSC insights
remain future work; this package does not claim to implement them.
