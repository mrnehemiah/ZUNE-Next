# ZUNE Next Music Catalogue Model

## Verified integration constraints
- The shared ZUNE profile role enum currently contains buyer, vendor, admin, and driver only.
- No existing music catalogue, track, album, artist, or label application tables were found in the inspected public schema.
- Seller applications and creator monetization tables exist for other ZUNE features; they are not treated as Music Artist or Record Label approvals.
- Existing audio buckets are not reused for commercial music. zune-splash-assets is public and accepts audio MIME types. zune-reel-audio is a separate Reels sound bucket with its own public-read policy for eligible sound samples.
- No music-specific streaming or DRM Edge Function was found in the current Edge Function inventory.

## Contributor model
Music contributors are represented in a separate zune_music_contributors registry with contributor_type artist or label and an Admin-reviewed status. This intentionally avoids changing the shared user_role enum or granting Music permissions to Marketplace vendors.

New applications begin as pending. Only Admin can approve, reject, suspend, or restore contributor status. Approved contributors can prepare draft releases and tracks; Admin alone controls moderation and publication state.

## Catalogue entities
- Contributors: Artist or Record Label application and public identity.
- Releases: singles, EPs, albums, and compilations.
- Tracks: ordered track metadata and explicit-content flag.
- Track assets: private object manifest with source master/rendition quality, MIME type, size, checksum, and processing state.
- Release rights: rights holder, territory, effective dates, agreement reference, and Admin review status.

## Storage boundary
The migration draft creates a dedicated private bucket named zune-music-private. It intentionally defines no client-facing Storage object policies. Upload, download, and playback access must be mediated by trusted server-side functions after authentication, entitlement, rights, and device checks.

The existing Marketplace, Reels, splash, and Smart Chat buckets and policies are not modified.

## Important implementation limits
- The migration is a repository draft only; it has not been applied to any Supabase environment.
- Signed URLs are delivery credentials, not full DRM.
- No raw audio object path or master file should be exposed to public clients.
- Audio processing and license issuance/renewal remain separate server-side services.


## Admin rights and review audit
The follow-up governance migration adds Admin review notes to release, track and rights records and writes database-triggered events to `zune_music_review_events`. Authenticated users receive no direct insert, update or delete privileges on this event table; its RLS read policy is Admin-only. The Admin Music Control page can register rights-holder name, territory, effective window and an internal agreement reference, then activate or revoke the rights record after external evidence verification. The reference field is not a file upload and does not prove ownership by itself. This migration is repository-only until separately approved and applied after the catalogue migration.
