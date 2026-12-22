# ZUNE Next — Downloads & Offline System

This repository currently contains the first implementation slice for the ZUNE Next Downloads & Offline System.

## Included
- Responsive Downloads dashboard and download queue.
- Existing ZUNE Supabase email/password sign-in.
- Account-scoped download, device and offline-license views.
- Device removal, queue pause/resume, failed retry, completed-item cleanup.
- Storage review suggestions; deletion always requires user confirmation.\n- Device authorization, primary-device switching and account-level device revocation.\n- Saved network, audio-quality and Smart Downloads preferences plus Push/Smart Chat opt-in settings.
- SQL migration isolated to `zune_music_*` objects.
- Fixed monthly quotas: Free 20; Individual 500; Student 500; Family 500 per member.
- Free quota resets on the calendar month; paid quota follows trusted billing-period dates.
- Five active devices per account; offline license records default to 30 days.

## Configure
1. Set `supabaseUrl` and the public Supabase publishable key in `config.js`.
2. Do not put a `service_role` key or any secret in browser code.
3. Sign in using an existing ZUNE account.

## Database tests\nThe pgTAP schema/quotas test is in `supabase/tests/zune_next_downloads_schema.test.sql`. It must be run against a local Supabase test database after the migration is applied there; it has not been run in this production project.\n\n## Backend rollout — approval required
The migration at `supabase/migrations/20261222110000_zune_next_downloads_foundation.sql` is prepared but **not applied**. Review it and approve the production change before applying it to the ZUNE Supabase project.

The migration creates only music-specific tables, RLS policies, indexes and internal quota/device guards. It does not alter Marketplace orders, seller allocations, driver payouts, Smart Chat data, existing Auth users, or existing Storage buckets.

Trusted billing integration must populate `zune_music_download_entitlements` with the user's active paid plan and exact billing-period boundaries. Family members receive their own entitlement row and quota. Admin role checks use the existing `public.profiles.role = 'admin'` model.

## Current implementation boundary
This first slice is the account Downloads Manager. It does not yet fetch a licensed audio catalog, stream music, encrypt audio assets, issue cryptographic offline license tokens, run background download workers, or deliver Push/Smart Chat notifications. Those require the music catalog/storage pipeline and server-side license/notification services. No fake playback or sample catalog is presented as real data.

## Hosting
The repository is configured as a static site candidate. GitHub Pages deployment settings and live domain routing must be checked separately after code review.