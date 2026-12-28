# Deploy Sara's Flipkart search on Cloudflare Workers

This is the Worker adaptation of the locally tested V1.0.1 client. It includes the search UI, official Flipkart keyword API client, support for both `products` and `productInfoList`, exact tracking-ID link validation, server-side secret bindings, basic rate limiting, and a CORS allowlist for the existing Shop with Sara site.

## Deploy from your Mac

Requires Node.js (22 or newer recommended) and a Cloudflare account. Stay on the Workers Free plan unless you explicitly decide otherwise.

1. Extract this ZIP, open Terminal in the `sara-flipkart-worker` folder.
2. Install dependencies and verify locally:
   ```bash
   npm install
   npm test
   npx wrangler login
   npx wrangler whoami
   ```
3. Deploy the Worker. It will initially show "API credentials not configured":
   ```bash
   npx wrangler deploy
   ```
   If Cloudflare asks you to register a workers.dev subdomain, choose one and continue.
4. Add two secrets interactively (do not add values to source/config):
   ```bash
   npx wrangler secret put FK_AFFILIATE_ID
   npx wrangler secret put FK_AFFILIATE_TOKEN
   ```
   Enter the same tracking ID and token as the working local app at each prompt.
5. Visit the HTTPS Worker URL printed by Wrangler. Use the search UI; try "face wash".
   You can also test `<worker-url>/api/status` and `<worker-url>/api/search?q=face%20wash`.
   Do not share the token or log request headers.
6. Send your public Worker URL only to the assistant for storefront integration. The existing Sara site can then fetch the normalized API results directly from the Worker and maintain the same bio link.

The separate Worker has its own test UI. It does not change or replace the existing website. The allowed storefront origin is already configured in wrangler.jsonc. CORS does not prevent server-to-server API calls; rate limits are approximate and per Cloudflare location, not a hard global quota. Monitor usage and verify your affiliate program's rate/caching rules before promoting public search. No caching is enabled in this initial deployment. Keep Wrangler's generated URL on HTTPS.

Optional local Worker preview: copy .dev.vars.example to .dev.vars, fill the two values privately, and run `npm run dev`. Never commit .dev.vars.

All tests use mock upstream results. Actual production access depends on your deployed secret values and Flipkart account's permissions.

References:
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- https://affiliate.flipkart.com/api-docs/af_prod_ref.html
