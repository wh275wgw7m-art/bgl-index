import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {
  dbUrl, dbPublicKey, dataOrThrow, disconnectPush, element, markDeepLinkRead,
  mountNotifications, notificationRow, notificationsQuery, notifyChanged
} from './notifications.js';

const db = createClient(dbUrl, dbPublicKey);
const $ = id => document.getElementById(id);
const notice = value => { $('notice').textContent = value; };
const pageSize = 20;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvent;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installEvent = event;
  $('install').hidden = false;
});
window.addEventListener('appinstalled', () => {
  $('install').hidden = true;
  $('install-help').textContent = 'BUYNEPTUNE is installed.';
});
$('install').onclick = async () => {
  if (!installEvent) return;
  await installEvent.prompt();
  installEvent = null;
  $('install').hidden = true;
};
if (standalone) $('install-help').textContent = 'You are using the installed BUYNEPTUNE app.';
const registration = mountNotifications(db, document.querySelector('.bn-identity'));

let user;
let cursor;
let listEpoch = 0;
let settingsEpoch = 0;
let currentConfig;
let pushEnabled = false;
let mentionPush = false;
let discordEnabled = false;
let latest;

function historyRow(row) {
  const wrapper = notificationRow(row);
  const remove = element('button', 'Delete', 'bn-history-delete');
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Delete notification: ' + row.title);
  remove.onclick = async () => {
    if (!user || !confirm('Delete this notification?')) return;
    remove.disabled = true;
    try {
      dataOrThrow(await db.from('notifications').delete().eq('id', row.id).eq('user_id', user.id));
      notifyChanged();
      await loadHistory();
    } catch (error) { notice(error.message); remove.disabled = false; }
  };
  wrapper.append(remove);
  return wrapper;
}
async function loadHistory(append = false) {
  const epoch = ++listEpoch;
  if (!user) return;
  const filter = $('filter').value;
  const query = notificationsQuery(db).limit(pageSize + 1);
  if (filter === 'unread') query.is('read_at', null);
  else if (filter) query.eq('kind', filter);
  if (append && cursor) {
    const { created_at: date, id } = cursor;
    query.or(`created_at.lt.${date},and(created_at.eq.${date},id.lt.${id})`);
  }
  const [response, newest] = await Promise.all([
    query, append ? null : notificationsQuery(db).limit(1).maybeSingle()
  ]);
  if (epoch !== listEpoch) return;
  const rows = dataOrThrow(response);
  if (!append) {
    latest = dataOrThrow(newest)?.created_at;
    $('read-all').disabled = !latest;
    $('notification-list').replaceChildren();
  }
  const page = rows.slice(0, pageSize);
  cursor = page.at(-1);
  if (page.length) $('notification-list').append(...page.map(historyRow));
  else if (!append) $('notification-list').append(element('p', 'No notifications in this view.'));
  $('more').hidden = rows.length <= pageSize;
}

async function loadSettings() {
  const epoch = ++settingsEpoch;
  const [config, preference, worker, mentions] = await Promise.all([
    db.from('notification_config').select('push_public_key,discord_enabled').maybeSingle(),
    db.from('notification_preferences').select('user_id').eq('user_id', user.id).maybeSingle(),
    registration,
    db.from('chat_push_preferences').select('user_id').eq('user_id', user.id).maybeSingle()
  ]);
  const subscription = await worker?.pushManager?.getSubscription();
  const result = subscription
    ? await db.rpc('has_notification_device', { p_endpoint: subscription.endpoint })
    : { data: false };
  if (epoch !== settingsEpoch || !user) return;
  currentConfig = dataOrThrow(config);
  discordEnabled = !!dataOrThrow(preference);
  pushEnabled = !!dataOrThrow(result);
  const pushSupported = !!worker?.pushManager && 'Notification' in window && (!appleMobile || standalone);
  const pushAvailable = pushSupported && !!currentConfig?.push_public_key;
  $('push-state').textContent = pushEnabled ? 'This device is subscribed.' :
    appleMobile && !standalone ? 'Install BUYNEPTUNE and open it from your Home Screen to enable push.' :
    !pushSupported ? 'Web Push is unavailable in this browser.' :
    !pushAvailable ? 'Browser push is awaiting site setup.' :
    Notification.permission === 'denied' ? 'Allow notifications in this browser’s site settings first.' :
    'Receive notifications on this device when BUYNEPTUNE is closed.';
  $('push-toggle').hidden = !pushEnabled && (!pushAvailable || Notification.permission === 'denied');
  $('push-toggle').textContent = pushEnabled ? 'Turn off on this device' : 'Enable on this device';
  $('push-test').hidden = !pushEnabled || !pushAvailable;
  mentionPush = !!mentions.data;
  $('mention-push').hidden = !!mentions.error || (!mentionPush && !pushEnabled);
  $('mention-push').textContent = mentionPush ? 'Turn off mention push' : 'Enable mention push';
  $('discord-state').textContent = discordEnabled
    ? 'Opted in. Allow direct messages from server members in the BUYNEPTUNE Discord if needed.'
    : currentConfig?.discord_enabled
      ? 'Join the BUYNEPTUNE Discord and allow direct messages to receive private alerts from the bot.'
      : 'The Neptune bot is awaiting site setup.';
  $('discord-toggle').hidden = !discordEnabled && !currentConfig?.discord_enabled;
  $('discord-toggle').textContent = discordEnabled ? 'Turn off Discord DMs' : 'Enable Discord DMs';
  $('discord-test').hidden = !discordEnabled || !currentConfig?.discord_enabled;
}

