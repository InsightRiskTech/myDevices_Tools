/* All help articles. PUBLIC FILE: public facts only, no client or company details.
   Body items: 'text', {h}, {ul:[...]}, {ol:[...]}, {warn}, {terms:[[term, meaning]]}, {diagram}, {chooser:true}.
   Link a source for every device fact. Do not guess button presses or light meanings. */
(function (root) {
  const M = root.MDT = root.MDT || {};
  const S = {
    zld: ['Milesight EM300-ZLD user guide', 'https://resource.milesight.com/milesight/iot/document/em300-zld-user-guide-en.pdf'],
    emq: ['Milesight EM300 quick start', 'https://www.milesight.com/getting-start/en/em300-series-quick-start-guide.html'],
    emf: ['Milesight EM300 FAQ', 'https://milesight-iot.freshdesk.com/support/solutions/articles/73000600419-em300-series-sensor-faq'],
    lht: ['Dragino LHT65N manual', 'https://wiki.dragino.com/docs/LoRaWAN-End-Node/temperature-humidity-sensors/lht65n/'],
    net: ['Netvox R311W user guide', 'https://lora-alliance.org/wp-content/uploads/2019/09/R311W_User_Guide.pdf'],
    lai: ['Laiier Severn WLD FAQ', 'https://www.laiier.io/support/faqs/severn-wld'],
    tek: ['TEKTELIC Kona Micro user guide (not opened during the build)', 'https://knowledgehub.tektelic.com/hubfs/Kona_Micro_Gateway_User_Guide_1.6.pdf?hsLang=en'],
    dra: ['Dragino leak sensor documents (not opened during the build)', 'https://wiki.dragino.com/docs/LoRaWAN-End-Node/door-water-leak-contact-sensors/']
  };
  const G = { first: 'Start here', fix: 'Fix a problem', deploy: 'Deploy devices', words: 'Words' };

  M.articles = [
    { id: 'fits', group: G.first, title: 'How myDevices fits together', tags: 'company location device gateway user alert contact hierarchy structure replace move retire',
      body: [{ diagram: 'hierarchy' },
        { ul: ['A company contains locations.', 'A location can contain smaller locations.', 'Locations hold device records and gateways.', 'Users get access to locations.', 'Alerts watch device readings and notify contacts.'] },
        { h: 'The record is not the sensor' }, 'Most mix-ups come from this. The device record is the spot on the site. The physical sensor is the hardware. The Device ID connects them.', { diagram: 'record' },
        { h: 'Three ways to change things' }, { diagram: 'replace' }, { diagram: 'move' }, { diagram: 'retire' },
        { h: 'Which one do I use?' }, { chooser: true }] },

    { id: 'glossary', group: G.words, title: 'Glossary of confusing terms', tags: 'terms definitions EUI thing site template',
      body: [{ terms: [
        ['Company', 'The client. It contains locations.'], ['Location', 'A place, such as a job site, building or floor. Locations can sit inside each other.'],
        ['Device', 'Usually the device record: one monitored spot with a name, settings, alerts and history. People also use it for the hardware, so ask which one they mean.'],
        ['Gateway', 'The box that hears sensors by radio and passes readings to the internet. It is not a sensor.'],
        ['Device ID, EUI, hardware ID', 'For sensors, three names for the same thing: the 16-character ID of the hardware. Gateway IDs start with “eui-”.'],
        ['Template', 'The definition of a device type: what it reports and how the readings are shown.'], ['Device Use', 'A required choice when adding a device. It affects which alerts come with it. One value that is not accepted rejects the whole batch.'],
        ['Reading interval', 'How often a sensor sends a reading.'], ['Downlink', 'A message sent to a sensor, usually to change a setting.'],
        ['Contact and user', 'A contact is someone an alert notifies. A user can sign in. One person can be both.'], ['App and Console', 'The app is for everyday work with sites and alerts. The Console is the technical side, with Device Registry, Bulk Search and downlinks.'],
        ['Thing', 'The API’s word for a device.'], ['Site', 'Careful: myDevices’ Claude tools use “Site” to mean a saved AI report, not a job site. Say “location” when you mean the place.']] }] },

    { id: 'layers', group: G.fix, title: 'Find the problem, layer by layer', tags: 'troubleshoot offline not reporting broken',
      body: ['Work from the widest cause to the narrowest. How many devices are affected tells you where to start.',
        { ol: ['Site: Is power on? Did construction change near the devices? Were sensors moved, covered or removed?', 'Gateway: Is it online? If every sensor in one area stopped together, start here. Check power and its internet connection.', 'Platform: Is the device on the right location with the right ID and type? Is the alert on, with the right people?', 'Device: If only one sensor is quiet, check its battery, position and damage.'] },
        { ul: ['One sensor quiet: probably the sensor.', 'One area quiet: probably the gateway or something blocking the signal.', 'Everything quiet: probably power, internet or the gateway.', 'Readings arrive but no alerts: probably the alert rule or its contacts.'] }] },
    { id: 'offline', group: G.fix, title: 'What offline, weak signal and low battery mean', tags: 'status battery rssi snr silent',
      body: [{ h: 'Offline' }, 'No reading for longer than expected. The sensor may still work and be out of range. Compare the silence with its reading interval: a sensor that reports every 6 hours is not late after 2.',
        { h: 'Weak signal' }, 'Messages arrive, but only just. Expect missed readings and failed downlinks. Moving the gateway often helps more than moving the sensor.',
        { h: 'Low battery' }, 'Plan a replacement now. Use the battery type the maker names. The Milesight EM300 takes an ER18505 lithium battery, not alkaline. The Laiier strip takes a 3.6 V lithium AA (LS14500 is recommended). The wrong type can damage a device.'], sources: [S.emq, S.lai] },
    { id: 'downlink', group: G.fix, title: 'Why a downlink does not land', tags: 'command queue class A confirmed fport',
      body: [{ ul: ['The sensor has not reported since you sent it. It listens only right after it sends a reading.', 'Several commands are queued. Each check-in takes one.', 'Signal is too weak, or the message is too long. Keep EM300 messages to 11 bytes or less.', 'The FPort is wrong. The EM300 uses 85 by default.', 'The sensor was reset while a command was queued.'] },
        'Check the new settings on one sensor before you trust the batch.', { warn: 'Dragino downlinks sent this way have not been confirmed on a real sensor yet.' }], sources: [S.zld] },
    { id: 'mistakes', group: G.fix, title: 'Common myDevices mistakes', tags: 'errors avoid duplicate company delete',
      body: [{ ul: ['Creating a company twice. Search first, with other spellings.', 'Moving a device when you meant to replace it. Moving deletes its alerts.', 'Deleting a record to free a sensor. That erases the history. Retire it instead.', 'Adding many devices with an unaccepted Device Use. One bad value rejects them all.', 'Choosing “Others” and expecting leak alerts. It comes with none.', 'Copying a fixed number of readings to a site with a different interval. Work from time instead.', 'Leaving the wrong time zone. After-hours rules then run at the wrong hours.', 'Calling a site done before every device has reported.'] }] },

    { id: 'before', group: G.deploy, title: 'Test before you deploy', tags: 'checklist function battery firmware connectivity',
      body: [{ ul: ['Function: trigger each sensor and see the change in myDevices. For leak sensors, use a damp cloth or a little water.', 'Battery: check the level, and replace it if in doubt.', 'Connectivity: confirm it reports through the gateway going to the site.', 'Firmware: note the version. Some settings need a newer one.', 'Assignment: the ID, name, type and location match the plan.'] }] },
    { id: 'gateway', group: G.deploy, title: 'Place a gateway (Tectelic)', tags: 'tektelic kona signal floors power internet',
      body: [{ ul: ['Central: near the middle of the area it covers.', 'Vertical: signal must reach the highest and lowest floors. Test both.', 'Power: temporary power gets switched off. Ask who controls the circuit, and label the plug.', 'Accessible: someone must be able to reach it safely, without it being in the way.', 'Future phases: walls, doors and equipment will block signal later. Plan where it moves next.'] }, 'For lights, buttons and mounting, use the maker’s guide for your exact model.'], sources: [S.tek] },
    { id: 'sld', group: G.deploy, title: 'Milesight EM300-SLD: spot leak', tags: 'leak temperature humidity',
      body: ['Detects water at one point, and reports temperature and humidity.', { ul: ['Place the probe where water collects first, with the metal pins facing that surface.', 'Fix it to a smooth surface with a screw or 3M tape.', 'Keep the pins away from metal objects, which can cause a false alarm.', 'Hold the button for more than 3 seconds to turn it on or off. More than 10 seconds is a factory reset.'] }], sources: [S.emq, S.emf] },
    { id: 'zld', group: G.deploy, title: 'Milesight EM300-ZLD: rope or mat leak', tags: 'leak zone cable',
      body: ['Detects water anywhere along its rope or across its mat, and reports temperature and humidity.', { ul: ['Lay it where water would travel, flat against the floor.', 'Keep it out of walkways, and protect it from carts and tools.', 'The default reporting interval is 10 minutes. It can be set from 1 to 1080 minutes.'] }], sources: [S.zld] },
    { id: 'uc300', group: G.deploy, title: 'Milesight UC300: flow and valve controller', tags: 'water meter valve shutoff',
      body: ['Connects wired equipment, such as water meters and valves, to myDevices.', { ul: ['Agree on who may close the water, and how to open it again by hand.', 'Before relying on it, test the flow reading against the meter, and test the valve both ways.', 'Tell the site before any test that shuts off water.', 'Fire lines need approval from whoever is responsible for fire protection.'] }, { warn: 'Wiring steps are left out. Use the maker’s guide and a qualified person.' }] },
    { id: 'lht', group: G.deploy, title: 'Dragino LHT65N: temperature, humidity and heat', tags: 'probe rate of rise',
      body: ['Reports temperature and humidity. With an external probe it can also warn about fast heat rise.', { ul: ['Plug in the probe if you need rate-of-rise alarms.', 'Keep it away from heaters, direct sun and open doors, unless that is what you want to measure.', 'The factory reporting interval is 20 minutes.', 'It ships asleep. The manual describes holding the ACT button for more than 5 seconds to wake it.', 'The battery is not rechargeable.'] }], sources: [S.lht] },
    { id: 'lwl', group: G.deploy, title: 'Dragino LWL04: leak puck', tags: 'leak',
      body: ['A small leak sensor for the floor.', { ul: ['Place it flat at the lowest point, where water collects first.', 'Test it in place with a little water, then dry it.', 'Mark its spot, so cleaners and trades put it back.'] }, 'Buttons and lights are left out because they could not be confirmed.'], sources: [S.dra] },
    { id: 'r311w', group: G.deploy, title: 'Netvox R311W: leak', tags: 'leak coin cell',
      body: [{ ul: ['The unit itself is not waterproof. Use it indoors, and keep the unit out of the water.', 'It runs on two CR2450 coin cells.', 'It reports once an hour by default, and right away when its leak status changes.', 'Wipe dust off the surface before you stick it on.'] }], sources: [S.net] },
    { id: 'laiier', group: G.deploy, title: 'Laiier Severn: leak strip', tags: 'leak printed strip',
      body: [{ ul: ['A stick-on strip about 850 mm long with 12 sensing points.', 'It checks every minute and sends a routine message every 4 hours by default.', 'By default it sends an alert at once when 4 or more points are wet. A small drip may not reach that.', 'Clean and dry the surface, then press down the whole strip.', 'You can trim it, but a trimmed end no longer senses. Laiier suggests sealing the end or changing the limit.'] }, { warn: 'Laiier’s FAQ says the sensor works only with its own cloud dashboard. Confirm how yours reaches myDevices.' }], sources: [S.lai] }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
