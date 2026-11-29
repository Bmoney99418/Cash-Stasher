# Cash Stasher — complete deployable website

A responsive, single-page shopping comparison website with a Node.js backend. It searches Google Shopping results through SerpApi, shows individual seller listings together, and sorts offers by known item + shipping total.

## Included
- Responsive one-page website with Cash Stasher's evergreen, cranberry and gold look.
- Server-side SerpApi integration; API key stays private on the server.
- New / used-refurbished / any condition filters and optional budget.
- Individual listing cards with image, merchant, item price, delivery details, condition, rating (when supplied) and seller listing link.
- Cheapest-first ordering: known totals are ranked ahead of unknown shipping totals.
- PWA manifest, icon and service worker so the site can be added to a phone home screen.
- Basic security headers, rate limiting, request timeout, input validation and health endpoint.
- Render deployment blueprint.

## Important: live search setup is required
This is a complete deployable app, but it does not include a paid search-provider account or API key. To activate live product results:
1. Create an account at https://serpapi.com/ and choose a plan that fits your expected usage.
2. Copy your API key.
3. For local use, copy `.env.example` to `.env` and set `SERPAPI_KEY=your_key`.
4. For hosting, add `SERPAPI_KEY` as a private environment variable in your host dashboard. Never put it in `public/`, source control, or browser JavaScript.

Google Shopping result availability, retailer coverage, shipping data and prices are controlled by the provider and sellers. Shipping may be conditional or unavailable in search data; the app labels those totals unconfirmed. Always verify final checkout cost, stock, seller reputation, item condition and return policy.

## Run on your computer
Requires Node.js 20+.
```bash
npm install
cp .env.example .env
# Edit .env and add your private SerpApi key
npm start
```
Open http://localhost:3000.

On Windows, copy `.env.example` to `.env` manually if `cp` is unavailable.

## Deploy to Render
1. Create a Git repository and upload the contents of this project.
2. Create a Render account and choose **New → Blueprint** (or create a Node web service).
3. Connect the repository. Render reads `render.yaml`.
4. In the service's Environment settings, add `SERPAPI_KEY` with your private key.
5. Deploy. Render provides a public `onrender.com` URL. A custom domain is optional and may cost extra.

The included Render blueprint uses a paid Starter service. Change the plan in `render.yaml` if you select another supported option. Hosting prices and terms can change.

## API
- `GET /api/health` — service and provider-key status.
- `GET /api/search?q=ps4%20slim&condition=new&budget=300`
  - `condition`: `new`, `used`, or `any`
  - `budget`: optional maximum dollars
  - Returns normalized listing offers sorted by known total price.

## Notes
- The app is not a marketplace and does not process purchases.
- Clicking “View listing” opens the seller's listing in a new browser tab. Search and comparison stay on Cash Stasher.
- No retailer account login or checkout automation is performed.


## Install on Android (Option 1)
After deploying this app to a public HTTPS address:
1. Open the Cash Stasher address in Google Chrome on your Android phone.
2. If the **Install Cash Stasher** button appears, tap it and confirm.
3. If it does not appear, open Chrome's ⋮ menu and choose **Install app** or **Add to Home screen**.
4. Launch Cash Stasher from its new home-screen icon. It opens in its own app-style window.

The install prompt is browser-controlled and may not appear until the app is served securely over HTTPS and has loaded its service worker. You can still use Chrome's menu when available.

## Google Play Store (Option 2 — later)
The same hosted HTTPS PWA can be packaged as an Android Trusted Web Activity (TWA). Before Play Store submission, you will need:
- A stable public HTTPS domain for Cash Stasher.
- An Android application ID/package name and app signing key.
- A Digital Asset Links file (`/.well-known/assetlinks.json`) matching the signed Android app.
- A Google Play Console developer account, store listing assets, and policy review.

This project is PWA-ready; it is not yet a signed Android APK/AAB and has not been submitted to Google Play. The Play Store step can be prepared after the public website URL and Android package details are settled.
