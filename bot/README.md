# CHANNEL ID Telegram bot

Webhook endpoint:
https://channel-id-api.karamcamn.workers.dev/api/telegram/webhook

## Secure configuration
Set these as Worker secrets in Cloudflare. Never commit or paste secret values into GitHub or chat:
- BOT_TOKEN
- WEBHOOK_SECRET
- BOT_USERNAME
- APP_SHORT_NAME

## Bot experience
- /start displays an inline-button menu for opening the Mini App, linking a channel, and opening the media library.
- Channel linking uses Telegram's native request-chat button. The user selects a channel in Telegram; no one-time code is posted publicly.
- The bot requests channel management visibility and permission to post messages. It verifies that the selecting user is the channel creator and that the bot can post before saving the link.
- /link opens the same native channel-selection flow.
- /library shows the user's media count and a button to open the app.
- Send photos, audio, video, voice, animations or documents up to 20 MB to add them to the personal media library.

File bytes remain on Telegram. D1 stores metadata and Telegram file identifiers. Public media is proxied through the Worker only when referenced by a published page version.

Only upload media you own or have permission to publish. Do not distribute copyrighted music or other content without the necessary rights.
