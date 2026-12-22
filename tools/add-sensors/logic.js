(function (root) {
  const M = root.MDT = root.MDT || {};
  const strip = s => s.replace(/[\s:.\-]/g, '');
  const isHex = s => /^[0-9a-f]+$/i.test(s);

  function classify(raw) {
    const text = raw.trim();
    if (/_retired/i.test(text)) return { raw: text, status: 'bad', reason: 'Already a retired ID' };
    const gw = /^eui[-:\s_]*/i.test(text) && !/^eui$/i.test(text);
    const hex = strip(gw ? text.replace(/^eui[-:\s_]*/i, '') : text.replace(/^0x/i, ''));
    if (!isHex(hex)) return { raw: text, status: 'bad', reason: 'Not an ID (only 0-9 and A-F are allowed)' };
    if (hex.length !== 16) return { raw: text, status: 'bad', reason: 'Wrong length: ' + hex.length + ' characters, needs 16' };
    return { raw: text, status: 'ok', kind: gw ? 'gateway' : 'sensor', id: (gw ? 'eui-' : '') + hex.toLowerCase() };
  }

  /* One separated piece can hold one ID, an ID with gaps, or several IDs. */
  function pieces(chunk) {
    const t = chunk.trim(); if (!t) return [];
    const words = t.split(/\s+/);
    if (words.length === 1) return [t];
    const body = t.replace(/^eui[-:\s]*/i, '');
    if (isHex(strip(body)) && strip(body).length === 16) return [t];
    // several IDs written as spaced byte pairs: 24 e1 24 ...
    if (words.every(w => /^[0-9a-f]{2}$/i.test(w)) && words.length % 8 === 0) {
      const out = []; for (let i = 0; i < words.length; i += 8) out.push(words.slice(i, i + 8).join('')); return out;
    }
    return words;
  }

  /* Any format in; {items, valid, duplicates, invalid} out. */
  M.parseIds = text => {
    const items = String(text || '').split(/[\n\r,;\t|"'<>()\[\]]+/).flatMap(pieces).map(classify);
    const seen = new Set();
    for (const i of items) if (i.status === 'ok') { if (seen.has(i.id)) { i.status = 'duplicate'; i.reason = 'Repeated, kept once'; } else seen.add(i.id); }
    return {
      items, valid: items.filter(i => i.status === 'ok'),
      duplicates: items.filter(i => i.status === 'duplicate'), invalid: items.filter(i => i.status === 'bad')
    };
  };
  M.showId = (id, upper) => upper && !/^eui-/i.test(id) ? id.toUpperCase() : id;
})(typeof globalThis !== 'undefined' ? globalThis : this);
