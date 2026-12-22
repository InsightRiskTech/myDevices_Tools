(function (root) {
  const M = root.MDT = root.MDT || {};
  /* ctx: {devices:[key], phase, conditions, region, audience} */
  M.suggestReports = ctx => {
    const devs = M.config.devices.filter(d => ctx.devices.includes(d.key));
    const who = n => n === 'any' ? devs : devs.filter(d => d.can.includes(n));
    return M.reports.map(r => {
      const missing = r.needs.filter(n => !who(n).length), why = [];
      let score = r.base;
      if (!missing.length) { score += 3; if (!r.needs.includes('any')) why.push('Uses ' + M.unique(r.needs.flatMap(who).map(d => d.model)).join(', ')); }
      if (ctx.phase && (r.phases || []).includes(ctx.phase)) { score += 2; why.push('Fits the phase: ' + ctx.phase); }
      const c = (r.conditions || []).filter(x => (ctx.conditions || []).includes(x)); if (c.length) { score += 2 * c.length; why.push('Site condition: ' + c.join(', ')); }
      if (ctx.region && (r.regions || []).includes(ctx.region)) { score += 2; why.push('Region: ' + ctx.region); }
      if (ctx.audience && (r.audience || []).includes(ctx.audience)) { score += 1; why.push('Suits this reader: ' + ctx.audience); }
      if (r.check) why.push('Check data first');
      return { report: r, score: missing.length ? score - 10 : score, why, missing, needs: r.needs.map(n => n === 'any' ? 'Any reporting device' : n + ' readings') };
    }).sort((a, b) => b.score - a.score || a.report.title.localeCompare(b.report.title));
  };

  M.reportColumns = [{ key: 'title', title: 'Title', required: true }, { key: 'link', title: 'Link', alias: ['URL'] }, { key: 'company', title: 'Company' },
    { key: 'locations', title: 'Locations covered', alias: ['Locations', 'Location', 'Site'], hint: 'names separated by semicolons, or "all" for the whole company' }, { key: 'visibility', title: 'Visibility', alias: ['Shared with'] }, { key: 'owner', title: 'Owner' }, { key: 'updated', title: 'Last updated', alias: ['Updated'] }];
  const all = r => M.splitList(r.locations).some(l => /^(all|\*|all (sites|locations))$/i.test(l));
  M.reportsFor = (reports, site) => { const s = M.clean(site).toLowerCase(); return s ? reports.filter(r => all(r) || M.splitList(r.locations).some(l => { const x = l.toLowerCase(); return x === s || x.split(' / ').includes(s) || s.split(' / ').includes(x); })) : []; };

  M.reportPrompt = o => {
    const r = o.report, reader = { 'internal team': 'our internal team, who know the system', contractor: 'the contractor on site, who needs plain words and clear actions', insurer: 'an insurer, who needs facts, dates and evidence, and no speculation' }[o.audience];
    return ['Create a report called “' + r.title + '” using the myDevices connection.', '',
      'Site: ' + (o.site || '[ask me which site]'), 'Dates: ' + (o.from && o.to ? o.from + ' to ' + o.to : '[ask me for the dates]'), 'Reader: ' + reader, '',
      'What I want: ' + r.ask, '', 'Sections, in this order:', ...o.sections.map(s => '- ' + s), '',
      'Before you build it:', '1. Check which data actually exists for this site and these dates. Tell me what you found.', '2. If something is missing, say so in the report. Never estimate or fill in readings.',
      ...(r.check ? ['3. This report depends on leak or water flow data. Check that first. If it is available only as raw reading exports, tell me before building a live report.'] : []), '',
      'Known limits:', ...M.reportLimits.map(l => '- ' + l), '',
      'In the report: state the exact dates covered, the site’s time zone, and how many devices are included.', '',
      'Then: show me a preview. Do not save or share anything until I say yes. When you ask, tell me who will be able to see it.'].join('\n');
  };
  M.listReportsPrompt = () => M.claudeTablePrompt && M.claudeTablePrompt('list every saved AI report (myDevices calls these “Sites”) that I can see.', M.reportColumns);
})(typeof globalThis !== 'undefined' ? globalThis : this);
