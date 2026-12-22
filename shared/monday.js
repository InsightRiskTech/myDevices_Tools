/* Sign-in and board reading. The token goes to config.monday.url and nowhere else. */
(function (root) {
  const M = root.MDT = root.MDT || {};
  const KEY = 'mdt:token';
  let token = '';

  const FIELDS = 'cursor items { id name group { title } column_values { id text ... on DropdownValue { values { label } } } }';
  const Q_BOARD = 'query ($ids: [ID!]) { boards(ids: $ids) { id name columns { id title type } items_page(limit: 200) { ' + FIELDS + ' } } }';
  const Q_NEXT = 'query ($c: String!) { next_items_page(limit: 200, cursor: $c) { ' + FIELDS + ' } }';

  class GateError extends Error {}
  M.GateError = GateError;

  async function call(tok, query, variables) {
    let res;
    try {
      res = await fetch(M.config.monday.url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: tok },
        body: JSON.stringify({ query, variables }), referrerPolicy: 'no-referrer', credentials: 'omit'
      });
    } catch (e) {
      throw new GateError('This browser could not reach the monday.com API. Check your connection, or whether a network filter or ad blocker is in the way. The tools stay locked until it works.');
    }
    if (res.status === 401 || res.status === 403) throw new GateError('monday.com did not accept that token. Copy it again from your monday profile.');
    if (res.status === 429) throw new GateError('monday.com is limiting requests right now. Wait a minute and try again.');
    let json; try { json = await res.json(); } catch (e) { json = null; }
    if (!json || json.errors || json.error_message || !json.data) throw new GateError('monday.com returned an error (' + res.status + '). Check the token and try again.');
    return json.data;
  }

  /* Returns {id, name, columns, items}. Throws GateError when access is not proven. */
  M.fetchBoard = async tok => {
    const data = await call(tok, Q_BOARD, { ids: [M.config.monday.boardId] });
    const b = (data.boards || [])[0];
    if (!b || String(b.id) !== M.config.monday.boardId || !b.items_page) throw new GateError('That token works, but it cannot open the board these tools need. Ask the board owner for access.');
    const items = [...b.items_page.items]; let cursor = b.items_page.cursor;
    while (cursor) {
      const next = (await call(tok, Q_NEXT, { c: cursor })).next_items_page;
      items.push(...next.items); cursor = next.cursor;
    }
    return { id: b.id, name: b.name, columns: b.columns, items };
  };

  M.auth = {
    saved() {
      for (const s of ['sessionStorage', 'localStorage']) { try { const t = root[s].getItem(KEY); if (t) return t; } catch (e) { /* unavailable */ } }
      return '';
    },
    async signIn(tok, remember) {
      tok = String(tok || '').trim();
      if (!tok) throw new GateError('Enter your monday.com API token.');
      if (/[^\x21-\x7e]/.test(tok)) throw new GateError('That does not look like a token. It should have no spaces.');
      M.board = await M.fetchBoard(tok);
      token = tok;
      try { sessionStorage.setItem(KEY, tok); } catch (e) { /* unavailable */ }
      if (remember) { try { localStorage.setItem(KEY, tok); } catch (e) { /* unavailable */ } }
    },
    async reload() { M.board = await M.fetchBoard(token); return M.board; },
    signOut() {
      token = ''; M.board = null;
      for (const s of ['sessionStorage', 'localStorage']) { try { root[s].removeItem(KEY); } catch (e) { /* unavailable */ } }
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
