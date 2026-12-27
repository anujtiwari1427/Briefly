# Briefly

[Open Briefly on Vercel](https://briefly-campus-1427.vercel.app) · [Direct marketplace](https://briefly-campus-1427.myself-0853.chatgpt.site)

A shared assignment marketplace. Sign in through ChatGPT (Google is available on the sign-in screen), enter a display name and choose one permanent role per account.

- Clients publish briefs, compare private proposals, select a student and approve deliveries.
- Students discover work, save assignments, bid, withdraw pending offers and submit delivery notes or links.
- Payments are simulated in two equal installments. No money moves.

## Development

Use Node 24, npm ci, then npm run build. Run node tests/market.mjs to exercise the account boundaries and workflow using an in-memory SQLite database.

The production deployment uses Vinext, Cloudflare D1 and the ChatGPT Sites identity gateway. The SQL migrations are in drizzle/. The API requires a verified identity from that gateway. Never expose the Worker directly with untrusted identity headers. GitHub stores the source. GitHub Pages alone cannot run the API or sign-in gateway.

Vercel runs the React interface built by node vercel-build.mjs. The production origin is allowlisted for credentialed requests. The original site continues to handle sign-in and data. If the browser blocks cross-site cookies, it opens the marketplace directly on the authentication host.

## Direct Google sign-in

Register a Google Web application client with https://briefly-campus-1427.vercel.app as an authorized JavaScript origin. Set GOOGLE_CLIENT_ID on the marketplace Worker and redeploy the Worker. No client secret is used. The direct button appears only when configured. The Vercel function forwards the Google ID token to the Worker for verification. Sign-in lasts up to one hour. Existing ChatGPT users should link Google from their account before creating a separate profile. No automatic email matching is performed.

## Passwordless email

In the Briefly Clerk application, require email verification on registration, enable email verification codes for both sign-in and sign-up, and disable password requirements for passwordless onboarding. Allow the Vercel production domain and configure its redirect URLs. Set CLERK_PUBLISHABLE_KEY on the marketplace Worker and deploy it. No Clerk secret key is needed. Use a production instance for real users.

Clerk handles email delivery, code entry, resend and session renewal. The marketplace validates session signatures, issuer, authorized party, status and expiry. Existing members can link their verified login from the profile menu. Test with a real mailbox before launch.
