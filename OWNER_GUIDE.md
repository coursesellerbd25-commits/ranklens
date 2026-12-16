# Owner guide

## Daily operation
- **Messages:** Admin → Messages. Reply by email, then mark read or archive.
- **Users:** Admin → Users. Search users and grant/remove admin (confirmation required; you can't remove your own admin).
- **Numbers:** Admin → Overview and Analytics show live database counts. Audit, user and activity counts are shown; the app has no subscription or revenue dashboard.

## Content
Guides live in `src/content/guides.ts`. Add an article by appending an object (slug, title, metaTitle, description, sections). It appears on /guides, gets its own page, metadata and a sitemap entry automatically. `PLANNED_TOPICS` lists the next 14 articles worth writing.


## Database
Schema: `drizzle/migrations`. Back up through your database host. Demo rows have `is_demo = true`; remove them before measuring metrics.

## Updates
`bun update` occasionally, run `bun run build`, test sign-in, an audit and the admin area, then deploy.

## Deployment
**Option A — Lovable:** click Publish. Database and auth are already hosted. Add a custom domain in Project Settings → Domains.

**Option B — self-host (Vercel/Cloudflare + Supabase):**
1. Create a Supabase project. Run every file in `drizzle/migrations` in its SQL editor.
2. Auth → enable Email provider; set Site URL to your domain; add `https://YOUR-DOMAIN/reset-password` to redirect URLs. Google OAuth is not used; keep the Email provider enabled.
3. Create a hosting project from the GitHub repo. Build command `bun run build`.
4. Set all variables from `.env.example` in the host dashboard. Set `PUBLIC_SITE_URL`.
5. Deploy, then point your domain's DNS at the host.
6. Uncomment the Sitemap line in `public/robots.txt` with your domain; submit the sitemap in Google Search Console.
7. Test in production: sign up (confirm email), sign in, run an audit, open report, reset password, claim admin, send a contact message and read it in Admin.
