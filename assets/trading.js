import { connect, bgl } from './trading-client.js';

const $ = id => document.getElementById(id);
const editor = $('editor');
const report = $('report');
const notice = $('notice');
const pageSize = 25;
const params = new URLSearchParams(location.search);
let client, user, editing, reporting;
let catalog = new Map();
let page = 0;
let request = 0;

function node(tag, text, parent, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function action(text, parent, handler) {
  const button = node('button', text, parent);
  button.type = 'button';
  button.onclick = handler;
}

function showEditor(offer) {
  editing = offer?.id;
  editor.reset();
  $('editor-title').textContent = editing ? 'Edit offer' : 'Post an offer';
  editor.elements.item_slug.value = offer?.item_slug || $('filter-item').value || catalog.keys().next().value;
  editor.elements.side.value = offer?.side || $('filter-side').value || 'buy';
  for (const field of ['price_bgl', 'quantity', 'grow_id', 'note']) {
    if (offer) editor.elements[field].value = offer[field];
  }
  editor.hidden = false;
  $('offer-item').focus();
}

async function removeOffer(offer, button) {
  if (!confirm('Delete this offer?')) return;
  button.disabled = true;
  try {
    const { data, error } = await client.from('trade_offers').delete().eq('id', offer.id).select('id').single();
    if (error || !data) throw error;
    if (editing === offer.id) editor.hidden = true;
    notice.textContent = 'Offer deleted.';
    await loadOffers();
  } catch {
    notice.textContent = 'Could not delete the offer. Refresh and try again.';
    button.disabled = false;
  }
}

function renderOffer(offer) {
  const mine = offer.owner_id === user?.id;
  const expired = Date.parse(offer.expires_at) <= Date.now();
  const row = node('article', '', $('offers'), 'offer');
  const details = node('div', '', row);
  node('span', offer.side === 'buy' ? 'Buying' : 'Selling', details, 'side ' + offer.side);
  const name = catalog.get(offer.item_slug);
  if (name) {
    const link = node('a', name, details);
    link.href = '/items/' + encodeURIComponent(offer.item_slug) + '/';
  } else {
    node('strong', offer.item_slug, details);
  }
  node('p', bgl(offer.price_bgl) + ' each · Qty ' + offer.quantity + ' · GrowID ' + offer.grow_id, details);
  if (offer.note) node('p', offer.note, details);
  const expiry = offer.hidden ? 'Hidden by moderation' : expired ? 'Expired' : 'Expires ' + new Date(offer.expires_at).toLocaleString();
  node('p', expiry, details);
  const actions = node('div', '', row, 'actions');
  if (mine) {
    if (!expired && !offer.hidden) action('Edit', actions, () => showEditor(offer));
    action('Delete', actions, event => removeOffer(offer, event.currentTarget));
  } else if (user) {
    action('Report', actions, () => {
      reporting = offer.id;
      $('report-form').reset();
      $('report-status').textContent = '';
      report.showModal();
    });
  }
}

async function loadOffers() {
  const current = ++request;
  const mine = $('mine').checked && user;
  let query = client.from(mine ? 'trade_offers' : 'trade_active_offers').select('*');
  if (mine) query = query.eq('owner_id', user.id);
  if ($('filter-item').value) query = query.eq('item_slug', $('filter-item').value);
  if ($('filter-side').value) query = query.eq('side', $('filter-side').value);
  const sort = $('sort').value;
  if (sort !== 'recent') query = query.order('price_bgl', { ascending: sort === 'low' });
  query = query.order('created_at', { ascending: false }).order('id');
  const start = page * pageSize;
  const { data, error } = await query.range(start, start + pageSize);
  if (current !== request) return;
  if (!error && !data.length && page > 0) {
    page--;
    return loadOffers();
  }
  $('offers').replaceChildren();
  $('previous').hidden = page === 0;
  $('next').hidden = !data || data.length <= pageSize;
  $('results').textContent = error ? 'Could not load offers. Refresh to retry.' : data.length ? 'Page ' + (page + 1) : 'No matching offers.';
  if (!error) data.slice(0, pageSize).forEach(renderOffer);
}

function populate(items) {
  catalog = new Map(items.sort((a, b) => a.name.localeCompare(b.name)).map(item => [item.slug, item.name]));
  for (const [slug, name] of catalog) {
    $('filter-item').add(new Option(name, slug));
    $('offer-item').add(new Option(name, slug));
  }
  const saved = JSON.parse(sessionStorage.getItem('neptune-trading-filter') || '{}');
  sessionStorage.removeItem('neptune-trading-filter');
  if (!params.has('item') && saved.item) params.set('item', saved.item);
  if (!params.has('side') && saved.side) params.set('side', saved.side);
  if (catalog.has(params.get('item'))) $('filter-item').value = params.get('item');
  if (['buy', 'sell'].includes(params.get('side'))) $('filter-side').value = params.get('side');
}

async function signIn() {
  const url = new URL(location.pathname, location.origin);
  sessionStorage.setItem('neptune-trading-filter', JSON.stringify({
    item: $('filter-item').value, side: $('filter-side').value
  }));
  const { error } = await client.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: url.href } });
  if (error) notice.textContent = 'Discord sign-in could not start.';
}

