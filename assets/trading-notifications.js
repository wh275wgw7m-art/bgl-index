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
  const requestSummary = element('summary', 'Messages');
  const status = element('p');
  status.setAttribute('role', 'status');
  const linkedOffer = element('div', '', 'bn-linked-offer');
  linkedOffer.hidden = true;
  const watches = element('div');
  const requestList = element('div', '', 'bn-message-content');
  requestList.append(element('p','Open Messages to load conversations.'));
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
  requests.append(requestSummary, element('p', 'Private conversations about in-game trades.'), requestList);
  const grip=element('div','','bn-pm-resize');grip.title='Drag to resize messages';grip.setAttribute('aria-label','Resize messages');requests.append(grip);
  let resizing=null;
  grip.addEventListener('pointerdown',e=>{if(e.button!==0||matchMedia('(max-width:700px)').matches)return;e.preventDefault();e.stopPropagation();const b=requests.getBoundingClientRect();resizing={x:e.clientX,y:e.clientY,w:b.width,h:b.height,left:b.left,top:b.top};requests.style.setProperty('left',b.left+'px','important');requests.style.setProperty('top',b.top+'px','important');requests.style.setProperty('right','auto','important');requests.style.setProperty('bottom','auto','important');grip.setPointerCapture(e.pointerId)});
  grip.addEventListener('pointermove',e=>{if(!resizing)return;const b=resizing;const maxW=innerWidth-b.left,maxH=innerHeight-b.top;requests.style.setProperty('width',Math.min(maxW,Math.max(Math.min(520,maxW),b.w+e.clientX-b.x))+'px','important');requests.style.setProperty('height',Math.min(maxH,Math.max(Math.min(340,maxH),b.h+e.clientY-b.y))+'px','important')});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(event,()=>{resizing=null});
  window.addEventListener('resize',()=>{if(matchMedia('(max-width:700px)').matches){requests.style.removeProperty('width');requests.style.removeProperty('height')}else if(requests.open){const b=requests.getBoundingClientRect();if(b.width>innerWidth-16)requests.style.setProperty('width',Math.max(0,innerWidth-16)+'px','important');if(b.height>innerHeight-16)requests.style.setProperty('height',Math.max(0,innerHeight-16)+'px','important')}});
  tools.append(status, linkedOffer);
  anchor.before(tools);
  // Keep watch settings and the private-message launcher inside the Channels sidebar.
  const sidebar = document.getElementById('chat-side');
  const channels = document.getElementById('chat-channels');
  if (sidebar && channels) {
    channels.insertAdjacentElement('afterend', watch);
    watch.insertAdjacentElement('afterend', requests);
  } else tools.prepend(watch, requests);
  // Independent floating window: drag its title bar, minimize without losing the thread.
  const minimize = element('button', '−', 'bn-message-minimize');
  minimize.type = 'button';
  minimize.title = 'Minimize messages';
  minimize.setAttribute('aria-label', 'Minimize messages');
  minimize.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    requests.open = false;
  };
  requestSummary.append(minimize);
  const restoreMinimize = new MutationObserver(() => {
    if (!requestSummary.contains(minimize)) requestSummary.append(minimize);
  });
  restoreMinimize.observe(requestSummary, { childList: true });
  // Dragging sets important inline coordinates on the <details> element.
  // Remove them on minimize so the sidebar launcher returns to its normal place.
  requests.addEventListener('toggle', () => {
    if (requests.open) return;
    for (const property of ['left','top','right','bottom','width','height']) requests.style.removeProperty(property);
    requests.classList.remove('bn-message-dragging');
    drag = null;
    suppressClick = false;
  });
  // Native <summary> toggling conflicts with pointer capture. Track drag on window,
  // and suppress the summary's click only after an actual drag.
  let drag = null;
  let suppressClick = false;
  requestSummary.addEventListener('pointerdown', event => {
    if (!requests.open || event.button !== 0 || event.target.closest('button,a,input')) return;
    if (window.matchMedia('(max-width:700px)').matches) return;
    const rect = requests.getBoundingClientRect();
    drag = { pointerId:event.pointerId, x:event.clientX, y:event.clientY, left:rect.left, top:rect.top, width:rect.width, height:rect.height, moved:false };
  });
  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId || !requests.open) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<5) return;
    drag.moved=true;
    requests.classList.add('bn-message-dragging');
    const left=Math.max(0,Math.min(Math.max(0,innerWidth-drag.width),drag.left+dx));
    const top=Math.max(0,Math.min(Math.max(0,innerHeight-drag.height),drag.top+dy));
    requests.style.setProperty('left',left+'px','important');
    requests.style.setProperty('top',top+'px','important');
    requests.style.setProperty('right','auto','important');
    requests.style.setProperty('bottom','auto','important');
  });
  const finishDrag = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.moved) suppressClick=true;
    drag=null;
    requests.classList.remove('bn-message-dragging');
  };
  window.addEventListener('pointerup',finishDrag,true);
  window.addEventListener('pointercancel',finishDrag,true);
  requestSummary.addEventListener('click',event=>{
    if(!suppressClick)return;
    suppressClick=false;
    event.preventDefault();
    event.stopPropagation();
  },true);
  window.addEventListener('resize', () => {
    if (!requests.open || matchMedia('(max-width:700px)').matches) return;
    const rect=requests.getBoundingClientRect();
    if (rect.right>innerWidth || rect.bottom>innerHeight) {
      requests.style.setProperty('left',Math.max(0,Math.min(rect.left,innerWidth-rect.width))+'px','important');
      requests.style.setProperty('top',Math.max(0,Math.min(rect.top,innerHeight-rect.height))+'px','important');
    }
  });
  // A floating conversation window never changes the trading columns' dimensions.
  requests.addEventListener('keydown', event => {
    if (event.key === 'Escape' && requests.open) { requests.open = false; requestSummary.focus(); }
  });


  let user;
  let activeThread = params.has('request') ? params.get('request') : null;
  const drafts = new Map();
  let refreshTimer, subscription;
  function scheduleRefresh() { clearTimeout(refreshTimer); refreshTimer=setTimeout(()=>run(refreshRequests(),'messages'),350); }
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
    if (!current) { requestList.replaceChildren(element('p','Sign in to view your conversations.')); return; }
    if (requests.open && !requestList.querySelector('.bn-messages-shell')) requestList.replaceChildren(element('p','Loading conversations…'));
    const highlighted = activeThread || params.get('request');
    const [result, direct] = await Promise.all([
      db.from('trade_requests').select('*').order('created_at', { ascending: false }).limit(100),
      /^[0-9a-f-]{36}$/i.test(highlighted || '')
        ? db.from('trade_requests').select('*').eq('id', highlighted).maybeSingle() : { data: null }
    ]);
    if (run !== epoch || current !== user?.id) return;
    const rows = dataOrThrow(result);
    const pendingCount=rows.filter(row => row.state === 'pending' && row.owner_id === current).length;
    const titleText=document.createTextNode('Messages'+(pendingCount?' · '+pendingCount+' incoming':''));
    requestSummary.replaceChildren(titleText,minimize);
    if (!requests.open) return;
    if (direct.data && !rows.some(row => row.id === direct.data.id)) rows.unshift(direct.data);
    if (!rows.some(row=>row.id===activeThread) && rows.length) activeThread = rows[0].id;
    const contactResult = rows.length
      ? await db.rpc('trade_request_contacts', { p_ids: rows.map(row => row.id) }) : { data: [] };
    if (run !== epoch || current !== user?.id) return;
    const contacts = new Map((Array.isArray(contactResult.data) ? contactResult.data : []).map(entry => [entry.user_id, entry.contact]));
    const shell = element('div', '', 'bn-messages-shell');
    const inbox = element('div', '', 'bn-messages-inbox');
    const conversation = element('div', '', 'bn-messages-conversation');
    const divider = element('div', '', 'bn-messages-divider');
    divider.setAttribute('role', 'separator');
    divider.setAttribute('aria-orientation', 'vertical');
    divider.setAttribute('aria-label', 'Drag to resize inbox and conversation');
    divider.tabIndex = 0;
    const setSplit = value => {
      const percent = Math.max(18, Math.min(60, value));
      shell.style.setProperty('--bn-inbox-width', percent + '%');
      try { localStorage.setItem('bn-trade-inbox-width', String(percent)); } catch {}
    };
    try { const saved = Number(localStorage.getItem('bn-trade-inbox-width')); if (saved >= 18 && saved <= 60) setSplit(saved); } catch {}
    divider.addEventListener('pointerdown', event => {
      if (window.matchMedia('(max-width:700px)').matches) return;
      event.preventDefault();
      divider.setPointerCapture(event.pointerId);
      divider.classList.add('dragging');
    });
    divider.addEventListener('pointermove', event => {
      if (!divider.hasPointerCapture(event.pointerId)) return;
      const bounds = shell.getBoundingClientRect();
      setSplit(((event.clientX - bounds.left) / bounds.width) * 100);
    });
    const finishDrag = () => divider.classList.remove('dragging');
    divider.addEventListener('pointerup', finishDrag);
    divider.addEventListener('pointercancel', finishDrag);
    divider.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const currentWidth = parseFloat(shell.style.getPropertyValue('--bn-inbox-width')) || 30;
      setSplit(currentWidth + (event.key === 'ArrowRight' ? 5 : -5));
    });
    shell.append(inbox, divider, conversation);
    const entries = rows.map(row => {
      const entry = element('div', '', 'bn-message-entry');
      const incoming = row.owner_id === current;
      const contact = contacts.get(incoming ? row.requester_id : row.owner_id);
      const info = element('div', '', 'bn-message-preview');
      let actionsMenu = null;
      let heading = null;
      entry.id = 'request-' + row.id;
      if (activeThread === row.id) entry.classList.add('selected');
      if (row.id === highlighted) entry.classList.add('bn-trade-highlighted');
      const offer = element('a', row.item_name);
      offer.href = '/trading/?offer=' + encodeURIComponent(row.listing_id);
      info.append(element('strong', contact || (incoming ? 'Interested player' : 'Offer owner')), offer, element('small', (incoming ? 'Incoming' : 'Sent') + ' · ' + row.state));
      if (row.asking_price != null) info.append(element('div', row.asking_price + ' BGL each at time of request'));
      entry.append(info);
      entry.append(button(activeThread === row.id ? 'Close' : 'Open', async () => {
        activeThread = activeThread === row.id ? null : row.id;
        await loadRequests();
      }));
      if (activeThread === row.id) {
        const thread = element('div', '', 'bn-trade-thread bn-message-active');
        heading = element('div', '', 'bn-thread-header');
        const headInfo = element('div');
        headInfo.append(element('strong', contact || (incoming ? 'Interested player' : 'Offer owner')), element('small', row.item_name + ' · ' + (row.asking_price == null ? 'Price unspecified' : row.asking_price + ' BGL') + ' · ' + row.state));
        heading.append(headInfo);
        actionsMenu = element('details', '', 'bn-thread-actions');
        actionsMenu.append(element('summary', 'Actions'));
        thread.append(heading);
        const history = element('div', 'Loading messages…', 'bn-trade-thread-log');
        thread.append(history);
        loadThread(row, history, current).catch(error => {
          history.textContent = unavailable(error) ? 'Private messages are awaiting site setup.' : error.message;
        });
        if (['pending', 'accepted'].includes(row.state)) {
          const reply = element('form');
          const input = element('textarea');
          input.rows = 2;
          input.maxLength = 500;
          input.required = true;
          input.setAttribute('aria-label', 'Private trade message');
          input.placeholder = 'Write a private message…';
          input.value = drafts.get(row.id) || '';
          input.oninput = () => drafts.set(row.id, input.value);
          const send = element('button', 'Send message');
          reply.className = 'bn-thread-composer';
          send.textContent = 'Send ➤';
          input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); reply.requestSubmit(); } });
          reply.append(input, send);
          reply.onsubmit = async event => {
            event.preventDefault();
            if (!input.value.trim() || send.disabled || current !== user?.id) return;
            send.disabled = true;
            try {
              dataOrThrow(await db.rpc('reply_to_trade', { p_request: row.id, p_body: input.value }));
              drafts.delete(row.id);
              input.value = '';
              await loadThread(row, history, current);
              notifyChanged();
            } catch (error) { status.textContent = error.message; }
            finally { send.disabled = false; }
          };
          thread.append(reply);
        }
        conversation.append(thread);
      }
      if (row.state === 'pending') {
        const actions = element('div', '', 'bn-trade-actions');
        for (const [state, label] of (incoming ? [['accepted', 'Accept'], ['declined', 'Decline']] : [['withdrawn', 'Withdraw']])) {
          actions.append(button(label, async () => {
            dataOrThrow(await db.rpc('respond_to_trade_request', { p_id: row.id, p_state: state }));
            status.textContent = 'Trade request ' + state + '.';
            await loadRequests();
          }));
        }
        if (actionsMenu && heading) { actionsMenu.append(actions); heading.append(actionsMenu); }
      }
      return entry;
    });
    inbox.replaceChildren(...entries);
    if (!rows.length) inbox.append(element('p', 'No conversations yet. Start a conversation from an offer using Message buyer/seller.'));
    if (!activeThread || !rows.some(row => row.id === activeThread)) conversation.append(element('p', 'Choose a conversation to read and reply.'));
    requestList.replaceChildren(shell);
  }

  function unavailable(error) {
    return ['PGRST202','PGRST205','42P01','42883'].includes(error.code);
  }

  async function loadThread(row, history, current) {
    const messages = [];
    for(let offset=0;;offset+=200){
      const result=await db.from('trade_request_messages').select('id,sender_id,body,created_at').eq('request_id',row.id).order('id',{ascending:true}).range(offset,offset+199);
      if(current!==user?.id)return;
      const page=dataOrThrow(result);messages.push(...page);
      if(page.length<200)break;
    }
    if(current!==user?.id)return;
    history.replaceChildren(...messages.map(message => {
      const line = element('div', '', message.sender_id === current ? 'bn-message-bubble self' : 'bn-message-bubble');
      line.append(element('strong', message.sender_id === current ? 'You' : 'Other player'),
        element('small', ' · ' + new Date(message.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})),
        element('div', message.body));
      return line;
    }));
    if (!messages.length) history.textContent = 'No messages yet.';
    history.scrollTop = history.scrollHeight;
  }

  function composeTrade(row) {
    const dialog = element('dialog', '', 'bn-trade-compose');
    const form = element('form');
    const input = element('textarea');
    input.maxLength = 500;
    input.required = true;
    input.rows = 3;
    const label = element('label', 'Private message');
    label.append(input);
    const send = element('button', 'Send message');
    const cancel = element('button', 'Cancel', 'secondary');
    cancel.type = 'button';
    cancel.onclick = () => dialog.close();
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    form.append(label, send, cancel);
    dialog.append(element('h2', row.offer_type === 'sell' ? 'Message seller' : 'Message buyer'),
      element('p', row.item_name + ' · ' + row.price_bgl + ' BGL each'), form, feedback);
    tools.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    const account = user?.id;
    form.onsubmit = async event => {
      event.preventDefault();
      if (!input.value.trim()) return;
      if (!account || user?.id !== account) { dialog.close(); return; }
      send.disabled = true;
      try {
        const opened = dataOrThrow(await db.rpc('open_trade_conversation', { p_listing: String(row.id), p_body: input.value }));
        activeThread = typeof opened === 'string' ? opened : (opened?.id || opened?.request_id || null);
        dialog.close();
        requests.open = true;
        await loadRequests().catch(error => { run(Promise.reject(error),'messages'); });
        document.getElementById('request-' + activeThread)?.scrollIntoView({block:'nearest'});
        notifyChanged();
      } catch (error) {
        feedback.textContent = unavailable(error) ? 'Private messages are awaiting site setup.' : error.message;
      } finally { send.disabled = false; }
    };
    dialog.showModal();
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
    if (!document.hidden && user && !requestList.contains(document.activeElement)) await loadRequests();
  }
  function run(task, context='') {
    task.catch(error => {
      const message=error?.message || 'Could not load conversations.';
      status.textContent=message;
      if(context==='messages' && requests.open){
        const box=element('div','','bn-message-load-error');
        box.append(element('strong','Unable to load conversations'),element('p',message));
        const retry=element('button','Retry','secondary');retry.type='button';retry.onclick=()=>run(loadRequests(),'messages');box.append(retry);
        requestList.replaceChildren(box);
      }
      console.warn('BUYNEPTUNE trading notifications:',error);
    });
  }

  setInterval(() => run(refreshRequests(),'messages'), 45000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleRefresh()});
  requests.addEventListener('toggle', () => { if (requests.open) run(loadRequests(),'messages'); });
  watch.ontoggle = () => { if (watch.open) run(loadWatches()); };

  return {
    async showSession(account) {
      epoch++;
      if (user?.id !== account?.id) {
        drafts.clear();
        requestList.replaceChildren(element('p','Loading conversations…'));
        if(subscription){db.removeChannel(subscription);subscription=null;}
        activeThread = params.get('request');
        tools.querySelector('dialog[open]')?.close();
      }
      user = account;
      if(user && !subscription && typeof db.channel==='function'){
        subscription=db.channel('trade-private-refresh-'+user.id)
          .on('postgres_changes',{event:'*',schema:'public',table:'trade_requests',filter:'owner_id=eq.'+user.id},scheduleRefresh)
          .on('postgres_changes',{event:'*',schema:'public',table:'trade_requests',filter:'requester_id=eq.'+user.id},scheduleRefresh)
          .subscribe();
      }
      form.hidden = !user;
      if (!account || !requestList.querySelector('.bn-messages-shell')) requestList.replaceChildren(element('p', account ? 'Loading conversations…' : 'Sign in to view your conversations.'));
      watches.replaceChildren();
      status.textContent = '';
      if (!user) {
        requestSummary.textContent = 'Messages';
        requestList.append(element('p', 'Sign in to view your trade requests.'));
        watches.append(element('p', 'Sign in to watch trading offers.'));
      }
      if (location.hash === '#watch-offers') watch.open = true;
      if (params.has('request')) requests.open = true;
      if (user) {
        run(loadRequests(),'messages');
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
      return button(row.offer_type === 'sell' ? 'Message seller' : 'Message buyer', async () => {
        if (!user) throw Error('Sign in to message this player.');
        const result = await db.from('trade_requests').select('id')
          .eq('listing_id', String(row.id)).eq('requester_id', user.id).maybeSingle();
        const existing = dataOrThrow(result);
        if (!existing) { composeTrade(row); return; }
        activeThread = existing.id;
        requests.open = true;
        await loadRequests().catch(error => run(Promise.reject(error),'messages'));
        document.getElementById('request-' + existing.id)?.scrollIntoView({block:'nearest'});
      });
    }
  };
}
