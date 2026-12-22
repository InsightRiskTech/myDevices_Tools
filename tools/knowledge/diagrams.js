/* Diagrams made of boxes, so they reflow on a phone. */
(function () {
  const M = globalThis.MDT, { h } = M;
  const box = (cls, title, text, ...kids) => h('div', { class: 'dg ' + cls }, h('b', {}, title), text ? h('span', {}, text) : null, kids);
  const arrow = t => h('span', { class: 'arrow' }, t);
  const pair = (title, a, b, foot) => h('div', {}, h('h4', {}, title), h('div', { class: 'ba' }, a, h('i', { 'aria-label': 'becomes' }, '→'), b), foot ? h('p', { class: 'muted' }, foot) : null);
  const line = (cls, t) => h('span', { class: cls }, t);

  M.diagrams = {
    hierarchy: () => h('div', { role: 'group', 'aria-label': 'How companies, locations, devices, users and alerts fit together' },
      box('co', 'Company', 'The client',
        box('', 'Location', 'A job site, with an address and time zone',
          box('', 'Smaller location', 'A building, floor or area',
            h('div', { class: 'dgside' }, box('dev', 'Device record', 'One monitored spot'), box('gw', 'Gateway', 'Passes readings to the internet'))))),
      h('div', { class: 'dgside' },
        h('div', {}, arrow('↑ get access to locations'), box('', 'Users', 'People who sign in')),
        h('div', {}, arrow('↑ watch device readings'), box('', 'Alerts', 'Rules about readings', arrow('↓ notify'), h('span', {}, 'Contacts, by email, text or push'))))),
    record: () => h('div', { class: 'dgside' },
      box('', 'Device record', 'The spot on the site. Holds the name, settings, alerts and history.', arrow('Device ID links it to →')),
      box('dev', 'Physical sensor', 'The hardware in your hand. Known by its Device ID, also called EUI.')),
    replace: () => pair('Replace device: swap a broken sensor',
      box('', 'Record: Lobby', 'Sensor A', line('', 'Alerts and history')),
      box('', 'Record: Lobby', null, line('chg', 'Sensor B (new ID)'), line('kept', 'Name, settings, alerts and history kept')),
      'The record stays where it is. Only the Device ID changes.'),
    move: () => pair('Move device: take the record somewhere else',
      box('', 'At: Storage', 'Sensor A', line('', 'Alerts, reports, map')),
      box('', 'At: Level 4', 'Sensor A', line('lost', 'Alerts deleted'), line('lost', 'Off reports and sensor maps')),
      'Add alerts again and update reports, maps and widgets.'),
    retire: () => pair('Retire: end this spot, free the sensor',
      box('', 'Record: Lobby', 'ID: Sensor A', line('', 'History')),
      box('', 'Record: Lobby', null, line('chg', 'ID: Sensor A_retired…'), line('kept', 'History stays on the site'), line('kept', 'Sensor A can be added elsewhere')),
      'Change the ID on the existing record. Never delete the record: that erases the history.')
  };

  /* Which one do I use? */
  M.chooser = () => {
    const out = h('div', { 'aria-live': 'polite' });
    const answers = {
      replace: ['Replace device', 'Same spot, different hardware. The name, settings, alerts and history stay.', null],
      move: ['Move device', 'Same sensor, new spot, and it does not matter that alerts are deleted. Write the alerts down first and add them again.', '#/move-rename'],
      retire: ['Retire, then add', 'Monitoring at the old spot is over. Retire the ID on the old record so its history stays, then add the real ID at the next site.', '#/retire'],
      add: ['Add new', 'New spot, unused sensor. Create a new device record.', '#/add-sensors']
    };
    const show = k => { const [t, d, url] = answers[k]; M.fill(out, M.note('ok', h('strong', {}, t + '. '), d, url ? [' ', h('a', { href: url }, 'Open the tool')] : null)); };
    const second = () => M.fill(out, h('p', {}, h('strong', {}, 'Does the old spot’s history need to stay with the old site?')), h('div', { class: 'row' }, M.button('Yes, or the site is closing', () => show('retire')), M.button('No, same site, just another spot', () => show('move'))));
    return h('div', {}, h('p', {}, h('strong', {}, 'What are you trying to do?')), h('div', { class: 'row' },
      M.button('Swap a broken or dead sensor in the same spot', () => show('replace')), M.button('Use a sensor somewhere else', second), M.button('End monitoring at a spot', () => show('retire')), M.button('Monitor a new spot with an unused sensor', () => show('add'))), h('p'), out);
  };
})();
