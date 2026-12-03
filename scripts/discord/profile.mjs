import { readFile } from 'node:fs/promises';

const appId = '1578130345008824461';
const token = process.env.NEPTUNE_DISCORD_BOT_TOKEN?.trim();
if (!token) throw new Error('Missing NEPTUNE_DISCORD_BOT_TOKEN');

const description = 'Neptune is BUYNEPTUNE’s Growtopia market bot. Use /price for item price estimates, /index for the latest BGL Index, and /offers to find active in-game trades. Explore price history and the Trading Hub at buyneptune.com.';
const image = await readFile(new URL('../../assets/neptune-discord-banner.jpg', import.meta.url));
const banner = 'data:image/jpeg;base64,' + image.toString('base64');

async function discord(path, body) {
  const response = await fetch('https://discord.com/api/v10' + path, {
    method: body ? 'PATCH' : 'GET',
    headers: { Authorization: 'Bot ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const code = typeof error?.code === 'number' ? ', Discord code ' + error.code : '';
    throw new Error(path + ' returned HTTP ' + response.status + code);
  }
  return response.json();
}

const bot = await discord('/users/@me');
if (!bot.bot || bot.id !== appId) throw new Error('The token does not belong to Neptune');
const profile = await discord('/users/@me', { banner });
if (!profile.banner) throw new Error('Discord did not return a profile banner');
console.log('Neptune banner updated:', profile.banner);
const application = await discord('/applications/@me', { description });
if (application.id !== appId || application.description !== description) {
  throw new Error('Discord did not return the requested Neptune description');
}
console.log('Neptune application description updated.');
