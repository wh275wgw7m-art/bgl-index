export const dbUrl = 'https://vdwgozdsywisxewkbsgz.supabase.co';
export const dbPublicKey = 'sb_publishable_KnYWXBsmhPyo7PtS_MMNnw_vhC_Zhiv';

export function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

export function dataOrThrow(result) {
  if (result.error) throw result.error;
  return result.data;
}

export function notifyChanged() {
  window.dispatchEvent(new Event('bn-notifications-changed'));
}

export function installPwa() {
  if (!document.querySelector('link[rel="manifest"]')) {
    for (const [rel, href] of [
      ['manifest', '/manifest.webmanifest'],
      ['apple-touch-icon', '/assets/neptune-app-180.png']
    ]) {
      const link = element('link');
      link.rel = rel;
      link.href = href;
      document.head.append(link);
    }
  }
  if ('serviceWorker' in navigator) {
    return navigator.serviceWorker.register('/sw.js').catch(() => null);
  }
  return Promise.resolve(null);
}

export async function disconnectPush(db) {
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  // Unsubscribing also invalidates this endpoint when the network is unavailable.
  await subscription.unsubscribe();
  await db.rpc('remove_notification_device', { p_endpoint: subscription.endpoint });
}

function notificationLink(row) {
  const targets = new Set(['/alerts/', '/trading/', '/notifications/']);
  const target = new URL(row.path, location.origin);
  if (target.origin !== location.origin || !targets.has(target.pathname)) return '/notifications/';
  target.searchParams.set('notification', row.id);
  return target.pathname + target.search;
}

export function notificationRow(row) {
  const wrapper = element('div', '', 'bn-notification-row');
  wrapper.dataset.unread = String(!row.read_at);
  const link = element('a');
  link.href = notificationLink(row);
  link.append(element('strong', row.title), element('div', row.body));
  const time = element('time', new Date(row.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }));
  time.dateTime = row.created_at;
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('class', 'bn-notification-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('width', '15');
  icon.setAttribute('height', '15');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('stroke', 'currentColor');
  icon.setAttribute('stroke-width', '1.8');
  icon.setAttribute('aria-hidden', 'true');
  const kind = String(row.kind || '');
  icon.innerHTML = /price|alert/i.test(kind) ? '<path d="M3 17l6-6 4 4 8-9m-6 0h6v6"/>' : /trad|message|offer/i.test(kind) ? '<path d="M3 4h18v13H9l-6 4z"/>' : '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>';
  wrapper.append(icon, link, time);
  return wrapper;
}

export function notificationsQuery(db) {
  return db.from('notifications').select('id,title,body,path,created_at,read_at,kind')
    .order('created_at', { ascending: false }).order('id', { ascending: false });
}

export async function markDeepLinkRead(db) {
  const url = new URL(location.href);
  const id = url.searchParams.get('notification');
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const { data, error } = await db.from('notifications').select('created_at').eq('id', id).maybeSingle();
  if (error || !data) return;
  const result = await db.rpc('read_notifications', { p_through: data.created_at, p_id: id });
  if (!result.error) {
    url.searchParams.delete('notification');
    history.replaceState(history.state, '', url);
    notifyChanged();
  }
}