function buttonAction(id, task) {
  $(id).onclick = async () => {
    $(id).disabled = true;
    try { await task(); }
    catch (error) { notice(error.message || String(error)); }
    finally { $(id).disabled = false; }
  };
}

function unpackKey(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

buttonAction('push-toggle', async () => {
  if (pushEnabled) {
    await disconnectPush(db);
    notice('Push disabled on this device.');
  } else {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('Browser notification permission was not granted.');
    const worker = await navigator.serviceWorker.ready;
    const key = unpackKey(currentConfig.push_public_key);
    let subscription = await worker.pushManager.getSubscription();
    const oldKey = new Uint8Array(subscription?.options.applicationServerKey || 0);
    if (subscription && (oldKey.length !== key.length || !oldKey.every((byte, index) => byte === key[index]))) {
      await subscription.unsubscribe();
      subscription = null;
    }
    subscription ||= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { endpoint, keys } = subscription.toJSON();
    dataOrThrow(await db.rpc('set_notification_device', {
      p_endpoint: endpoint, p_p256dh: keys.p256dh, p_secret: keys.auth
    }));
    notice('Push enabled on this device.');
  }
  await loadSettings();
});

buttonAction('mention-push', async () => {
  const id = user.id;
  const preferences = db.from('chat_push_preferences');
  dataOrThrow(await (mentionPush ? preferences.delete().eq('user_id', id) : preferences.upsert({ user_id: id })));
  if (user?.id === id) {
    await loadSettings();
    notice(mentionPush ? 'Mention push enabled.' : 'Mention push disabled.');
  }
});

buttonAction('discord-toggle', async () => {
  dataOrThrow(await db.rpc('set_discord_notifications', { p_enabled: !discordEnabled }));
  notice(discordEnabled ? 'Discord DMs disabled.' : 'Discord DMs enabled.');
  await loadSettings();
});
const testStatuses = {};
async function refreshTestStatus(channel) {
  const owner = user?.id;
  if (!owner) return;
  const result = await db.rpc('latest_notification_test_status', {p_channel:channel});
  if (user?.id !== owner || result.error) return;
  const data = result.data;
  const node = testStatuses[channel];
  node.textContent = data ? data.status + ' — ' + data.detail + ' (attempts: ' + data.attempts + ')' : '';
  node.style.color = data?.status === 'Delivered' ? '#65d6a0' : data?.status === 'Failed' ? '#ff9292' : '#e2c57a';
}
for (const channel of ['push', 'discord']) {
  const status = element('p', '', 'bn-test-status');
  status.setAttribute('role','status');
  $(channel + '-test').after(status);
  testStatuses[channel] = status;
  buttonAction(channel + '-test', async () => {
    dataOrThrow(await db.rpc('test_notification', { p_channel: channel }));
    notice('Test queued. Expected delivery within 1–2 minutes.');
    await refreshTestStatus(channel);
    await loadHistory();
    notifyChanged();
  });
}
setInterval(() => { if(user) for(const channel of ['push','discord']) refreshTestStatus(channel); }, 10000);
buttonAction('more', () => loadHistory(true));
buttonAction('clear-read', async () => {
  if (!user || !confirm('Permanently delete all read notifications?')) return;
  dataOrThrow(await db.from('notifications').delete().eq('user_id', user.id).not('read_at', 'is', null));
  notifyChanged();
  await loadHistory();
  notice('Read notifications cleared.');
});
buttonAction('read-all', async () => {
  if (!latest) return;
  dataOrThrow(await db.rpc('read_notifications', { p_through: latest }));
  notifyChanged();
  await loadHistory();
});
$('filter').onchange = () => loadHistory().catch(error => notice(error.message));

buttonAction('login', async () => {
  dataOrThrow(await db.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.href } }));
});
buttonAction('logout', async () => {
  await disconnectPush(db);
  dataOrThrow(await db.auth.signOut());
});

db.auth.onAuthStateChange((_event, session) => {
  const next = session?.user;
  if (next?.id === user?.id && user) return;
  listEpoch++;
  settingsEpoch++;
  user = next;
  $('login').hidden = !!user;
  $('logout').hidden = !user;
  $('history').hidden = !user;
  $('delivery').hidden = !user;
  $('notification-list').replaceChildren();
  notice(user ? '' : 'Sign in with Discord to see your notification history and manage delivery.');
  for(const node of Object.values(testStatuses)) node.textContent = '';
  if (!user) return;
  for(const channel of ['push','discord']) refreshTestStatus(channel);
  setTimeout(() => {
    Promise.all([markDeepLinkRead(db).then(() => loadHistory()), loadSettings()])
      .catch(error => notice(error.message || 'Notification settings are unavailable.'));
  }, 0);
});
