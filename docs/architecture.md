# CHANNEL ID — Architecture

## Product boundaries
CHANNEL ID is a channel-owned page builder delivered as a Telegram Mini App. It is not a general directory, link-in-bio clone, ecommerce platform, or AI product. Every page is owned through a Telegram channel relationship. Public visitors can view published pages without joining the platform channel; creators must satisfy the platform membership rule to manage content.

## Runtime components
- Telegram Bot: onboarding, channel linking, permission checks, publication approval, Telegram Stars invoices and payment support.
- Mini App: dashboard, visual editor, template picker, page settings and preview.
- Cloudflare Worker: API, Telegram initData verification, authorization, validation, public rendering data, publishing orchestration and analytics ingestion.
- D1: users, channels, pages, immutable published versions, templates, payments, entitlements and analytics.
- Page renderer: renders a validated JSON document using a versioned widget registry. User HTML/JS is never executed.

## Page lifecycle
Draft JSON is private and mutable. Publishing creates a versioned snapshot. A publication request is previewed and requires explicit owner approval before the bot posts to the channel. A published version changes only after a new approved publication. The Telegram post uses a direct Mini App link with a startapp page identifier; validate Telegram's current link format before launch.

## Access and plans
Free accounts may create one page per channel. Premium is a lifetime entitlement purchased with Telegram Stars and applies to all channels belonging to that account. Page and widget limits live in platform_settings and must be enforced server-side. No monthly renewal.

## Storage
Do not bind Cloudflare R2 or activate paid storage. The media table currently stores validated external/embedded media references. Keep storage behind an adapter so a genuinely free provider can be added later without changing page documents.

## Security requirements
- Verify Telegram Mini App initData HMAC on the server using the bot token; reject stale auth dates.
- Never trust a user ID supplied by the browser.
- Verify channel ownership/admin permissions through Telegram before linking or publishing.
- Validate page JSON against a strict versioned schema and widget allowlist.
- Escape user text; do not execute arbitrary HTML, CSS or JavaScript.
- Enforce limits, rate limits and idempotency for payments/publications.
- Keep secrets out of source control and logs; maintain audit logs for privileged actions.

## Free-tier caveat
The design targets free tiers and open-source software, but provider quotas and policies can change. Never enable a paid service or require a payment card without explicit approval.
