# bgl-index
## BUYNEPTUNE notifications

The bell and notification center use the signed-in account’s inbox. Successful BGL Index collections still drive one-time price alerts. A watch in Trading Hub subscribes to new offers for a particular item and side. Trade requests open a private exchange between the offer owner and requester, with accept, decline, and withdrawal actions.

### Deployment

1. The **Deliver BUYNEPTUNE notifications** workflow applies `supabase/notifications.sql` when it first reaches `main`. The schema requires the existing `price_alerts`, `listings`, and `profiles` tables. The workflow uses `SUPABASE_ACCESS_TOKEN` to apply it and `SUPABASE_ALERTS_KEY` to write delivery state. If the management token is unavailable, run the migration in the Supabase SQL Editor, then run the workflow with **Apply the BUYNEPTUNE notification migration** unchecked.
2. The worker provisions the Web Push key pair on its first successful run. The private key is restricted to the Supabase service role. To use your own existing pair, configure both `NEPTUNE_VAPID_PUBLIC_KEY` and `NEPTUNE_VAPID_PRIVATE_KEY` as GitHub Actions secrets before the first run. Keep the same keys so existing browser subscriptions remain valid.
3. For Discord, create an application and bot in the Discord Developer Portal, install it in the BUYNEPTUNE server and save its bot token as the `NEPTUNE_DISCORD_BOT_TOKEN` GitHub Actions secret. The bot sends DMs to opted-in users who share the server and allow those messages. It uses the Discord account already linked through Supabase. Message Content access is unnecessary. Run the delivery workflow after setting the secret.
4. If Supabase restricts OAuth redirects to exact URLs, allow `https://buyneptune.com/notifications/` and any deep links the deployment uses, then verify Discord sign-in returns to the intended page.

Open the bell and go to the notification center to enable or test either delivery channel. On iPhone and iPad, first add the site to the Home Screen and launch it there. GitHub Actions is scheduled every five minutes and can run late. The website inbox can show new events before external delivery. Price alerts still depend on successful collection runs.
