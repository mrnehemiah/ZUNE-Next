# ZUNE Music

ZUNE Music is a lightweight, mobile-first music discovery and listening interface built with semantic HTML, CSS and vanilla JavaScript.

## Current implementation

- Responsive premium-light interface for desktop, tablet and mobile.
- Music discovery, genre filters, featured demo artists and demo albums.
- Browser audio preview player with play/pause, next/previous, shuffle, repeat, seek, volume and mute.
- Search across the demo catalogue.
- Local likes, recently played history and playlist creation/add-to-playlist, stored in the current browser.
- Accessible labels, keyboard shortcut for search, reduced-motion support and empty states.

## Important: catalogue and account status

The current track names, artists, artwork and SoundHelix audio URLs are demonstration content. They are not a licensed commercial music catalogue. Replace them with verified catalogue records and authorized audio URLs before public streaming. Do not treat the demo metadata as real artists or releases.

Authentication, cross-device sync, server-backed playlists, uploads, paid subscriptions, analytics and the Admin dashboard are not connected. Local likes/history/playlists are stored only in the browser and are not account data.

## Run locally

No build tool or package install is required. Open `index.html` in a browser, or serve the repository root with any static web server. GitHub Pages can serve the static site from the repository root.

## Backend integration

See [MUSIC-BACKEND-IMPLEMENTATION.md](MUSIC-BACKEND-IMPLEMENTATION.md). Backend work is intentionally not applied by this UI rebuild. No Supabase schema, RLS, Auth, Storage, Edge Function, secret or production setting is changed by this branch.

## Smart Chat notifications

The existing [Smart Chat central messaging contract](SMART-CHAT-CENTRAL-MESSAGING.md) remains in place. Music playback must continue if Smart Chat is unavailable. Only verified, linked and opted-in users should receive real Music updates; demo tracks and private listening history must never be sent as announcements.
