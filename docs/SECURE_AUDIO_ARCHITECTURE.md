# ZUNE Next Secure Audio Architecture

**Status:** design baseline only. No music Storage bucket, streaming endpoint, DRM service, or new production database object is created by this document.

## Goals
- Protect master audio and streaming renditions from public bucket access.
- Permit playback only after server-side entitlement, territory, release-window, and account/device checks.
- Support Free ad-supported streaming and Premium playback without exposing raw storage paths or permanent object URLs.
- Support offline downloads with expiring, device-bound authorization.
- Preserve artist/label ownership, licensing evidence, takedown handling, and auditability.
- Keep music billing and royalties isolated from Marketplace financial records.

## Proposed components
1. **Catalogue** — tracks, releases, artists, labels, contributors, territories, rights windows, explicit-content flags, and publication state.
2. **Ingestion** — Admin-approved upload workflow; validate file type by content, size, checksum, metadata, and malware scan; preserve immutable source masters.
3. **Processing** — generate only source-supported AAC 128 kbps, AAC 256 kbps, FLAC lossless, and Hi-Res renditions. Never upsample and label the result Hi-Res.
4. **Private object storage** — dedicated private bucket for music masters and renditions. No public bucket, directory listing, or direct browser write access.
5. **Playback authorization** — server-side function validates signed-in user, track publication/territory, subscription or ad-supported eligibility, account/device status, and rate limits; returns short-lived playback authorization.
6. **Delivery** — short-lived signed URLs or an authenticated streaming gateway. Do not persist long-lived URLs in catalogue records or client storage.
7. **Offline license service** — issue opaque, signed, expiring, device-bound licenses only after entitlement checks. Store token hashes or cryptographic references server-side; never store raw secrets in client-readable tables.
8. **Audit and takedown** — record upload, approval, access, license, revocation, and rights/takedown events without logging raw tokens or private listening history into Smart Chat.

## Security invariants
- The audio bucket is private; anonymous read is denied.
- Browser clients cannot upload, overwrite, or delete master audio directly.
- Storage object paths are opaque identifiers, not user-controlled filenames.
- Every playback and license request is authorized server-side; hiding UI controls is not authorization.
- A revoked device cannot renew or use new offline licenses.
- Expired, cancelled, territory-restricted, unpublished, or takedown tracks cannot receive new playback authorization.
- Admin actions require the established ZUNE admin authorization model and server-side verification.
- Service-role credentials exist only in server-side secret storage.
- Do not rely on a client-provided plan, role, device fingerprint, or track metadata as proof of authorization.

## Decisions still requiring technical verification
- Existing artist/label approval tables and exact role claims.
- Catalogue ownership and licensing data model.
- Supported deployment/runtime for audio processing and streaming.
- Supabase Storage object-size and bandwidth limits for target audio formats.
- Whether a third-party DRM provider is required for the target web/mobile clients; signed URLs alone are not equivalent to DRM.
- Offline playback key protection and platform-specific secure storage capabilities.

## Rollout sequence
1. Read-only verify Auth/profile role model, existing artist/label tables, Storage policies, Edge Function runtime, and deployment secrets.
2. Review and approve catalogue schema and private bucket policy design.
3. Implement schema and policies in a feature branch; run local SQL/RLS tests.
4. Implement ingestion and Admin approval workflow.
5. Implement server-side playback authorization and short-lived delivery.
6. Implement offline license issuance, renewal, expiry, and device revocation.
7. Run security tests and end-to-end tests before any production rollout.

No production Storage, RLS, Auth, secret, Edge Function, or schema changes are authorized by this design document.
