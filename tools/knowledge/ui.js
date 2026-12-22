(function () {
  const M = globalThis.MDT, { h } = M;
  const block = b => typeof b === 'string' ? h('p', {}, b) : b.ul ? M.list(b.ul) : b.ol ? M.steps(b.ol) : b.h ? h('h4', {}, b.h) : b.warn ? M.note('warn', b.warn) : b.terms ? h('dl', {}, b.terms.map(([t, d]) => [h('dt', {}, h('strong', {}, t)), h('dd', {}, d)])) : b.diagram ? M.diagrams[b.diagram]() : b.chooser ? M.chooser() : null;
  const text = a => [a.title, a.tags || '', JSON.stringify(a.body)].join(' ').toLowerCase();
  M.tool({
    id: 'knowledge', name: 'Knowledge', lead: 'Short answers about myDevices, sensors and gateways.',
    render(root) {
      const q = M.input({ type: 'search', placeholder: 'offline, replace, battery…' }), list = h('div'), first = M.articles[0];
      const art = (a, open) => h('details', { class: 'fold', open }, h('summary', {}, a.title), h('div', {}, M.pill('Needs Insight Risk review', 'warn'), h('p'), a.body.map(block),
        a.sources && a.sources.length ? h('p', { class: 'muted' }, 'Source: ', a.sources.map(([t, u], i) => [i ? ', ' : '', M.link(u, t)])) : h('p', { class: 'muted' }, 'Source: team working knowledge, no public document.')));
      const draw = () => {
        const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), hit = M.articles.filter(a => words.every(w => text(a).includes(w)));
        if (words.length) return M.fill(list, h('p', { class: 'muted', role: 'status' }, M.plural(hit.length, 'article') + ' found'), hit.map((a, i) => art(a, i === 0)));
        M.fill(list, art(first, true), M.unique(M.articles.slice(1).map(a => a.group)).map(g => [h('h3', {}, g), M.articles.slice(1).filter(a => a.group === g).map(a => art(a, false))]));
      };
      q.addEventListener('input', draw); draw(); root.append(M.field('Search', q), list);
    }
  });
})();
