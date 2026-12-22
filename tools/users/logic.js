(function (root) {
  const M = root.MDT = root.MDT || {};
  M.userColumns = [
    { key: 'name', title: 'Name', alias: ['Full name', 'Contact'] },
    { key: 'email', title: 'Email', alias: ['Email address', 'E-mail'], required: true },
    { key: 'phone', title: 'Phone', alias: ['Phone number', 'Mobile', 'Cell'] },
    { key: 'permission', title: 'Permission', alias: ['Role', 'Access'], hint: 'Admin, Owner, Can Edit, Can View or Alert Only' },
    { key: 'sites', title: 'Sites', alias: ['Locations', 'Location', 'Site'], hint: 'every location this person can open, separated by semicolons' },
    { key: 'email_alerts', title: 'Email alerts', hint: 'on or off' },
    { key: 'text_alerts', title: 'Text alerts', alias: ['SMS alerts', 'SMS'], hint: 'on or off' },
    { key: 'push_alerts', title: 'Push alerts', alias: ['Push'], hint: 'on or off' },
    { key: 'status', title: 'Status', hint: 'active or pending invite' }];

  const EMAIL = /[a-z0-9._%+'-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}/gi;
  M.validEmail = e => new RegExp('^' + EMAIL.source + '$', 'i').test(e) && !/\.\.|^\.|\.@/.test(e);
  /* US 10-digit numbers get +1. Empty stays empty. null means not valid. */
  M.normPhone = p => {
    const s = M.clean(p); if (!s) return '';
    if (/[a-z]/i.test(s)) return null;
    const d = s.replace(/\D/g, '');
    if (s.startsWith('+')) return d.length >= 8 && d.length <= 15 ? '+' + d : null;
    if (d.length === 10) return '+1' + d;
    if (d.length === 11 && d[0] === '1') return '+' + d;
    return null;
  };
  M.normPermission = p => M.config.permissions.find(x => M.normTitle(x) === M.normTitle(p)) ||
    ({ edit: 'Can Edit', editor: 'Can Edit', view: 'Can View', viewer: 'Can View', readonly: 'Can View', alerts: 'Alert Only', alertsonly: 'Alert Only' })[M.normTitle(p)] || null;
  M.isOn = v => /^(on|yes|y|true|1|x|enabled|active)$/i.test(M.clean(v));

  /* Reads a CSV or loose lines such as: Pat Sample <pat@example.com>, 555-010-0000 */
  M.readUsers = text => {
    const t = M.readTable(text, M.userColumns);
    if (t.hasHeader) return t.rows;
    return String(text).split(/\r?\n/).filter(l => l.trim()).map(line => {
      const email = (line.match(EMAIL) || [''])[0];
      const rest = line.replace(email, ' ').split(/[,;\t<>()"]+/).map(M.clean).filter(Boolean);
      const phone = rest.find(x => /\d/.test(x) && M.normPhone(x)) || '';
      const perm = rest.find(x => M.normPermission(x)) || '';
      const others = rest.filter(x => x !== phone && x !== perm);
      return { name: others[0] || '', email, phone, permission: perm, sites: others.slice(1).join('; '), email_alerts: '', text_alerts: '', push_alerts: '', status: '' };
    });
  };
  M.checkUsers = (rows, defaults = {}) => {
    const seen = new Map(), good = [], problems = [];
    rows.forEach((r, i) => {
      const email = M.clean(r.email).toLowerCase(), who = r.email || r.name || 'row ' + (i + 1), phone = M.normPhone(r.phone);
      if (!email) return problems.push([who, 'No email address', 'left out']);
      if (!M.validEmail(email)) return problems.push([who, 'Email is not valid', 'left out']);
      const sites = M.unique([...M.splitList(r.sites), ...(r.sites ? [] : M.splitList(defaults.sites))]);
      if (seen.has(email)) {
        const first = seen.get(email); first.sites = M.unique([...M.splitList(first.sites), ...sites]).join('; ');
        return problems.push([who, 'Repeated email', 'merged, sites combined']);
      }
      if (phone === null) problems.push([who, 'Phone “' + r.phone + '” is not valid', 'kept without a phone']);
      let permission = M.normPermission(r.permission);
      if (r.permission && !permission) problems.push([who, 'Unknown permission “' + r.permission + '”', 'set to ' + (defaults.permission || 'Can View')]);
      permission = permission || defaults.permission || 'Can View';
      const u = { ...r, name: M.clean(r.name).replace(/\s+/g, ' '), email, phone: phone || '', permission, sites: sites.join('; ') };
      if (!phone && M.isOn(r.text_alerts)) problems.push([who, 'Text alerts are on, but there is no phone number', 'check']);
      seen.set(email, u); good.push(u);
    });
    return { good, problems };
  };

  M.extractEmails = (text, opt = {}) => {
    const domains = v => M.clean(v).toLowerCase().split(/[\s,;]+/).map(d => d.replace(/^@/, '')).filter(Boolean);
    const inside = (e, list) => { const d = e.split('@')[1]; return list.some(x => d === x || d.endsWith('.' + x)); };
    const internal = domains(opt.internal), auto = domains(opt.automated), kept = [], left = [];
    for (const e of M.unique((String(text || '').match(EMAIL) || []).map(x => x.toLowerCase().replace(/^['.]+/, '')))) {
      if (!M.validEmail(e)) continue;
      if (opt.dropAutomated && (inside(e, auto) || /^(no-?reply|do-?not-?reply|notifications?|mailer-daemon|postmaster)\b/.test(e))) left.push([e, 'automated']);
      else if (opt.dropInternal && inside(e, internal)) left.push([e, 'internal']);
      else kept.push(e);
    }
    return { kept, left };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
