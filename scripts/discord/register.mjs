const appId = '1578130345008824461';
const token = process.env.NEPTUNE_DISCORD_BOT_TOKEN;
const guild = process.env.NEPTUNE_TEST_GUILD_ID?.trim();
if (!token) throw new Error('Missing NEPTUNE_DISCORD_BOT_TOKEN');
if (guild && !/^\d{17,22}$/.test(guild)) throw new Error('Invalid Discord server ID');
const item = { type: 3, name: 'item', description: 'Growtopia item name', required: true, max_length: 100 };
const commands = [
  { name: 'price', description: 'Look up a BUYNEPTUNE item price estimate', options: [item] },
  { name: 'index', description: 'Show the latest BUYNEPTUNE BGL Index' },
  { name: 'offers', description: 'Find active Trading Hub offers for an item', options: [item] },
];
const endpoint = 'https://discord.com/api/v10/applications/' + appId + (guild ? '/guilds/' + guild : '') + '/commands';
for (const command of commands) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: 'Bot ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(guild ? command : { ...command, integration_types: [0], contexts: [0] }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Discord could not register /' + command.name + ' (HTTP ' + response.status + ')');
  console.log('Registered /' + command.name + (guild ? ' in the test server' : ' for server installs'));
}
