/* INVENTED data in the shape of the monday board. No real values. */
const titles = { m: 'Model', c: 'Category', p: 'Purpose', a: 'Applicable Concerns', g: 'Group?', t: 'Alert Type', hi: 'Thrshld above', lo: 'Thrshld below', u: 'Unit', n: 'Readings in a row before alert is sent', r: 'Rules:', tr: 'Triggers:', no: '✂️ Additional Setup Notes' };
let id = 0;
const item = (name, v) => ({ id: String(++id), name, group: { title: 'Sample' }, column_values: Object.keys(titles).map(k => k === 'a' ? { id: k, text: (v.a || []).join(', '), values: (v.a || []).map(label => ({ label })) } : { id: k, text: v[k] == null ? null : String(v[k]) }) });
exports.board = {
  id: '18420936654', name: 'Sample board', columns: Object.entries(titles).map(([i, title]) => ({ id: i, title, type: 'text' })),
  items: [
    item('SAMPLE Leak, spot', { m: 'EM300-SLD', c: 'Water Leak', p: 'Leak Detection, Floor', a: ['Region: Midwest', 'Region: Northeast', 'Temporary Water Line'], g: 'Group', t: 'Detected (Leak)', r: 'Rule 2: Only alert if conditions remains for:\n     Minutes: 7' }),
    item('SAMPLE High Humidity (36 hours), spot', { m: 'EM300-SLD', c: 'Humidity', p: 'Leak Detection, Floor', a: ['Region: Northeast'], t: 'Detected (Leak)', hi: 71, u: '%', n: 9 }),
    item('SAMPLE Low Temperature, spot', { m: 'EM300-SLD', c: 'Freeze', p: 'Temperature, Low', a: ['Region: Midwest', 'Freeze Risk'], t: 'Temperature', lo: 47, u: '°F (Fahrenheit)', n: 3 }),
    item('SAMPLE Significantly Low Temperature, spot', { m: 'EM300-SLD', c: 'Freeze', p: 'Temperature, Low', a: ['Region: Midwest', 'Freeze Risk'], t: 'Temperature', lo: 21, u: '°F (Fahrenheit)', n: 3 }),
    item('SAMPLE Rate-of-Rise, LHT', { m: 'LHT65N w. Probe', c: 'Heat', p: 'Rate-of-Rise', a: ['Region: Midwest'], t: 'Active (State)' }),
    item('SAMPLE After-Hours Domestic Flow w/ Shutoff', { m: 'UC300', c: 'Water Release', p: 'Automated Valve Closure', a: ['Charged Water Lines'], t: 'Flow Rate 1', hi: 17, u: 'gal/min', n: 4, r: "Rule 1: Don't send alert notifications between: \n     Time 1: 5am\n     Time 2: 9pm", g: 'Single' }),
    item('PLACEHOLDER - SAMPLE rope', { c: 'TBD', r: "Rule 1: Don't send alert notifications between: \n     Time 1: \n     Time 2: \n\nRule 2: Only alert if conditions remains for:\n     Minutes:" })
  ]
};
