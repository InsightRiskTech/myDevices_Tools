(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  const heads = () => M.userColumns.map(c => c.title), cells = u => M.userColumns.map(c => u[c.key] || '');
  const sample = [['SAMPLE Pat Example', 'pat@example.com', '+15550100000', 'Can View', 'Sample Tower', 'on', 'off', 'on', 'active']];
  const ask = 'list the users who have access to [site, or all sites].';
  let bulk;

  function bulkAdd() {
    const text = M.area({ rows: 7, placeholder: 'SAMPLE Pat Example, pat@example.com, 555-010-0000, Can View' });
    const perm = M.select(C.permissions, 'Can View'), sites = M.input({ placeholder: 'Sample Tower; Sample Annex' }), out = h('div');
    const update = () => {
      const { good, problems } = M.checkUsers(M.readUsers(text.value), { permission: perm.value, sites: sites.value });
      if (!text.value.trim()) return M.fill(out);
      const rows = good.map(cells);
      M.fill(out, M.card('Check', problems.length ? M.table(['Who', 'Problem', 'What happened'], problems) : M.note('ok', 'No problems found.'),
        good.some(u => /admin|owner/i.test(u.permission)) ? M.note('warn', 'Some people will be Admin or Owner. Check that each one really needs it.') : null,
        M.table(heads().slice(0, 5), rows.map(r => r.slice(0, 5))), M.output('Users CSV', M.toCSV(heads(), rows), { csv: { name: 'users.csv', headers: heads(), rows } })),
      M.card('Invite steps', M.steps(['In myDevices, search for each person first. They may already have an account.', 'Invite new people by email, with the permission shown here.', 'Give each person access to their sites only.', 'Turn on email, text and push alerts as planned.', 'Ask each person to accept the invite. Pending invites do not receive alerts reliably, so check back.'])));
    };
    text.addEventListener('input', update); sites.addEventListener('input', update); perm.addEventListener('change', update);
    bulk = { text, update };
    return h('div', {}, M.card('Paste people', M.field('Names, emails, phones', text, 'One person per line, or a CSV with a header row.'),
      h('div', { class: 'row' }, M.button('Template', () => M.download('users-template.csv', M.toCSV(heads(), sample)))), h('p'),
      h('div', { class: 'grid' }, M.field('Permission if missing', perm), M.field('Sites if missing', sites, 'Separate with semicolons.')), h('p', { class: 'muted' }, 'People you paste are never saved.')), out);
  }

  function configure() {
    let users = []; const out = h('div'), keep = [['', 'Leave as is'], ['on', 'Turn on'], ['off', 'Turn off']];
    const f = { permission: M.select([['', 'Leave as is'], ...C.permissions.map(p => [p, p])], ''), sites: M.input({ placeholder: 'Sample Tower; Sample Annex' }), how: M.select([['add', 'Add these sites'], ['replace', 'Replace all their sites'], ['remove', 'Remove these sites']], 'add'), email_alerts: M.select(keep, ''), text_alerts: M.select(keep, ''), push_alerts: M.select(keep, '') };
    const update = () => {
      const changes = [];
      for (const u of users) {
        const put = (what, from, to) => { if (M.clean(from).toLowerCase() !== M.clean(to).toLowerCase()) changes.push([u.name, u.email, what, from || '(empty)', to || '(empty)']); };
        if (f.permission.value) put('Permission', u.permission, f.permission.value);
        const given = M.splitList(f.sites.value);
        if (given.length) { const has = M.splitList(u.sites), low = given.map(x => x.toLowerCase()); put('Sites', u.sites, (f.how.value === 'replace' ? given : f.how.value === 'add' ? [...has, ...given.filter(x => !has.some(y => y.toLowerCase() === x.toLowerCase()))] : has.filter(x => !low.includes(x.toLowerCase()))).join('; ')); }
        for (const [k, t] of [['email_alerts', 'Email alerts'], ['text_alerts', 'Text alerts'], ['push_alerts', 'Push alerts']]) if (f[k].value) put(t, u[k] ? (M.isOn(u[k]) ? 'on' : 'off') : '', f[k].value);
      }
      const H = ['Name', 'Email', 'Setting', 'Now', 'Change to'];
      M.fill(out, users.length ? M.card('Changes to make', f.text_alerts.value === 'on' && users.some(u => !u.phone) ? M.note('warn', 'Some people have no phone number, so text alerts cannot reach them.') : null, f.how.value === 'replace' && f.sites.value ? M.note('warn', 'Replacing removes access to every other site.') : null,
        M.table(H, changes, 'No changes yet. Choose a setting above.'), changes.length ? M.output('Change list CSV', M.toCSV(H, changes), { csv: { name: 'user-changes.csv', headers: H, rows: changes } }) : null) : null);
    };
    Object.values(f).forEach(e => e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', update));
    return h('div', {}, M.card('Who?', M.importer({ label: 'People to change', columns: M.userColumns, sample, file: 'users-template.csv', ask, onRows: r => { users = M.checkUsers(r).good; update(); } })),
      M.card('Apply to everyone in the list', h('div', { class: 'grid' }, M.field('Permission', f.permission), M.field('Sites', f.sites), M.field('How to apply sites', f.how), M.field('Email alerts', f.email_alerts), M.field('Text alerts', f.text_alerts), M.field('Push alerts', f.push_alerts))), out);
  }

  function directory() {
    let users = []; const out = h('div'), q = M.input({ type: 'search', placeholder: 'Name, email or site' }), perm = M.select([['', 'Any permission'], ...C.permissions.map(p => [p, p])], ''), show = M.select([['', 'Everyone'], ['none', 'No alerts turned on'], ['pending', 'Pending invites']], '');
    const site = M.input({ placeholder: 'Any site' });
    const none = u => !M.isOn(u.email_alerts) && !M.isOn(u.text_alerts) && !M.isOn(u.push_alerts), pending = u => /pend|invit/i.test(u.status);
    const update = () => {
      const t = q.value.toLowerCase(), list = users.filter(u => (!t || [u.name, u.email, u.sites].join(' ').toLowerCase().includes(t)) && (!perm.value || u.permission === perm.value) && (!site.value || u.sites.toLowerCase().includes(site.value.toLowerCase())) && (!show.value || (show.value === 'none' ? none(u) : pending(u))));
      M.fill(out, users.length ? M.card(null, h('p', {}, M.pill(M.plural(list.length, 'person', 'people')), M.pill(users.filter(none).length + ' with no alerts', 'warn'), M.pill(users.filter(pending).length + ' pending', 'warn')),
        M.table(['Name', 'Email', 'Phone', 'Permission', 'Sites', 'Notes'], list.map(u => [u.name, u.email, u.phone, u.permission, u.sites, [none(u) ? M.pill('No alerts', 'warn') : null, pending(u) ? M.pill('Pending invite', 'warn') : null]])),
        M.output('Emails shown', list.map(u => u.email).join('; '))) : null);
    };
    [q, site].forEach(e => e.addEventListener('input', update)); [perm, show].forEach(e => e.addEventListener('change', update));
    return h('div', {}, M.card('Load users', M.importer({ label: 'Users', columns: M.userColumns, sample, file: 'users-template.csv', ask, onRows: r => { users = M.checkUsers(r).good; update(); } }), h('p', { class: 'muted' }, 'This shows only what you import. Seeing every user live needs a later phase.')),
      M.card('Find', h('div', { class: 'grid' }, M.field('Search', q), M.field('Site', site), M.field('Permission', perm), M.field('Show', show))), out);
  }

  function emails() {
    const text = M.area({ rows: 8, placeholder: 'Paste an alert, a contact table or any list' }), dropI = M.check('Leave out internal addresses', true), dropA = M.check('Leave out automated addresses', true);
    const internal = M.input({ placeholder: 'yourcompany.com', save: 'internal-domain' }), auto = M.input({ value: 'monday.com', save: 'auto-domains' }), out = h('div');
    const update = () => {
      if (!text.value.trim()) return M.fill(out);
      const r = M.extractEmails(text.value, { dropInternal: dropI.input.checked, dropAutomated: dropA.input.checked, internal: internal.value, automated: auto.value });
      M.fill(out, M.card(M.plural(r.kept.length, 'email'), M.note('warn', 'Writing to people from different companies? Consider putting them in Bcc.'),
        M.output('For Outlook (semicolons)', r.kept.join('; ')), M.output('Comma list', r.kept.join(', ')), M.output('One per line', r.kept.join('\n')),
        r.left.length ? h('details', { class: 'fold' }, h('summary', {}, M.plural(r.left.length, 'address', 'addresses') + ' left out'), h('div', {}, M.table(['Email', 'Why'], r.left))) : null));
    };
    [text, internal, auto].forEach(e => e.addEventListener('input', update)); [dropI, dropA].forEach(e => e.input.addEventListener('change', update));
    return h('div', {}, M.card('Paste text', M.field('Any text with emails in it', text), dropI, M.field('Internal domains', internal, 'Saved in this browser only.'), dropA, M.field('Automated domains', auto, 'No-reply and notification addresses are also left out.')), out);
  }

  let views;
  M.tool({
    id: 'users', name: 'Users', lead: 'Check lists of people before adding or changing them, and pull emails out of any text.',
    receive(p) { if (p.people) { views.show(0); bulk.text.value = M.toCSV(heads(), p.people.map(cells)); bulk.update(); } },
    render(root) { views = M.views('Users tools', [['Bulk add', bulkAdd()], ['Bulk configure', configure()], ['Directory', directory()], ['Emails from an alert', emails()]]); root.append(views); }
  });
})();
