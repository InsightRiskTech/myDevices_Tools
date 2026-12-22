/* node tests/run.js */
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
['config.js', 'shared/core.js', 'shared/monday.js', 'tools/add-sensors/logic.js', 'tools/users/logic.js', 'tools/new-client/logic.js', 'tools/downlinks/logic.js', 'tools/alerts/logic.js', 'tools/ai-reports/library.js', 'tools/ai-reports/logic.js', 'tools/site-check/logic.js', 'tools/retire/logic.js', 'tools/knowledge/articles.js'].forEach(f => require(path.join(root, f)));
const M = globalThis.MDT, { board } = require('./fixtures');
let ok = 0, bad = 0; const jobs = [];
const test = (name, fn) => jobs.push(async () => { try { await fn(); ok++; } catch (e) { bad++; console.log('FAIL ' + name + '\n  ' + e.message.split('\n').slice(0, 12).join('\n  ')); } });
const eq = assert.deepEqual, A = '24e124000000abc1', B = '24e124000000abc2';

test('Milesight encoders match the documented hex', () => {
  const m = M.milesight;
  eq([m.report(600), m.report(21600), m.collect(300), m.storage(true), m.retransmit(true), m.retransmitEvery(600), m.threshold(1, 41), m.alarm(5, 5)],
    ['ff035802', 'ff036054', 'ff022c01', 'ff6801', 'ff6901', 'ff6a005802', 'ff060c0a009a0100000000', 'ff0611000000002c010500']);
  eq([m.report(1200), m.threshold(15, 30), m.alarm(1, 2)], ['ff03b004', 'ff060c96002c0100000000', 'ff0611000000003c000200']); // from the Milesight guide
  assert.equal(m.threshold(-10, 5), 'ff060c9cff320000000000');
});
test('Milesight packing and limits', () => {
  const m = M.milesight, c = [m.report(21600), m.collect(300), m.storage(true), m.retransmit(true), m.retransmitEvery(600), m.threshold(1, 41), m.alarm(5, 5)], p = m.pack(c);
  assert.equal(p.join(''), c.join('')); assert(p.every(x => x.length / 2 <= 11)); assert.equal(p[0], 'ff036054ff022c01ff6801');
  assert.throws(() => m.report(70000)); assert.throws(() => m.report('')); assert.throws(() => m.threshold(41, 1));
});
test('Milesight decoder', () => {
  const t = h => M.milesight.decode(h).map(x => x.text).join('|');
  assert.match(t('ff036054ff022c01'), /360 min.*5 min/); assert.match(t('FF 06 0C 0A 00 9A 01 00 00 00 00'), /below 1 C .*above 41 C/);
  assert.match(t('ff0611000000002c010500'), /300 s \(5 min\), 5 times/); assert(M.milesight.decode('ff0360')[0].bad); assert(M.milesight.decode('zz')[0].bad); assert(M.milesight.decode('aa')[0].bad);
});
test('Dragino standard set, threshold and decoder', () => {
  const d = M.dragino;
  eq(d.build({ ...M.draginoPresets[0].v, verify: true }).map(x => x.hex), ['A5023C07', 'A70004002C', '3601', '0100012C', 'A5FF']);
  eq(d.build({ mode: '1', every: 10, tLow: 45, tHigh: 105 }).map(x => x.hex), ['A5010A11942904']); // from the Dragino manual
  eq(d.build({ mode: 'x', range: true, low: -5, high: 10 }).map(x => x.hex), ['A7FFFB000A']);
  assert.match(d.decode('A5023C07').text, /60 s, alarm on 7/); assert.match(d.decode('A7FFFB000A').text, /-5 to 10/); assert.match(d.decode('0100012C').text, /300 s/); assert(d.decode('A502').bad);
  assert.throws(() => d.build({ mode: '2', every: 300, change: 7 }));
});
test('ID parser: every format', () => {
  const p = M.parseIds('24:E1:24:00:00:00:AB:C1, 24-e1-24-00-00-00-ab-c2\n24E124000000ABC1;24e1 2400 0000 abc3\neui-0000000000000A01 xyz 24e1240000');
  eq(p.valid.map(v => v.id), [A, B, '24e124000000abc3', 'eui-0000000000000a01']); assert.equal(p.duplicates.length, 1); assert.equal(p.invalid.length, 2);
  assert.match(p.invalid.map(x => x.reason).join(), /Wrong length: 10/);
  eq(M.parseIds(A + ' ' + B).valid.map(v => v.id), [A, B]);
  assert.equal(M.parseIds('24 E1 24 00 00 00 AB C1 24 E1 24 00 00 00 AB C2').valid.length, 2);
  assert.equal(M.parseIds('24E124000000ABC1ff').invalid.length, 1); assert.match(M.parseIds(A + '_retiredX260101').invalid[0].reason, /retired/);
});
test('names', () => {
  assert.equal(M.namePattern('{location} {type} {last5} {date} {n}', { id: A, type: 'Leak', date: '260131', location: 'L1', n: 2 }), 'L1 Leak 0ABC1 260131 2');
  eq(M.unknownTokens('{last5} {foo}'), ['{foo}']);
});
test('retired IDs', () => {
  assert.equal(M.retiredId(A, 'Sample Tower', '260131'), A + '_retiredSampleTower260131'); assert.equal(M.dayToYmd('2026-01-31'), '260131');
  assert.throws(() => M.retiredId(A, ' ', '260131')); assert.throws(() => M.retiredId(A, 'X', ''));
});
test('CSV: safe export and import', () => {
  eq(['=1+1', '+SUM(A1)', '-cmd', '@x', '-5', '+15550100000', '+1 (555) 010-0000', '3.5', ' =A1'].map(M.safeCell), ["'=1+1", "'+SUM(A1)", "'-cmd", "'@x", '-5', '+15550100000', '+1 (555) 010-0000', '3.5', "' =A1"]);
  const rows = [['a,b', 'line\n2'], ['say "hi"', '=x']]; eq(M.parseCSV(M.toCSV(['H1', 'H2'], rows)).slice(1), rows);
  eq(M.readTable('Email\tFull name\na@example.com\tPat', M.userColumns).rows[0].name, 'Pat');
});
test('email extractor', () => {
  const r = M.extractEmails('To: Pat <Pat@Example.com>; (sam@sub.example.org), "no-reply@example.net" x@us.monday.com pat@example.com. staff@inside.example', { dropAutomated: true, automated: 'monday.com', dropInternal: true, internal: '@inside.example' });
  eq(r.kept, ['pat@example.com', 'sam@sub.example.org']); assert.equal(r.left.length, 3);
});
test('users', () => {
  const { good, problems } = M.checkUsers(M.readUsers('Pat Example, PAT@example.com, 555-010-0000, can view\npat@example.com\nSam, sam@bad\nLee <lee@example.com> 12'), { permission: 'Can View', sites: 'S1' });
  eq(good.map(u => [u.email, u.phone, u.permission]), [['pat@example.com', '+15550100000', 'Can View'], ['lee@example.com', '', 'Can View']]); assert(problems.length >= 2);
  assert.equal(M.normPhone('+44 20 7946 0000'), '+442079460000'); assert.equal(M.normPhone('123'), null); assert(!M.validEmail('a..b@example.com'));
});
test('readings from duration', () => {
  eq([M.readingsFor(2160, 5), M.readingsFor(2160, 240), M.readingsFor(5, 10), M.readingsFor(30, 20), M.readingsFor(0, 5)], [432, 9, 1, 2, null]);
  const t = M.timing({ name: 'X (36 hours)' }, { readings: 9 }, 10); assert.equal(t.want, 2160); assert.equal(t.readings, 216); assert.match(t.warn, /1.5|90 minutes/);
  assert.equal(M.timing({ name: 'X (36 hours)' }, { readings: 9 }, 240).warn, '');
});
test('heat index against the NWS chart', () => {
  [[80, 40, 80], [90, 50, 95], [90, 70, 105], [96, 50, 108], [100, 50, 118], [110, 40, 136], [86, 90, 105]].forEach(([t, r, hi]) => assert(Math.abs(M.heatIndex(t, r) - hi) <= 1.3, t + '/' + r + ' gave ' + M.heatIndex(t, r)));
  const t = M.airTempFor(90, 50); assert(M.heatIndex(t, 50) >= 90 && M.heatIndex(t - 0.2, 50) < 90);
});
test('board mapping handles blanks, placeholders and odd rows', () => {
  const b = M.boardToRules(board); eq(b.missing, []); assert.equal(b.rules.length, 6); assert.equal(b.unfinished.length, 1);
  eq(b.rules.map(r => r.hazard), ['leak', 'hum-high', 'freeze-warn', 'freeze-crit', 'ror', 'ah-domestic']);
  assert.equal(b.rules[0].setups[0].durationMin, 7); eq(b.rules[0].regions, ['Midwest', 'Northeast']); eq(b.rules[0].conditions, ['Temporary Water Line']);
  assert.equal(b.rules[1].checks.length, 1); assert.equal(b.rules[2].setups[0].unit, '°F'); assert.match(b.rules[5].setups[0].deviceRules, /5am/); assert.equal(b.unfinished[0].setups[0].deviceRules, '');
  eq(M.boardToRules({ ...board, columns: board.columns.filter(c => c.title !== 'Unit') }).missing, ['Unit']);
});
const ctx = { region: 'Midwest', conditions: [], months: [], phase: '', devices: [{ key: 'em300sld', count: 4, interval: 240 }, { key: 'r311w', count: 1 }] };
test('rule matching and suggestions', () => {
  const rules = M.boardToRules(board).rules, s = M.suggestAlerts(rules, ctx), names = s.items.map(i => i.name).join('|');
  assert.match(names, /Leak, spot/); assert.match(names, /Low Temperature, spot/); assert.doesNotMatch(names, /Humidity/); assert.match(names, /Sensor offline, EM300-SLD/); assert.match(names, /Sensor offline, R311W/);
  const so = s.items.find(i => i.hazard === 'sensor-offline'); assert.match(so.timing.text, /24 hours/); assert.match(so.notify, /Log only/); const go = M.suggestAlerts([], { ...ctx, devices: [{ key: 'gateway' }] }).items[0]; assert.match(M.alertSteps([go]), /4 hours[\s\S]*Notify: Everyone/);
  eq(s.noStandard, ['Netvox R311W (leak)']); assert(s.gaps.some(g => /low humidity/i.test(g))); assert(s.gaps.some(g => /gateway/i.test(g)));
  assert.doesNotMatch(M.suggestAlerts(rules, { ...ctx, region: 'Great Plains' }).items.map(i => i.name).join(), /Low Temp/);
  assert.match(M.suggestAlerts(rules, { ...ctx, region: 'Great Plains', conditions: ['Freeze Risk'] }).items.map(i => i.name).join(), /Low Temp/);
  const all = { regions: ['Midwest'], conditions: ['Finish wood on site'], months: [], phases: [], match: 'all' };
  assert.equal(M.matchRule(all, ctx).applies, false); assert.equal(M.matchRule(all, { ...ctx, conditions: ['Finish wood on site'] }).applies, true);
});
test('missing-alert comparison', () => {
  const items = M.suggestAlerts(M.boardToRules(board).rules, ctx).items;
  const cur = M.readTable('Alert name,Device model,Reading,Above,Below,Readings before publish,Enabled\nLeak lobby,Milesight EM300-SLD,Leak,,,,on\nLow temp,EM300-SLD,Temperature,,50,3,on\nVery low temp critical,EM300-SLD,Temperature,,21,3,off\nOdd one,UC300,Flow,9,,,on', M.alertColumns).rows;
  const r = M.compareAlerts(items, cur), st = n => r.results.find(x => x.name.includes(n)).state;
  eq([st('Leak, spot'), st('SAMPLE Low'), st('Significantly'), st('offline, EM300')], ['present', 'different', 'turned off', 'missing']); eq(r.extra.map(e => e.name), ['Odd one']);
});
test('designer CSV round trip, board layout and coverage', () => {
  const r = { ...M.blankRule(), id: 'S1', name: 'SAMPLE', hazard: 'hum-low', regions: ['Midwest', 'Southeast / Gulf'], months: ['Jan'], status: 'proposed', setups: [{ model: 'EM300-SLD', reading: 'Humidity', below: 33, unit: '%', durationMin: 60 }, { model: 'LHT65N', reading: 'Humidity', below: 33, unit: '%', durationMin: 60 }] };
  const [h, rows] = M.rulesToTable([r]), back = M.tableToRules(M.toCSV(h, rows)); eq(back.problems, []); assert.equal(back.rules.length, 1); assert.equal(back.rules[0].setups.length, 2); eq(back.rules[0].regions, r.regions); assert.equal(back.rules[0].setups[1].below, 33);
  assert.equal(M.rulesToBoard([r])[1].length, 2);
  const c = (dim, v, rs = [r]) => M.coverage(rs, M.hazard('hum-low'), dim, v).state;
  eq([c('region', 'Midwest'), c('region', 'Northeast'), c('region', 'Midwest', [{ ...r, status: 'approved' }]), c('device', 'lwl04'), c('device', 'em300zld')], ['partial', 'gap', 'covered', 'none', 'gap']);
});
test('report suggestions, coverage and prompts', () => {
  const s = M.suggestReports({ devices: ['uc300', 'gateway'], conditions: ['Charged Water Lines'], phase: 'Rough-in' }); assert.equal(s[0].report.id, 'water'); assert(s.find(x => x.report.id === 'leaks').missing.includes('leak'));
  assert(M.suggestReports({ devices: ['lht65'], conditions: ['Finish wood on site'], phase: 'Finishes' }).slice(0, 3).some(x => x.report.id === 'finish'));
  const reps = [{ title: 'a', locations: 'Sample Tower; Annex' }, { title: 'b', locations: 'all' }]; eq(M.reportsFor(reps, 'annex').length, 2); eq(M.reportsFor(reps, 'Other').length, 1);
  M.reports.forEach(r => { const p = M.reportPrompt({ report: r, site: 'S', from: '2026-01-01', to: '2026-01-02', audience: 'insurer', sections: r.sections }); assert.match(p, /preview/); assert.match(p, /30 days/); assert.equal(/Check that first/.test(p), !!r.check); });
});
test('site check', () => {
  const now = Date.parse('2026-01-31T12:00:00Z'), row = (name, id, type, seen, alerts) => ({ name, id, type, seen, alerts }), o = { now, sensorHours: 24, gatewayHours: 4, pattern: '{location} {type} {last5}' };
  const r = M.siteCheck([row('Lobby Leak 0ABC1', A, 'EM300-SLD', '2026-01-31T00:00:00Z', 'on'), row('bad', B, 'LHT65N', '2026-01-29T00:00:00Z', 'off'), row('GW', 'eui-0000000000000a01', '', '2026-01-31T06:00:00Z', 'on')], { ...o, required: [A, '24e124000000abc9'] });
  eq(r.devices.map(d => d.issues.length), [0, 3, 1]); eq(r.missing, ['24e124000000abc9']); assert.equal(r.complete, false);
  assert.equal(M.siteCheck([row('Lobby Leak 0ABC1', A, 'EM300-SLD', '2026-01-31T00:00:00Z', 'on')], o).complete, true);
});
test('setup sheet: gaps, order and nothing personal stored', () => {
  const s = { ...M.blankSetup(), company: 'Sample Co', locations: [{ name: 'L1', parent: 'Tower', tz: 'America/Chicago' }, { name: 'Tower', address: 'x', tz: 'America/Chicago' }], contacts: [{ name: 'Pat', email: 'pat@example.com' }], responsible: 'Robin' };
  const c = M.setupChecklist(s).join('\n'); assert(c.indexOf('location: Tower (') < c.indexOf('location: Tower / L1')); assert.doesNotMatch(JSON.stringify(M.setupForStorage(s)), /pat@|Robin/); assert(M.setupGaps(s).includes('Planned devices'));
  assert.match(M.setupPrompt({ ...s, mode: 'existing' }), /existing one/);
});
test('sign-in gate', async () => {
  const real = globalThis.fetch; let calls = [];
  const reply = (status, json) => { globalThis.fetch = async (url, o) => { calls.push([url, o]); return { status, json: async () => json }; }; };
  const { items, ...b } = board, no = (tok, re) => assert.rejects(M.auth.signIn(tok), e => e instanceof M.GateError && re.test(e.message) && !e.message.includes(tok || '~'));
  await no('', /Enter/); reply(401, {}); await no('t1', /did not accept/); reply(200, { data: { boards: [] } }); await no('t2', /cannot open/); reply(200, { errors: [{ message: 'x' }] }); await no('t3', /error/); assert(!M.board);
  globalThis.fetch = async () => { throw new TypeError('x'); }; await no('t4', /could not reach/); assert(!M.board);
  calls = []; globalThis.fetch = async (url, o) => { calls.push([url, o]); return { status: 200, json: async () => /next_items/.test(o.body) ? { data: { next_items_page: { cursor: null, items: items.slice(3) } } } : { data: { boards: [{ ...b, items_page: { cursor: 'c', items: items.slice(0, 3) } }] } } }; };
  await M.auth.signIn('t5'); assert.equal(M.board.items.length, 7); assert(calls.every(c => c[0] === 'https://api.monday.com/v2' && c[1].headers.Authorization === 't5')); M.auth.signOut(); assert(!M.board); globalThis.fetch = real;
});
test('code safety: no HTML injection points, no logging, one network call, article sources are https', () => {
  const files = []; const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => f.name[0] !== '.' && f.name !== 'tests' && (f.isDirectory() ? walk(path.join(d, f.name)) : /\.js$/.test(f.name) && files.push(path.join(d, f.name)))); walk(root);
  const src = files.map(f => fs.readFileSync(f, 'utf8')).join('\n');
  assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|console\./); assert.equal(src.match(/\bfetch\(/g).length, 1);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); files.forEach(f => assert(html.includes('"' + path.relative(root, f) + '"'), f + ' is not in index.html'));
  M.articles.forEach(a => (a.sources || []).forEach(s => assert.match(s[1], /^https:/))); assert.equal(new Set(M.articles.map(a => a.id)).size, M.articles.length);
});
(async () => { for (const j of jobs) await j(); console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0); })();
