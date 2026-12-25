# CHANNEL ID Telegram bot

Webhook endpoint:
https://channel-id-api.karamcamn.workers.dev/api/telegram/webhook

Configure Worker secrets securely; never commit or paste them into source files:
- BOT_TOKEN: BotFather token. Used for Mini App initData verification and Telegram media retrieval.
- WEBHOOK_SECRET: random secret sent as Telegram's webhook secret_token.

Register the webhook with Telegram's setWebhook method, setting url to the endpoint above and secret_token to the same WEBHOOK_SECRET value.

Current bot behavior:
- /start: explains how to add media.
- /library: reports the user's media count.
- Incoming photos, audio, video, voice, animations and documents up to 20 MB are indexed in D1 by telegram file_id.

The file bytes remain on Telegram; D1 stores metadata and Telegram identifiers. Public media delivery is proxied through the Worker and allowed only when the media ID appears in a published page document.

Still to implement: secure channel linking, explicit approval/publishing, Stars billing, editor-side media picker and richer bot commands.
