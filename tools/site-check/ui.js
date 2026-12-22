(function () {
  const M = globalThis.MDT, { h } = M;
  M.tool({
    id: 'site-check', name: 'Site check', lead: 'Find silent devices, missing alerts and wrong names before calling a deployment complete.',
    render(root) {
      let rows = []; const site = M.input({ placeholder: 'Sample Tower' }), sh = M.input({ type: 'number', min: 1, value: 24, save: 'check-sensor' }), gh = M.input({ type: 'number', min: 1, value: 4, save: 'check-gateway' }), pattern = M.input({ value: '', save: 'check-pattern', placeholder: '{location} {type} {last5}' }), need = M.area({ rows: 3, placeholder: 'Optional. Paste every ID that must be on this site.' }), out = h('div');
      const update = () => {
        if (!rows.length) return M.fill(out);
        const r = M.siteCheck(rows, { sensorHours: +sh.value || 24, gatewayHours: +gh.value || 4, pattern: pattern.value.trim(), required: M.parseIds(need.value).valid.map(v => v.id) });
        const bad = r.devices.filter(d => d.issues.length), H = ['Name', 'ID', 'Type', 'Last seen', 'Problems'], R = [...bad.map(d => [d.name, d.id, d.gateway ? 'Gateway' : d.type || 'Sensor', d.seen, d.issues.join('; ')]), ...r.missing.map(id => ['', id, '', '', 'Required, but not in the list'])];
        const quiet = r.devices.filter(d => !d.reporting).length;
        M.fill(out, r.complete ? M.note(R.length ? 'warn' : 'ok', h('strong', {}, 'Every device in the list is reporting. '), R.length ? 'Some other items still need attention.' : 'No problems found.', need.value.trim() ? '' : ' Paste the required IDs to be sure none is missing.', ' If the EM300 sensors are still on the 10-minute deployment setting, send the 6-hour standard now.') : M.note('bad', h('strong', {}, 'Not complete. '), M.plural(quiet, 'device') + ' not reporting' + (r.missing.length ? ', ' + r.missing.length + ' required but not listed.' : '.')),
          M.card('To fix', h('p', {}, M.pill(M.plural(r.devices.length, 'device') + ' checked'), M.pill(R.length + ' to fix', R.length ? 'bad' : 'ok')), M.table(H, R, 'Nothing to fix.'), R.length ? M.output('Problem list', R.map(x => '- ' + (x[0] || x[1]) + (x[0] ? ' (' + x[1] + ')' : '') + ': ' + x[4]).join('\n'), { csv: { name: 'site-check.csv', headers: H, rows: R } }) : null));
      };
      [sh, gh, pattern, need].forEach(e => e.addEventListener('input', update));
      root.append(M.note('warn', h('strong', {}, 'A deployment is not complete until every required device is reporting.')),
        M.card('Devices', M.field('Site', site), M.importer({ label: 'Device list', columns: M.checkColumns, file: 'site-check-template.csv', sample: [['SAMPLE Lobby Leak Spot 0ABC1', '24e124000000abc1', 'EM300-SLD', '2026-01-31T14:05:00Z', 'on']], ask: () => 'list every sensor and gateway at ' + (site.value || '[site]') + ' with its last check-in and whether alerts are on.', onRows: r => { rows = r; update(); } })),
        M.card('Rules', h('div', { class: 'grid' }, M.field('Sensor silent after (hours)', sh), M.field('Gateway silent after (hours)', gh), M.field('Naming pattern', pattern, 'Leave empty to skip the name check.')), M.field('Required IDs', need), h('p', { class: 'muted' }, 'Times without a time zone are read as your local time.')), out);
    }
  });
})();
