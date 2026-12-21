# Seer Shop

The website, the staff Vault and the Discord bot, all running on Cloudflare Workers (free plan).

| Folder / file | What it is |
|---|---|
| `public/` | Website pages, the Vault (`vault.html`), pictures and styles |
| `src/worker.mjs` | Entry point: sends `/api/*` to the server code, everything else to `public/` |
| `src/api.mjs` | Server code: shop, checkout, Vault, accounts and the Discord bot |
| `src/d1orm.mjs` | Talks to the Cloudflare D1 database |
| `src/seed.mjs` | Starting catalog for a brand-new database (runs once) |
| `wrangler.jsonc` | Cloudflare settings: database, schedule, site address |

## Settings in Cloudflare

Worker → Settings → Variables and Secrets. Add each as **Secret**:

| Name | Value |
|---|---|
| `DISCORD_BOT_TOKEN` | Bot token (Discord Developer Portal → Bot) |
| `DISCORD_PUBLIC_KEY` | Public Key (Developer Portal → General Information) |
| `DISCORD_CLIENT_SECRET` | Client Secret (Developer Portal → OAuth2) |
| `VAULT_STAFF` | Owner sign-in, e.g. `owner:your-password` |

Optional: `DISCORD_CLIENT_ID`, `DISCORD_REDIRECT_URI`.

## Free plan limits

- 100,000 requests a day (resets 8 AM Manila). Pictures and pages don't count.
- Database: 5 million rows read and 100,000 written a day, 500 MB in total.

## Checks

- `https://www.seerlight.shop/api/ping` shows `ok · v61` when the site is up.
- Logs: Worker → Observability.
