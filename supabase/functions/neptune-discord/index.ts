const appId = '1578130345008824461';
const site = 'https://buyneptune.com';
const db = 'https://vdwgozdsywisxewkbsgz.supabase.co';
const publicDbKey = 'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv';
const encoder = new TextEncoder();
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const allowedMentions = { parse: [] };
const commandNames = new Set(['price', 'index', 'offers']);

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

type Item = { name: string; slug: string; base: number; sensitivity?: number };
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

async function answer(command: string, term: string) {
  if (command === 'index') {
    const [quote, previous] = await marketQuotes();
    const change = previous && quote ? (Number(quote.price) / Number(previous.price) - 1) * 100 : undefined;
    return quote ? '**BGL Index · $' + Number(quote.price).toFixed(2) + ' USD/BGL**' +
      (change == null ? '' : ' · ' + (change >= 0 ? '+' : '') + change.toFixed(2) + '% since previous') + '\nLast observation ' +
      stamp(quote.date) + ' · [BUYNEPTUNE](' + site + '/)' : 'No BGL Index observation is available.';
  }
  if (!term.trim()) return 'Enter an item name.';
  const items = await get<Item[]>(site + '/items.json');
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const name = normalize(term);
  if (!name) return 'Enter an item name.';
  const exact = items.find(item => normalize(item.name) === name);
  const matches = exact ? [exact] : items.filter(item => normalize(item.name).includes(name));
  if (!matches.length) return 'No matching item. Browse the catalog at ' + site + '/items/.';
  if (matches.length > 1) return 'Use a more specific item name. Matches include ' +
    matches.slice(0,5).map(item => plain(item.name)).join(', ') + '.';
  const item = matches[0];
  const title = plain(item.name);
  if (command === 'price') {
    const [quote] = await marketQuotes();
    if (!quote) return 'An item estimate is unavailable until the BGL Index updates.';
    const estimate = Math.max(0, Number(item.base) * (1 + Number(item.sensitivity ?? 1) * (6 / Number(quote.price) - 1)));
    if (!Number.isFinite(estimate)) return 'This item does not have a price estimate yet.';
    return '**' + title + ' · ' + number.format(estimate) + ' BGL**\nEstimated price · Index observation ' +
      stamp(quote.date) + ' · [Item page](' + site + '/items/' + encodeURIComponent(item.slug) + '/)';
  }
  const query = new URLSearchParams({
    select: 'offer_type,price_bgl,quantity',
    item_name: 'eq.' + item.name,
    status: 'eq.active',
    expires_at: 'gt.' + new Date().toISOString(),
    order: 'created_at.desc',
    limit: '5',
  });
  const offers = await get<Listing[]>(db + '/rest/v1/listings?' + query, { apikey: publicDbKey });
  const lines = offers.map(row => (row.offer_type === 'buy' ? 'Buying' : 'Selling') + ' · ' +
    number.format(Number(row.price_bgl)) + ' BGL each · ' + number.format(Number(row.quantity)) + ' available/requested');
  return '**' + title + '**\n' + (lines.join('\n') || 'No active offers.') +
    '\n[Open Trading Hub](' + site + '/trading/?item=' + encodeURIComponent(item.name) + ')';
}

async function sendAnswer(token: string, command: string, term: string) {
  let content;
  try { content = await answer(command, term); }
  catch { content = 'BUYNEPTUNE data is temporarily unavailable. Try again shortly.'; }
  const response = await fetch('https://discord.com/api/v10/webhooks/' + appId + '/' + token + '/messages/@original', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, allowed_mentions: allowedMentions }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) console.error('Discord reply failed:', response.status);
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
  const term = interaction.data?.options?.[0]?.value;
  if (interaction.type !== 2 || interaction.application_id !== appId || !commandNames.has(command) ||
      !/^[a-z\d_.-]{20,256}$/i.test(interaction.token || '')) return new Response(null, { status: 400 });
  EdgeRuntime.waitUntil(sendAnswer(interaction.token, command, typeof term === 'string' ? term.slice(0, 100) : '')
    .catch(() => console.error('Discord reply could not be sent')));
  return Response.json({ type: 5, data: { allowed_mentions: allowedMentions } });
});