function bind() {
  for (const id of ['filter-item', 'filter-side', 'mine', 'sort']) {
    $(id).onchange = () => { page = 0; loadOffers(); };
  }
  $('next').onclick = () => { page++; loadOffers(); };
  $('previous').onclick = () => { page = Math.max(0, page - 1); loadOffers(); };
  $('cancel').onclick = () => { editor.hidden = true; };
  $('cancel-report').onclick = () => report.close();
  $('post').onclick = () => {
    if (user) showEditor();
    else {
      sessionStorage.setItem('neptune-post-offer', '1');
      signIn();
    }
  };
  $('auth').onclick = async () => {
    if (!user) return signIn();
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) notice.textContent = 'Could not sign out. Try again.';
  };
  editor.onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    const offer = Object.fromEntries(new FormData(editor));
    offer.price_bgl = Number(offer.price_bgl);
    offer.quantity = Number(offer.quantity);
    offer.note = offer.note.trim();
    const table = client.from('trade_offers');
    try {
      const query = editing ? table.update(offer).eq('id', editing) : table.insert(offer);
      const { error } = await query.select('id').single();
      if (error) throw error;
      editor.hidden = true;
      notice.textContent = 'Offer saved.';
      page = 0;
      await loadOffers();
    } catch {
      notice.textContent = 'Could not save the offer. Check the fields and whether the offer is still active.';
    } finally {
      button.disabled = false;
    }
  };
  $('report-form').onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    const reason = event.currentTarget.querySelector('textarea').value.trim();
    try {
      const { error } = await client.from('trade_reports').insert({ offer_id: reporting, reason });
      if (error?.code === '23505') {
        $('report-status').textContent = 'You already reported this offer.';
      } else if (error) {
        throw error;
      } else {
        report.close();
        notice.textContent = 'Report sent for moderation.';
      }
    } catch {
      $('report-status').textContent = 'Could not send the report. Enter at least 5 characters and check that the offer is still active.';
    } finally {
      button.disabled = false;
    }
  };
}

try {
  const response = await fetch('/items.json');
  if (!response.ok) throw Error('Missing item catalog');
  populate(await response.json());
  client = await connect();
  if (!client) {
    $('results').textContent = 'Trading Hub setup is pending.';
  } else {
    bind();
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') return;
      user = session?.user;
      $('auth').hidden = false;
      $('auth').textContent = user ? 'Sign out' : 'Sign in with Discord';
      $('mine-label').hidden = !user;
      $('post').disabled = false;
      if (!user) {
        $('mine').checked = false;
        editor.hidden = true;
        if (report.open) report.close();
      } else if (sessionStorage.getItem('neptune-post-offer') || params.get('post') === '1') {
        sessionStorage.removeItem('neptune-post-offer');
        for (const key of ['post', 'code']) params.delete(key);
        history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
        showEditor();
      }
      if (!user && params.get('post') === '1') $('post').focus();
      page = 0;
      setTimeout(loadOffers, 0);
    });
    if (params.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')) {
      notice.textContent = 'Discord sign-in did not complete. Try signing in again.';
    }
    setInterval(loadOffers, 30000);
  }
} catch {
  $('results').textContent = 'Trading Hub is temporarily unavailable.';
}
