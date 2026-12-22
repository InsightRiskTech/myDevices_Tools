(function () {
  const M = globalThis.MDT, { h } = M;
  const COLS = [
    { key: 'id', title: 'ID', alias: ['Device ID', 'EUI', 'hardware_id'], required: true, hint: 'the hardware ID' },
    { key: 'name', title: 'Name', alias: ['Current name', 'Device name'] },
    { key: 'type', title: 'Type', alias: ['Model', 'Device type'], hint: 'the device model' },
    { key: 'location', title: 'Location', alias: ['Site'], hint: 'the full path, outermost first, separated by " / "' }];

  M.tool({
    id: 'move-rename', name: 'Move and rename',
    lead: 'Plan a move, a rename or both. Check before and after, then follow the checklist.',
    render(root) {
      let rows = [];
      const action = M.select([['both', 'Move and rename'], ['move', 'Move only'], ['rename', 'Rename only']], 'both', { onchange: () => update() });
      const from = M.input({ placeholder: 'Sample Tower / Storage' }), to = M.input({ placeholder: 'Sample Tower / Level 4' });
      const pattern = M.input({ value: '{location} {type} {last5}', save: 'move-pattern' });
      const out = h('div'), fromF = M.field('From', from), toF = M.field('To', to), patF = M.field('New name pattern', pattern, 'Tokens: {last5} {type} {date} {location} {name} (current name) {n}');
      const imp = M.importer({
        label: 'Devices', hint: 'IDs alone are enough. Names and types make the table more useful.', columns: COLS, file: 'devices-template.csv',
        sample: [['24e124000000abc1', 'SAMPLE Leak Spot 1', 'EM300-SLD', 'Sample Tower / Storage']],
        ask: () => 'list every device at this location: ' + (from.value || '[location]') + '.',
        onRows: (r, t) => {
          rows = t.hasHeader || r.some(x => x.name) ? r.map(x => ({ ...x, parsed: M.parseIds(x.id) })) : M.parseIds(r.map(x => x.id).join('\n')).items.map(i => ({ id: i.raw, parsed: { items: [i], valid: i.status === 'ok' ? [i] : [] } }));
          update();
        }
      });
      function update() {
        const mv = action.value !== 'rename', rn = action.value !== 'move';
        toF.hidden = fromF.hidden = !mv; patF.hidden = !rn;
        const seen = new Set(), good = [], bad = [];
        rows.forEach(r => {
          const v = r.parsed.valid[0];
          if (!v || r.parsed.items.length > 1) bad.push([r.id || '(blank)', r.parsed.items[0] && r.parsed.items[0].reason || 'No single valid ID']);
          else if (seen.has(v.id)) bad.push([r.id, 'Repeated, kept once']); else { seen.add(v.id); good.push({ ...r, id: v.id }); }
        });
        const data = good.map((r, i) => {
          const d = M.deviceFor(r.type || r.name || r.id), oldLoc = r.location || from.value, newLoc = mv ? to.value : oldLoc;
          return [r.id, r.name || '', rn ? M.namePattern(pattern.value, { id: r.id, type: d ? d.type : r.type, date: M.ymd(new Date()), location: newLoc, name: r.name, n: i + 1 }) : r.name || '', oldLoc || '', newLoc || ''];
        });
        const heads = ['ID', 'Old name', 'New name', 'Old location', 'New location'];
        const kids = [];
        if (mv) kids.push(M.note('bad', h('strong', {}, 'Moving a device deletes its alerts'), ' and removes it from reports and sensor maps. Widgets that use it need updating. To swap a broken sensor in the same spot, use Replace instead: ', h('a', { href: '#/knowledge' }, 'which one do I use?')));
        if (mv && !to.value) kids.push(M.note('warn', 'Set where the devices are going.'));
        const names = data.map(r => r[2]).filter(Boolean);
        if (new Set(names).size < names.length) kids.push(M.note('warn', 'Some new names repeat. Add {last5} or {n} to the pattern.'));
        if (good.some(r => mv && from.value && r.location && r.location !== from.value)) kids.push(M.note('warn', 'Some devices are not at the “From” location. Check the old location column.'));
        const list = [
          mv && 'Export or screenshot the current alerts for these devices. They will be deleted.',
          mv && 'Note which reports, sensor maps and widgets use them.',
          mv && 'Move ' + M.plural(good.length, 'device') + ' from “' + (from.value || '…') + '” to “' + (to.value || '…') + '”.',
          rn && 'Rename each device using the CSV.',
          mv && 'Add alerts again at the new location, and check who is notified.',
          mv && 'Update reports, sensor maps and widgets.',
          'Confirm that every device reports after the change.'].filter(Boolean);
        M.fill(out, kids, data.length ? M.card('Before and after', bad.length ? M.table(['Pasted', 'Problem'], bad) : null,
          M.table(heads, data.map(r => [h('span', { class: 'mono' }, r[0]), ...r.slice(1)])),
          M.output('Change list CSV', M.toCSV(heads, data), { csv: { name: 'move-rename.csv', headers: heads, rows: data } }),
          M.output('Checklist', list.map((x, i) => (i + 1) + '. [ ] ' + x).join('\n'))) : bad.length ? M.card('Problems', M.table(['Pasted', 'Problem'], bad)) : null);
      }
      [from, to, pattern].forEach(e => e.addEventListener('input', update));
      root.append(M.card('What are you doing?', h('div', { class: 'grid' }, M.field('Action', action), fromF, toF, patF)), M.card('Which devices?', imp), out);
      update();
    }
  });
})();
