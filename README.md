# CHANNEL ID

**Your Channel. Your Identity. Your Space.**

CHANNEL ID is a Telegram Mini App platform where channel owners create customizable digital spaces for their channels.

## Product rules
- No AI features.
- Free: one page per channel.
- Premium: lifetime account entitlement purchased with Telegram Stars; applies to all current and future channels owned by the account.
- Visitors open published pages directly in Telegram Mini Apps and do not need to join the platform channel.
- Creators must join the platform channel to manage pages.
- The bot publishes only after explicit owner approval.
- No user-supplied HTML or JavaScript.
- No Cloudflare R2 dependency; media storage remains provider-agnostic.

## Architecture
Cloudflare Workers + D1, Telegram Bot API, Telegram Mini Apps and Telegram Stars. See docs/architecture.md and database/schema.sql.

## Current deployment
Worker: channel-id-api (channel-id-api.karamcamn.workers.dev). D1 binding: DB, connected to the existing channel-id database.

Never commit secrets, bot tokens, or payment credentials. Free-tier quotas and provider policies can change.
