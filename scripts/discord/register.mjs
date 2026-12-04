const appId = '1578130345008824461';
const token = process.env.NEPTUNE_DISCORD_BOT_TOKEN;
const guild = process.env.NEPTUNE_TEST_GUILD_ID?.trim();
const clearGuild = process.env.NEPTUNE_CLEAR_TEST_GUILD_ID?.trim();
if (!token) throw new Error('Missing NEPTUNE_DISCORD_BOT_TOKEN');
if (guild && !/^\d{17,22}$/.test(guild)) throw new Error('Invalid Discord server ID');
if (clearGuild && !/^\d{17,22}$/.test(clearGuild)) throw new Error('Invalid cleanup server ID');
const item = { type: 3, name: 'item', description: 'Growtopia item name', required: true, max_length: 100, autocomplete: true };
const first = {...item,name:'first',description:'First item'};
const second = {...item,name:'second',description:'Second item'};
const commands = [
  { name: 'price', description: 'Look up a BUYNEPTUNE item price estimate', options: [item] },
  { name: 'index', description: 'Show the latest BUYNEPTUNE BGL Index' },
  { name: 'offers', description: 'Find active Trading Hub offers for an item', options: [item] },
  { name: 'market', description: 'BPI, market movement and observation status' },
  { name: 'compare', description: 'Compare estimated values of two Growtopia items', options: [first,second] },
  { name: 'trending', description: 'See the largest modeled item valuation movements' },
  { name: 'watchlist', description: 'Open your BUYNEPTUNE watchlist' },
  { name: 'alert', description: 'Set or manage BUYNEPTUNE price alerts', options:[{...item,required:false}] },
  { name: 'help', description: 'Explore BUYNEPTUNE bot commands' },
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
  const registered = await response.json();
  if (command.options && !registered.options?.some(option => option.autocomplete)) {
    throw new Error('Discord did not enable autocomplete for /' + command.name);
  }
  console.log('Registered /' + command.name + (guild ? ' in the test server' : ' for server installs') +
    (command.options ? ' with item autocomplete' : ''));
}

if (clearGuild) {
 const url='https://discord.com/api/v10/applications/'+appId+'/guilds/'+clearGuild+'/commands';
 const response=await fetch(url,{method:'PUT',headers:{Authorization:'Bot '+token,'Content-Type':'application/json'},body:'[]',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Could not remove duplicated test-server commands (HTTP '+response.status+')');
 console.log('Cleared test-server command overrides for '+clearGuild+'; global commands remain available.');
}
