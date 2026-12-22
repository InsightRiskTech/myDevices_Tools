(function () {
  const M = globalThis.MDT, { h } = M, C = M.config;
  let views, fromSetup, choose;
  const blank = o => [['', 'Choose…'], ...o.map(x => [x, x])];

  function active() {
    let reports = []; const site = M.input({ placeholder: 'Sample Tower' }), sites = M.area({ rows: 3, placeholder: 'SAMPLE\nSample Tower\nSample Annex' }), out = h('div');
    const update = () => {
      if (!reports.length) return M.fill(out);
      const hits = M.reportsFor(reports, site.value), names = M.splitList(sites.value), none = names.filter(n => !M.reportsFor(reports, n).length);
      const show = l => M.table(['Report', 'Locations', 'Visibility', 'Owner', 'Updated'], l.map(r => [/^https:\/\//i.test(r.link) ? M.link(r.link, r.title) : r.title, r.locations, r.visibility, r.owner, r.updated]));
      M.fill(out, site.value ? M.card('Reports covering ' + site.value, hits.length ? show(hits) : M.note('warn', 'No report covers this site.')) : null,
        names.length ? M.card('Sites with no report', none.length ? M.list(none) : M.note('ok', 'Every site in the list has a report.')) : null, M.card('All imported reports', show(reports)));
    };
    [site, sites].forEach(e => e.addEventListener('input', update));
    return h('div', {}, M.card('Load reports', M.importer({ label: 'Saved reports', columns: M.reportColumns, file: 'reports-template.csv', sample: [['SAMPLE Weekly summary', 'https://example.com/report', 'Sample Builders', 'Sample Tower; Sample Annex', 'Company', 'Pat Sample', '2026-01-15']], ask: 'list every saved AI report (myDevices calls these “Sites”) that I can see.', onRows: r => { reports = r; update(); } }), h('p', { class: 'muted' }, 'This shows only what you import. A live list needs a later phase.')),
      M.card('Look up', M.field('Which reports cover this site?', site), M.field('Your sites, one per line', sites, 'Shows which ones have no report.')), out);
  }

  function ideas() {
    const site = M.input({ placeholder: 'Sample Tower' }), dev = M.checks('Devices on site', C.devices.map(d => [d.key, d.label]), [], () => update()), phase = M.select(blank(C.phases), '', { onchange: () => update() }), region = M.select(blank(C.regions), '', { onchange: () => update() });
    const cond = M.checks('Site conditions', C.conditions, [], () => update()), paste = M.input({ placeholder: 'EM300-SLD, LHT65N, UC300' }), out = h('div');
    paste.addEventListener('input', () => { dev.set(C.devices.filter(d => paste.value.split(/[,;]+/).some(x => d.match.test(x))).map(d => d.key)); update(); });
    const update = () => {
      const ctx = { devices: dev.values(), phase: phase.value, conditions: cond.values(), region: region.value };
      if (!ctx.devices.length) return M.fill(out, h('p', { class: 'muted' }, 'Choose the devices on site to rank report ideas.'));
      const list = M.suggestReports(ctx);
      M.fill(out, list.map((s, i) => h('details', { class: 'fold', open: i < 3 }, h('summary', {}, s.report.title + ' ', s.missing.length ? M.pill('Missing data', 'bad') : i < 3 ? M.pill('Best fit', 'ok') : null, s.report.check ? M.pill('Check data first', 'warn') : null),
        h('div', {}, h('p', {}, s.report.why), M.list([s.why.length ? 'Fits because: ' + s.why.join('. ') : null, 'Needs: ' + s.needs.join(', '), s.missing.length ? 'Missing here: ' + s.missing.map(x => x + ' readings').join(', ') : 'Nothing missing for these devices'].filter(Boolean)),
          h('div', { class: 'row' }, M.button('Build the prompt', () => choose(s.report.id, site.value), 'primary'), s.report.link ? M.link(s.report.link, 'myDevices example') : null)))),
        h('details', { class: 'fold' }, h('summary', {}, 'myDevices examples that do not fit our sites'), h('div', {}, M.reportsNotRelevant.map(g => h('p', {}, h('strong', {}, g.name), ': only with ' + g.needs + ' on site. ', g.links.map(([t, u], n) => [n ? ', ' : '', M.link(u, t)]))))));
    };
    fromSetup = s => { site.value = s.siteName || ''; dev.set(M.deviceRows(s).map(d => d.key)); phase.value = s.phase || ''; region.value = C.stateRegion[s.state] || ''; cond.set(s.conditions); update(); };
    update();
    return h('div', {}, M.card('About the site', h('div', { class: 'grid' }, M.field('Site', site), M.field('Phase', phase), M.field('Region', region), M.field('Paste device models', paste, 'Ticks the boxes below.')), dev, cond), out);
  }

  function builder() {
    const pick = M.select(M.reports.map(r => [r.id, r.title]), 'health', { onchange: () => sec() }), site = M.input({ placeholder: 'Sample Tower' }), who = M.select(['internal team', 'contractor', 'insurer'], 'internal team');
    const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return M.isoDay(d); }, from = M.input({ type: 'date', value: day(7) }), to = M.input({ type: 'date', value: day(1) }), secBox = h('div'), out = h('div'); let secs;
    const cur = () => M.reports.find(r => r.id === pick.value);
    const update = () => { const r = cur(), old = (Date.now() - Date.parse(from.value)) / 864e5; M.fill(out, from.value && to.value && to.value < from.value ? M.note('bad', 'The end date is before the start date.') : null, r.check ? M.note('warn', 'Check data first: leak and flow data may not be available to a live report.') : null, old > 30 && /alert|leak|noisy|weekly|monthly|event/i.test(r.title) ? M.note('warn', 'Alert details go back only about 30 days. Earlier dates will have daily counts only.') : null,
      M.output('Prompt for Claude', M.reportPrompt({ report: r, site: site.value, from: from.value, to: to.value, audience: who.value, sections: secs.values().length ? secs.values() : r.sections }), { hint: 'Paste into Claude with the myDevices connection on.' })); };
    const sec = () => { secs = M.checks('Sections', cur().sections, cur().sections, update); M.fill(secBox, secs); update(); };
    choose = (id, s) => { views.show(2); pick.value = id; if (s) site.value = s; sec(); views.scrollIntoView(); };
    [site, from, to].forEach(e => e.addEventListener('input', update)); who.addEventListener('change', update); sec();
    return h('div', {}, M.card('Choose', h('div', { class: 'grid' }, M.field('Report', pick), M.field('Site', site), M.field('From', from), M.field('To', to), M.field('Who will read it', who)), secBox, out));
  }

  M.tool({
    id: 'ai-reports', name: 'AI reports', lead: 'Find, choose and request the live report pages that Claude makes in myDevices.',
    receive(p) { if (p.setup) { views.show(1); fromSetup(p.setup); } },
    render(root) {
      root.append(M.note('', 'AI reports are live pages saved in the myDevices app. You create one by asking Claude, connected to myDevices, in plain English. A saved report uses each viewer’s own access, so sharing it does not reveal sites they cannot see.'),
        h('details', { class: 'fold' }, h('summary', {}, 'Known data limits'), h('div', {}, M.list(M.reportLimits))));
      views = M.views('Report tools', [['Active reports', active()], ['Ideas for a site', ideas()], ['Prompt builder', builder()]]); root.append(views);
    }
  });
})();
