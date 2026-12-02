const { DISCORD_APPLICATION_ID, DISCORD_GUILD_ID, DISCORD_BOT_TOKEN } = process.env;
if (!/^\d+$/.test(DISCORD_APPLICATION_ID || '') || !/^\d+$/.test(DISCORD_GUILD_ID || '') || !DISCORD_BOT_TOKEN) {
  throw Error('Set DISCORD_APPLICATION_ID, DISCORD_GUILD_ID and DISCORD_BOT_TOKEN.');
}

const commands = [
  ['offers', 'Show recent BUYNEPTUNE offers for an item'],
  ['buy', 'Open the BUYNEPTUNE buy offer form'],
  ['sell', 'Open the BUYNEPTUNE sell offer form']
];

for (const [name, description] of commands) {
  const response = await fetch(`https://discord.com/api/v10/applications/${DISCORD_APPLICATION_ID}/guilds/${DISCORD_GUILD_ID}/commands`, {
    method: 'POST',
    headers: { authorization: 'Bot ' + DISCORD_BOT_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({
      name, description, type: 1,
      options: [{ name: 'item', description: 'Item slug from its BUYNEPTUNE URL', type: 3, required: true, max_length: 120 }]
    })
  });
  if (!response.ok) throw Error(`Could not register /${name} (HTTP ${response.status})`);
  console.log('Registered /' + name);
}
