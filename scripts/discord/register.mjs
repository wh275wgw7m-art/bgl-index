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
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function discordRequest(url,method,body){
 for(let attempt=0;attempt<8;attempt++){
  const response=await fetch(url,{method,headers:{Authorization:'Bot '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
  if(response.status!==429)return response;
  const details=await response.json().catch(()=>({}));
  const seconds=Number(details.retry_after??response.headers.get('Retry-After')??2);
  const wait=Math.max(1500,Math.min(60000,(Number.isFinite(seconds)?seconds:2)*1000+500));
  console.log('Discord rate limited; waiting '+Math.round(wait/1000)+' seconds (attempt '+(attempt+1)+')');
  await sleep(wait);
 }
 throw new Error('Discord rate limit persisted after retries');
}
for(const command of commands){
 const response=await discordRequest(endpoint,'POST',guild?command:{...command,integration_types:[0],contexts:[0]});
 if(!response.ok)throw new Error('Discord could not register /'+command.name+' (HTTP '+response.status+')');
 const registered=await response.json();
 if(command.options&&!registered.options?.some(option=>option.autocomplete))throw new Error('Discord did not enable autocomplete for /'+command.name);
 console.log('Registered /'+command.name+(guild?' in test server':' globally'));
 await sleep(400);
}
if(clearGuild){
 const url='https://discord.com/api/v10/applications/'+appId+'/guilds/'+clearGuild+'/commands';
 const response=await discordRequest(url,'PUT',[]);
 if(!response.ok)throw new Error('Could not remove duplicate server commands (HTTP '+response.status+')');
 console.log('Cleared test-server overrides; global commands remain.');
}
