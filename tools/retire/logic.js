(function (root) {
  const M = root.MDT = root.MDT || {};
  M.siteTag = s => M.clean(s).normalize('NFD').replace(/[^A-Za-z0-9 ]+/g, '').split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');
  M.retiredId = (id, site, ymd) => {
    const tag = M.siteTag(site);
    if (!tag) throw new RangeError('Enter a site short name');
    if (!/^\d{6}$/.test(ymd)) throw new RangeError('Choose a date');
    return id + '_retired' + tag + ymd;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
