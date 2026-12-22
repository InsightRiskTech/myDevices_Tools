/* Settings you are most likely to edit. No secrets and no alert values belong here. */
(function (root) {
  const M = root.MDT = root.MDT || {};

  M.config = {
    toolName: 'myDevices Tools',

    monday: { url: 'https://api.monday.com/v2', boardId: '18420936654' },

    /* Board columns, matched by TITLE (case, emoji and punctuation are ignored).
       If the board changes, edit the titles on the right. The first match wins. */
    board: {
      columns: {
        model: ['Model'],
        category: ['Category'],
        purpose: ['Purpose'],
        concerns: ['Applicable Concerns'],
        scope: ['Group?'],
        reading: ['Alert Type'],
        above: ['Thrshld above', 'Threshold above'],
        below: ['Thrshld below', 'Threshold below'],
        unit: ['Unit'],
        readings: ['Readings in a row before alert is sent', 'Readings before publish'],
        rules: ['Rules:', 'Rules'],
        trigger: ['Triggers:', 'Triggers'],
        notes: ['Additional Setup Notes', 'Notes']
      },
      regionPrefix: 'Region:',
      placeholder: /placeholder|^\s*(tbd|test)\b/i
    },

    regions: ['California Coast', 'Great Plains', 'Midwest', 'Mountain West', 'Northeast',
      'Pacific Northwest', 'Southeast / Gulf', 'Southwest Desert'],

    /* Starting point only. The user can change the region for any site. */
    stateRegion: {
      AL: 'Southeast / Gulf', AK: 'Pacific Northwest', AZ: 'Southwest Desert', AR: 'Southeast / Gulf',
      CA: 'California Coast', CO: 'Mountain West', CT: 'Northeast', DE: 'Northeast', DC: 'Northeast',
      FL: 'Southeast / Gulf', GA: 'Southeast / Gulf', HI: 'California Coast', ID: 'Mountain West',
      IL: 'Midwest', IN: 'Midwest', IA: 'Midwest', KS: 'Great Plains', KY: 'Southeast / Gulf',
      LA: 'Southeast / Gulf', ME: 'Northeast', MD: 'Northeast', MA: 'Northeast', MI: 'Midwest',
      MN: 'Midwest', MS: 'Southeast / Gulf', MO: 'Midwest', MT: 'Mountain West', NE: 'Great Plains',
      NV: 'Southwest Desert', NH: 'Northeast', NJ: 'Northeast', NM: 'Southwest Desert', NY: 'Northeast',
      NC: 'Southeast / Gulf', ND: 'Great Plains', OH: 'Midwest', OK: 'Great Plains', OR: 'Pacific Northwest',
      PA: 'Northeast', RI: 'Northeast', SC: 'Southeast / Gulf', SD: 'Great Plains', TN: 'Southeast / Gulf',
      TX: 'Southeast / Gulf', UT: 'Mountain West', VT: 'Northeast', VA: 'Southeast / Gulf',
      WA: 'Pacific Northwest', WV: 'Southeast / Gulf', WI: 'Midwest', WY: 'Mountain West'
    },
    statesToCheck: ['AK', 'HI', 'TX'],

    projectTypes: ['Multifamily', 'Hotel', 'Office', 'Healthcare', 'Education', 'Industrial', 'Mixed use', 'Renovation', 'Other'],
    phases: ['Foundation', 'Structure', 'Building enclosed', 'Rough-in', 'Finishes', 'Commissioning', 'Occupied'],
    conditions: ['Freeze Risk', 'Floodplain Hazard', 'Temporary Water Line', 'Charged Water Lines',
      'Building enclosed', 'Heat on', 'Finish wood on site'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    timeZones: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix',
      'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'],

    /* key: how a model is recognised in pasted text. can: what it can report. */
    devices: [
      { key: 'em300sld', match: /em300\W*sld|milesight spot/i, model: 'EM300-SLD', maker: 'Milesight', type: 'Leak Spot', label: 'Milesight EM300-SLD (spot leak)', can: ['leak', 'temperature', 'humidity', 'battery'] },
      { key: 'em300zld', match: /em300\W*zld|\bzld\b/i, model: 'EM300-ZLD', maker: 'Milesight', type: 'Leak Rope', label: 'Milesight EM300-ZLD (rope or mat leak)', can: ['leak', 'temperature', 'humidity', 'battery'] },
      { key: 'uc300', match: /uc\W*300/i, model: 'UC300', maker: 'Milesight', type: 'Controller', label: 'Milesight UC300 (flow and valve controller)', can: ['flow', 'valve'] },
      { key: 'lht65', match: /lht\W*65/i, model: 'LHT65N', maker: 'Dragino', type: 'Temp Humidity', label: 'Dragino LHT65N (temperature, humidity, heat)', can: ['temperature', 'humidity', 'riserate', 'battery'] },
      { key: 'lwl04', match: /lwl\W*04/i, model: 'LWL04', maker: 'Dragino', type: 'Leak Puck', label: 'Dragino LWL04 (leak puck)', can: ['leak', 'battery'] },
      { key: 'r311w', match: /r311w/i, model: 'R311W', maker: 'Netvox', type: 'Leak', label: 'Netvox R311W (leak)', can: ['leak', 'battery'] },
      { key: 'laiier', match: /laiier|severn/i, model: 'Laiier', maker: 'Laiier', type: 'Leak Strip', label: 'Laiier Severn (leak strip)', can: ['leak', 'battery'] },
      { key: 'gateway', match: /gateway|kona|tektelic|tectelic|^eui-/i, model: 'Gateway', maker: 'Tektelic', type: 'Gateway', label: 'Gateway (Tektelic)', can: ['gateway'] }
    ],

    severities: ['Info', 'Warning', 'High', 'Critical'],
    ruleStatus: ['idea', 'proposed', 'testing', 'approved', 'retired'],
    damages: ['property', 'finished work', 'people'],

    /* Hazard names only. needs = what a device must report to watch for it. */
    hazards: [
      { id: 'leak', name: 'Active leak', needs: 'leak' },
      { id: 'hum-high', name: 'Sustained high humidity', needs: 'humidity' },
      { id: 'hum-low', name: 'Sustained low humidity', needs: 'humidity' },
      { id: 'freeze-warn', name: 'Freeze warning', needs: 'temperature' },
      { id: 'freeze-crit', name: 'Freeze critical', needs: 'temperature' },
      { id: 'heat', name: 'High heat', needs: 'temperature' },
      { id: 'ror', name: 'Rapid heat rise', needs: 'riserate' },
      { id: 'heat-stress', name: 'Worker heat stress', needs: 'humidity' },
      { id: 'ah-domestic', name: 'After-hours domestic flow', needs: 'flow' },
      { id: 'ah-fire', name: 'After-hours fire line flow', needs: 'flow' },
      { id: 'flow', name: 'Significant flow', needs: 'flow' },
      { id: 'valve', name: 'Valve closed', needs: 'valve' },
      { id: 'sensor-offline', name: 'Sensor offline', needs: 'sensor' },
      { id: 'gateway-offline', name: 'Gateway offline', needs: 'gateway' },
      { id: 'battery', name: 'Low battery', needs: 'battery' },
      { id: 'spare', name: 'Sensor spare or moved', needs: 'sensor' }
    ],

    /* Where each hazard matters most, by region. */
    regionPriority: {
      'freeze-warn': ['Northeast', 'Midwest', 'Great Plains', 'Mountain West', 'Pacific Northwest'],
      'freeze-crit': ['Northeast', 'Midwest', 'Great Plains', 'Mountain West', 'Pacific Northwest'],
      'hum-high': ['California Coast', 'Pacific Northwest', 'Northeast', 'Southeast / Gulf'],
      'hum-low': ['Midwest', 'Mountain West'],
      'heat-stress': ['Southwest Desert']
    },

    /* Offline alerts: how long to wait, and who hears about it. */
    offline: {
      sensor: { hours: 24, notify: 'Nobody. Log only' },
      gateway: { hours: 4, notify: 'Everyone on the site’s alert list' }
    },

    permissions: ['Admin', 'Owner', 'Can Edit', 'Can View', 'Alert Only'],

    groups: [
      { id: 'sites', name: 'Sites', tools: ['new-client', 'site-check', 'retire'] },
      { id: 'devices', name: 'Devices', tools: ['add-sensors', 'move-rename', 'downlinks'] },
      { id: 'alerts', name: 'Alerts', tools: ['alerts'] },
      { id: 'reports', name: 'Reports', tools: ['ai-reports'] },
      { id: 'users', name: 'Users', tools: ['users'] },
      { id: 'help', name: 'Help', tools: ['knowledge'] }
    ],
    firstTool: 'add-sensors'
  };

  M.deviceFor = text => M.config.devices.find(d => d.match.test(String(text || ''))) || null;
  M.hazard = id => M.config.hazards.find(h => h.id === id) || null;
})(typeof globalThis !== 'undefined' ? globalThis : this);
