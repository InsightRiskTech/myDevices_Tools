/* Shared helpers. The first half is pure and runs in Node; the second half needs a page. */
(function (root) {
  const M = root.MDT = root.MDT || {};
  M.tools = {};
  M.tool = def => { M.tools[def.id] = def; };

  /* ---------- text ---------- */
  M.clean = v => String(v == null ? '' : v).replace(/\u00a0/g, ' ').trim();
  M.normTitle = v => M.clean(v).toLowerCase().replace(/[^a-z0-9]+/g, '');
  M.splitList = v => M.clean(v).split(/[;|\n]+/).map(M.clean).filter(Boolean);
  M.plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  M.unique = list => [...new Set(list)];
  M.ymd = d => {
    const p = n => String(n).padStart(2, '0');
    return String(d.getFullYear()).slice(-2) + p(d.getMonth() + 1) + p(d.getDate());
  };
  M.isoDay = d => '20' + M.ymd(d).replace(/(..)(..)(..)/, '$1-$2-$3');
  M.dayToYmd = iso => /^\d{4}-\d\d-\d\d$/.test(iso || '') ? iso.slice(2).replace(/-/g, '') : '';

  /* ---------- CSV ---------- */
  const isNumber = s => /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s);
  const isPhone = s => /^\+\d[\d\s().-]{6,}$/.test(s);
  /* A spreadsheet runs cells that start with = + - @ (or a tab/return) as formulas. */
  M.safeCell = v => {
    const s = String(v == null ? '' : v);
    if (/^[\t\r\n]/.test(s) || (/^\s*[=+\-@]/.test(s) && !isNumber(s.trim()) && !isPhone(s.trim()))) return "'" + s;
    return s;
  };
  M.toCSV = (headers, rows) => [headers, ...rows].map(r => r.map(c => {
    const s = M.safeCell(c);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n') + '\r\n';

  M.parseCSV = text => {
    const src = String(text || '').replace(/^\uFEFF/, '');
    const first = src.split(/\r?\n/, 1)[0];
    const count = c => first.split(c).length - 1;
    const sep = count('\t') ? '\t' : count(';') > count(',') ? ';' : ',';
    const rows = []; let row = [], cell = '', q = false, wasQ = false;
    const endCell = () => {
      let c = wasQ ? cell : cell.trim();
      if (/^'\s*[=+\-@]/.test(c)) c = c.slice(1);   // undo our own neutralizing
      row.push(c); cell = ''; wasQ = false;
    };
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) {
        if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"' && !cell.trim()) { q = true; wasQ = true; cell = ''; }
      else if (c === sep) endCell();
      else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; endCell(); rows.push(row); row = []; }
      else cell += c;
    }
    if (cell || row.length) { endCell(); rows.push(row); }
    return rows.filter(r => r.some(c => M.clean(c)));
  };

  /* columns: [{key, title, alias:[...]}]. Returns {rows:[{key:value}], missing:[title], hasHeader} */
  M.readTable = (text, columns) => {
    const raw = M.parseCSV(text);
    if (!raw.length) return { rows: [], missing: [], hasHeader: false };
    const names = c => [c.title, c.key, ...(c.alias || [])].map(M.normTitle);
    const head = raw[0].map(M.normTitle);
    const index = {}; const taken = new Set();
    for (const c of columns) {
      const i = head.findIndex((h, n) => h && !taken.has(n) && names(c).includes(h));
      if (i >= 0) { index[c.key] = i; taken.add(i); }
    }
    const hasHeader = Object.keys(index).length > 0;
    const body = hasHeader ? raw.slice(1) : raw;
    if (!hasHeader) columns.forEach((c, i) => { index[c.key] = i; });
    return {
      hasHeader,
      missing: hasHeader ? columns.filter(c => c.required && !(c.key in index)).map(c => c.title) : [],
      rows: body.map(r => Object.fromEntries(columns.map(c => [c.key, M.clean(r[index[c.key]])])))
    };
  };

  /* ---------- names ---------- */
  M.namePattern = (pattern, v) => String(pattern || '').replace(/\{(\w+)\}/g, (all, k) => {
    const id = String(v.id || '').replace(/^eui-/i, '');
    const map = {
      last4: id.slice(-4).toUpperCase(), last5: id.slice(-5).toUpperCase(), last6: id.slice(-6).toUpperCase(),
      type: v.type, date: v.date, location: v.location, site: v.site, name: v.name, n: v.n, nn: String(v.n || '').padStart(2, '0')
    };
    return k in map ? String(map[k] == null ? '' : map[k]) : all;
  }).replace(/\s+/g, ' ').trim();
  M.unknownTokens = p => (String(p || '').match(/\{(\w+)\}/g) || [])
    .filter(t => !/^\{(last4|last5|last6|type|date|location|site|name|n|nn)\}$/.test(t));

  if (typeof document === 'undefined') return;

  /* ---------- storage: this browser only ---------- */
  const P = 'mdt:';
  M.store = {
    get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    clear() {
      try {
        Object.keys(localStorage).filter(k => k.startsWith(P) && k !== P + 'token').forEach(k => localStorage.removeItem(k));
      } catch (e) { /* storage unavailable */ }
    }
  };

  /* ---------- DOM: everything goes in as text, never as HTML ---------- */
  const SVG = 'http://www.w3.org/2000/svg';
  const add = (el, kids) => { for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k)); return el; };
  const setAttrs = (el, attrs) => {
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (['value', 'checked', 'selected', 'disabled', 'open'].includes(k)) el[k] = v;
      else if (k === 'href' && !/^(https:\/\/|#|\.{0,2}\/)/i.test(v)) continue;   // no javascript: links
      else el.setAttribute(k, v === true ? '' : v);
    }
    return el;
  };
  const h = M.h = (tag, attrs, ...kids) => add(setAttrs(document.createElement(tag), attrs), kids);
  M.svg = (tag, attrs, ...kids) => add(setAttrs(document.createElementNS(SVG, tag), attrs), kids);
  M.fill = (el, ...kids) => { el.replaceChildren(); return add(el, kids); };
  M.link = (url, text) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text || url);

  let uid = 0;
  M.field = (label, control, hint) => {
    const id = control.id || (control.id = 'mdt-f' + (++uid));
    const hintEl = hint ? h('small', { id: id + '-h' }, hint) : null;
    if (hint) control.setAttribute('aria-describedby', id + '-h');
    return h('div', { class: 'field' }, h('label', { for: id }, label), hintEl, control);
  };
  M.input = (attrs = {}) => {
    const { save, ...rest } = attrs;
    const el = h('input', { type: 'text', autocomplete: 'off', ...rest });
    return save ? M.remember(el, save) : el;
  };
  M.select = (options, value, attrs = {}) => {
    const { save, ...rest } = attrs;
    const el = h('select', rest, options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, t); }));
    if (value != null) el.value = value;
    return save ? M.remember(el, save) : el;
  };
  M.area = (attrs = {}) => h('textarea', { rows: 5, spellcheck: 'false', autocomplete: 'off', ...attrs });
  M.check = (label, checked, onchange) => { const i = h('input', { type: 'checkbox', checked: !!checked, onchange }); const l = h('label', { class: 'check' }, i, h('span', {}, label)); l.input = i; return l; };
  /* A set of checkboxes. .values() returns the ticked labels. */
  M.checks = (legend, options, chosen = [], onchange) => {
    const items = options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; const c = M.check(t, chosen.includes(v), onchange); c.input.value = v; return c; });
    const el = h('fieldset', { class: 'checks' }, h('legend', {}, legend), h('div', {}, items));
    el.values = () => items.filter(i => i.input.checked).map(i => i.input.value);
    el.set = v => items.forEach(i => { i.input.checked = v.includes(i.input.value); });
    return el;
  };
  M.remember = (el, key) => {
    const v = M.store.get(key); if (v != null) el.value = v;
    if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.selectedIndex = 0;
    el.addEventListener('change', () => M.store.set(key, el.value));
    return el;
  };
  M.button = (text, onclick, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, text);
  M.note = (kind, ...kids) => h('div', { class: 'note ' + kind }, kids);
  M.card = (title, ...kids) => h('section', { class: 'card' }, title ? h('h3', {}, title) : null, kids);
  M.steps = items => h('ol', { class: 'steps' }, items.map(i => h('li', {}, i)));
  M.list = items => h('ul', {}, items.map(i => h('li', {}, i)));
  M.pill = (text, kind = '') => h('span', { class: 'pill ' + kind }, text);

  M.table = (headers, rows, empty) => rows.length
    ? h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Table' }, h('table', {},
      h('thead', {}, h('tr', {}, headers.map(t => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, rows.map(r => h('tr', {}, r.map(c => h('td', {}, c)))))))
    : h('p', { class: 'muted' }, empty || 'Nothing to show yet.');

  /* ---------- copy and download ---------- */
  const live = () => document.getElementById('mdt-live');
  M.say = t => { const l = live(); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = t; }, 30); } };
  M.copy = async (text, btn) => {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = h('textarea', { class: 'offscreen' }); t.value = text; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } t.remove();
    }
    const msg = ok ? 'Copied' : 'Copy failed: select the text';
    M.say(msg);
    if (btn) { const old = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.textContent = msg; clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = old; }, 1600); }
  };
  M.copyBtn = (label, getText, cls = '') => M.button(label, e => M.copy(typeof getText === 'function' ? getText() : getText, e.currentTarget), cls);
  M.download = (name, text, type = 'text/csv') => {
    const url = URL.createObjectURL(new Blob([type === 'text/csv' ? '\uFEFF' + text : text], { type: type + ';charset=utf-8' }));
    const a = h('a', { download: name }); a.href = url; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  M.csvBtn = (name, get) => M.button('Download CSV', () => { const [head, rows] = get(); M.download(name, M.toCSV(head, rows)); });

  /* A result with a title, copy button and optional CSV. */
  M.output = (title, text, opt = {}) => h('div', { class: 'output' },
    h('div', { class: 'outhead' }, h('h4', {}, title), h('div', { class: 'row' },
      M.copyBtn('Copy', text, 'primary'), opt.csv ? M.csvBtn(opt.csv.name, () => [opt.csv.headers, opt.csv.rows]) : null)),
    opt.hint ? h('p', { class: 'muted' }, opt.hint) : null,
    h('pre', { tabindex: '0' }, text || '(empty)'));

  /* ---------- paste or import a table ---------- */
  M.claudeTablePrompt = (what, columns, extra = '') =>
    'Using the myDevices connection, ' + what + '\n\nReturn only a CSV in a code block, with exactly this header row and column order:\n' +
    columns.map(c => c.title).join(',') + '\n\n' + columns.filter(c => c.hint).map(c => '- ' + c.title + ': ' + c.hint).join('\n') +
    '\n\nLeave a cell empty if you cannot find the value. Do not guess. After the code block, list anything you could not read. Do not change anything in myDevices.' + (extra ? '\n\n' + extra : '');

  M.importer = opt => {
    const text = M.area({ rows: 5, placeholder: opt.placeholder || 'Paste rows here, with or without the header row' });
    const status = h('p', { class: 'muted', role: 'status' });
    const read = () => {
      const t = M.readTable(text.value, opt.columns);
      status.textContent = !text.value.trim() ? '' : t.missing.length ? 'Missing column: ' + t.missing.join(', ')
        : M.plural(t.rows.length, 'row') + ' read' + (t.hasHeader ? '.' : ', assuming this column order: ' + opt.columns.map(c => c.title).join(', ') + '.');
      opt.onRows(t.rows, t);
    };
    const file = h('input', { type: 'file', accept: '.csv,.txt,.tsv', class: 'offscreen', tabindex: '-1', 'aria-hidden': 'true', onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 5e6) { status.textContent = 'That file is over 5 MB. Split it first.'; return; }
      text.value = await f.text(); e.target.value = ''; read();
    } });
    text.addEventListener('input', read);
    const el = h('div', { class: 'importer' },
      M.field(opt.label, text, opt.hint),
      h('div', { class: 'row' }, M.button('Import CSV', () => file.click()), file,
        M.button('Template', () => M.download(opt.file || 'template.csv', M.toCSV(opt.columns.map(c => c.title), opt.sample))),
        opt.ask ? M.copyBtn('Ask Claude', () => M.claudeTablePrompt(typeof opt.ask === 'function' ? opt.ask() : opt.ask, opt.columns)) : null),
      opt.ask ? h('p', { class: 'muted' }, '“Ask Claude” copies a prompt. Paste it into Claude with the myDevices connection on, then paste the CSV it returns here.') : null,
      status);
    el.load = rows => { text.value = M.toCSV(opt.columns.map(c => c.title), rows.map(r => opt.columns.map(c => r[c.key]))); read(); };
    el.read = read;
    return el;
  };

  /* Editable rows. columns: {key, title, options?, type?, placeholder?} */
  M.rows = (columns, data, onchange, addText = 'Add row') => {
    const box = h('div', { class: 'rows' });
    const draw = () => M.fill(box, data.map((r, i) => h('div', { class: 'rowcard' },
      columns.map(c => {
        if (c.type === 'checkbox') return M.check(c.title, r[c.key], e => { r[c.key] = e.target.checked; onchange(); });
        const el = c.options ? M.select(c.options, r[c.key] == null ? '' : r[c.key]) : M.input({ type: c.type || 'text', value: r[c.key] == null ? '' : r[c.key], placeholder: c.placeholder, list: c.list, min: c.min });
        const upd = () => { r[c.key] = el.value; onchange(c.key, r); };
        if (c.options) r[c.key] = el.value; el.addEventListener(c.options ? 'change' : 'input', upd);
        return M.field(c.title, el);
      }),
      M.button('Remove', () => { data.splice(i, 1); draw(); onchange(); }, 'quiet'))),
      M.button(addText, () => { data.push({}); draw(); onchange(); }));
    draw(); box.draw = draw; return box;
  };

  /* Sub-tabs inside a tool. views: [[title, el]] */
  M.views = (label, views) => {
    const btns = views.map(([t], i) => h('button', { type: 'button', class: 'subtab', 'aria-pressed': 'false', onclick: () => show(i) }, t));
    const show = i => views.forEach(([, el], n) => { el.hidden = n !== i; btns[n].setAttribute('aria-pressed', String(n === i)); });
    const el = h('div', {}, h('div', { class: 'subtabs', role: 'group', 'aria-label': label }, btns), views.map(v => v[1]));
    el.show = show; show(0); return el;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
