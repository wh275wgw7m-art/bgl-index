import { readFile, writeFile } from 'node:fs/promises';

const catalog = JSON.parse(await readFile(new URL('../../items.json', import.meta.url), 'utf8'));
const items = Array.isArray(catalog) ? catalog : catalog.items;
const names = [...new Set(items.map(item => item.name).filter(name =>
  typeof name === 'string' && name.length <= 100 && /[a-z0-9]/i.test(name)))];
if (!names.length) throw new Error('The BUYNEPTUNE item catalog is empty');
names.sort((a, b) => a.localeCompare(b, 'en'));
await writeFile(new URL('../../supabase/functions/neptune-discord/catalog.json', import.meta.url), JSON.stringify(names));
console.log('Bundled ' + names.length + ' item names for autocomplete');
