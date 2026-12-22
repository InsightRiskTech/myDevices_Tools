/* Alert rules: reading the board, matching, timing, comparing, heat index. No page code here. */
(function (root) {
  const M = root.MDT = root.MDT || {};
  const C = () => M.config;
  const num = v => { const s = M.clean(v).replace(/,/g, ''); return s === '' || !Number.isFinite(Number(s)) ? null : Number(s); };
  M.num = num;

  /* ---------- time ---------- */
  M.readingsFor = (durationMin, intervalMin) => durationMin > 0 && intervalMin > 0 ? Math.max(1, Math.ceil(durationMin / intervalMin - 1e-9)) : null;
  M.timeText = min => { if (min == null) return ''; const f = n => +n.toFixed(1); return min < 120 ? M.plural(f(min), 'minute') : min < 4320 ? M.plural(f(min / 60), 'hour') : M.plural(f(min / 1440), 'day'); };
  M.durationIn = text => { const m = /(\d+(?:\.\d+)?)\s*-?\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\b/i.exec(text || ''); return m ? m[1] * ({ m: 1, h: 60, d: 1440, w: 10080 })[m[2][0].toLowerCase()] : null; };
  /* Compare what the rule means with what a fixed count gives at this site's interval. */
  M.timing = (rule, setup, interval) => {
    const want = setup.durationMin || M.durationIn(rule.name), fixed = setup.readings || null, iv = num(interval);
    const t = { want, fixed, interval: iv, readings: want && iv ? M.readingsFor(want, iv) : fixed, warn: '' };
    if (fixed && iv) {
      t.actual = fixed * iv;
      if (want && (t.actual / want > 1.5 || t.actual / want < 1 / 1.5)) t.warn = 'The standard count of ' + fixed + ' gives ' + M.timeText(t.actual) + ' at this interval, not ' + M.timeText(want) + '. Use ' + t.readings + '.';
    }
    if (want && iv && iv > want) t.warn = 'The sensor reports every ' + M.timeText(iv) + ', slower than the ' + M.timeText(want) + ' wait, so one reading decides.';
    t.text = [want ? 'for ' + M.timeText(want) : '', t.readings ? M.plural(t.readings, 'reading') + ' in a row' : '', !want && t.actual ? 'about ' + M.timeText(t.actual) + ' at this interval' : ''].filter(Boolean).join(', ') || 'right away';
    return t;
  };

  /* ---------- what is this alert about? ---------- */
  M.inferHazard = a => {
    const name = [a.name, a.purpose].join(' ').toLowerCase(), cat = M.clean(a.category).toLowerCase(), all = [name, cat, a.reading, a.model].join(' ').toLowerCase();
    if (/offline|not reporting|no data|gone quiet|silent/.test(all)) return /gateway/.test(all) ? 'gateway-offline' : 'sensor-offline';
    if (/battery/.test(all)) return 'battery';
    if (/rate.?of.?rise|rapid/.test(name)) return 'ror';
    if (/heat (stress|index)/.test(all)) return 'heat-stress';
    if (/after.?hours?/.test(name)) return /fire/.test(name) ? 'ah-fire' : 'ah-domestic';
    if (/valve/.test(name)) return /open/.test(name) ? '' : 'valve';
    if (/spare|moved/.test(name)) return 'spare';
    if (/freeze|low temp|temperature,? low/.test(name + ' ' + cat)) return /critical|significant|severe|extreme/.test(name) ? 'freeze-crit' : 'freeze-warn';
    if (/humid/.test(name + ' ' + cat) || (/humid/.test(all) && !/leak/.test(name))) return (num(a.below) != null && num(a.above) == null) || /\blow\b|\bdry\b|fall/.test(name) ? 'hum-low' : 'hum-high';
    if (/flow/.test(all)) return 'flow';
    if (/leak|water detected/.test(all)) return 'leak';
    if (/heat|high temp|temperature,? high/.test(name + ' ' + cat)) return 'heat';
    if (/temp/.test(all)) return num(a.below) != null && num(a.above) == null ? 'freeze-warn' : 'heat';
    return '';
  };
  const FAMILY = { 'freeze-warn': 'cold', 'freeze-crit': 'cold' };
  const family = h => FAMILY[h] || h;
  const NEEDS_LIMIT = ['hum-high', 'hum-low', 'freeze-warn', 'freeze-crit', 'heat', 'heat-stress', 'ah-domestic', 'ah-fire', 'flow'];

  /* ---------- the monday board ---------- */
  M.boardToRules = board => {
    const map = C().board.columns, cols = {}, missing = [];
    for (const [k, titles] of Object.entries(map)) {
      const c = titles.map(t => board.columns.find(x => M.normTitle(x.title) === M.normTitle(t))).find(Boolean);
      if (c) cols[k] = c.id; else missing.push(titles[0]);
    }
    const rules = board.items.map(it => {
      const cell = k => it.column_values.find(v => v.id === cols[k]) || {};
      const text = k => M.clean(cell(k).text), many = k => (cell(k).values || []).map(v => M.clean(v.label)).filter(Boolean);
      const tags = many('concerns').length ? many('concerns') : text('concerns').split(',').map(M.clean).filter(Boolean);
      const pre = C().board.regionPrefix, deviceRules = text('rules');
      const wait = /remains?\s+for:?[\s\S]*?minutes?:\s*(\d+)/i.exec(deviceRules);
      const base = { name: M.clean(it.name), category: text('category'), purpose: text('purpose'), reading: text('reading'), model: text('model'), above: text('above'), below: text('below') };
      const hazard = M.inferHazard(base);
      const setup = { model: base.model, reading: base.reading, above: num(base.above), below: num(base.below), unit: text('unit').replace(/\s*\(.*\)$/, ''), durationMin: wait ? +wait[1] : null, readings: num(text('readings')), deviceRules: deviceRules.replace(/^\s*Rule \d+:[^\n]*(\n\s*(Time \d|Minutes):\s*(?=\n|$))+/gm, '').trim(), trigger: text('trigger'), scope: text('scope') };
      const problems = [];
      if (C().board.placeholder.test(base.name)) problems.push('placeholder row');
      if (!M.deviceFor(base.model)) problems.push(base.model ? 'unknown model' : 'no model');
      if (!base.category || /^tbd$/i.test(base.category)) problems.push('no category');
      if (NEEDS_LIMIT.includes(hazard) && setup.above == null && setup.below == null) problems.push('no threshold');
      const checks = [];
      if (/^hum|heat-stress/.test(hazard) && /leak/i.test(base.reading + ' ' + base.purpose)) checks.push('The reading or purpose names a leak, but this looks like a humidity alert.');
      return {
        id: 'board-' + it.id, name: base.name, hazard, damages: [], regions: tags.filter(t => t.startsWith(pre)).map(t => M.clean(t.slice(pre.length))),
        months: [], phases: [], conditions: tags.filter(t => !t.startsWith(pre)), match: 'any', severity: '', notify: '', action: '', urgency: '',
        setups: [setup], source: 'monday board', notes: text('notes'), status: problems.length ? 'idea' : 'approved', problems, checks
      };
    });
    return { rules: rules.filter(r => !r.problems.length), unfinished: rules.filter(r => r.problems.length), missing };
  };

  /* ---------- does a rule apply here? ---------- */
  M.matchRule = (rule, ctx) => {
    const tests = [], why = [];
    const both = (a, b) => (a || []).filter(x => (b || []).includes(x));
    if ((rule.regions || []).length) { const ok = !ctx.region || rule.regions.includes(ctx.region); tests.push(ok); if (ok) why.push(ctx.region ? 'Region: ' + ctx.region : 'Region not chosen yet'); }
    if ((rule.conditions || []).length) { const hit = both(rule.conditions, ctx.conditions); tests.push(hit.length > 0); if (hit.length) why.push('Site condition: ' + hit.join(', ')); }
    if ((rule.months || []).length) { const hit = both(rule.months, ctx.months), ok = !(ctx.months || []).length || hit.length > 0; tests.push(ok); if (hit.length) why.push('Months: ' + hit.join(', ')); }
    if ((rule.phases || []).length) { const ok = !ctx.phase || rule.phases.includes(ctx.phase); tests.push(ok); if (ok && ctx.phase) why.push('Phase: ' + ctx.phase); }
    const applies = !tests.length || (rule.match === 'any' ? tests.some(Boolean) : tests.every(Boolean));
    if (!tests.length) why.push('Applies to every site');
    return { applies, why };
  };
  M.monthsBetween = (a, b) => {
    const A = /^(\d{4})-(\d\d)/.exec(a || ''), B = /^(\d{4})-(\d\d)/.exec(b || ''); if (!A || !B) return [];
    const from = A[1] * 12 + +A[2] - 1, to = B[1] * 12 + +B[2] - 1; if (to < from) return [];
    const out = []; for (let i = from; i <= to && out.length < 12; i++) out.push(C().months[i % 12]); return out;
  };
  const can = (d, h) => h.needs === 'sensor' ? d.key !== 'gateway' : d.can.includes(h.needs);
  M.canWatch = can;
  M.regionMatters = (hazard, region) => /^(heat|ror)$/.test(hazard) || (C().regionPriority[hazard] || []).includes(region);

  /* ctx: {region, months, phase, conditions, devices:[{key,count,interval}]} */
  M.suggestAlerts = (rules, ctx) => {
    const items = [], gaps = [], bare = [];
    const live = rules.filter(r => r.status !== 'retired' && r.status !== 'idea');
    for (const dev of ctx.devices) {
      const d = C().devices.find(x => x.key === dev.key); if (!d) continue;
      const mine = live.flatMap(rule => rule.setups.filter(s => { const m = M.deviceFor(s.model); return m && m.key === d.key; }).map(setup => ({ rule, setup })));
      if (!mine.some(({ rule }) => !/offline|battery/.test(rule.hazard))) { if (d.key !== 'gateway') bare.push(d.label); }
      const got = new Set();
      for (const { rule, setup } of mine) {
        const m = M.matchRule(rule, ctx); if (!m.applies) continue;
        got.add(rule.hazard);
        items.push({ device: d, count: dev.count, rule, setup, hazard: rule.hazard, name: rule.name, why: m.why, matters: M.regionMatters(rule.hazard, ctx.region), timing: M.timing(rule, setup, dev.interval), interval: dev.interval });
      }
      const off = d.key === 'gateway' ? 'gateway-offline' : 'sensor-offline', o = C().offline[d.key === 'gateway' ? 'gateway' : 'sensor'];
      if (!got.has(off)) items.push({ device: d, count: dev.count, basic: true, hazard: off, name: M.hazard(off).name + ', ' + d.model, rule: { name: '', status: 'no standard' }, setup: { reading: 'Offline', above: null, below: null, unit: '' }, why: ['Always needed: a silent device cannot warn anyone'], matters: true, notify: o.notify, timing: { text: 'after ' + M.timeText(o.hours * 60) + ' without a reading', warn: '' } });
    }
    for (const hz of C().hazards.filter(x => M.regionMatters(x.id, ctx.region))) {
      const able = ctx.devices.map(x => C().devices.find(d => d.key === x.key)).filter(d => d && can(d, hz));
      if (able.length && !items.some(i => i.hazard === hz.id)) gaps.push(hz.name + ': matters here, and ' + M.unique(able.map(d => d.model)).join(' and ') + ' could watch for it, but no standard applies.');
    }
    if (!ctx.devices.some(d => d.key === 'gateway')) gaps.push('No gateway is listed. Add it so its offline alert is checked.');
    items.sort((a, b) => b.matters - a.matters || a.name.localeCompare(b.name));
    return { items, gaps, noStandard: M.unique(bare) };
  };
  M.limitText = s => [s.above != null ? 'above ' + s.above : '', s.below != null ? 'below ' + s.below : ''].filter(Boolean).join(' or ') + (s.above != null || s.below != null ? (/^[%°]/.test(s.unit) ? '' : ' ') + (s.unit || '') : '') || s.reading || 'any';

  /* ---------- compare with what the site has ---------- */
  M.alertColumns = [
    { key: 'name', title: 'Alert name', alias: ['Name', 'Alert'], required: true }, { key: 'model', title: 'Device model', alias: ['Model', 'Device', 'Device type'], hint: 'the sensor model the alert watches' },
    { key: 'reading', title: 'Reading', alias: ['Alert type', 'Sensor type'] }, { key: 'above', title: 'Above', hint: 'number only' }, { key: 'below', title: 'Below', hint: 'number only' },
    { key: 'readings', title: 'Readings before publish', alias: ['Readings', 'Readings in a row'] }, { key: 'enabled', title: 'Enabled', alias: ['On', 'Status', 'State'], hint: 'on or off' }];
  M.compareAlerts = (items, current) => {
    const now = current.map(c => ({ ...c, hazard: M.inferHazard(c), dev: M.deviceFor(c.model) || M.deviceFor(c.name), a: num(c.above), b: num(c.below), n: num(c.readings), off: /^(off|no|false|0|disabled|inactive|paused)$/i.test(M.clean(c.enabled)) }));
    const pairs = [];
    items.forEach((it, i) => now.forEach((c, j) => {
      if (family(it.hazard) !== family(c.hazard) || (!it.hazard && M.normTitle(it.name) !== M.normTitle(c.name))) return;
      if (c.dev && c.dev.key !== it.device.key) return;
      const d = (x, y) => x == null && y == null ? 0 : x == null || y == null ? 50 : Math.abs(x - y);
      let score = d(it.setup.above, c.a) + d(it.setup.below, c.b) + (c.dev ? 0 : 5) + (it.hazard === c.hazard ? 0 : 3) + (c.off ? 2 : 0);
      if (it.setup.reading && c.reading && M.normTitle(it.setup.reading) !== M.normTitle(c.reading)) score += 4;
      pairs.push({ i, j, score });
    }));
    pairs.sort((x, y) => x.score - y.score);
    const byItem = new Map(), used = new Set();
    for (const p of pairs) if (!byItem.has(p.i) && !used.has(p.j)) { byItem.set(p.i, p.j); used.add(p.j); }
    const results = items.map((it, i) => {
      if (!byItem.has(i)) return { ...it, state: 'missing', detail: '' };
      const c = now[byItem.get(i)], diff = [];
      if (!it.basic) {
        if (it.setup.above !== c.a) diff.push('above is ' + (c.a == null ? 'empty' : c.a) + ', standard ' + (it.setup.above == null ? 'empty' : it.setup.above));
        if (it.setup.below !== c.b) diff.push('below is ' + (c.b == null ? 'empty' : c.b) + ', standard ' + (it.setup.below == null ? 'empty' : it.setup.below));
        const want = it.timing.readings;
        if (c.n && want && (c.n / want > 1.5 || c.n / want < 1 / 1.5)) diff.push(c.n + ' readings, expected about ' + want);
      }
      return { ...it, state: c.off ? 'turned off' : diff.length ? 'different' : 'present', detail: diff.join('; '), current: c.name };
    });
    return { results, extra: now.filter((c, j) => !used.has(j)) };
  };
  M.alertSteps = items => items.map((i, n) => [(n + 1) + '. ' + i.name, '   Device: ' + i.device.label + (i.count ? ' (' + i.count + ')' : ''), '   Reading: ' + (i.setup.reading || '(check)') + (i.basic ? '' : ', ' + M.limitText(i.setup)), '   Timing: ' + i.timing.text, i.notify ? '   Notify: ' + i.notify : '', i.setup.deviceRules ? '   Rules: ' + i.setup.deviceRules.replace(/\s*\n\s*/g, ' ') : '', i.setup.trigger ? '   Trigger: ' + i.setup.trigger.replace(/\s*\n\s*/g, ' ') : '', i.setup.scope ? '   Type: ' + i.setup.scope : '', '   Why: ' + i.why.join('; ')].filter(Boolean).join('\n')).join('\n\n');

  /* ---------- designer CSV ---------- */
  M.ruleColumns = [['id', 'Rule ID'], ['name', 'Rule name'], ['hazard', 'Hazard'], ['damages', 'Damages'], ['regions', 'Regions'], ['months', 'Months'], ['phases', 'Phases'], ['conditions', 'Site conditions'], ['match', 'Match'], ['severity', 'Severity'], ['notify', 'Notify'], ['action', 'Action'], ['urgency', 'Urgency'],
    ['s.model', 'Model'], ['s.reading', 'Reading'], ['s.above', 'Above'], ['s.below', 'Below'], ['s.unit', 'Unit'], ['s.durationMin', 'Duration minutes'], ['s.readings', 'Fixed readings'], ['s.deviceRules', 'Device rules'], ['s.trigger', 'Trigger'], ['s.scope', 'Group or single'], ['source', 'Source'], ['notes', 'Notes'], ['status', 'Status']];
  const LISTS = ['damages', 'regions', 'months', 'phases', 'conditions'], NUMS = ['above', 'below', 'durationMin', 'readings'];
  M.blankRule = () => ({ id: '', name: '', hazard: '', damages: [], regions: [], months: [], phases: [], conditions: [], match: 'all', severity: '', notify: '', action: '', urgency: '', setups: [{}], source: '', notes: '', status: 'idea' });
  M.rulesToTable = rules => [M.ruleColumns.map(c => c[1]), rules.flatMap(r => (r.setups.length ? r.setups : [{}]).map(s => M.ruleColumns.map(([k]) => {
    if (k === 'hazard') return (M.hazard(r.hazard) || { name: r.hazard || '' }).name;
    if (k.startsWith('s.')) { const v = s[k.slice(2)]; return v == null ? '' : v; }
    return LISTS.includes(k) ? (r[k] || []).join('; ') : r[k] == null ? '' : r[k];
  })))];
  M.tableToRules = text => {
    const cols = M.ruleColumns.map(([key, title]) => ({ key, title, alias: [] })), t = M.readTable(text, cols), out = new Map(), problems = [];
    if (!t.hasHeader) return { rules: [], problems: ['No header row found. Start from the template.'] };
    t.rows.forEach((row, i) => {
      if (!row.name && !row.id) return problems.push('Row ' + (i + 2) + ' has no rule name');
      const key = row.id || row.name, hz = C().hazards.find(h => h.id === row.hazard || M.normTitle(h.name) === M.normTitle(row.hazard));
      if (row.hazard && !hz) problems.push('Row ' + (i + 2) + ': unknown hazard “' + row.hazard + '”');
      let r = out.get(key);
      if (!r) {
        r = { ...M.blankRule(), setups: [] };
        for (const [k] of M.ruleColumns) if (!k.startsWith('s.')) r[k] = LISTS.includes(k) ? M.splitList(row[k]) : row[k];
        r.id = key; r.hazard = hz ? hz.id : ''; r.match = /any/i.test(row.match) ? 'any' : 'all';
        r.status = C().ruleStatus.includes(row.status.toLowerCase()) ? row.status.toLowerCase() : 'idea'; out.set(key, r);
      }
      const s = {}; for (const [k] of M.ruleColumns) if (k.startsWith('s.')) { const n = k.slice(2); s[n] = NUMS.includes(n) ? num(row[k]) : row[k]; }
      if (s.model) r.setups.push(s);
    });
    return { rules: [...out.values()], problems };
  };
  /* The layout of the current monday board: one row per model. */
  M.rulesToBoard = rules => {
    const B = C().board, t = k => B.columns[k][0], cat = h => /freeze/.test(h) ? 'Freeze' : /^hum/.test(h) ? 'Humidity' : /heat|ror/.test(h) ? 'Heat' : h === 'leak' ? 'Water Leak' : /flow|valve|^ah/.test(h) ? 'Water Release' : 'TBD';
    return [['Name', t('model'), t('category'), t('purpose'), t('concerns'), t('scope'), t('reading'), t('above'), t('below'), t('unit'), t('readings'), t('rules'), t('trigger'), t('notes')],
      rules.flatMap(r => r.setups.map(s => [r.name + (r.setups.length > 1 ? ', ' + s.model : ''), s.model, cat(r.hazard), (M.hazard(r.hazard) || { name: '' }).name, [...r.regions.map(x => B.regionPrefix + ' ' + x), ...r.conditions].join(', '), s.scope || '', s.reading, s.above, s.below, s.unit, s.readings, s.deviceRules, s.trigger,
        [r.notes, s.durationMin ? 'Duration: ' + M.timeText(s.durationMin) : '', r.months.length ? 'Months: ' + r.months.join(', ') : '', r.phases.length ? 'Phases: ' + r.phases.join(', ') : '', r.status ? 'Status: ' + r.status : ''].filter(Boolean).join(' | ')].map(v => v == null ? '' : v)))];
  };

  /* Coverage: covered, partial, gap or none (not needed). */
  M.coverage = (rules, hazard, dim, value, skip = []) => {
    const live = rules.filter(r => r.hazard === hazard.id && r.status !== 'retired' && (dim === 'device' ? r.setups.some(s => { const d = M.deviceFor(s.model); return d && d.key === value; })
      : dim === 'region' ? !r.regions.length || r.regions.includes(value) : !r.phases.length || r.phases.includes(value)));
    if (live.length) return { state: live.some(r => r.status === 'approved') ? 'covered' : 'partial', rules: live };
    const d = dim === 'device' && C().devices.find(x => x.key === value);
    if (skip.includes(hazard.id + '|' + dim + '|' + value) || (d && !can(d, hazard))) return { state: 'none', rules: [] };
    return { state: 'gap', rules: [] };
  };

  /* ---------- heat index, National Weather Service ---------- */
  M.heatIndex = (T, R) => {
    const simple = (0.5 * (T + 61 + (T - 68) * 1.2 + R * 0.094) + T) / 2;
    if (simple < 80) return simple;
    let hi = -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R - 0.00683783 * T * T - 0.05481717 * R * R + 0.00122874 * T * T * R + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
    if (R < 13 && T >= 80 && T <= 112) hi -= (13 - R) / 4 * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    if (R > 85 && T >= 80 && T <= 87) hi += (R - 85) / 10 * ((87 - T) / 5);
    return hi;
  };
  /* Lowest whole-ish air temperature that reaches a heat index at this humidity. */
  M.airTempFor = (hi, R) => { for (let t = 60; t <= 130; t += 0.1) if (M.heatIndex(t, R) >= hi) return Math.round(t * 10) / 10; return null; };
})(typeof globalThis !== 'undefined' ? globalThis : this);
