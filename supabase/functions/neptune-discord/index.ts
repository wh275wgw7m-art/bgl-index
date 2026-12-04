import suggestedItems from './catalog.json' with { type: 'json' };

const appId = '1578130345008824461';
const site = 'https://buyneptune.com';
const db = 'https://vdwgozdsywisxewkbsgz.supabase.co';
const publicDbKey = 'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv';
const encoder = new TextEncoder();
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const allowedMentions = { parse: [] };
const commandNames = new Set(['price', 'index', 'market', 'offers', 'compare', 'trending', 'watchlist', 'alert', 'help']);

function hex(input: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(input.match(/.{2}/g) || [], pair => parseInt(pair, 16));
}

async function verified(request: Request, body: string) {
  const signature = request.headers.get('x-signature-ed25519') || '';
  const timestamp = request.headers.get('x-signature-timestamp') || '';
  const publicKey = Deno.env.get('NEPTUNE_DISCORD_PUBLIC_KEY') || '';
  if (!/^[a-f\d]{128}$/i.test(signature) || !/^[a-f\d]{64}$/i.test(publicKey) ||
      !/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', hex(publicKey), 'Ed25519', false, ['verify']);
  return crypto.subtle.verify('Ed25519', key, hex(signature), encoder.encode(timestamp + body));
}

type Item = { name: string; slug: string; base: number; sensitivity?: number; icon?: string; category?: string };
type Observation = { kind: string; date: string; price: number };
type Listing = { offer_type: string; price_bgl: number; quantity: number };

async function get<T>(url: string, headers?: HeadersInit): Promise<T> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(5500) });
  if (!response.ok) throw new Error('Market data unavailable');
  return response.json();
}

