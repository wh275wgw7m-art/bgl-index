import { createECDH, timingSafeEqual } from 'node:crypto';
import webPush from 'web-push';

const project = 'https://vdwgozdsywisxewkbsgz.supabase.co';
const site = 'https://buyneptune.com';
const supabaseKey = process.env.SUPABASE_ALERTS_KEY;
const discord = process.env.NEPTUNE_DISCORD_BOT_TOKEN;
let publicKey = process.env.NEPTUNE_VAPID_PUBLIC_KEY;
let privateKey = process.env.NEPTUNE_VAPID_PRIVATE_KEY;
const supportedEndpoint = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.wns\.windows\.com)$/;
const attemptsPerChannel = 250;

if (!supabaseKey) throw new Error('Missing SUPABASE_ALERTS_KEY');
if (!!publicKey !== !!privateKey) throw new Error('Configure both VAPID keys together');
async function request(path, payload, headers = {}) {
  const response = await fetch(project + '/rest/v1/' + path, {
    method: payload ? 'POST' : 'GET',
    headers: {
      apikey: supabaseKey,
      ...(supabaseKey.startsWith('eyJ') ? { Authorization: 'Bearer ' + supabaseKey } : {}),
      'Content-Type': 'application/json',
      ...headers
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Supabase ${path.split('?')[0]} returned HTTP ${response.status}`);
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

async function configurePush() {
  if (!publicKey) {
    const identity = 'notification_push_identity?singleton=eq.true&select=public_key,private_key';
    let [keys] = await request(identity);
    if (!keys) {
      const generated = webPush.generateVAPIDKeys();
      await request('notification_push_identity?on_conflict=singleton', {
        singleton: true, public_key: generated.publicKey, private_key: generated.privateKey
      }, { Prefer: 'resolution=ignore-duplicates,return=minimal' });
      [keys] = await request(identity);
    }
    publicKey = keys.public_key;
    privateKey = keys.private_key;
  }
  const pair = createECDH('prime256v1');
  pair.setPrivateKey(Buffer.from(privateKey, 'base64url'));
  const expected = Buffer.from(publicKey, 'base64url');
  const actual = pair.getPublicKey();
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('VAPID keys do not match');
  webPush.setVapidDetails(site, publicKey, privateKey);
}

function rpc(name, parameters) {
  return request('rpc/' + name, parameters);
}

const discordChannels = new Map();
async function discordPost(path, body) {
  const response = await fetch('https://discord.com/api/v10/' + path, {
    method: 'POST',
    headers: { Authorization: 'Bot ' + discord, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
    redirect: 'error'
  });
  if (!response.ok) {
    const error = new Error('Discord delivery failed');
    error.statusCode = response.status;
    error.headers = Object.fromEntries(response.headers);
    throw error;
  }
  return response.json();
}

async function sendDiscord(job) {
  if (!/^[0-9]{17,22}$/.test(job.discord_id || '')) return 'skipped';
  if (!discordChannels.has(job.discord_id)) {
    discordChannels.set(job.discord_id, discordPost('users/@me/channels', { recipient_id: job.discord_id })
      .then(channel => channel.id)
      .catch(error => { discordChannels.delete(job.discord_id); throw error; }));
  }
  const channel = await discordChannels.get(job.discord_id);
  if (!/^[0-9]{17,22}$/.test(channel)) throw new Error('Invalid Discord channel ID');
  const url = new URL(job.path, site);
  if (url.origin !== site) return 'skipped';
  url.searchParams.set('notification', job.notification_id);
  await discordPost('channels/' + channel + '/messages', {
    content: `**${job.title}**\n${job.body}\n<${url.href}>`,
    allowed_mentions: { parse: [] },
    nonce: job.id.replaceAll('-', '').slice(0, 25),
    enforce_nonce: true
  });
  return 'sent';
}

async function sendPush(job) {
  if (!job.endpoint) return 'skipped';
  const endpoint = new URL(job.endpoint);
  if (endpoint.protocol !== 'https:' || endpoint.port || endpoint.username || endpoint.password
    || !supportedEndpoint.test(endpoint.hostname)) return 'skipped';
  await webPush.sendNotification(
    { endpoint: endpoint.href, keys: { p256dh: job.p256dh, auth: job.secret } },
    JSON.stringify({ id: job.id, path: job.path, notification: job.notification_id }),
    { TTL: 86400, timeout: 12000 }
  );
  return 'sent';
}

async function deliver(job, channel) {
  let delay = 0;
  let outcome;
  try {
    outcome = await (channel === 'push' ? sendPush(job) : sendDiscord(job));
  } catch (error) {
    const status = error.statusCode;
    if (channel === 'push' && (status === 404 || status === 410)) outcome = 'expired';
    else if (channel === 'discord' && (status === 403 || status === 404)) outcome = 'blocked';
    else if (status === 400) outcome = 'blocked';
    else {
      outcome = 'retry';
      delay = Math.ceil(Math.max(Number(error.headers?.['retry-after']) || 0, 60 * 2 ** job.attempts));
    }
  }
  await rpc('finish_notification_delivery', {
    p_id: job.id, p_attempt: job.attempts, p_outcome: outcome, p_delay: delay
  });
  return outcome;
}

await configurePush();
await request('notification_config?on_conflict=singleton', {
  singleton: true, push_public_key: publicKey || null, discord_enabled: !!discord
}, { Prefer: 'resolution=merge-duplicates,return=minimal' });

for (const [channel, enabled] of [['push', !!publicKey], ['discord', !!discord]]) {
  if (!enabled) continue;
  const counts = {};
  for (let processed = 0; processed < attemptsPerChannel;) {
    const jobs = await rpc('claim_notification_deliveries', { p_channel: channel });
    if (!jobs.length) break;
    for (let i = 0; i < jobs.length; i += 5) {
      const outcomes = await Promise.all(jobs.slice(i, i + 5).map(job => deliver(job, channel)));
      for (const outcome of outcomes) counts[outcome] = (counts[outcome] || 0) + 1;
    }
    processed += jobs.length;
  }
  console.log(channel, counts);
}
