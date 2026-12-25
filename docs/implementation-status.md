# Implementation status

## Deployed foundation
- Cloudflare Worker channel-id-api, static Mini App assets and D1 binding.
- Telegram Mini App initData validation (requires BOT_TOKEN secret).
- Public templates and published-page lookup.
- Page draft API and plan-limit foundation.
- Existing D1 database channel-id; do not replace it.

## Added in source
- Telegram media library migration for photos, audio, video, voice, animation and documents.
- Bot webhook handler with Telegram secret-token validation, user registration, /start and /library responses.
- Media catalogue API for authenticated Mini App sessions.
- Media proxy endpoint: media is served only when its ID is referenced by a published page version.
- Public renderer support for Telegram-hosted Image and MusicPlayer widgets.
- Incoming file size guard currently set to 20 MB. R2 is not used.

## Still required
1. Apply migration 0002_telegram_media.sql and deploy the latest Worker source.
2. Set Worker secrets BOT_TOKEN and WEBHOOK_SECRET, then register the Telegram webhook.
3. Finish channel linking and ownership verification.
4. Complete the drag-and-drop editor and media-picker controls.
5. Complete preview, explicit publication approval and channel posting.
6. Implement Telegram Stars invoices/refunds, admin tooling, automated tests and rate limiting.

No paid Cloudflare services or R2 were enabled. Telegram API constraints and provider quotas apply.
