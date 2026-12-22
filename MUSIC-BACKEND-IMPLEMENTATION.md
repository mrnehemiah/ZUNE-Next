# ZUNE Music — backend implementation plan

**Status: proposal only. Not deployed. No production Supabase resources have been changed.**

## 1. Keep the existing boundary

ZUNE Music remains an independent music discovery/listening surface. Smart Chat is the customer-facing messaging and notification surface for eligible Music events. Existing ZUNE Account identity and the current Supabase project must be inspected before any integration is written.

## 2. Proposed capabilities

1. Catalogue: tracks, artists, albums, genres, artwork, publish state and licensed media metadata.
2. Playback: signed or otherwise access-controlled media URLs where required; never expose private storage paths or service-role credentials in browser code.
3. Accounts: ZUNE Account identity linking, session validation and user profile mapping.
4. Library: likes, playlists, playlist items and recently played records scoped to the authenticated user.
5. Artist/admin: role-gated artist profiles, uploads, metadata review, publish/unpublish and audit history.
6. Notifications: idempotent server-side events routed to Smart Chat only for verified linked users and opted-in categories.

## 3. Proposed data model (requires schema review)

- `music_artists`: id, display_name, bio, avatar_path, status, created_at.
- `music_albums`: id, artist_id, title, artwork_path, release_date, status, created_at.
- `music_tracks`: id, album_id, artist_id, title, duration_seconds, genre, media_path, artwork_path, status, created_at.
- `music_playlists`: id, owner_user_id, title, description, visibility, created_at, updated_at.
- `music_playlist_items`: playlist_id, track_id, position, added_at.
- `music_likes`: user_id, track_id, created_at.
- `music_recent_plays`: user_id, track_id, played_at.
- `music_artist_memberships` and/or role claims: artist ownership and permitted management actions.
- `music_admin_audit_logs`: actor, action, target, metadata, created_at.

Names and columns are proposals, not assertions about the live database. The actual schema, identity mapping and existing policies must be inspected first.

## 4. Security requirements

- Enable RLS for every user-owned table; users may only read/write their own likes, playlists and history, subject to reviewed visibility rules.
- Admin and artist privileges must be checked server-side using trusted role claims or secure membership records. Never trust a client-side admin flag.
- Keep Supabase service-role keys and privileged credentials off the client.
- Validate uploads by MIME type, file signature, size, duration and allowed formats. Use private storage for unreleased or restricted media.
- Use signed URLs or a controlled delivery layer where licensing and access rules require it.
- Record administrative changes and publication actions in an audit log.
- Do not send private listening history, media payloads or demo metadata to Smart Chat.

## 5. Safe implementation sequence

1. Read-only inventory of the existing Supabase project: tables, views, functions, buckets, Auth configuration, RLS and current ZUNE Account identity mapping.
2. Produce a migration and policy proposal with rollback notes and data-impact analysis.
3. Obtain explicit approval for schema, RLS, Storage, Auth, Edge Functions and production settings.
4. Implement migrations and server-side functions in a non-production environment.
5. Test user isolation, role escalation, upload validation, signed URL expiry, duplicate event handling and Smart Chat opt-in enforcement.
6. Review evidence and approve production rollout separately.

## 6. Not yet implemented

This static UI does not provide real registration/login, server persistence, uploads, streaming rights, subscriptions, admin authorization or notifications. The local browser storage is a convenience for preview only, not a secure user database.
