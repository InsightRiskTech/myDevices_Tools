(function () {
  const M = globalThis.MDT, { h } = M;
  const num = (value, min, max, step = 1) => M.input({ type: 'number', value, min, max, step });

  function decoder(placeholder, run) {
    const box = M.area({ rows: 3, placeholder }), out = h('div');
    box.addEventListener('input', () => M.fill(out, box.value.split('\n').filter(x => x.trim()).map(l => { const r = run(l); return h('div', {}, h('p', { class: 'mono' }, l), M.list(r.map(x => h('span', { class: x.bad ? 'error' : '' }, (x.hex ? x.hex + ': ' : '') + x.text)))); })));
    return M.card('Check a payload', M.field('Hex, one downlink per line', box), out);
  }
  const lines = (items, port) => h('div', {}, items.map((x, i) => h('div', { class: 'output' }, h('div', { class: 'outhead' },
    h('div', {}, h('h4', {}, (i + 1) + '. ' + x.title), h('span', { class: 'mono big' }, x.hex)), M.copyBtn('Copy', x.hex, 'primary')), x.note ? h('p', { class: 'muted' }, x.note) : null)),
    items.length ? M.output('All, one per line (FPort ' + port + ')', items.map(x => x.hex).join('\n')) : h('p', { class: 'muted' }, 'Nothing selected.'));

  function milesight() {
    const f = { report: num(360, 1, 1080), collect: num(5, 1, 1080), storage: M.check('Data storage on', true), retr: M.check('Retransmission on', true), retrS: num(600, 30, 1200), lo: num(1, -30, 70, 0.1), hi: num(41, -30, 70, 0.1), aMin: num(5, 1, 1080), aN: num(5, 1, 1000) };
    const on = { report: M.check('Report interval', true), collect: M.check('Collection interval', true), store: M.check('Storage and retransmission', true), thr: M.check('Temperature alarm', true), alarm: M.check('Alarm reporting (not yet verified for the EM300-SLD)', true) };
    const out = h('div');
    const update = () => {
      try {
        const c = [], m = M.milesight;
        if (on.report.input.checked) c.push(m.report(f.report.value * 60));
        if (on.collect.input.checked) c.push(m.collect(f.collect.value * 60));
        if (on.store.input.checked) c.push(m.storage(f.storage.input.checked), m.retransmit(f.retr.input.checked), m.retransmitEvery(f.retrS.value));
        if (on.thr.input.checked) c.push(m.threshold(f.lo.value, f.hi.value));
        if (on.alarm.input.checked) c.push(m.alarm(f.aMin.value, f.aN.value));
        const items = m.pack(c).map(x => ({ title: x.length / 2 + ' bytes', hex: x, note: m.decode(x).map(d => d.text).join('. ') + '.' }));
        M.fill(out, on.report.input.checked && on.collect.input.checked && +f.collect.value > +f.report.value ? M.note('warn', 'The sensor collects less often than it reports. Collection should be the shorter interval.') : null, lines(items, 85));
      } catch (e) { M.fill(out, M.note('bad', e.message)); }
    };
    const preset = min => () => { Object.assign(f.report, { value: min }); f.collect.value = 5; f.retrS.value = 600; f.lo.value = 1; f.hi.value = 41; f.aMin.value = 5; f.aN.value = 5; f.storage.input.checked = f.retr.input.checked = true; Object.values(on).forEach(x => { x.input.checked = true; }); update(); };
    const form = M.card('Settings', h('div', { class: 'row' }, M.button('Standard, every 6 hours', preset(360)), M.button('During deployment, every 10 minutes', preset(10))), h('p', { class: 'muted' }, 'Use 10 minutes while deploying, so you see sensors check in quickly. Send the 6-hour standard when the deployment is done: frequent reports use more battery.'),
      on.report, M.field('Report every (minutes)', f.report), on.collect, M.field('Collect every (minutes)', f.collect),
      on.store, h('div', { class: 'row' }, f.storage, f.retr), M.field('Retransmission interval (seconds)', f.retrS),
      on.thr, h('div', { class: 'grid' }, M.field('Alarm below (°C)', f.lo), M.field('Alarm above (°C)', f.hi)), on.alarm, h('div', { class: 'grid' }, M.field('Every (minutes)', f.aMin), M.field('How many times', f.aN)));
    form.addEventListener('input', update); update();
    return h('div', {}, M.note('', h('strong', {}, 'FPort 85, hexadecimal, confirmed on. '), 'Each downlink is 11 bytes or less, because weak-signal sensors on the slowest data rate accept only 11 bytes.'),
      h('div', { class: 'two' }, form, M.card('Downlinks to send, in this order', out)), decoder('ff035802ff022c01', M.milesight.decode));
  }

  function dragino() {
    const f = { mode: M.select([['2', 'Rate of rise'], ['1', 'Low and high threshold'], ['0', 'Off'], ['x', 'Do not change']], '2'), every: num(60, 1, 255), change: num(7, 1, 255), tLow: num(4, -55, 125, .01), tHigh: num(44, -55, 125, .01), low: num(4, -55, 125), high: num(44, -55, 125), tdc: num(5, 1, 1440), port: num(2, 1, 223) };
    const c = { range: M.check('Send alarm range (ARTEMP)', true), led: M.check('LED alarm on', true), tdcOn: M.check('Set transmit interval', true), verify: M.check('Ask for the settings back', true), reset: M.check('Reset afterwards', false) };
    const out = h('div'), rise = h('div', {}, M.field('Alarm on a change of (°C)', f.change)), thr = h('div', { class: 'grid' }, M.field('Low (°C)', f.tLow), M.field('High (°C)', f.tHigh)), evF = M.field('Check every (seconds)', f.every);
    const update = () => {
      rise.hidden = f.mode.value !== '2'; thr.hidden = f.mode.value !== '1'; evF.hidden = !/[12]/.test(f.mode.value);
      const v = {}; for (const k in f) v[k] = f[k].value; for (const k in c) v[k] = c[k].input.checked;
      try { M.fill(out, lines(M.dragino.build(v).map(x => ({ title: x.title, hex: x.hex, note: x.at + (x.note ? '. ' + x.note : '') })), f.port.value)); } catch (e) { M.fill(out, M.note('bad', e.message)); }
    };
    const apply = v => { for (const k in v) if (c[k]) c[k].input.checked = v[k]; else f[k].value = v[k]; update(); };
    const form = M.card('Settings', h('div', { class: 'row' }, M.draginoPresets.map(p => M.button(p.name, () => apply(p.v)))), h('p'),
      M.field('Alarm mode', f.mode), evF, rise, thr, c.range, h('div', { class: 'grid' }, M.field('Range low (°C)', f.low), M.field('Range high (°C)', f.high)), c.led, c.tdcOn, M.field('Transmit every (minutes)', f.tdc), c.verify, c.reset, M.field('FPort', f.port, 'Dragino accepts most ports. 2 is the usual choice.'));
    form.addEventListener('input', update); form.addEventListener('change', update); update();
    return h('div', {}, M.note('bad', h('strong', {}, 'Not confirmed yet. '), 'Dragino downlinks have not been confirmed landing on a real sensor. Test one sensor and check its reply first.'),
      M.note('warn', 'Rate-of-rise alarms need the external probe plugged in. A sensor without a probe will not detect a rise. The change is measured from the last uploaded temperature, not from the last check.'),
      h('div', { class: 'two' }, form, M.card('Downlinks to send, one command each', out)), decoder('A5023C07', l => [M.dragino.decode(l)]));
  }

  M.tool({
    id: 'downlinks', name: 'Downlinks', lead: 'Build the hex commands that change sensor settings, and check commands before sending them.',
    render(root) {
      const a = milesight(), b = dragino(), swap = () => { a.hidden = pick.value !== 'em300'; b.hidden = !a.hidden; };
      const pick = M.select([['em300', 'Milesight EM300'], ['lht65', 'Dragino LHT65N']], 'em300', { save: 'downlink-device', onchange: () => swap() });
      root.append(M.field('Device', pick), a, b, M.card('How to send', M.steps([
        'Open the myDevices Console, then Device Registry.', 'Use Bulk Search and paste the device IDs. The Add sensors tab makes that list.', 'Select the devices, then Bulk Actions, then Send downlink command.', 'Paste one hex line, set the FPort, and for Milesight turn confirmed on. Send.', 'Repeat for each line, in order.', 'Wait for check-ins, then confirm the new settings on one sensor before calling the batch done.']),
        M.note('warn', h('strong', {}, 'Sensors only listen right after they send a reading. '), 'Each check-in takes one queued command, so a sensor that reports every 6 hours needs a day for four commands. Do not reset a sensor while a command is queued.')));
      swap();
    }
  });
})();
