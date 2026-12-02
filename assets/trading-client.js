import { projectUrl, publishableKey } from './trading-config.js';

export async function connect() {
  if (!projectUrl || !publishableKey) return null;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm');
  return createClient(projectUrl, publishableKey, { auth: { flowType: 'pkce' } });
}

export const bgl = value => value == null ? '—' : `${Number(value).toLocaleString('en-US', { maximumFractionDigits: 4 })} BGL`;
