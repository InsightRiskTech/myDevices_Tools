/* Alert designer: rule list, editor and coverage grid. Rules stay in this browser. */
(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  M.designerRules = () => M.store.get('rules', []);
  const blank = o => [['', 'Choose…'], ...o.map(x => Array.isArray(x) ? x : [x, x])];
  const newId = () => 'R' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase();
  const statusKind = { approved: 'ok', retired: '', idea: '', proposed: 'warn', testing: 'warn' };

  M.designerView = () => {
    let rules = M.designerRules(), editing = null;
    const list = h('div'), editor = h('div'), grid = h('div'), msg = h('p', { role: 'status', class: 'muted' });
    const f = { q: M.input({ type: 'search', placeholder: 'Any word' }), hazard: M.select([['', 'Any hazard'], ...C.hazards.map(x => [x.id, x.name])], ''), status: M.select([['', 'Any status'], ...C.ruleStatus.map(s => [s, s])], ''), device: M.select([['', 'Any device'], ...C.devices.map(d => [d.key, d.model])], '') };
    const save = () => { if (!M.store.set('rules', rules)) msg.textContent = 'This browser would not save the rules. Export the CSV before you leave.'; drawList(); drawGrid(); };
    const merge = (add, what) => { const ids = new Map(rules.map(r => [r.id, r])); add.forEach(r => ids.set(r.id, r)); rules = [...ids.values()]; save(); msg.textContent = M.plural(add.length, 'rule') + ' ' + what + '. Rules with the same ID were updated.'; };

    function filtered() {
      const q = f.q.value.toLowerCase();
      return rules.filter(r => (!f.hazard.value || r.hazard === f.hazard.value) && (!f.status.value || r.status === f.status.value) && (!f.device.value || r.setups.some(s => (M.deviceFor(s.model) || {}).key === f.device.value)) && (!q || JSON.stringify(r).toLowerCase().includes(q)));
    }
    function drawList() {
      const show = filtered();
      M.fill(list, h('p', {}, M.pill(show.length + ' of ' + M.plural(rules.length, 'rule'))),
        M.table(['Rule', 'Hazard', 'When', 'Devices', 'Status', ''], show.map(r => [h('strong', {}, r.name || '(no name)'), (M.hazard(r.hazard) || { name: 'Other' }).name,
          [r.regions.length ? r.regions.join(', ') : 'All regions', r.phases.length ? r.phases.join(', ') : '', r.conditions.join(', '), r.months.length ? r.months.join(', ') : ''].filter(Boolean).join(' · '),
          M.list(r.setups.map(s => s.model + ': ' + M.limitText(s) + (s.durationMin ? ' for ' + M.timeText(s.durationMin) : ''))), M.pill(r.status || 'idea', statusKind[r.status]),
          h('div', { class: 'row' }, M.button('Edit', () => edit(r)), M.button('Duplicate', () => edit({ ...structuredClone(r), id: newId(), name: r.name + ' (copy)', status: 'idea' })), M.button('Delete', () => { if (confirm('Delete “' + r.name + '”?')) { rules = rules.filter(x => x !== r); save(); } }, 'quiet'))]),
        'No rules yet. Add one, import a CSV, or import from the board.'));
    }

    function edit(rule) {
      const r = editing = structuredClone(rule); r.setups = r.setups.length ? r.setups : [{}];
      const txt = (label, k, hint, big) => { const i = big ? M.area({ rows: 2 }) : M.input(); i.value = r[k] || ''; i.addEventListener('input', () => { r[k] = i.value; }); return M.field(label, i, hint); };
      const sel = (label, k, o, hint) => { const i = M.select(o, r[k] || '', { onchange: () => { r[k] = i.value; } }); return M.field(label, i, hint); };
      const chk = (label, k, o) => { const c = M.checks(label, o, r[k], () => { r[k] = c.values(); }); return c; };
      const every = M.input({ type: 'number', min: 1, value: 60, oninput: () => calc() }), calcOut = h('div');
      const calc = () => M.fill(calcOut, M.list(r.setups.map(s => { const n = M.readingsFor(+s.durationMin, +every.value); return (s.model || 'Device') + ': ' + (n ? M.timeText(+s.durationMin) + ' = ' + M.plural(n, 'reading') + ' in a row' : 'enter a duration to see the readings'); })));
      const setups = M.rows([{ key: 'model', title: 'Model', options: blank(C.devices.map(d => d.model)) }, { key: 'reading', title: 'Reading', placeholder: 'Temperature' }, { key: 'above', title: 'Above', type: 'number' }, { key: 'below', title: 'Below', type: 'number' }, { key: 'unit', title: 'Unit', placeholder: '°F, %, gal/min' }, { key: 'durationMin', title: 'For how long (minutes)', type: 'number', min: 0 }, { key: 'deviceRules', title: 'Device rules' }, { key: 'trigger', title: 'Trigger' }, { key: 'scope', title: 'Group or single', options: ['', 'Group', 'Single'] }], r.setups, calc, 'Add device model');
      const err = h('p', { class: 'error', role: 'alert' });
      M.fill(editor, M.card(rules.some(x => x.id === r.id) ? 'Edit rule' : 'New rule', txt('Rule name', 'name'),
        h('h4', {}, '1. Hazard'), h('div', { class: 'grid' }, sel('What can go wrong?', 'hazard', blank(C.hazards.map(x => [x.id, x.name])))), chk('What does it damage?', 'damages', C.damages),
        h('h4', {}, '2. Conditions'), h('p', { class: 'muted' }, 'Leave a group empty if it does not matter.'), chk('Regions', 'regions', C.regions), chk('Months', 'months', C.months), chk('Project phases', 'phases', C.phases), chk('Site conditions', 'conditions', C.conditions), sel('Apply when', 'match', [['all', 'every group matches'], ['any', 'any group matches']]),
        h('h4', {}, '3. Response'), h('div', { class: 'grid' }, sel('Severity', 'severity', blank(C.severities)), txt('Who is notified', 'notify', 'Use roles, not names.'), txt('How urgent', 'urgency')), txt('What they do', 'action', null, true),
        h('h4', {}, '4. Device setup'), setups, h('div', { class: 'grid' }, M.field('If sensors report every (minutes)', every), h('div', {}, calcOut)),
        h('h4', {}, 'About this rule'), h('div', { class: 'grid' }, txt('Source', 'source'), sel('Status', 'status', C.ruleStatus)), txt('Notes', 'notes', null, true), err,
        h('div', { class: 'row' }, M.button('Save rule', () => {
          const numbers = ['above', 'below', 'durationMin', 'readings'];
          const s = r.setups.filter(x => x.model).map(x => { const o = { ...x }; numbers.forEach(k => { o[k] = M.num(o[k]); }); return o; });
          if (!r.name || !r.hazard) { err.textContent = 'Give the rule a name and a hazard.'; return; }
          r.setups = s; r.status = r.status || 'idea'; r.match = r.match || 'all';
          rules = rules.some(x => x.id === r.id) ? rules.map(x => x.id === r.id ? r : x) : [...rules, r];
          M.fill(editor); editing = null; save(); msg.textContent = 'Saved in this browser.'; list.scrollIntoView();
        }, 'primary'), M.button('Cancel', () => { editing = null; M.fill(editor); }))));
      calc(); editor.scrollIntoView();
    }
    const start = (hazard, dim, value) => edit({ ...M.blankRule(), id: newId(), hazard: hazard || '', regions: dim === 'region' ? [value] : [], phases: dim === 'phase' ? [value] : [], setups: [dim === 'device' ? { model: C.devices.find(d => d.key === value).model } : {}] });

    const dim = M.select([['region', 'Region'], ['phase', 'Project phase'], ['device', 'Device']], 'region', { onchange: () => drawGrid() }), detail = h('div', { 'aria-live': 'polite' });
    function drawGrid() {
      const vals = dim.value === 'region' ? C.regions.map(r => [r, r]) : dim.value === 'phase' ? C.phases.map(p => [p, p]) : C.devices.map(d => [d.key, d.model]);
      const skip = M.store.get('not-needed', []), word = { covered: 'Covered', partial: 'Partial', gap: 'Gap', none: 'Not needed' };
      M.fill(grid, M.table(['Hazard', ...vals.map(v => v[1])], C.hazards.map(z => [z.name, ...vals.map(([v, t]) => {
        const c = M.coverage(rules, z, dim.value, v, skip);
        return h('button', { type: 'button', class: 'cell ' + c.state, 'aria-label': z.name + ', ' + t + ': ' + word[c.state], onclick: () => {
          const key = z.id + '|' + dim.value + '|' + v, marked = skip.includes(key);
          M.fill(detail, M.card(z.name + ', ' + t, c.rules.length ? c.rules.map(r => h('p', {}, r.name + ' ', M.pill(r.status, statusKind[r.status]), ' ', M.button('Edit', () => edit(r)))) : h('p', {}, c.state === 'gap' ? 'No rule covers this.' : 'Marked as not needed, or this device cannot measure it.'),
            h('div', { class: 'row' }, M.button('Start a rule here', () => start(z.id, dim.value, v), 'primary'), c.state === 'gap' || marked ? M.button(marked ? 'Mark as needed' : 'Mark as not needed', () => { M.store.set('not-needed', marked ? skip.filter(x => x !== key) : [...skip, key]); M.fill(detail); drawGrid(); }) : null)));
          detail.scrollIntoView({ block: 'nearest' });
        } }, word[c.state]);
      })])));
    }

    const file = h('input', { type: 'file', accept: '.csv', class: 'offscreen', tabindex: '-1', 'aria-hidden': 'true', onchange: async e => {
      const x = e.target.files[0]; if (!x) return; const r = M.tableToRules(await x.text()); e.target.value = '';
      if (r.rules.length) merge(r.rules, 'imported'); else msg.textContent = 'No rules found in that file.';
      if (r.problems.length) msg.textContent += ' ' + r.problems.slice(0, 5).join('. ') + '.';
    } });
    Object.values(f).forEach(e => e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', drawList));
    drawList(); drawGrid();
    return h('div', {}, M.note('', 'Write each rule once: the hazard, when it matters, what people do, and how each sensor is set. Rules stay in this browser and nothing is written to monday.'),
      M.card(null, h('div', { class: 'row' }, M.button('New rule', () => start(), 'primary'), M.button('Import CSV', () => file.click()), file, M.button('Import from the board', () => { const b = M.boardToRules(M.board); merge([...b.rules, ...b.unfinished], 'copied from the board'); }),
        M.button('Export full CSV', () => { const [a, b] = M.rulesToTable(filtered()); M.download('alert-rules.csv', M.toCSV(a, b)); }), M.button('Export for the monday board', () => { const [a, b] = M.rulesToBoard(filtered()); M.download('alert-rules-board-layout.csv', M.toCSV(a, b)); }),
        M.button('Template', () => { const [a] = M.rulesToTable([]); M.download('alert-rules-template.csv', M.toCSV(a, [])); })), msg, h('p', { class: 'muted' }, 'Exports include only the rules shown by the filters.'),
      h('div', { class: 'grid' }, M.field('Search', f.q), M.field('Hazard', f.hazard), M.field('Status', f.status), M.field('Device', f.device))), editor, list,
      M.card('Coverage', h('p', {}, 'Covered means an approved rule. Partial means a rule that is not approved yet. Select a cell to open or start its rule.'), M.field('Show hazards against', dim), grid, detail));
  };
})();
