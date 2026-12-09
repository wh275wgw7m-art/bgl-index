import suggestedItems from './catalog.json' with { type: 'json' };

const appId = '1578130345008824461';
const site = 'https://buyneptune.com';
const db = 'https://vdwgozdsywisxewkbsgz.supabase.co';
const publicDbKey = 'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv';
const encoder = new TextEncoder();
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const compactPrice=(value:number)=>!Number.isFinite(value)?'—':new Intl.NumberFormat('en-US',{maximumFractionDigits:value<100?2:value<1000?1:0}).format(value);
const allowedMentions = { parse: [] };
const commandNames = new Set(['price','index','market','offers','compare','trending','watchlist','alert','help']);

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

type Valuation = { base: number; referenceBpi?: number; sensitivity?: number };
type Item = Valuation & { baselineCreatedAt?: string; baselineHistory?: (Valuation & {from: string | null; until: string})[]; name: string; slug: string; icon?: string; category?:string };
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
 if(command!=='offers')return enhanced(command,term,second);
  if (command === 'index') {
    const [quote, previous] = await marketQuotes();
    if (!quote) return message('No BGL Index observation is available.');
    const change = previous ? (Number(quote.price) / Number(previous.price) - 1) * 100 : undefined;
    const direction = change === 0 ? '•' : (change ?? 0) > 0 ? '▲' : '▼';
    const movement = change == null ? '' : '\n' + direction + ' ' + Math.abs(change).toFixed(2) + '% since previous';
    return card('Market Reference Index', '**' + (Number(quote.price)/6*100).toFixed(2) + ' points** · baseline 100' + movement +
      '\nLast observed ' + stamp(quote.date), 'Browse items', site + '/items/');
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
    const estimate = Math.max(0, Number(item.base) * (1 + Number(item.sensitivity ?? 1) * ((item.referenceBpi ?? 6) / Number(quote.price) - 1)));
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
  return card(title + ' · Active offers', (lines.join('\n') || 'No active offers.')+'\n\nListings are asking prices, not confirmed sales. In-game trading only.',
    'Browse all offers', site + '/trading/?item=' + encodeURIComponent(item.name));
}


