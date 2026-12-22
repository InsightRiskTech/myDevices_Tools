(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  let fromSetup, views;
  const blank = o => [['', 'Choose…'], ...o.map(x => [x, x])];

  function review() {
    let current = null, result = null;
    const reload = async e => { const b = e.currentTarget; b.disabled = true; try { await M.auth.reload(); drawBoard(); update(); M.say('Board reloaded'); } catch (x) { M.fill(boardBox, M.note('bad', x.message)); } b.disabled = false; };
    const state = M.select(M.stateOptions, ''), region = M.select(blank(C.regions), ''), type = M.select(blank(C.projectTypes), ''), phase = M.select(blank(C.phases), '');
    const start = M.input({ type: 'month', placeholder: 'YYYY-MM' }), end = M.input({ type: 'month', placeholder: 'YYYY-MM' }), floors = M.input({ type: 'number', min: 0 }), sqft = M.input({ type: 'number', min: 0 }), site = M.input({ placeholder: 'Sample Tower' });
    const cond = M.checks('Site conditions', C.conditions, [], () => update()), devices = [{}];
    const useBoard = M.check('Standards from the board', true, () => update()), useMine = M.check('My designer rules (proposed, testing or approved)', true, () => update());
    const devRows = M.rows([{ key: 'key', title: 'Device', options: [['', 'Choose…'], ...C.devices.map(d => [d.key, d.label])] }, { key: 'count', title: 'How many', type: 'number', min: 1 }, { key: 'interval', title: 'Reports every (minutes)', type: 'number', min: 1, placeholder: 'Ask or check' }], devices, () => update(), 'Add device model');
    const out = h('div'), boardBox = h('div'), stateNote = h('p', { class: 'muted' });
    const drawBoard = () => { const b = M.boardToRules(M.board); M.fill(boardBox,
      h('p', {}, M.pill(M.plural(b.rules.length, 'standard') + ' loaded', 'ok'), b.unfinished.length ? M.pill(b.unfinished.length + ' need finishing', 'warn') : null),
      b.missing.length ? M.note('warn', 'Columns not found on the board: ' + b.missing.join(', ') + '. Update the titles in config.js.') : null,
      b.unfinished.length ? h('details', { class: 'fold' }, h('summary', {}, 'Rows that need finishing on the board'), h('div', {}, M.list(b.unfinished.map(r => r.name + ': ' + r.problems.join(', '))))) : null,
      b.rules.some(r => r.checks.length) ? h('details', { class: 'fold' }, h('summary', {}, 'Rows to double-check'), h('div', {}, M.list(b.rules.filter(r => r.checks.length).map(r => r.name + ': ' + r.checks.join(' '))))) : null, M.button('Reload the board', reload)); };

    function update() {
      const devs = devices.filter(d => d.key);
      if (!devs.length) { result = null; return M.fill(out, h('p', { class: 'muted' }, 'Add at least one device model to see suggestions.')); }
      const ctx = { region: region.value, phase: phase.value, months: M.monthsBetween(start.value, end.value), conditions: cond.values(), devices: devs };
      const rules = [...(useBoard.input.checked ? M.boardToRules(M.board).rules : []), ...(useMine.input.checked ? M.designerRules().filter(r => !String(r.id).startsWith('board-') || !useBoard.input.checked) : [])];
      const s = M.suggestAlerts(rules, ctx), cmp = current && M.compareAlerts(s.items, current); result = { s, cmp };
      const items = cmp ? cmp.results : s.items, kind = { present: 'ok', missing: 'bad', 'turned off': 'bad', different: 'warn' };
      const todo = cmp ? items.filter(i => i.state === 'missing') : items;
      const warm = ctx.months.length && !ctx.months.some(m => ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'].includes(m));
      const H = ['Status', 'Alert', 'Device', 'Count', 'Reading', 'Limit', 'Timing', 'Rules', 'Reason', 'Difference'];
      const R = items.map(i => [cmp ? i.state : 'suggested', i.name, i.device.model, i.count || '', i.setup.reading, i.basic ? 'Notify: ' + i.notify : M.limitText(i.setup), i.timing.text, i.setup.deviceRules || '', i.why.join('; '), i.detail || '']);
      M.fill(out, !region.value ? M.note('warn', 'Choose a state or region. Until then, alerts for every region are shown.') : null,
        devs.some(d => !+d.interval) ? M.note('warn', 'Enter how often each model reports at this site. Without it, the number of readings cannot be checked.') : null,
        s.noStandard.length ? M.note('bad', h('strong', {}, 'No standard alert for: '), s.noStandard.join(', ') + '.') : null,
        warm && items.some(i => /freeze/.test(i.hazard)) ? M.note('', 'The project runs only in warmer months. Freeze alerts may not be needed.') : null,
        +floors.value > 3 && devs.filter(d => d.key === 'gateway').reduce((n, d) => n + (+d.count || 1), 0) === 1 ? M.note('', 'One gateway for ' + floors.value + ' floors. Check signal on the highest and lowest floors.') : null,
        s.gaps.length ? M.card('Possible gaps', M.list(s.gaps)) : null,
        M.card(cmp ? 'Compared with the site' : 'Suggested alerts', cmp ? h('p', {}, ['present', 'missing', 'turned off', 'different'].map(k => M.pill(items.filter(i => i.state === k).length + ' ' + k, kind[k]))) : h('p', { class: 'muted' }, 'Import the site’s current alerts below to see what is missing.'),
          M.table([...(cmp ? ['Status'] : []), 'Alert', 'Limit', 'Timing', 'Why'], items.map(i => [...(cmp ? [[M.pill(i.state, kind[i.state]), i.detail ? h('div', { class: 'muted' }, i.detail) : null]] : []),
            [h('strong', {}, i.name), h('div', { class: 'muted' }, i.device.model + (i.count ? ' × ' + i.count : '') + ' · ' + (i.setup.reading || 'check reading')), i.rule.status !== 'approved' ? M.pill(i.rule.status, 'warn') : null],
            [i.basic ? ['Notify: ', i.notify] : M.limitText(i.setup), i.setup.deviceRules ? h('div', { class: 'muted' }, i.setup.deviceRules) : null], [i.timing.text, i.timing.warn ? h('div', { class: 'error' }, i.timing.warn) : null], [i.why.join('; '), i.matters && region.value ? h('div', {}, M.pill('Matters most here')) : null, (i.rule.checks || []).map(x => h('div', { class: 'error' }, x))]])),
          cmp && cmp.extra.length ? h('details', { class: 'fold' }, h('summary', {}, M.plural(cmp.extra.length, 'alert') + ' on the site with no matching standard'), h('div', {}, M.list(cmp.extra.map(c => c.name)))) : null,
          M.output(cmp ? 'Missing alerts, as setup steps' : 'All suggestions, as setup steps', todo.length ? ['Site: ' + (site.value || '(not set)'), type.value && 'Project type: ' + type.value, phase.value && 'Phase: ' + phase.value, sqft.value && 'Square feet: ' + sqft.value].filter(Boolean).join('\n') + '\n\n' + M.alertSteps(todo) : 'Nothing is missing.'),
          h('p'), M.csvBtn('alert-review.csv', () => [H, R])));
    }
    [state, region, type, phase].forEach(e => e.addEventListener('change', update)); [start, end, floors, sqft, site].forEach(e => e.addEventListener('input', update));
    state.addEventListener('change', () => { region.value = C.stateRegion[state.value] || ''; stateNote.textContent = C.statesToCheck.includes(state.value) ? 'This state does not fit one region well. Check the region.' : ''; update(); });
    fromSetup = s => {
      site.value = s.siteName || ''; state.value = s.state || ''; region.value = C.stateRegion[s.state] || ''; type.value = s.projectType || ''; phase.value = s.phase || ''; floors.value = s.floors || ''; sqft.value = s.sqft || ''; start.value = (s.start || '').slice(0, 7); end.value = (s.end || '').slice(0, 7); cond.set(s.conditions);
      devices.splice(0, devices.length, ...M.deviceRows(s).map(d => ({ key: d.key, count: d.count, interval: d.interval }))); if (!devices.length) devices.push({}); devRows.draw(); update();
    };
    drawBoard(); update();
    return h('div', {}, M.card('Standards', boardBox, useBoard, useMine),
      M.card('About the site', h('div', { class: 'grid' }, M.field('Site', site), M.field('State', state), M.field('Region', region, 'Filled from the state. Change it if needed.'), M.field('Project type', type), M.field('Phase', phase), M.field('First month', start), M.field('Last month', end), M.field('Floors', floors), M.field('Square feet', sqft)), stateNote, cond),
      M.card('Devices', devRows, h('p', { class: 'muted' }, 'The reporting interval matters: readings in a row = time ÷ interval.')), 
      M.card('Current alerts at the site (optional)', M.importer({ label: 'Alerts', columns: M.alertColumns, file: 'site-alerts-template.csv', sample: [['SAMPLE Leak at lobby', 'EM300-SLD', 'Leak', '', '', '', 'on']], ask: () => 'list every alert at ' + (site.value || '[site]') + ', one row per alert and device model, including alerts that are turned off.', onRows: r => { current = r.length ? r : null; update(); } })), out);
  }

  function heat() {
    const t = M.input({ type: 'number', value: 90, min: 40, max: 130 }), rh = M.input({ type: 'number', value: 50, min: 0, max: 100 }), out = h('div');
    const update = () => {
      const T = +t.value, R = +rh.value;
      if (t.value === '' || rh.value === '' || R < 0 || R > 100 || T < 40 || T > 130) return M.fill(out, M.note('bad', 'Enter 40 to 130 °F and 0 to 100% humidity.'));
      const hi = M.heatIndex(T, R), r = Math.round(hi);
      M.fill(out, h('p', { class: 'big' }, 'Heat index: ' + r + ' °F'), M.note(r >= 90 ? 'bad' : r >= 80 ? 'warn' : 'ok', r >= 90 ? 'At or above the proposed high-heat trigger (90 °F heat index).' : r >= 80 ? 'At or above the proposed initial trigger (80 °F heat index).' : 'Below both proposed triggers.'), T > 110 && R > 40 ? M.note('warn', 'This is beyond the range the formula was made for. Treat it as extreme heat.') : null,
        h('h4', {}, 'Air temperature that reaches each trigger'), M.table(['Humidity', 'Heat index 80 °F', 'Heat index 90 °F'], M.unique([R, 20, 30, 40, 50, 60, 70, 80, 90]).map(x => [x + '%' + (x === R ? ' (yours)' : ''), M.airTempFor(80, x) + ' °F', M.airTempFor(90, x) + ' °F'])));
    };
    t.addEventListener('input', update); rh.addEventListener('input', update); update();
    return h('div', {}, M.card('Heat index calculator', h('div', { class: 'grid' }, M.field('Air temperature (°F)', t), M.field('Relative humidity (%)', rh)), out),
      M.note('warn', h('strong', {}, 'An aid only. '), 'It does not replace the contractor’s heat safety plan. A sensor in a stairwell or enclosure does not measure conditions where people work, and direct sun is not included.'),
      M.card('Where these numbers come from', h('p', {}, 'The federal OSHA heat rule was still proposed, not in force, when checked on December 21, 2026. The proposal uses a heat index of 80 °F as the initial trigger and 90 °F as the high-heat trigger. These combine temperature and humidity, so do not use them as plain temperature alerts. Some states have their own rules.'),
        h('p', {}, M.link('https://www.osha.gov/heat-exposure/rulemaking', 'OSHA rulemaking status'), ' · ', M.link('https://www.osha.gov/laws-regs/federalregister/2024-08-30', 'Proposed rule'), ' · ', M.link('https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml', 'National Weather Service formula'))));
  }

  M.tool({
    id: 'alerts', name: 'Alerts', lead: 'See which alerts a site should have, design new rules, and check heat index.',
    receive(p) { if (p.setup) { views.show(0); fromSetup(p.setup); } },
    render(root) { views = M.views('Alert tools', [['Site review', review()], ['Alert designer', M.designerView()], ['Heat index', heat()]]); root.append(views); }
  });
})();
