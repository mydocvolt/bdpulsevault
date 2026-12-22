# PulseVault
```
api/index.js      entry point for /api/* (via vercel.json rewrite)
lib/              app.js (all routes), db.js, finance.js, sample.js
public/           index.html, styles.css, js/{app,api,charts,i18n}.js
scripts/seed.js
package.json  vercel.json  .env.example
```
## Local
`npm install`, copy `.env.example` to `.env`, set `MONGODB_URI` and a long random `JWT_SECRET` (`openssl rand -hex 32`), then `npx vercel dev`.
Seed: `SEED_EMAIL=you@example.com SEED_PASSWORD=your-password npm run seed`

## Deploy
Push to GitHub, import in Vercel (preset: Other), add both variables under Settings > Environment Variables, deploy.

Atlas Network Access: Vercel has no fixed outbound IPs by default, so allow `0.0.0.0/0` with a strong, least-privilege database user. For private connectivity use Vercel Secure Compute with PrivateLink or peering (paid).

## Troubleshooting
Open `/api/health` on the deployed site. It reports whether both variables are set and whether the database is reachable. It never shows their values. After changing a variable in Vercel, redeploy.

## Limits
- Amounts are integer cents; one currency.
- Rate limits are per warm instance. Use a shared store before public launch.
- Offline queue covers new transactions while the page is already open; there is no service worker.
- Bill due dates are projected forward, not marked paid. A bill due today counts as unpaid.
- Coach is rule-based. No AI key is used.
- Not built: receipt OCR and splits, CSV/JSON import, merchant tags, subscription auto-detection, renewal notifications, round-up and % rules, no-spend streaks, sparklines, editing UI (PATCH APIs exist).
