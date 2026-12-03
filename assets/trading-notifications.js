import { dataOrThrow, element, notifyChanged } from './notifications.js';

export function addTradingNotifications(db, { anchor, catalog, offerCard, loadOffer }) {
  const params = new URLSearchParams(location.search);
  const tools = element('div', '', 'bn-trade-tools');
  const button = (name, action) => {
    const control = element('button', name, 'secondary');
    control.type = 'button';
    control.onclick = async () => {
      control.disabled = true;
      try { await action(); }
      catch (error) { status.textContent = error.message || 'Trading notifications are unavailable.'; }
      finally { control.disabled = false; }
    };
    return control;
  };
  const watch = element('details');
  watch.id = 'watch-offers';
  const requests = element('details');
  requests.id = 'trade-requests';
  const requestSummary = element('summary', 'Trade requests');
  const status = element('p');
  status.setAttribute('role', 'status');
  const linkedOffer = element('div', '', 'bn-linked-offer');
  linkedOffer.hidden = true;
  const watches = element('div');
  const requestList = element('div');
  const form = element('form');
  const itemInput = element('input');
  itemInput.setAttribute('list', 'catalog');
  itemInput.placeholder = 'Select an item';
  itemInput.required = true;
  const itemLabel = element('label', 'Item');
  itemLabel.append(itemInput);
  const type = element('select');
  for (const [value, label] of [['sell', 'Selling offers'], ['buy', 'Buying offers']]) {
    const option = element('option', label);
    option.value = value;
    type.append(option);
  }
  const typeLabel = element('label', 'Notify me about');
  typeLabel.append(type);
  const submit = element('button', 'Watch offers');
  form.append(itemLabel, typeLabel, submit);
  watch.append(element('summary', 'Watch offers'), form, watches);
  requests.append(requestSummary, element('p', 'Send a request from an offer. Agree on the trade with the other player.'), requestList);
  tools.append(watch, requests, status, linkedOffer);
  anchor.before(tools);

  let user;
  let epoch = 0;

  async function loadWatches() {
    const current = user?.id;
    if (!current) return;
    const result = await db.from('offer_watches').select('item_name,offer_type').order('item_name');
    if (current !== user?.id) return;
    const rows = dataOrThrow(result);
    watches.replaceChildren(...rows.map(row => {
      const entry = element('div', '', 'bn-trade-notification-row');
      const remove = button('Stop watching', async () => {
        dataOrThrow(await db.from('offer_watches').delete().eq('item_name', row.item_name).eq('offer_type', row.offer_type));
        await loadWatches();
      });
      entry.append(element('span', row.item_name + ' · ' + (row.offer_type === 'buy' ? 'Buying offers' : 'Selling offers')), remove);
      return entry;
    }));
    if (!rows.length) watches.append(element('p', 'You are not watching any offers yet.'));
  }

  async function loadRequests() {
    const current = user?.id;
    const run = ++epoch;
    if (!current) return;
    const highlighted = params.get('request');
    const [result, direct] = await Promise.all([
      db.from('trade_requests').select('*').order('created_at', { ascending: false }).limit(100),
      /^[0-9a-f-]{36}$/i.test(highlighted || '')
        ? db.from('trade_requests').select('*').eq('id', highlighted).maybeSingle() : { data: null }
    ]);
    if (run !== epoch || current !== user?.id) return;
    const rows = dataOrThrow(result);
    requestSummary.textContent = 'Trade requests' + (rows.some(row => row.state === 'pending' && row.owner_id === current)
      ? ' · ' + rows.filter(row => row.state === 'pending' && row.owner_id === current).length + ' incoming' : '');
    if (!requests.open) return;
    if (direct.data && !rows.some(row => row.id === direct.data.id)) rows.unshift(direct.data);
    const contactResult = rows.length
      ? await db.rpc('trade_request_contacts', { p_ids: rows.map(row => row.id) }) : { data: [] };
    if (run !== epoch || current !== user?.id) return;
    const contacts = new Map((contactResult.data || []).map(entry => [entry.user_id, entry.contact]));
    requestList.replaceChildren(...rows.map(row => {
      const entry = element('div', '', 'bn-trade-notification-row');
      const incoming = row.owner_id === current;
      const contact = contacts.get(incoming ? row.requester_id : row.owner_id);
      const info = element('div');
      entry.id = 'request-' + row.id;
      if (row.id === highlighted) entry.classList.add('bn-trade-highlighted');
      const offer = element('a', row.item_name);
      offer.href = '/trading/?offer=' + encodeURIComponent(row.listing_id);
      info.append(offer, element('div', (incoming ? 'Incoming' : 'Sent') + ' · ' + row.state + (contact ? ' · ' + contact : '')));
      entry.append(info);
      if (row.state === 'pending') {
        const actions = element('div', '', 'bn-trade-actions');
        for (const [state, label] of (incoming ? [['accepted', 'Accept'], ['declined', 'Decline']] : [['withdrawn', 'Withdraw']])) {
          actions.append(button(label, async () => {
            dataOrThrow(await db.rpc('respond_to_trade_request', { p_id: row.id, p_state: state }));
            status.textContent = 'Trade request ' + state + '.';
            await loadRequests();
          }));
        }
        entry.append(actions);
      }
      return entry;
    }));
    if (!rows.length) requestList.append(element('p', 'No trade requests yet.'));
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const name = itemInput.value.trim();
    if (!catalog().includes(name)) {
      status.textContent = 'Select an item from the catalog.';
      return;
    }
    submit.disabled = true;
    try {
      const result = await db.from('offer_watches').insert({ item_name: name, offer_type: type.value });
      if (result.error?.code !== '23505') dataOrThrow(result);
      itemInput.value = '';
      status.textContent = 'Offer watch saved.';
      await loadWatches();
    } catch (error) { status.textContent = error.message; }
    finally { submit.disabled = false; }
  };

  async function refreshRequests() {
    if (!document.hidden && user) await loadRequests();
  }
  function run(task) {
    task.catch(error => {
      if (error.code !== 'PGRST205' && error.code !== '42P01') status.textContent = error.message;
    });
  }

  setInterval(() => run(refreshRequests()), 45000);
  requests.ontoggle = () => { if (requests.open) run(loadRequests()); };
  watch.ontoggle = () => { if (watch.open) run(loadWatches()); };

  return {
    async showSession(account) {
      epoch++;
      user = account;
      form.hidden = !user;
      requestList.replaceChildren();
      watches.replaceChildren();
      status.textContent = '';
      if (!user) {
        requestSummary.textContent = 'Trade requests';
        requestList.append(element('p', 'Sign in to view your trade requests.'));
        watches.append(element('p', 'Sign in to watch trading offers.'));
      }
      if (location.hash === '#watch-offers') watch.open = true;
      if (params.has('request')) requests.open = true;
      if (user) {
        run(loadRequests());
        if (watch.open) run(loadWatches());
      }
      const offer = params.get('offer');
      if (offer && /^[0-9a-z-]{1,64}$/i.test(offer)) {
        linkedOffer.hidden = false;
        try {
          const row = await loadOffer(offer);
          linkedOffer.replaceChildren(element('h2', 'Linked offer'),
            row ? offerCard(row) : element('p', 'This offer has expired or been removed.'));
        } catch {
          linkedOffer.replaceChildren(element('p', 'This offer is unavailable.'));
        }
        linkedOffer.scrollIntoView({ block: 'nearest' });
      }
      if (params.has('request')) requests.scrollIntoView({ block: 'nearest' });
    },
    requestButton(row) {
      return button('Request trade', async () => {
        dataOrThrow(await db.rpc('request_trade', { p_listing: String(row.id) }));
        status.textContent = 'Trade request sent.';
        requests.open = true;
        requests.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        await loadRequests();
        notifyChanged();
      });
    }
  };
}