export function mountNotifications(db, container) {
  const registration = installPwa();
  if (!container || document.querySelector('.bn-notifications')) return registration;
  if (!document.querySelector('link[href="/assets/notifications.css?v=unified-20261205-2"]')) {
    const css = element('link');
    css.rel = 'stylesheet';
    css.href = '/assets/notifications.css?v=unified-20261205-2';
    document.head.append(css);
  }

  const root = element('div', '', 'bn-notifications');
  const bell = element('button', '', 'bn-bell');
  bell.type = 'button';
  bell.setAttribute('aria-label', 'Notifications');
  bell.setAttribute('aria-expanded', 'false');
  bell.setAttribute('aria-controls', 'bn-notification-popover');
  bell.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg>';
  const count = element('span', '', 'bn-bell-count');
  count.hidden = true;
  count.setAttribute('aria-hidden', 'true');
  bell.append(count);
  const panel = element('div', '', 'bn-notification-popover');
  panel.id = 'bn-notification-popover';
  panel.hidden = true;
  panel.dataset.positioned = '';
  const topLayer = typeof panel.showPopover === 'function';
  if (topLayer) panel.setAttribute('popover', 'manual');
  const title = element('strong', 'Notifications');
  const header = element('div', '', 'bn-notification-header');
  const markAll = element('button', 'Mark all as read', 'bn-mark-all');
  markAll.type = 'button';
  markAll.disabled = true;
  header.append(title, markAll);
  const status = element('p', '', 'bn-notification-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const items = element('div', '', 'bn-notification-list');
  const historyLink = element('a', 'View notification history');
  historyLink.href = '/notifications/';
  const setup=element('div','','bn-notification-setup');setup.hidden=true;panel.append(header,status,setup,items,historyLink);
  const style=element('style');style.textContent='.bn-notification-setup{padding:12px;margin:8px 0;border:1px solid #345563;border-radius:9px;background:#123443;display:grid;gap:7px}.bn-notification-setup[hidden],.bn-notification-header [hidden],.bn-notification-popover [hidden]{display:none!important}.bn-notification-setup small{color:#b9d3df}.bn-notification-setup a,.bn-notification-setup button{color:#ffda83;border:1px solid #b69550;border-radius:7px;padding:8px;text-align:center;background:#102f40;font:inherit;cursor:pointer}.bn-notifications.bn-needs-setup .bn-bell:after{content:"";position:absolute;right:5px;top:5px;width:7px;height:7px;border-radius:50%;background:#ffda83}.bn-notifications.bn-has-unread .bn-bell:after{display:none}.bn-notifications .bn-bell{position:relative}';document.head.append(style);
  let delivery=null,deliveryEpoch=0;
  async function checkDelivery(){const token=++deliveryEpoch;if(!userId)return;let push=false,discord=false,known=false;try{const reg=await navigator.serviceWorker?.getRegistration('/');const sub=await reg?.pushManager?.getSubscription();if(sub){const r=await db.rpc('has_notification_device',{p_endpoint:sub.endpoint});if(!r.error)push=!!r.data}}catch{}try{const r=await db.from('notification_preferences').select('user_id').eq('user_id',userId).maybeSingle();if(!r.error){discord=!!r.data;known=true}}catch{}if(token!==deliveryEpoch)return;delivery=push||discord?true:known?false:null;renderSetup()}
  function renderSetup(){setup.replaceChildren();setup.hidden=false;root.classList.toggle('bn-needs-setup',!!userId&&delivery===false);if(!userId){setup.append(element('strong','Never miss a trade or price alert'),element('small','Sign in to receive personalized notifications.'));const b=element('button','Sign in / Register');b.type='button';b.onclick=()=>{setOpen(false);const login=document.querySelector('#home-login,#login,#gate-login');if(login&&!login.hidden)login.click();else location.href='/notifications/'};setup.append(b)}else if(delivery===false){setup.append(element('strong','Enable notifications'),element('small','Receive trade and price alerts.'));const a=element('a','Enable');a.href='/notifications/#delivery';setup.append(a)}else if(delivery===true){const t=element('small','✓ Notifications enabled');t.style.color='#59d99b';setup.append(t)}else setup.hidden=true}

  root.append(bell, panel);
  container.append(root);
  if (!topLayer) document.body.append(panel);

  let userId;
  let epoch = 0;
  let marking = false;

  async function refresh() {
    const current = ++epoch;
    if (!userId) {
      count.hidden = true;
      markAll.disabled = true;
      root.classList.remove('bn-has-unread');
      bell.setAttribute('aria-label', 'Notifications');
      markAll.hidden=true;historyLink.hidden=true;items.replaceChildren();renderSetup();
      return;
    }
    markAll.hidden=false;historyLink.hidden=false;renderSetup();
    const unread = db.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
    const [badge, recent] = await Promise.all([unread, panel.hidden ? null : notificationsQuery(db).limit(5)]);
    if (current !== epoch) return;
    const total = badge.count || 0;
    count.hidden = !total;
    markAll.disabled = !total || marking;
    root.classList.toggle('bn-has-unread', total > 0);
    count.textContent = total > 99 ? '99+' : String(total);
    bell.setAttribute('aria-label', total ? `Notifications, ${total} unread` : 'Notifications');
    if (recent) {
      items.replaceChildren(...(recent.data?.length ? recent.data.map(notificationRow) :
        [element('p', recent.error ? 'Notification history is unavailable.' : 'You’re all caught up. No new notifications.')]));
    }
  }

  markAll.addEventListener('click', async () => {
    if (!userId || marking) return;
    marking = true;
    markAll.disabled = true;
    status.hidden = true;
    try {
      const result = await db.rpc('read_notifications', { p_through: new Date().toISOString(), p_id: null });
      if (result.error) throw result.error;
      notifyChanged();
    } catch {
      status.textContent = 'Could not mark notifications as read. Please try again.';
      status.hidden = false;
    } finally {
      marking = false;
      refresh().catch(() => {});
    }
  });

  function positionPanel() {
    if (panel.hidden) return;
    const gap = 8;
    const margin = 12;
    const viewport = document.documentElement;
    const anchor = bell.getBoundingClientRect();
    const width = Math.min(350, Math.max(0, viewport.clientWidth - 2 * margin));
    const upper = Math.max(0, anchor.top - gap - margin);
    const lower = Math.max(0, viewport.clientHeight - anchor.bottom - gap - margin);
    const preferred = Math.min(440, viewport.clientHeight * .65);
    const opensAbove = lower < preferred && upper > lower;
    const height = Math.min(preferred, opensAbove ? upper : lower);
    const left = Math.max(margin, Math.min(anchor.right - width, viewport.clientWidth - width - margin));
    panel.style.width = `${width}px`;
    panel.style.maxHeight = `${height}px`;
    panel.style.left = `${left}px`;
    panel.style.top = opensAbove ? 'auto' : `${Math.max(margin, anchor.bottom + gap)}px`;
    panel.style.bottom = opensAbove ? `${Math.max(margin, viewport.clientHeight - anchor.top + gap)}px` : 'auto';
  }

  function setOpen(open) {
    if (panel.hidden === !open) return;
    if (!open && topLayer) panel.hidePopover();
    panel.hidden = !open;
    bell.setAttribute('aria-expanded', String(open));
    if (!open) return;
    positionPanel();
    if (topLayer) panel.showPopover();
    refresh().catch(() => {});checkDelivery().catch(()=>{});
  }

  bell.addEventListener('click', () => setOpen(panel.hidden));
  document.addEventListener('click', event => {
    if (!root.contains(event.target) && !panel.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      bell.focus();
    }
  });
  window.addEventListener('resize', positionPanel);
  window.addEventListener('scroll', positionPanel, { capture: true, passive: true });
  const update = () => refresh().catch(() => {});
  window.addEventListener('bn-notifications-changed', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  setInterval(() => { if (!document.hidden) update(); }, 30000);
  db.auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id;
    const changed = next !== userId;
    if (changed) {
      items.replaceChildren();
      count.hidden = true;
      root.classList.remove('bn-has-unread');
      epoch++;
    }
    userId = next;if(changed){delivery=null;deliveryEpoch++;renderSetup();}
    setTimeout(() => {
      if (changed && next) markDeepLinkRead(db).catch(() => {});
      update();if(changed&&next)checkDelivery().catch(()=>{});
    }, 0);
  });
  return registration;
}
