(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  M.stateOptions = [['', 'Choose…'], ...Object.keys(C.stateRegion).sort().map(s => [s, s])];

  M.tool({
    id: 'new-client', name: 'New client setup',
    lead: 'Collect everything for a new client or location once, then carry it into the other tabs.',
    render(root) {
      const s = M.setup = Object.assign(M.blankSetup(), M.store.get('setup', {}));
      let step = 0; const body = h('div'), bar = h('div', { class: 'wiz' });
      const save = () => M.store.set('setup', M.setupForStorage(s));
      const bind = (label, key, attrs, hint) => { const i = M.input({ ...attrs, value: s[key] || '', oninput: e => { s[key] = e.target.value; save(); } }); return M.field(label, i, hint); };
      const pick = (label, key, opts, hint) => { const i = M.select(opts, s[key] || '', { onchange: e => { s[key] = e.target.value; save(); } }); return M.field(label, i, hint); };
      const blank = o => [['', 'Choose…'], ...o.map(x => Array.isArray(x) ? x : [x, x])];

      const steps = [
        ['Start', () => {
          const r = v => h('input', { type: 'radio', name: 'mdt-mode', checked: s.mode === v, onchange: () => { s.mode = v; save(); draw(); } });
          return [h('fieldset', { class: 'checks' }, h('legend', {}, 'What are you setting up?'), h('div', {},
            h('label', { class: 'check' }, r('new'), 'New client'), h('label', { class: 'check' }, r('existing'), 'New location for an existing client'))),
          M.note('warn', 'Search myDevices for the company first, including other spellings, so it is not created twice.')];
        }],
        ['Company', () => [bind(s.mode === 'existing' ? 'Existing company name' : 'Company name', 'company', { placeholder: 'Sample Builders' }, s.mode === 'existing' ? 'Copy it exactly as myDevices shows it. No company will be created.' : null), bind('Site short name', 'siteName', { placeholder: 'Sample Tower' }, 'Used in names, prompts and the other tabs.')]],
        ['Locations', () => [h('p', {}, 'One client can have several locations. A location can hold smaller ones, such as buildings or floors.'),
          h('datalist', { id: 'mdt-tz' }, C.timeZones.map(t => h('option', { value: t }))),
          M.rows([{ key: 'name', title: 'Name', placeholder: 'Sample Tower' }, { key: 'parent', title: 'Inside (if any)', placeholder: 'Leave empty for an outer location' }, { key: 'address', title: 'Address' }, { key: 'tz', title: 'Time zone', list: 'mdt-tz', placeholder: 'America/Chicago' }], s.locations, save, 'Add location')]],
        ['Project', () => [h('div', { class: 'grid' }, pick('Project type', 'projectType', blank(C.projectTypes)), pick('Phase now', 'phase', blank(C.phases)), pick('State', 'state', M.stateOptions), bind('Start date', 'start', { type: 'date' }), bind('End date', 'end', { type: 'date' }), bind('Floors', 'floors', { type: 'number', min: 0 }), bind('Square feet', 'sqft', { type: 'number', min: 0 })),
          bind('Floors or areas to monitor', 'areas', { placeholder: 'Level 1; Level 2; Pump room' }, 'Separate with semicolons.'),
          (() => { const c = M.checks('Site conditions', C.conditions, s.conditions, () => { s.conditions = c.values(); save(); }); return c; })()]],
        ['Devices', () => [M.rows([{ key: 'key', title: 'Device', options: blank(C.devices.map(d => [d.key, d.label])) }, { key: 'count', title: 'How many', type: 'number', min: 1 }, { key: 'interval', title: 'Reports every (minutes)', type: 'number', min: 1 }, { key: 'location', title: 'Where' }], s.devices, save, 'Add device type')]],
        ['Alerts', () => { const c = M.checks('What should people be warned about?', C.hazards.map(x => [x.id, x.name]), s.hazards, () => { s.hazards = c.values(); save(); }); return [c, h('p', { class: 'muted' }, 'The Alerts tab turns this into specific suggestions.')]; }],
        ['People', () => [M.note('', 'Names, emails and phone numbers are kept only until you close or reload this page.'),
          M.rows([{ key: 'name', title: 'Name' }, { key: 'email', title: 'Email', type: 'email' }, { key: 'phone', title: 'Phone', type: 'tel' }, { key: 'permission', title: 'Permission', options: blank(C.permissions) }, { key: 'email_alerts', title: 'Email', type: 'checkbox' }, { key: 'text_alerts', title: 'Text', type: 'checkbox' }, { key: 'push_alerts', title: 'Push', type: 'checkbox' }], s.contacts, () => {}, 'Add person'),
          M.field('Who on the team is responsible?', M.input({ value: s.responsible, oninput: e => { s.responsible = e.target.value; } }))]],
        ['Finish', finish]
      ];

      function finish() {
        const gaps = M.setupGaps(s), people = M.contactRows(s), devs = M.deviceRows(s), list = M.setupChecklist(s);
        const uH = M.userColumns.map(c => c.title), uR = people.map(p => M.userColumns.map(c => p[c.key]));
        const dH = ['Model', 'Count', 'Interval minutes', 'Location'], dR = devs.map(d => [d.model, d.count, d.interval, d.location]);
        const aH = ['Hazard', 'Site', 'Models planned'], aR = s.hazards.map(x => { const z = M.hazard(x); return [z.name, s.siteName, devs.map(d => d.model).join('; ')]; });
        const live = M.goLive.map(g => M.check(g, false));
        return [gaps.length ? M.note('warn', h('strong', {}, 'Still missing: '), gaps.join('; ') + '.') : M.note('ok', 'Everything asked for is filled in.'),
          M.output('Setup sheet', M.setupSheet(s)),
          M.output('Checklist for the myDevices app', list.map((x, i) => (i + 1) + '. [ ] ' + x).join('\n')),
          M.output('Ask Claude to create the company and locations', M.setupPrompt(s), { hint: 'Paste into Claude with the myDevices connection on. It asks for a preview before anything is saved.' }),
          h('div', { class: 'output' }, h('h4', {}, 'Continue in the other tabs'), h('div', { class: 'row' },
            M.button('Add sensors', () => M.sendTo('add-sensors', { site: s.siteName || (M.setupLocations(s)[0] || {}).name, key: (devs.find(d => d.key !== 'gateway') || {}).key })),
            M.button('Alerts', () => M.sendTo('alerts', { setup: s })), M.button('Users', () => M.sendTo('users', { people })), M.button('AI reports', () => M.sendTo('ai-reports', { setup: s })))),
          h('div', { class: 'output' }, h('h4', {}, 'CSV files'), h('div', { class: 'row' },
            M.button('People CSV', () => M.download('users.csv', M.toCSV(uH, uR))), M.button('Devices CSV', () => M.download('planned-devices.csv', M.toCSV(dH, dR))), M.button('Alerts needed CSV', () => M.download('alerts-needed.csv', M.toCSV(aH, aR))))),
          h('div', { class: 'output' }, h('h4', {}, 'Ready to go live?'), h('p', { class: 'muted' }, 'A deployment is not complete until every required device is reporting.'), live,
            M.copyBtn('Copy go-live checklist', () => live.map((c, i) => (c.input.checked ? '[x] ' : '[ ] ') + M.goLive[i]).join('\n')))];
      }
      function draw() {
        M.fill(bar, steps.map(([t], i) => h('button', { type: 'button', class: 'btn', 'aria-current': i === step ? 'step' : null, onclick: () => { step = i; draw(); } }, (i + 1) + '. ' + t)));
        M.fill(body, M.card(steps[step][0], steps[step][1]()), h('div', { class: 'row' },
          step ? M.button('Back', () => { step--; draw(); }) : null, step < steps.length - 1 ? M.button('Next: ' + steps[step + 1][0], () => { step++; draw(); root.scrollIntoView(); }, 'primary') : null,
          M.button('Start over', () => { if (confirm('Clear this setup sheet?')) { Object.assign(s, M.blankSetup()); save(); step = 0; draw(); } }, 'quiet')));
        const on = bar.querySelector('[aria-current]'); if (on) bar.scrollLeft = on.offsetLeft - 40;
      }
      root.append(bar, body); draw();
    }
  });
})();
