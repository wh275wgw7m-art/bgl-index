import { connect, bgl } from './trading-client.js';

const panel = document.getElementById('item-trading');
const status = panel.querySelector('[role="status"]');

try {
  const client = await connect();
  if (client) {
    const { data, error } = await client.rpc('trade_item_summary', { item: panel.dataset.slug }).single();
    if (error) throw error;
    status.textContent = `${data.active_count} active offers · Highest buy: ${bgl(data.highest_buy)} · Lowest sell: ${bgl(data.lowest_sell)}`;
  } else {
    status.textContent = 'Trading Hub setup is pending.';
  }
} catch {
  status.textContent = 'Live offers are temporarily unavailable.';
}
