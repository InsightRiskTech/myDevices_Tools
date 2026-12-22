(function () {
  const M = globalThis.MDT, { h } = M;
  let ids, site, type, use, pattern, update;

  M.problemTable = p => {
    const bad = [...p.invalid, ...p.duplicates];
    return bad.length ? M.table(['Pasted', 'Problem'], bad.map(b => [h('span', { class: 'mono' }, b.raw), b.reason])) : null;
  };

  M.tool({
    id: 'add-sensors', name: 'Add sensors',
    lead: 'Paste device IDs in any format. Get a clean list, a Bulk Search list and names ready for myDevices.',
    receive(p) {
      if (p.site) site.value = p.site;
      if (p.key) type.value = p.key;
      update();
    },
    render(root) {
      ids = M.area({ rows: 7, placeholder: 'SAMPLE\n24:E1:24:00:00:0A:BC:01\n24e124000000abc2, 24E124000000ABC3\neui-0000000000000a01' });
      type = M.select(M.config.devices.map(d => [d.key, d.label]), null, { save: 'add-type' });
      site = M.input({ placeholder: 'Sample Tower / Level 2' });
      use = M.input({ value: 'Others', save: 'add-use', list: 'mdt-uses' });
      pattern = M.input({ value: '{location} {type} {last5}', save: 'add-pattern' });
      const upper = M.check('Show sensor IDs in capitals', false, () => update());
      const out = h('div');
      update = () => {
        const p = M.parseIds(ids.value), d = M.config.devices.find(x => x.key === type.value);
        const kids = [];
        const unk = M.unknownTokens(pattern.value);
        if (unk.length) kids.push(M.note('warn', 'Unknown token: ' + unk.join(', ')));
        if (/^\s*construction\s*$/i.test(use.value)) kids.push(M.note('bad', '“Construction” was rejected for the EM300-SLD, and one rejected value stops the whole batch. Try “Others” or “Smart Home”.'));
        if (/^\s*others\s*$/i.test(use.value)) kids.push(M.note('warn', '“Others” comes with no leak alerts. Nobody is notified until you add alerts.'));
        if (!p.items.length) { M.fill(out, kids, M.card('Results', h('p', { class: 'muted' }, 'Paste IDs to see results.'))); return; }
        const gws = p.valid.filter(v => v.kind === 'gateway').length;
        if (d.key !== 'gateway' && gws) kids.push(M.note('warn', M.plural(gws, 'gateway ID') + ' in this list. Add gateways separately from sensors.'));
        if (d.key === 'gateway' && gws < p.valid.length) kids.push(M.note('warn', 'Gateway IDs start with “eui-”. ' + M.plural(p.valid.length - gws, 'ID') + ' here look like sensors.'));
        const rows = p.valid.map((v, i) => [M.showId(v.id, upper.input.checked), M.namePattern(pattern.value, { id: v.id, type: d.type, date: M.ymd(new Date()), location: site.value, site: site.value, n: i + 1 })]);
        const names = rows.map(r => r[1]), dup = names.filter((n, i) => names.indexOf(n) !== i);
        if (dup.length) kids.push(M.note('warn', 'Some names repeat, such as “' + dup[0] + '”. Add {last5} or {n} to the pattern.'));
        const list = rows.map(r => r[0]);
        M.fill(out, kids, M.card(null,
          h('p', {}, M.pill(M.plural(p.valid.length, 'good ID'), 'ok'), p.duplicates.length ? M.pill(M.plural(p.duplicates.length, 'duplicate'), 'warn') : null, p.invalid.length ? M.pill(M.plural(p.invalid.length, 'problem'), 'bad') : null),
          M.problemTable(p),
          M.table(['ID', 'Name'], rows.map(r => [h('span', { class: 'mono' }, r[0]), r[1]])),
          M.output('IDs, one per line', list.join('\n')),
          M.output('Comma list for Console Bulk Search', list.join(',')),
          M.output('ID and name CSV', M.toCSV(['ID', 'Name'], rows), { csv: { name: 'add-sensors.csv', headers: ['ID', 'Name'], rows } }),
          M.output('Summary for the person adding them', ['Site: ' + (site.value || '(not set)'), 'Device type: ' + d.label, 'Device Use: ' + (use.value || '(not set)'), 'Count: ' + rows.length].join('\n'))));
      };
      root.append(
        M.note('warn', h('strong', {}, 'One invalid Device Use value rejects the whole batch. '), 'For the Milesight EM300-SLD, “Others” and “Smart Home” were accepted and “Construction” was rejected. Try one sensor first.'),
        h('div', { class: 'two' },
          M.card('1. Paste IDs', M.field('Device IDs', ids, 'Commas, spaces, lines, colons and mixed case all work.'), upper),
          M.card('2. Describe them', M.field('Device type', type), M.field('Site or location', site),
            M.field('Device Use', use, 'Must match a value myDevices accepts for this device type.'),
            h('datalist', { id: 'mdt-uses' }, h('option', { value: 'Others' }), h('option', { value: 'Smart Home' })),
            M.field('Naming pattern', pattern, 'Tokens: {location} {type} {last5} {last4} {date} {n} {nn}'))),
        out,
        M.card('3. Add them in myDevices', M.steps([
          'Find the target location first. If it does not exist, create it before adding devices.',
          'Add one device with this type and Device Use. Confirm it is accepted.',
          'Add the rest of the list.',
          'Rename the devices using the CSV, if the names were not set when adding.',
          'Add alerts. Then check that every device has reported at least once.'])));
      [ids, site, use, pattern].forEach(e => e.addEventListener('input', update)); type.addEventListener('change', update);
      update();
    }
  });
})();
