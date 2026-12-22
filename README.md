# ZUNE Next — Downloads & Offline System

This repository contains the first implementation slice for ZUNE Next Downloads & Offline, plus the Home experience.

## Included
- Responsive ZUNE Next Home with dark/light themes.
- Responsive Downloads dashboard and download queue.
- Existing ZUNE Supabase email/password sign-in; no separate registration flow.
- Account-scoped download, device and offline-license views.
- Device removal, queue pause/resume, failed retry and completed-item cleanup.
- Device authorization, primary-device switching and account-level device revocation.
- Saved network, audio-quality and Smart Downloads preferences.
- Push and Smart Chat notification opt-in preferences.
- Downloads foundation SQL migration and schema/quota test file.

## Supabase configuration
1. config.js contains the public Supabase project URL and publishable key.
2. Never place a service_role key or any server secret in browser code.
3. Users sign in with an existing ZUNE account.

## Production database status
The migration at supabase/migrations/20261222110000_zune_next_downloads_foundation.sql was applied to the ZUNE Supabase project as migration zune_next_downloads_foundation_20261222. It created the seven zune_music_* Downloads tables and enabled RLS on them.

The pgTAP test at supabase/tests/zune_next_downloads_schema.test.sql has not been run against a local Supabase test database. GitHub Actions currently validates JavaScript syntax and required files; it does not execute database tests.

## Downloads policy currently configured
- Monthly limits: Free 20; Individual 500; Student 500; Family 500 per member.
- Free quota uses calendar-month boundaries; paid quotas use trusted billing-period dates.
- Maximum five active authorized devices per account.
- Offline license records default to 30 days.
- The database foundation stores license-token hashes only; it is not a cryptographic DRM implementation.

## Music catalogue foundation draft
The catalogue and private Storage migration is merged into main at supabase/migrations/20261222123000_zune_next_catalogue_foundation.sql. It is not applied to production. The separate contributor registry is designed for Artist and Record Label approvals without changing the shared ZUNE user_role enum. See docs/MUSIC_CATALOGUE_MODEL.md.

## Secure audio and DRM boundary
The Downloads foundation does not provide a licensed music catalogue, private music bucket, secure audio delivery, streaming authorization, cryptographic DRM, background transcoding, or offline license issuance/renewal services. These are separate upcoming modules.

See:
- docs/SECURE_AUDIO_ARCHITECTURE.md
- docs/SECURE_AUDIO_RELEASE_CHECKLIST.md

## Data isolation
Music subscriptions, artist royalties and music transactions must remain separate from Marketplace orders, seller allocations and driver payouts. Smart Chat may deliver opted-in notices, but playback and offline authorization must not depend on Smart Chat. Listening history must never be exposed in notifications.

## Hosting
GitHub Pages is the static hosting target. A successful Actions run is not by itself proof that the live site is serving the expected release; verify the deployed URL separately.


## Music rights and governance module (repository draft)
The follow-up migration `supabase/migrations/20261222133000_zune_next_music_governance.sql` adds Admin review notes, database-triggered append-only governance events, and Admin-only audit-log reads. The Admin Music Control page includes a release rights register for territory and license windows. This migration depends on the catalogue foundation migration and is not applied to production. It does not enable audio uploads, create Storage access policies, or publish tracks. The pgTAP governance test is committed but has not yet been run against a disposable local Supabase database.
