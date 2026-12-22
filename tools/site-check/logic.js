(function (root) {
  const M = root.MDT = root.MDT || {};
  M.checkColumns = [{ key: 'name', title: 'Name', alias: ['Device name'] }, { key: 'id', title: 'ID', alias: ['Device ID', 'EUI', 'hardware_id'], required: true, hint: 'the hardware ID' }, { key: 'type', title: 'Type', alias: ['Model', 'Device type'], hint: 'the device model, or "gateway"' },
    { key: 'seen', title: 'Last seen', alias: ['Last reading', 'Last check-in', 'last_seen'], required: true, hint: 'date and time in UTC, such as 2026-01-31T14:05:00Z' }, { key: 'alerts', title: 'Alerts', alias: ['Alerts on', 'Alert status'], hint: 'on if at least one alert is turned on, otherwise off' }];
  /* Turn a naming pattern into a test. {last5} must match the device's own ID. */
  M.nameFits = (pattern, name, id) => {
    const bare = String(id).replace(/^eui-/i, ''), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = String(pattern).split(/(\{\w+\})/).map(p => { const t = /^\{(\w+)\}$/.exec(p); if (!t) return esc(p).replace(/\s+/g, '\\s+'); const last = /^last(\d)$/.exec(t[1]); return last ? esc(bare.slice(-last[1])) : t[1] === 'date' ? '\\d{6}' : /^nn?$/.test(t[1]) ? '\\d+' : '.+?'; }).join('');
    return new RegExp('^\\s*' + re + '\\s*$', 'i').test(name || '');
  };
  M.siteCheck = (rows, o) => {
    const now = o.now || Date.now(), seen = new Set();
    const devices = rows.filter(r => r.id || r.name).map(r => {
      const gw = /gateway/i.test(r.type) || /^eui-/i.test(r.id) || (M.deviceFor(r.type) || {}).key === 'gateway', limit = gw ? o.gatewayHours : o.sensorHours, t = Date.parse(r.seen), hours = (now - t) / 36e5, issues = [];
      const id = (M.parseIds(r.id).valid[0] || {}).id;
      if (!id) issues.push('ID is not valid'); else if (seen.has(id)) issues.push('ID is listed twice'); else seen.add(id);
      if (!r.seen || /never/i.test(r.seen)) issues.push('Never reported'); else if (Number.isNaN(t)) issues.push('Last seen date not understood'); else if (hours > limit) issues.push('Silent for ' + (hours < 72 ? Math.floor(hours) + ' hours' : Math.floor(hours / 24) + ' days')); else if (hours < -1) issues.push('Last seen is in the future: check the time zone');
      if (!M.isOn(r.alerts)) issues.push(r.alerts ? 'Alerts are off' : 'No alerts listed');
      if (o.pattern && !gw && !M.nameFits(o.pattern, r.name, r.id)) issues.push('Name does not follow the pattern');
      return { ...r, id: id || r.id, gateway: gw, issues, reporting: !issues.some(i => /reported|Silent|not understood|future/.test(i)) };
    });
    const missing = (o.required || []).filter(id => !seen.has(id));
    return { devices, missing, complete: devices.length > 0 && !missing.length && devices.every(d => d.reporting) };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
