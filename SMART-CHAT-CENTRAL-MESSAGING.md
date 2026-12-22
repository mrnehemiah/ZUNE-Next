# Smart Chat Central Messaging — ZUNE Music contract

ZUNE Music remains an independent music discovery/listening surface. Smart Chat is the central messaging and notification surface for customer-facing Music events.

## Events
- Account-related Music service notices.
- Subscription/billing status only when backed by an authoritative transaction.
- New releases, artist updates, playlist activity and recommendations only when the user opts into the relevant category.
- Service availability and maintenance notices.

## Rules
- Do not send placeholder/demo track metadata as real announcements.
- Do not send licensed media, audio payloads or private listening history in notifications.
- Resolve recipient through the verified ZUNE Account ↔ Smart Chat identity link.
- Respect category/channel preferences; marketing and recommendation updates are opt-in.
- Use idempotent server-side events and safe Music deep links. Music playback must continue if Smart Chat is unavailable.

## Acceptance
Only opted-in, linked users receive real Music updates; no demo data or private listening history is exposed.