const cyan=0x25cce4;
const itemLink=(x:Item)=>site+'/items/'+encodeURIComponent(x.slug)+'/';
const priceOf=(x:Valuation,bpi:number)=>Math.max(0,x.base*(1+(x.sensitivity??1)*((x.referenceBpi??6)/bpi-1)));
function historicalPrice(item: Item, observation: Observation) {
  const at = Date.parse(observation.date);
  if (!Number.isFinite(at) || (item.baselineCreatedAt && at < Date.parse(item.baselineCreatedAt))) return NaN;
  const revision = item.baselineHistory?.find(entry =>
    (!entry.from || at >= Date.parse(entry.from)) && at < Date.parse(entry.until));
  return priceOf(revision ?? item, observation.price);
}
const percent=(n:number)=>(n>0?'+':'')+n.toFixed(2)+'%';
const trend=(n:number|null)=>n===null?'⚪ Movement unavailable':(n>0?'🟢 ':n<0?'🔴 ':'⚪ ')+percent(n)+' since previous observation';
function embed(title:string,description:string,fields:{name:string;value:string;inline?:boolean}[]=[],links:{label:string;url:string}[]=[],thumbnail?:string):Reply {
 return {allowed_mentions:allowedMentions,embeds:[{title,description,color:cyan,
 author:{name:'BUYNEPTUNE · Market Intelligence',url:site,icon_url:site+'/assets/neptune-app-192.png'},
 fields,footer:{text:'BUYNEPTUNE · Estimated values · In-game trading only'},
 ...(thumbnail?.startsWith('https://')?{thumbnail:{url:thumbnail}}:{})}],
 ...(links.length?{components:[{type:1,components:links.map(x=>({type:2,style:5,label:x.label,url:x.url}))}]}:{})};
}
async function enhanced(command:string,term:string,second:string):Promise<Reply>{
 if(command==='help')return embed('⚓ BUYNEPTUNE · Command Center','Search items, explore BPI-based estimates, and access your website tools.',[
 {name:'📊 Research · Results in Discord',value:'`/price` — Item valuation & movement\n`/market` — In-game market overview\n`/index` — Unofficial external price index\n`/compare` — Compare two item values\n`/trending` — Largest modeled movements\n`/offers` — Active Trading Hub listings'},
 {name:'🔗 Personal tools · Open BUYNEPTUNE',value:'`/watchlist` — Manage saved items on the website\n`/alert` — Configure price alerts on the website'},
 {name:'ℹ️ How prices work',value:'Item changes are modeled, not verified sales. External monetary prices are informational only; real-money trading is not endorsed.'}
 ],[{label:'Explore website',url:site}]);
 if(command==='watchlist')return embed('☆ Watchlist','Manage your saved items privately on BUYNEPTUNE. Sign in to access your account.',[],[{label:'Open watchlist',url:site+'/items/'}]);
 if(command==='alert')return embed('🔔 Price alerts','Set target valuations in BGL and manage notifications on BUYNEPTUNE. Sign in to create an alert.',[],[{label:'Manage alerts',url:site+'/alerts/'+(term?'?item='+encodeURIComponent(term):'')}]);
 const quotes=await marketQuotes(),latest=quotes[0],previous=quotes[1];
 if(!latest)return message('Market observations are currently unavailable.');
 const change=previous?(latest.price/previous.price-1)*100:null;
 if(command==='market'||command==='index'){
  const items=await get<Item[]>(site+'/items.json');
  const stale=Date.now()-Date.parse(latest.date)>65*60000;
  const status={name:'Status',value:stale?'🟠 Delayed':'🟢 Recent',inline:true};
  if(command==='index')return embed('Market Reference Index','**'+(latest.price/6*100).toFixed(2)+' points** · baseline 100\n'+(change===null?'Movement unavailable':percent(change)+' since previous observation'),[
   {name:'Observed',value:stamp(latest.date),inline:true},status,
   {name:'Informational purposes only',value:'Unitless index derived from unofficial external monetary observations, normalized to a fixed reference baseline of 100. Not a verified in-game price or a currency quote. BUYNEPTUNE does not endorse, facilitate or encourage real-money trading, which may violate Growtopia rules. Independent analytics; not affiliated with Ubisoft.'}
  ],[{label:'Browse items',url:site+'/items/'}]);
  const moves=previous?items.map(x=>{const now=priceOf(x,latest.price),before=historicalPrice(x,previous);return {x,change:before>0?(now/before-1)*100:0}}).filter(x=>Number.isFinite(x.change)):[];
  const lines=(positive:boolean)=>moves.filter(x=>positive?x.change>0:x.change<0).sort((a,b)=>positive?b.change-a.change:a.change-b.change).slice(0,3).map(x=>plain(x.x.name)+' · '+percent(x.change)).join('\n')||'No estimated '+(positive?'gains':'declines');
  const up=moves.filter(x=>x.change>0).length,down=moves.filter(x=>x.change<0).length;
  return embed('📊 In-game market overview','Modeled item valuations in BGL, not confirmed sales.',[
   {name:'Tracked items',value:String(items.length),inline:true},{name:'Direction',value:!previous?'Unavailable':up>down?'Rising':down>up?'Declining':up===0?'Stable':'Mixed',inline:true},status,
   {name:'Largest estimated gains',value:previous?lines(true):'Unavailable'},{name:'Largest estimated declines',value:previous?lines(false):'Unavailable'},{name:'Observed',value:stamp(latest.date)}
  ],[{label:'Explore catalog',url:site+'/items/'},{label:'Trading Hub',url:site+'/trading/'}]);
 }
 const items=await get<Item[]>(site+'/items.json');
 const find=(q:string)=>items.find(x=>normalize(x.name)===normalize(q))||items.find(x=>normalize(x.name).includes(normalize(q)));
 if(command==='trending'){
  if(!previous)return message('At least two observations are needed.');
  const top=items.map(x=>{const now=priceOf(x,latest.price),before=historicalPrice(x,previous);return {x,now,change:before>0?(now/before-1)*100:0}})
   .filter(x=>Number.isFinite(x.change)&&x.change!==0).sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)).slice(0,8);
  return embed('📈 Modeled movers','These are BPI-modeled changes, not actual item trades. Updated '+stamp(latest.date),
   top.length?top.map(x=>({name:plain(x.x.name),value:compactPrice(x.now)+' BGL · '+percent(x.change),inline:true})):[{name:'Market movement',value:'No estimated changes in the latest observation.'}],
   [{label:'Browse items',url:site+'/items/'}]);
 }
 const first=find(term);
 if(!first)return message('Item not found. Try a more specific name.');
 if(command==='compare'){
  const other=find(second);if(!other)return message('Second item not found.');
  const a=priceOf(first,latest.price),b=priceOf(other,latest.price);
  return embed('⚖️ Item comparison','Estimated difference: **'+compactPrice(Math.abs(a-b))+' BGL**',[
   {name:plain(first.name),value:compactPrice(a)+' BGL',inline:true},
   {name:plain(other.name),value:compactPrice(b)+' BGL',inline:true},
   {name:'Observation',value:stamp(latest.date)}
  ],[{label:'First item',url:itemLink(first)},{label:'Second item',url:itemLink(other)}]);
 }
 const now=priceOf(first,latest.price),before=previous?historicalPrice(first,previous):null;
 const movement=before&&before>0?(now/before-1)*100:null;
 return embed('⚓ '+plain(first.name),'**CURRENT ESTIMATED VALUE**\n## '+compactPrice(now)+' BGL\n'+trend(movement)+
  (/legendary/i.test(first.category||'')?'\n⚠️ Untradable legendary · Recipe value':''),
  [...(first.category&&first.category.trim()&&first.category!=='—'?[{name:'Category',value:plain(first.category),inline:true}]:[]),{name:'Updated',value:stamp(latest.date),inline:true}],
  [{label:'View item & history',url:itemLink(first)},{label:'Set alert',url:site+'/alerts/?item='+encodeURIComponent(first.name)}],first.icon);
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
      (['price','offers','compare','alert'].includes(command))) {
    const focused = interaction.data?.options?.find((option: { name: string; focused?: boolean }) =>
      ['item','first','second'].includes(option.name) && option.focused === true);
    if (typeof focused?.value === 'string') await refreshAutocomplete();
    const choices = typeof focused?.value === 'string' ? itemChoices(focused.value.slice(0, 100)) : [];
    return Response.json({ type: 8, data: { choices } });
  }
  const term = interaction.data?.options?.[0]?.value;
 const second = interaction.data?.options?.find((option:{name:string;value?:string})=>option.name==='second')?.value;
  if (interaction.type !== 2 || interaction.application_id !== appId || !commandNames.has(command) ||
      !/^[a-z\d_.-]{20,256}$/i.test(interaction.token || '')) return new Response(null, { status: 400 });
  const pending = answer(command, typeof term === 'string' ? term.slice(0, 100) : '',typeof second==='string'?second.slice(0,100):'')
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
