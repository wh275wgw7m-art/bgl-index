# Neptune Discord bot

The application ID is 1578130345008824461. Enable Guild Install in Discord. Use the bot and applications.commands scopes, with zero requested bot permissions. Test-server commands are registered separately before a global rollout.

1. In Discord Developer Portal, copy the application Public Key into the GitHub repository Actions variable NEPTUNE_DISCORD_PUBLIC_KEY. Put the bot token in the Actions secret NEPTUNE_DISCORD_BOT_TOKEN. The token also enables the existing notification worker's Discord DMs when that worker runs. Never share the bot token in chat or commit it.
2. Run Deploy Neptune Discord bot in GitHub Actions. The deploy step uses the SUPABASE_ACCESS_TOKEN GitHub secret. If using the Supabase Dashboard instead, deploy the code in supabase/functions/neptune-discord/index.ts as neptune-discord, disable legacy JWT verification, add the function secret NEPTUNE_DISCORD_PUBLIC_KEY, then use the workflow's register_only option.
3. Set the Discord application's Interactions Endpoint URL to https://vdwgozdsywisxewkbsgz.supabase.co/functions/v1/neptune-discord and save. Discord validates the endpoint with a signed PING.
4. Install on the BUYNEPTUNE server and register using its server ID first. Try /price, /index and /offers. Run again without a server ID to make commands available to future server installations.

The function verifies Discord request signatures before processing commands. It reads the public BUYNEPTUNE catalog and index, and fetches only public offer details using the same public key as the website.
