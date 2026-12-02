# BUYNEPTUNE Discord bot

This is an optional deployment. It requires the Trading Hub migration and public board to be live. The bot is separate from the OAuth app and GitHub Pages.

- `/offers item:magplant-5000` returns up to five recent active offers.
- `/buy item:magplant-5000` and `/sell item:magplant-5000` open a prefilled web form. The player signs in and posts through the website. The bot has read-only database access through the public API.

## Hosting and setup

1. Create a separate application in the [Discord Developer Portal](https://discord.com/developers/applications), add a bot, and install its commands in a test server with the `applications.commands` scope. If installing a bot member, it needs no elevated server permissions or privileged intents for this workflow.
2. Deploy the `discord-bot/` directory to a Node.js 22+ service with a publicly reachable HTTPS URL. Run `node server.mjs` and route HTTPS to the process’s `PORT` (default 8080). Configure `DISCORD_PUBLIC_KEY` (General Information), `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. The process uses built-in Node modules and has no dependency installation step. Choose a host that can handle Discord’s three-second response deadline, including cold starts. `GET /health` checks that the process is reachable.
3. In Discord General Information set the Interactions Endpoint URL to `https://YOUR-HOST/interactions`. Discord verifies the endpoint by sending a signed ping.
4. Run `node register.mjs` once in a trusted environment with `DISCORD_APPLICATION_ID`, `DISCORD_GUILD_ID`, and `DISCORD_BOT_TOKEN` set privately. The bot token is needed only for command registration. Keep it in a local or hosted secret store. Repeat registration for each target server.
5. Test all three commands in the test server, including an item with zero active offers and a working prefilled link. Review latency before adding the bot to the production server.

[Discord interaction documentation](https://docs.discord.com/developers/interactions/receiving-and-responding) · [Discord app commands](https://docs.discord.com/developers/interactions/application-commands)
