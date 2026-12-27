# Briefly

[Open Briefly](https://briefly-campus-1427.myself-0853.chatgpt.site)

A shared assignment marketplace. Sign in through ChatGPT (Google is available on the sign-in screen), enter a display name and choose one permanent role per account.

- Clients publish briefs, compare private proposals, select a student and approve deliveries.
- Students discover work, save assignments, bid, withdraw pending offers and submit delivery notes or links.
- Payments are simulated in two equal installments. No money moves.

## Development

Use Node 24, npm ci, then npm run build. Run node tests/market.mjs to exercise the account boundaries and workflow using an in-memory SQLite database.

The production deployment uses Vinext, Cloudflare D1 and the ChatGPT Sites identity gateway. The SQL migrations are in drizzle/. The API requires a verified identity from that gateway. Never expose the Worker directly with untrusted identity headers. GitHub stores the source. GitHub Pages alone cannot run the API or sign-in gateway.
