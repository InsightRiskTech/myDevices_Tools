/* Sign-in screen, navigation and tab memory. */
(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  const app = document.getElementById('mdt-app');
  let panels = {}, main, nav, sub, current;

  const groupOf = id => C.groups.find(g => g.tools.includes(id));
  const have = id => !!M.tools[id];

  function signIn(message) {
    panels = {}; current = null;
    const token = M.input({ type: 'password', name: 'monday-token', spellcheck: 'false', autocapitalize: 'off' });
    const keep = M.check('Remember on this device', false);
    const err = h('p', { class: 'error', role: 'alert' }, message || '');
    const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Sign in');
    const form = h('form', { onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true; btn.textContent = 'Checking…';
      try { await M.auth.signIn(token.value, keep.input.checked); token.value = ''; open(); }
      catch (x) { err.textContent = x instanceof M.GateError ? x.message : 'Sign-in failed. Reload the page and try again.'; }
      finally { btn.disabled = false; btn.textContent = 'Sign in'; }
    } },
    M.field('monday.com API token', token, 'In monday.com: your profile picture, Developers, API token.'), keep, btn, err,
    h('p', { class: 'muted' }, 'Your token is sent only to monday.com and stays in this browser.'));
    M.fill(app, h('main', { class: 'gate' }, h('h1', {}, C.toolName), form));
    return form;
  }

  function open() {
    nav = h('nav', { class: 'nav', 'aria-label': 'Sections' });
    sub = h('div', { class: 'subnav' });
    main = h('main', { id: 'mdt-main', tabindex: '-1' });
    const menu = h('details', { class: 'menu' }, h('summary', {}, 'Account'), h('div', {},
      M.button('Sign out', () => leave(false)),
      M.button('Clear my data', () => { if (confirm('Remove saved preferences, the setup sheet and designer rules from this browser?')) { M.store.clear(); M.setup = null; panels = {}; M.fill(main); route(); M.say('Cleared'); } }),
      M.button('Sign out and clear my data', () => leave(true))));
    M.fill(app, h('div', { class: 'shell' }, h('header', { class: 'top' }, h('strong', {}, C.toolName), menu), nav, h('div', { class: 'content' }, sub, main)));
    route();
  }
  function leave(clear) { M.auth.signOut(); if (clear) M.store.clear(); M.setup = null; signIn(); history.replaceState(null, '', location.pathname + location.search); }

  function route() {
    if (!M.board) return;
    const want = location.hash.replace(/^#\/?/, '').split('/')[0];
    const id = have(want) ? want : have(M.store.get('tab')) ? M.store.get('tab') : C.firstTool;
    show(id);
  }
  function show(id) {
    const g = groupOf(id), t = M.tools[id];
    if (!panels[id]) {
      const p = panels[id] = h('div', { class: 'tool' }, h('h2', {}, t.name, t.draft ? M.pill(t.draft, 'warn') : null), h('p', { class: 'lead' }, t.lead));
      try { t.render(p); } catch (e) { p.append(M.note('bad', 'This tool could not start: ' + e.message)); }
      main.append(p);
    }
    Object.entries(panels).forEach(([k, p]) => { p.hidden = k !== id; });
    M.fill(nav, C.groups.map(gr => {
      const list = gr.tools.filter(have); if (!list.length) return null;
      const last = list.includes(M.store.get('last:' + gr.id)) ? M.store.get('last:' + gr.id) : list[0];
      return h('div', { class: 'group' + (gr === g ? ' on' : '') },
        h('a', { class: 'grouplink', href: '#/' + last, 'aria-current': gr === g ? 'true' : null }, gr.name),
        h('div', { class: 'tools' }, list.map(x => h('a', { href: '#/' + x, 'aria-current': x === id ? 'page' : null }, M.tools[x].name))));
    }));
    const sibs = g.tools.filter(have);
    M.fill(sub, sibs.length > 1 ? sibs.map(x => h('a', { href: '#/' + x, 'aria-current': x === id ? 'page' : null }, M.tools[x].short || M.tools[x].name)) : null);
    M.store.set('tab', id); M.store.set('last:' + g.id, id);
    if (current && current !== id) scrollTo(0, 0);
    current = id; document.title = t.name + ' · ' + C.toolName;
    if (t.shown) t.shown();
  }
  /* Open another tab and pass it data, so nothing is typed twice. */
  M.sendTo = (id, payload) => { history.pushState(null, '', '#/' + id); show(id); if (M.tools[id].receive) M.tools[id].receive(payload); };

  addEventListener('hashchange', route);
  addEventListener('popstate', route);

  (async () => {
    const saved = M.auth.saved();
    signIn();
    if (!saved) return;
    M.fill(app, h('main', { class: 'gate' }, h('h1', {}, C.toolName), h('p', { role: 'status' }, 'Signing in…')));
    let kept = false; try { kept = !!localStorage.getItem('mdt:token'); } catch (e) { /* unavailable */ }
    try { await M.auth.signIn(saved, kept); open(); }
    catch (x) { signIn(x instanceof M.GateError ? x.message : 'Sign-in failed. Try again.'); }
  })();
})();
