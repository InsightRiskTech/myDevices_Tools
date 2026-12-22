(function () {
  const M = globalThis.MDT, { h } = M;
  M.tool({
    id: 'retire', name: 'Retire site', draft: 'Draft: process being finalized', lead: 'Make retired IDs so a finished site keeps its history and its sensors can be used again.',
    render(root) {
      const ids = M.area({ rows: 6, placeholder: 'SAMPLE\n24e124000000abc1\n24e124000000abc2' }), site = M.input({ placeholder: 'SampleTower' }), date = M.input({ type: 'date', value: M.isoDay(new Date()) }), upper = M.check('IDs are in capitals in myDevices', false, () => update()), out = h('div');
      const update = () => {
        const p = M.parseIds(ids.value); if (!p.items.length) return M.fill(out);
        let rows; try { rows = p.valid.map(v => { const id = M.showId(v.id, upper.input.checked); return [id, M.retiredId(id, site.value, M.dayToYmd(date.value))]; }); } catch (e) { return M.fill(out, M.note('warn', e.message + '.')); }
        const H = ['Real ID', 'Retired ID'];
        M.fill(out, M.card('Retired IDs', M.problemTable(p), M.note('warn', h('strong', {}, 'Check each pair. '), 'Every retired ID must start with its own sensor’s real ID.'), M.table(H, rows.map(r => r.map(c => h('span', { class: 'mono' }, c)))),
          M.output('Pairs CSV', M.toCSV(H, rows), { csv: { name: 'retired-ids.csv', headers: H, rows } }), M.output('Real IDs, for the return inventory', rows.map(r => r[0]).join('\n'))));
      };
      [ids, site, date].forEach(e => e.addEventListener('input', update));
      root.append(M.card('Rules', M.list([
        'Change the ID on the existing record. Its name, location and history stay.',
        h('strong', {}, 'Never add a blank placeholder and delete the original. That erases the history.'),
        'Always add the site and date. A plain “_retired” ID will already be taken the second time a sensor is retired.',
        'Check that each retired ID matches its own sensor.'])),
      M.card('Sensors to retire', M.field('Device IDs', ids), h('div', { class: 'grid' }, M.field('Site short name', site, 'Letters and numbers. Spaces are removed.'), M.field('Retired on', date)), upper), out,
      M.card('Checklist', M.steps(['Confirm with the project team that monitoring has ended.', 'Save any closeout report first.', 'Record the alerts and users, if they may be needed later.', 'Change the Device ID on each existing record to its retired ID. (Exact steps to be added.)', 'Open a few records and check that the name, location and history are still there.', 'Turn off alerts for the site, so nobody gets offline messages.', 'Collect the hardware and check it against the real-ID list.', 'Add a returned sensor to its next site using its real ID.'])));
    }
  });
})();
