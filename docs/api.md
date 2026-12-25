# API reference

Base URL: https://channel-id-api.karamcamn.workers.dev

## Available
- GET /health — Worker and D1 health check.
- GET /api/templates — active template catalogue.
- GET /api/public/:pageId — published page document by ID or slug.
- POST /api/auth/telegram — validates Telegram Mini App initData and upserts the user.
- GET /api/pages — list pages visible to the authenticated channel manager.
- POST /api/pages — create a draft page for a channel the user manages.
- PUT /api/pages/:pageId/draft — save a validated schemaVersion 1 document.

Authenticated requests send the raw Telegram Web App initData in the x-telegram-init-data header. The Worker requires the BOT_TOKEN secret to verify it. It intentionally rejects authenticated requests until that secret is configured.

## Publication and channel linking
Channel linking, Telegram permission checks, membership gating, publication approval, bot posting and Stars payment endpoints are not enabled yet. Do not expose a publish endpoint until the explicit approval flow and Telegram-side permission checks are implemented.