async function marketQuotes() {
  const data = await get<{ observations: Observation[] }>(site + '/data.json');
  return data.observations.filter(row => row.kind === 'bpi' && Number(row.price) > 0 &&
    Number.isFinite(Date.parse(row.date))).sort((a,b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 2);
}

function stamp(date: string) {
  return '<t:' + Math.floor(Date.parse(date) / 1000) + ':R>';
}

function plain(value: string) {
  return value.replaceAll(/[\\`*_~|[\]<>]/g, '\\$&');
}

type Reply = {
  allowed_mentions: typeof allowedMentions;
  content?: string;
  embeds?: object[];
  components?: object[];
};

function card(title: string, description: string, label: string, url: string, thumbnail?: string): Reply {
  return {
    allowed_mentions: allowedMentions,
    embeds: [{
      title, description,
      color: 0xe4b64e,
      author: { name: 'BUYNEPTUNE', url: site, icon_url: site + '/assets/neptune-app-192.png' },
      footer: { text: 'buyneptune.com' },
      ...(thumbnail?.startsWith('https://') ? { thumbnail: { url: thumbnail } } : {}),
    }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label, url }] }],
  };
}

function message(content: string): Reply {
  return { content, allowed_mentions: allowedMentions };
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const bundledItems = (suggestedItems as string[]).map(name => ({ name, key: normalize(name) }));
let autocompleteItems = bundledItems;
let refreshAfter = 0;
let pendingRefresh: Promise<void> | undefined;

async function refreshAutocomplete() {
  if (pendingRefresh) return pendingRefresh;
  if (Date.now() < refreshAfter) return;
  pendingRefresh = (async () => {
    try {
      const response = await fetch(site + '/items.json', {
        cache: 'no-cache',
        signal: AbortSignal.timeout(750),
      });
      if (!response.ok) throw new Error('Catalog unavailable');
      const catalog = await response.json();
      const items: Item[] = Array.isArray(catalog) ? catalog : catalog.items;
      const names = [...new Set(items.map(item => item.name).filter(
        name => typeof name === 'string' && name.length <= 100 && normalize(name),
      ))].sort((a, b) => a.localeCompare(b, 'en'));
      if (!names.length) throw new Error('Catalog empty');
      autocompleteItems = names.map(name => ({ name, key: normalize(name) }));
      refreshAfter = Date.now() + 60000;
    } catch {
      refreshAfter = Date.now() + 10000;
    } finally {
      pendingRefresh = undefined;
    }
  })();
  return pendingRefresh;
}

function itemChoices(term: string) {
  const key = normalize(term);
  const exact = autocompleteItems.filter(item => key && item.key === key);
  const prefixes = autocompleteItems.filter(item => item.key !== key && item.key.startsWith(key));
  const partial = key ? autocompleteItems.filter(item => item.key.includes(key) && !item.key.startsWith(key)) : [];
  return [...exact, ...prefixes, ...partial].slice(0, 25).map(({ name }) => ({ name, value: name }));
}

async function answer(command: string, term: string, second=''): Promise<Reply> {
  if(command==='help')return helpCard();
  if(command==='watchlist')return rich('☆ Your watchlist','Manage watched items on BUYNEPTUNE. Sign in to access your saved selections.',[],[{label:'Open watchlist',url:site+'/items/'}]);
  if(command==='alert')return rich('🔔 Price alerts','Choose an item and configure an alert on BUYNEPTUNE.',[],[{label:'Manage price alerts',url:site+'/alerts/'+(term?'?item='+encodeURIComponent(term):'')}]);
  if(command==='market'||command==='index')return marketCard();
  if(command==='help')return helpCard();
  if(command==='compare')return compareCard(term,second);
  if(command==='trending')return trendingCard();
  if(command==='price')return detailedPrice(term);
  if (command === 'index') {
    const [quote, previous] = await marketQuotes();
    if (!quote) return message('No BGL Index observation is available.');
    const change = previous ? (Number(quote.price) / Number(previous.price) - 1) * 100 : undefined;
    const direction = change === 0 ? '•' : (change ?? 0) > 0 ? '▲' : '▼';
    const movement = change == null ? '' : '\n' + direction + ' ' + Math.abs(change).toFixed(2) + '% since previous';
    return card('BGL Index', '**$' + Number(quote.price).toFixed(2) + ' USD / BGL**' + movement +
      '\nLast observed ' + stamp(quote.date), 'View index chart', site + '/#history');
  }
  const name = normalize(term);
  if (!name) return message('Enter an item name.');
  const items = await get<Item[]>(site + '/items.json');
  const exact = items.find(item => normalize(item.name) === name);
  const matches = exact ? [exact] : items.filter(item => normalize(item.name).includes(name));
  if (!matches.length) return card('No matching item', 'Try another item name or browse the catalog.',
    'Browse items', site + '/items/');
  if (matches.length > 1) return message('Use a more specific item name. Matches include ' +
    matches.slice(0,5).map(item => plain(item.name)).join(', ') + '.');
  const item = matches[0];
  const title = plain(item.name);
  if (command === 'price') {
    const [quote] = await marketQuotes();
    if (!quote) return message('An item estimate is unavailable until the BGL Index updates.');
    const estimate = Math.max(0, Number(item.base) * (1 + Number(item.sensitivity ?? 1) * (6 / Number(quote.price) - 1)));
    if (!Number.isFinite(estimate)) return message('This item does not have a price estimate yet.');
    return card(title, '**' + number.format(estimate) + ' BGL**\nEstimated item price · Index observed ' + stamp(quote.date),
      'View price history', site + '/items/' + encodeURIComponent(item.slug) + '/', item.icon);
  }
  const query = new URLSearchParams({
    select: 'offer_type,price_bgl,quantity',
    item_name: 'eq.' + item.name,
    status: 'eq.active',
    expires_at: 'gt.' + new Date().toISOString(),
    order: 'created_at.desc',
    limit: '3',
  });
  const offers = await get<Listing[]>(db + '/rest/v1/listings?' + query, { apikey: publicDbKey });
  const lines = offers.map(row => {
    const quantity = Number(row.quantity);
    return '**' + (row.offer_type === 'buy' ? 'BUYING' : 'SELLING') + '** · ' +
      number.format(Number(row.price_bgl)) + ' BGL each · ' + number.format(quantity) +
      (quantity === 1 ? ' item' : ' items');
  });
  return card(title + ' · Active offers', lines.join('\n') || 'No active offers.',
    'Browse all offers', site + '/trading/?item=' + encodeURIComponent(item.name));
}


const cyan = 0x24cfe7;
const gold = 0xe4b64e;
function pct(value: number) { return (value >= 0 ? '+' : '') + value.toFixed(2) + '%'; }
function estimate(item: Item, bpi: number) { return Math.max(0, Number(item.base) * (1 + Number(item.sensitivity ?? 1) * (6 / bpi - 1))); }
function action(label: string, url: string) { return { type: 2, style: 5, label, url }; }
function rich(title: string, description: string, fields: {name:string;value:string;inline?:boolean}[] = [], links: {label:string;url:string}[] = [], icon?:string, color=gold): Reply {
 return { allowed_mentions: allowedMentions, embeds: [{
  title, description, color, url:site,
  author:{name:'BUYNEPTUNE · Market Intelligence',url:site,icon_url:site+'/assets/neptune-app-192.png'},
  fields, ...(icon?.startsWith('https://')?{thumbnail:{url:icon}}:{}),
  footer:{text:'Modeled estimates · Not completed trades · In-game trading only'}
 }], ...(links.length?{components:[{type:1,components:links.slice(0,5).map(x=>action(x.label,x.url))}]}:{}) };
}
function itemUrl(item:Item) {return site+'/items/'+encodeURIComponent(item.slug)+'/';}
function pick(items:Item[], term:string) {const key=normalize(term);return items.find(x=>normalize(x.name)===key)||items.find(x=>normalize(x.name).includes(key));}
async function allItems() {return await get<Item[]>(site+'/items.json');}
async function detailedPrice(term:string):Promise<Reply> {
 const items=await allItems(),item=pick(items,term);
 if(!item)return rich('Item not found','Try another item name or browse the catalog.',[],[{label:'Browse catalog',url:site+'/items/'}]);
 const [latest,previous]=await marketQuotes();if(!latest)return message('Price observations are currently unavailable.');
 const current=estimate(item,latest.price),prior=previous?estimate(item,previous.price):null;
 const change=prior&&prior>0?(current/prior-1)*100:null;
 const category=item.category||'Growtopia item';
 const isLegendary=/legendary/i.test(category);
 const description='## '+number.format(current)+' BGL\n'+(change===null?'Movement unavailable':(change>=0?'🟢 ':'🔴 ')+pct(change)+' since previous BPI')+
 '\n'+(isLegendary?'⚠️ Untradable · Recipe-cost estimate':'Estimated valuation')+' · '+plain(category);
 return rich('⚓ '+plain(item.name),description,[
 {name:'BPI reference',value:' => new Promise<void>(resolve => setTimeout(resolve, ms));

async function finishReply(token: string, pending: Promise<Reply>) {
  const url = 'https://discord.com/api/v10/webhooks/' + appId + '/' + token + '/messages/@original';
  const body = JSON.stringify(await pending);
  for (const pause of [400, 900, 2000, 3500]) {
    await sleep(pause);
    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) return;
      const detail = await response.json().catch(() => null);
      const code = typeof detail?.code === 'number' ? detail.code : null;
      console.warn('Discord reply rejected', { status: response.status, code });
      if (![404, 429].includes(response.status) && response.status < 500) return;
      if (response.status === 429) {
        const retryAfter = Number(detail?.retry_after ?? response.headers.get('Retry-After'));
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          if (retryAfter > 20) return;
          await sleep(retryAfter * 1000);
        }
      }
    } catch {
      console.warn('Discord reply request failed');
    }
  }
  console.error('Discord reply attempts exhausted');
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const text = await request.text();
  if (text.length > 50000 || !await verified(request, text)) return new Response('Invalid signature', { status: 401 });
  let interaction;
  try { interaction = JSON.parse(text); }
  catch { return new Response(null, { status: 400 }); }
  if (interaction.type === 1) return Response.json({ type: 1 });
  const command = interaction.data?.name;
  if (interaction.type === 4 && interaction.application_id === appId &&
      (['price','offers','compare','alert'].includes(command))) {
    const focused = interaction.data?.options?.find((option: { name: string; focused?: boolean }) =>
      (option.name === 'item' || option.name === 'first' || option.name === 'second') && option.focused === true);
    if (typeof focused?.value === 'string') await refreshAutocomplete();
    const choices = typeof focused?.value === 'string' ? itemChoices(focused.value.slice(0, 100)) : [];
    return Response.json({ type: 8, data: { choices } });
  }
  const term = interaction.data?.options?.[0]?.value;
  const second = interaction.data?.options?.find((option:{name:string;value?:string})=>option.name==='second')?.value;
  if (interaction.type !== 2 || interaction.application_id !== appId || !commandNames.has(command) ||
      !/^[a-z\d_.-]{20,256}$/i.test(interaction.token || '')) return new Response(null, { status: 400 });
  const pending = answer(command, typeof term === 'string' ? term.slice(0, 100) : '', typeof second==='string'?second.slice(0,100):'')
    .catch(() => message('BUYNEPTUNE data is temporarily unavailable. Try again shortly.'));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fast = await Promise.race([
    pending,
    new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1100); })
  ]);
  clearTimeout(timer);
  if (fast !== null) return Response.json({ type: 4, data: fast });
  EdgeRuntime.waitUntil(finishReply(interaction.token, pending));
  return Response.json({ type: 5 });
});
+Number(latest.price).toFixed(2),inline:true},
 {name:'Last observation',value:stamp(latest.date),inline:true},
 {name:'Reference value',value:number.format(item.base)+' BGL',inline:true}
 ],[{label:'View item & history',url:itemUrl(item)},{label:'Set alert',url:site+'/alerts/?item='+encodeURIComponent(item.name)}],item.icon,cyan);
}
async function marketCard():Promise<Reply>{
 const [latest,previous]=await marketQuotes();if(!latest)return message('No BPI observations are available.');
 const change=previous?(latest.price/previous.price-1)*100:null;
 const items=await allItems();
 const age=(Date.now()-Date.parse(latest.date))/60000;
 return rich('📊 Market overview','##  => new Promise<void>(resolve => setTimeout(resolve, ms));

async function finishReply(token: string, pending: Promise<Reply>) {
  const url = 'https://discord.com/api/v10/webhooks/' + appId + '/' + token + '/messages/@original';
  const body = JSON.stringify(await pending);
  for (const pause of [400, 900, 2000, 3500]) {
    await sleep(pause);
    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) return;
      const detail = await response.json().catch(() => null);
      const code = typeof detail?.code === 'number' ? detail.code : null;
      console.warn('Discord reply rejected', { status: response.status, code });
      if (![404, 429].includes(response.status) && response.status < 500) return;
      if (response.status === 429) {
        const retryAfter = Number(detail?.retry_after ?? response.headers.get('Retry-After'));
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          if (retryAfter > 20) return;
          await sleep(retryAfter * 1000);
        }
      }
    } catch {
      console.warn('Discord reply request failed');
    }
  }
  console.error('Discord reply attempts exhausted');
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const text = await request.text();
  if (text.length > 50000 || !await verified(request, text)) return new Response('Invalid signature', { status: 401 });
  let interaction;
  try { interaction = JSON.parse(text); }
  catch { return new Response(null, { status: 400 }); }
  if (interaction.type === 1) return Response.json({ type: 1 });
  const command = interaction.data?.name;
  if (interaction.type === 4 && interaction.application_id === appId &&
      (command === 'price' || command === 'offers')) {
    const focused = interaction.data?.options?.find((option: { name: string; focused?: boolean }) =>
      option.name === 'item' && option.focused === true);
    if (typeof focused?.value === 'string') await refreshAutocomplete();
    const choices = typeof focused?.value === 'string' ? itemChoices(focused.value.slice(0, 100)) : [];
    return Response.json({ type: 8, data: { choices } });
  }
  const term = interaction.data?.options?.[0]?.value;
  if (interaction.type !== 2 || interaction.application_id !== appId || !commandNames.has(command) ||
      !/^[a-z\d_.-]{20,256}$/i.test(interaction.token || '')) return new Response(null, { status: 400 });
  const pending = answer(command, typeof term === 'string' ? term.slice(0, 100) : '')
    .catch(() => message('BUYNEPTUNE data is temporarily unavailable. Try again shortly.'));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fast = await Promise.race([
    pending,
    new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1100); })
  ]);
  clearTimeout(timer);
  if (fast !== null) return Response.json({ type: 4, data: fast });
  EdgeRuntime.waitUntil(finishReply(interaction.token, pending));
  return Response.json({ type: 5 });
});
+latest.price.toFixed(2)+' USD / BGL\n'+(change===null?'Movement unavailable':(change>=0?'🟢 ':'🔴 ')+pct(change)+' since previous observation'),[
 {name:'Tracked items',value:String(items.length),inline:true},
 {name:'Last observed',value:stamp(latest.date),inline:true},
 {name:'Status',value:age>65?'🟠 Delayed observation':'🟢 Recent observation',inline:true}
 ],[{label:'Market trends',url:site+'/#history'},{label:'Browse items',url:site+'/items/'}],undefined,age>65?0xf0a33d:cyan);
}
async function compareCard(first:string,second:string):Promise<Reply>{
 const items=await allItems(),a=pick(items,first),b=pick(items,second);
 if(!a||!b)return message('Could not match both items. Use autocomplete to select their names.');
 const [latest,previous]=await marketQuotes();if(!latest)return message('Market observations unavailable.');
 const av=estimate(a,latest.price),bv=estimate(b,latest.price);
 const movement=(x:Item)=>previous? pct((estimate(x,latest.price)/(estimate(x,previous.price)||1)-1)*100):'—';
 return rich('⚖️ Item comparison','Estimated difference: **'+number.format(Math.abs(av-bv))+' BGL**',[
 {name:plain(a.name),value:'**'+number.format(av)+' BGL**\n'+movement(a),inline:true},
 {name:plain(b.name),value:'**'+number.format(bv)+' BGL**\n'+movement(b),inline:true},
 {name:'BPI observation',value:stamp(latest.date)}
 ],[{label:'View '+a.name.slice(0,35),url:itemUrl(a)},{label:'View '+b.name.slice(0,35),url:itemUrl(b)}],undefined,cyan);
}
async function trendingCard():Promise<Reply>{
 const [latest,previous]=await marketQuotes();if(!latest||!previous)return message('Two observations are needed to calculate modeled movements.');
 const items=await allItems();const ranked=items.map(item=>{const now=estimate(item,latest.price),old=estimate(item,previous.price);return {item,change:old>0?(now/old-1)*100:0,now}}).filter(x=>Number.isFinite(x.change)).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)).slice(0,8);
 return rich('📈 Largest modeled movements','Changes follow the BPI model, **not observed item trades**.\nBPI updated '+stamp(latest.date),ranked.map(x=>({name:plain(x.item.name),value:number.format(x.now)+' BGL · '+pct(x.change),inline:true})),[{label:'Explore catalog',url:site+'/items/'}],undefined,cyan);
}
function helpCard():Reply{
 return rich('⚓ BUYNEPTUNE · Command guide','Your Growtopia market companion. Type / to explore commands.',[
 {name:'Market research',value:'`/price` · Item estimate and history\n`/market` or `/index` · BPI overview\n`/compare` · Compare two items\n`/trending` · Modeled movers'},
 {name:'Trading & personal tools',value:'`/offers` · Active trading offers\n`/watchlist` · Open your watchlist\n`/alert` · Configure price alerts'}
 ],[{label:'BUYNEPTUNE',url:site},{label:'Fair play policy',url:site+'/fair-play/'}]);
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

async function finishReply(token: string, pending: Promise<Reply>) {
  const url = 'https://discord.com/api/v10/webhooks/' + appId + '/' + token + '/messages/@original';
  const body = JSON.stringify(await pending);
  for (const pause of [400, 900, 2000, 3500]) {
    await sleep(pause);
    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) return;
      const detail = await response.json().catch(() => null);
      const code = typeof detail?.code === 'number' ? detail.code : null;
      console.warn('Discord reply rejected', { status: response.status, code });
      if (![404, 429].includes(response.status) && response.status < 500) return;
      if (response.status === 429) {
        const retryAfter = Number(detail?.retry_after ?? response.headers.get('Retry-After'));
        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          if (retryAfter > 20) return;
          await sleep(retryAfter * 1000);
        }
      }
    } catch {
      console.warn('Discord reply request failed');
    }
  }
  console.error('Discord reply attempts exhausted');
}

Deno.serve(async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const text = await request.text();
  if (text.length > 50000 || !await verified(request, text)) return new Response('Invalid signature', { status: 401 });
  let interaction;
  try { interaction = JSON.parse(text); }
  catch { return new Response(null, { status: 400 }); }
  if (interaction.type === 1) return Response.json({ type: 1 });
  const command = interaction.data?.name;
  if (interaction.type === 4 && interaction.application_id === appId &&
      (command === 'price' || command === 'offers')) {
    const focused = interaction.data?.options?.find((option: { name: string; focused?: boolean }) =>
      option.name === 'item' && option.focused === true);
    if (typeof focused?.value === 'string') await refreshAutocomplete();
    const choices = typeof focused?.value === 'string' ? itemChoices(focused.value.slice(0, 100)) : [];
    return Response.json({ type: 8, data: { choices } });
  }
  const term = interaction.data?.options?.[0]?.value;
  if (interaction.type !== 2 || interaction.application_id !== appId || !commandNames.has(command) ||
      !/^[a-z\d_.-]{20,256}$/i.test(interaction.token || '')) return new Response(null, { status: 400 });
  const pending = answer(command, typeof term === 'string' ? term.slice(0, 100) : '')
    .catch(() => message('BUYNEPTUNE data is temporarily unavailable. Try again shortly.'));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fast = await Promise.race([
    pending,
    new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1100); })
  ]);
  clearTimeout(timer);
  if (fast !== null) return Response.json({ type: 4, data: fast });
  EdgeRuntime.waitUntil(finishReply(interaction.token, pending));
  return Response.json({ type: 5 });
});
