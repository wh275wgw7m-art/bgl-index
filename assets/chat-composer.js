export function attachChatComposer(input, log, userId) {
  let reply = null;
  let people = [];
  let suggestions = [];
  let active = 0;
  let sending = false;
  const selected = new Map();
  const context = document.createElement('div');
  context.className = 'chat-reply-draft';
  context.hidden = true;
  const preview = document.createElement('span');
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  context.append(preview, cancel);
  input.form.before(context);
  const picker = document.createElement('div');
  picker.className = 'chat-mention-picker';
  picker.id = 'chat-mention-picker';
  picker.setAttribute('role', 'listbox');
  picker.setAttribute('aria-label', 'Mention a player');
  picker.hidden = true;
  input.form.append(picker);
  input.setAttribute('aria-controls', picker.id);
  input.setAttribute('aria-autocomplete', 'list');

  function resize() {
    input.style.height = 'auto';
    input.style.height = Math.min(124, input.scrollHeight + 2) + 'px';
  }
  function updateReply(message) {
    reply = message;
    context.hidden = !message;
    preview.textContent = message ? 'Replying to ' + message.growid + ' · ' + message.body.replace(/\s+/g, ' ').slice(0, 85) : '';
  }
  cancel.onclick = () => { updateReply(null); input.focus(); };

  function mentionAtCursor() {
    return input.value.slice(0, input.selectionStart).match(/(?:^|\s)@([^@\n]{0,80})$/u);
  }
  function closePicker() {
    picker.hidden = true;
    input.removeAttribute('aria-activedescendant');
  }
  function choose(person) {
    const match = mentionAtCursor();
    if (!match) return;
    const end = input.selectionStart;
    const start = end - match[1].length - 1;
    const value = '@' + person.growid + ' ';
    if (input.value.length - (end - start) + value.length > input.maxLength) return;
    input.setRangeText(value, start, end, 'end');
    selected.set(person.growid, person.user_id);
    closePicker();
    resize();
    input.focus();
  }
  function renderPicker() {
    const match = mentionAtCursor();
    suggestions = match ? people.filter(person => person.growid.toLowerCase().startsWith(match[1].toLowerCase())).slice(0, 6) : [];
    if (!suggestions.length) return closePicker();
    active = Math.min(active, suggestions.length - 1);
    picker.replaceChildren(...suggestions.map((person, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.id = 'chat-mention-option-' + index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(index === active));
      option.textContent = '@' + person.growid;
      option.onpointerdown = event => event.preventDefault();
      option.onclick = () => choose(person);
      return option;
    }));
    picker.hidden = false;
    input.setAttribute('aria-activedescendant', picker.children[active].id);
  }
  input.addEventListener('input', () => { resize(); active = 0; renderPicker(); });
  document.addEventListener('click', event => { if (!input.form.contains(event.target)) closePicker(); });
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (!picker.hidden) {
      if (event.key === 'Escape') { closePicker(); return; }
      if (['ArrowUp','ArrowDown'].includes(event.key)) {
        event.preventDefault();
        active = (active + (event.key === 'ArrowUp' ? suggestions.length - 1 : 1)) % suggestions.length;
        renderPicker();
        return;
      }
      if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
        event.preventDefault();
        choose(suggestions[active]);
        return;
      }
    }
    if (event.key === 'Enter' && !event.shiftKey && matchMedia('(hover:hover) and (pointer:fine)').matches) {
      event.preventDefault();
      if (!sending) input.form.requestSubmit();
    }
  });

  return {
    setSending(value) { sending = value; },
    replyTo(message) { if (!input.disabled) { updateReply(message); input.focus(); } },
    updatePeople(messages) {
      const names = new Map();
      for (const person of [...messages].reverse()) {
        if (person.user_id !== userId() && !names.has(person.user_id)) names.set(person.user_id, person);
      }
      people = [...names.values()];
    },
    get payload() {
      const body = input.value.trim();
      const mentions = [...selected].filter(([name]) => body.includes('@' + name)).map(([, id]) => id);
      return { p_body: body, p_reply: reply?.id ?? null, p_mentions: [...new Set(mentions)] };
    },
    reset() { updateReply(null); selected.clear(); input.value = ''; resize(); closePicker(); },
    renderBody(message) {
      const body = document.createElement('p');
      const names = [...(message.mentions || [])].sort((a,b) => b.length-a.length);
      let offset = 0;
      while (offset < message.body.length) {
        const next = message.body.indexOf('@', offset);
        if (next === -1) { body.append(message.body.slice(offset)); break; }
        const name = names.find(value => message.body.startsWith('@' + value, next));
        body.append(message.body.slice(offset, name ? next : next + 1));
        if (name) {
          const mark = document.createElement('mark');
          mark.textContent = '@' + name;
          body.append(mark);
        }
        offset = next + 1 + (name?.length || 0);
      }
      return body;
    },
    jumpTo(id) {
      const original = document.getElementById('chat-message-' + id);
      if (!original) return false;
      log.scrollTop += original.getBoundingClientRect().top - log.getBoundingClientRect().top;
      original.classList.add('chat-target');
      setTimeout(() => original.classList.remove('chat-target'), 2200);
      return true;
    }
  };
}
