# Trading Hub setup

## 1. Supabase

1. Create a Supabase project. Keep the Data API enabled for the `public` schema.
2. In the SQL Editor, run the entire migration in [supabase/migrations](../supabase/migrations/202612020001_trading.sql) once. The migration creates only Trading Hub objects and seeds the current tracked-item slugs.
3. From the project’s Connect dialog or API Keys settings, get the HTTPS Project URL and the browser **publishable** key (`sb_publishable_…`). Put these two public values in [assets/trading-config.js](../assets/trading-config.js) in the intended deployment branch. Keep secret/service-role keys and the database password in the project dashboard or a private secret store.
4. For future catalog additions, insert the new catalog slugs into `public.trade_items` through a migration before deploying the updated `items.json`. Keep old slugs if offers reference them.

## 2. Discord sign-in

1. In Supabase Authentication → Sign In / Providers → Discord, copy the callback URL shown there. It typically ends in `/auth/v1/callback`.
2. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications). Under OAuth2, add the Supabase callback as a redirect and save. Copy the Client ID and Client Secret directly into the Discord provider settings in Supabase, enable the provider, and save.
3. In Supabase Authentication → URL Configuration, set Site URL to `https://buyneptune.com` and add `https://buyneptune.com/trading/` to Redirect URLs. For a local test against the project, add the exact local URL, for example `http://localhost:8080/trading/`. Configure the Discord secret directly in Supabase.
4. Deploy through the existing GitHub Pages process. Open `/trading/` using the same domain used in the redirect list.

[Supabase Discord setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-discord) · [Supabase redirect URL settings](https://supabase.com/docs/guides/auth/redirect-urls)

## 3. Check before launch

- In a signed-out window, verify the board and item summaries load and posting prompts for Discord.
- With account A, post a buy and sell from an item page. Verify the item is preselected after sign-in, the price is per item, and the item page shows the highest buy and lowest sell alongside the existing estimate.
- With account B, verify editing and deleting A’s offers are unavailable. Report an active offer and verify a second report is rejected. Verify the report is visible only from the project’s admin interface.
- With account A, edit and then delete an offer. Confirm public listings and item summaries update. For expiry testing in a non-production project, set a test offer’s `expires_at` to a past value in the SQL Editor and refresh as each user. The owner can still view it under My offers and delete it.
- Check the homepage price, historical chart and item estimate. Existing GitHub Actions continue to run on their existing schedule.

## Moderation

Use the Supabase Table Editor or SQL Editor to review `public.trade_reports`, including `offer_snapshot`. Set `public.trade_offers.hidden` to true to take an offer off the board, and record the review in `trade_reports.resolved_at`. One account can report each listing once. Reports retain the submitted snapshot if an offer is deleted. Offers are hidden publicly immediately at expiry, and expired rows are retained for owners. No expiry scheduler is needed.
