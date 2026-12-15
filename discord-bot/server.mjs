import { createServer } from 'node:http';
import { createPublicKey, verify } from 'node:crypto';

const { DISCORD_PUBLIC_KEY, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, PORT = 8080 } = process.env;
if (!/^[a-f\d]{64}$/i.test(DISCORD_PUBLIC_KEY || '') || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw Error('Set DISCORD_PUBLIC_KEY, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.');
}
const key = createPublicKey({
  key: Buffer.from('302a300506032b6570032100' + DISCORD_PUBLIC_KEY, 'hex'),
  format: 'der', type: 'spki'
});

function reply(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function message(content) {
  return { type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } };
}

async function offers(slug) {
  const endpoint = new URL('/rest/v1/trade_active_offers', SUPABASE_URL);
  endpoint.search = new URLSearchParams({
    select: 'side,price_bgl,quantity,grow_id',
    item_slug: 'eq.' + slug,
    order: 'created_at.desc,id.asc',
    limit: '5'
  });
  const response = await fetch(endpoint, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(1600)
  });
  if (!response.ok) throw Error('Offer lookup failed');
  return response.json();
}

createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return reply(res, 200, { ready: true });
  if (req.method !== 'POST' || req.url !== '/interactions') return reply(res, 404, {});
  const signature = req.headers['x-signature-ed25519'];
  const timestamp = req.headers['x-signature-timestamp'];
  if (typeof signature !== 'string' || !/^[a-f\d]{128}$/i.test(signature) ||
      typeof timestamp !== 'string' || !/^\d+$/.test(timestamp) ||
      Math.abs(Date.now() - Number(timestamp) * 1000) > 300000) return reply(res, 401, {});
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 32768) return reply(res, 413, {});
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    if (!verify(null, Buffer.concat([Buffer.from(timestamp), body]), key, Buffer.from(signature, 'hex'))) {
      return reply(res, 401, {});
    }
    const interaction = JSON.parse(body);
    if (interaction.type === 1) return reply(res, 200, { type: 1 });
    const command = interaction.data?.name;
    if (interaction.type !== 2 || !['offers', 'buy', 'sell'].includes(command)) return reply(res, 400, {});
    const item = interaction.data.options?.find(option => option.name === 'item')?.value;
    const slug = typeof item === 'string' ? item.trim().toLowerCase() : '';
    if (!/^[a-z0-9-]{1,120}$/.test(slug)) {
      return reply(res, 200, message('Enter the item slug from its BUYNEPTUNE item page URL.'));
    }
    const board = 'https://buyneptune.com/trading/?item=' + encodeURIComponent(slug);
    if (command !== 'offers') return reply(res, 200, message('Post your offer on BUYNEPTUNE: ' + board + '&side=' + command + '&post=1'));
    try {
      const listings = (await offers(slug)).map(o => {
        const side = o.side === 'buy' ? 'Buy' : 'Sell';
        return `${side} · ${o.price_bgl} BGL each · Qty ${o.quantity} · GrowID ${o.grow_id}`;
      });
      return reply(res, 200, message([listings.join('\n') || 'No active offers found.', board].join('\n')));
    } catch {
      return reply(res, 200, message('The board is temporarily unavailable. ' + board));
    }
  } catch {
    if (!res.headersSent) reply(res, 400, {});
  }
}).listen(Number(PORT));
