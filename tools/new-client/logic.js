(function (root) {
  const M = root.MDT = root.MDT || {};
  M.blankSetup = () => ({
    mode: 'new', company: '', siteName: '', state: '', locations: [{}], projectType: '', phase: '', start: '', end: '',
    floors: '', sqft: '', areas: '', conditions: [], devices: [{}], hazards: [], contacts: [{}], responsible: ''
  });
  /* People are never saved. */
  M.setupForStorage = s => { const { contacts, responsible, ...rest } = s; return rest; };
  const filled = (list, k) => list.filter(r => M.clean(r[k]));
  M.setupLocations = s => filled(s.locations, 'name');
  M.setupPath = (s, l) => {
    const all = M.setupLocations(s), out = [l.name], seen = new Set([l.name]);
    let p = l.parent;
    while (p && !seen.has(p)) { out.unshift(p); seen.add(p); p = (all.find(x => x.name === p) || {}).parent; }
    return out.join(' / ');
  };
  const onOff = v => v ? 'on' : 'off';
  M.contactRows = s => filled(s.contacts, 'email').map(c => ({ name: c.name || '', email: c.email, phone: c.phone || '', permission: c.permission || '', sites: c.sites || s.siteName || '', email_alerts: onOff(c.email_alerts), text_alerts: onOff(c.text_alerts), push_alerts: onOff(c.push_alerts), status: 'new' }));
  M.deviceRows = s => filled(s.devices, 'key').map(d => { const m = M.config.devices.find(x => x.key === d.key); return { key: d.key, model: m.model, count: Number(d.count) || 1, interval: d.interval || '', location: d.location || '' }; });

  M.setupGaps = s => {
    const g = [], locs = M.setupLocations(s);
    if (!s.company) g.push('Company name');
    if (!locs.length) g.push('At least one location');
    locs.forEach(l => {
      if (!l.address && !l.parent) g.push('Address for ' + l.name);
      if (!l.tz) g.push('Time zone for ' + l.name);
      if (l.parent && !locs.some(x => x.name === l.parent)) g.push('“' + l.name + '” is inside “' + l.parent + '”, which is not in the list');
      if (l.parent === l.name) g.push('“' + l.name + '” is inside itself');
    });
    if (new Set(locs.map(l => M.setupPath(s, l).toLowerCase())).size < locs.length) g.push('Two locations have the same name and parent');
    if (s.start && s.end && s.end < s.start) g.push('The end date is before the start date');
    if (!M.deviceRows(s).length) g.push('Planned devices');
    else if (!M.deviceRows(s).some(d => d.key === 'gateway')) g.push('A gateway: none is planned');
    if (!M.contactRows(s).length) g.push('At least one contact with an email');
    if (!s.hazards.length) g.push('Which alerts are needed');
    if (!M.clean(s.responsible)) g.push('Who on the team is responsible');
    return g;
  };

  M.setupSheet = s => {
    const L = ['SETUP SHEET', '', 'Company: ' + (s.company || '-') + (s.mode === 'existing' ? ' (existing)' : ' (new)'), 'Site: ' + (s.siteName || '-'), '', 'LOCATIONS'];
    M.setupLocations(s).forEach(l => L.push('- ' + M.setupPath(s, l) + ' | ' + (l.address || 'address: same as parent') + ' | ' + (l.tz || 'time zone missing')));
    L.push('', 'PROJECT', 'Type: ' + (s.projectType || '-'), 'Phase: ' + (s.phase || '-'), 'Dates: ' + (s.start || '?') + ' to ' + (s.end || '?'), 'State: ' + (s.state || '-'), 'Floors: ' + (s.floors || '-') + ' | Square feet: ' + (s.sqft || '-'), 'Areas: ' + (M.splitList(s.areas).join(', ') || '-'), 'Conditions: ' + (s.conditions.join(', ') || '-'));
    L.push('', 'DEVICES'); M.deviceRows(s).forEach(d => L.push('- ' + d.count + ' x ' + d.model + (d.location ? ' at ' + d.location : '')));
    L.push('', 'ALERTS NEEDED'); s.hazards.forEach(x => L.push('- ' + (M.hazard(x) || { name: x }).name));
    L.push('', 'PEOPLE'); M.contactRows(s).forEach(c => L.push('- ' + [c.name, c.email, c.phone, c.permission, 'email ' + c.email_alerts + ', text ' + c.text_alerts + ', push ' + c.push_alerts].filter(Boolean).join(' | ')));
    L.push('', 'Responsible: ' + (s.responsible || '-'));
    return L.join('\n');
  };

  M.setupChecklist = s => {
    const locs = M.setupLocations(s), out = ['Search myDevices for “' + (s.company || 'the company') + '”, including other spellings.'];
    out.push(s.mode === 'existing' ? 'Open the existing company. Do not create a second one.' : 'Only if it is not there, create the company.');
    // parents before children
    [...locs].sort((a, b) => M.setupPath(s, a).split(' / ').length - M.setupPath(s, b).split(' / ').length).forEach(l => out.push('Create location: ' + M.setupPath(s, l) + (l.tz ? ' (time zone ' + l.tz + ')' : '')));
    out.push('Open each location and check its address and time zone.', 'Add gateways first, and confirm each one is online.', 'Add sensors one type at a time. Try one of each type before the rest.', 'Name every device.', 'Add users and contacts, with the right permission and locations.', 'Add alerts, including offline alerts for sensors and gateways.', 'Turn on email, text or push for each person.', 'Trigger one test alert and confirm it arrived.');
    return out;
  };
  M.goLive = ['Company and location are correct', 'Time zone is correct', 'All devices are added and named', 'Every device is reporting', 'Alerts are turned on', 'The right people are notified', 'A test alert was received'];

  M.setupPrompt = s => ['Using the myDevices connection, help me set up ' + (s.mode === 'existing' ? 'a new location for an existing client.' : 'a new client.'), '',
    '1. First search for a company named “' + s.company + '”, including close spellings. ' + (s.mode === 'existing' ? 'Use the existing one. If you cannot find it, stop and tell me.' : 'If one exists, stop and tell me instead of creating another.'),
    '2. Show me a preview of exactly what you will create, in order, then wait for me to say yes. Do not save anything before that.',
    '3. After I approve, create ' + (s.mode === 'existing' ? 'the locations below.' : 'the company and the locations below.') + ' Create outer locations before the ones inside them.',
    '4. Read everything back from myDevices and show me what was saved, including each time zone.', '',
    'Company: ' + s.company, 'Locations:', ...M.setupLocations(s).map(l => '- ' + M.setupPath(s, l) + ' | address: ' + (l.address || (l.parent ? 'same as parent' : 'MISSING, ask me')) + ' | time zone: ' + (l.tz || 'MISSING, ask me')), '',
    'Do not add devices, users or alerts. If anything is missing or unclear, ask me instead of guessing.'].join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : this);
