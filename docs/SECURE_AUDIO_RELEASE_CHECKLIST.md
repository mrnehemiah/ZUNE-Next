# Secure Audio Release Checklist

This checklist is a release gate. Items must be evidenced, not assumed.

## Repository and CI
- [ ] Changes are developed on a feature branch and submitted through a PR.
- [ ] JavaScript syntax and required-file checks pass.
- [ ] SQL migrations apply cleanly to a disposable local Supabase database.
- [ ] pgTAP tests pass locally and in CI.
- [ ] No service-role key, DRM secret, signing key, or private credential is committed.

## Storage
- [ ] Dedicated music bucket is private.
- [ ] Anonymous reads are denied.
- [ ] Browser upload, overwrite, and delete are denied for master audio.
- [ ] Storage policies are tested for owner, artist, label, Admin, and unauthenticated roles.
- [ ] Object paths are opaque and path traversal/user-controlled path injection is rejected.
- [ ] Signed delivery credentials are short-lived and cannot be reused after expiry.

## Catalogue and rights
- [ ] Only approved Artists, Labels, and Admin can submit uploads.
- [ ] Admin retains final approval and publishing authority.
- [ ] Rights owner, license territory, start/end dates, and takedown status are required.
- [ ] Unpublished, expired, restricted, or removed releases cannot be played.
- [ ] Source audio and generated renditions have checksums and provenance.

## Playback and offline authorization
- [ ] Entitlement is checked server-side for every playback authorization.
- [ ] Free ad-supported and Premium policies are independently tested.
- [ ] Device cap and revoked-device behavior are enforced server-side.
- [ ] Offline licenses expire after the configured 30-day period unless a separately approved policy changes it.
- [ ] Renewal requires a valid entitlement and active authorized device.
- [ ] No raw license token or signing secret is exposed to browser-readable tables or logs.
- [ ] Signed URLs are not described as full DRM.

## Privacy, audit, and integration
- [ ] Listening history is private and not sent through Smart Chat.
- [ ] Smart Chat notifications are opt-in and contain no sensitive listening details.
- [ ] Music transactions and artist royalties remain separate from Marketplace finance tables.
- [ ] Security events are auditable without recording credentials or raw tokens.
- [ ] Rate limits, abuse controls, and takedown response are tested.

## Production approval
- [ ] Read-only production audit is complete.
- [ ] Migration diff and RLS policy diff are reviewed.
- [ ] User has explicitly approved each production change category.
- [ ] Rollback and recovery steps are documented.
- [ ] Post-deployment smoke tests pass.
