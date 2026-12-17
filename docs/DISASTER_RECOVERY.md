# Disaster Recovery Runbook

## RPO & RTO

- **RPO (Recovery Point Objective)**: 24 hours, assuming the Supabase daily automatic backup of project `jvfhclubfpxrtrrazrgr`. **Never measured** — no restore drill has ever run (see `docs/pendencias/10-06-restore-drill.md`).
- **RTO (Recovery Time Objective)**: 4 hours to restore full service.

## Recovery Steps

1. **Infrastructure**: Supabase Cloud (project `jvfhclubfpxrtrrazrgr`, region per the project settings) for database, auth, storage and edge functions; Vercel (project `loggi-flow-v2`, team `juca1`) for the front end. In case of region failure, open support with **Supabase** and/or **Vercel** — there is no Lovable infrastructure to notify.
2. **Database Restore**: Use the Supabase dashboard to restore the most recent daily backup.
3. **Edge Functions**: redeploy from GitHub with the `deploy-functions.yml` workflow (`workflow_dispatch`, or automatically on a merge to `main` that touches `supabase/functions/**`). It needs the `SUPABASE_ACCESS_TOKEN` secret. Never `supabase functions deploy` by hand.
4. **DNS/Frontend**: Vercel dashboard, project `loggi-flow-v2` — domain `https://loggi-flow-v2.vercel.app`. A merge to `main` is a production deploy.

## Health Monitoring

- Monitor status via `/functions/v1/health`.
