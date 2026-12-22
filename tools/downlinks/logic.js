/* Payload encoders and decoders. No page code here. */
(function (root) {
  const M = root.MDT = root.MDT || {};
  const byte = n => (n & 255).toString(16).padStart(2, '0');
  const le16 = n => byte(n) + byte(n >> 8);                    // little-endian, signed or unsigned
  const be = (n, b) => { if (n < 0) n += 2 ** (8 * b); return n.toString(16).toUpperCase().padStart(2 * b, '0'); };
  const u = (b, i) => b[i] | b[i + 1] << 8;
  const s = (b, i) => { const v = u(b, i); return v > 32767 ? v - 65536 : v; };
  const need = (v, lo, hi, what) => { if (v === '' || v == null || !Number.isFinite(+v) || +v < lo || +v > hi) throw new RangeError(what + ' must be ' + lo + ' to ' + hi); return +v; };
  const whole = (v, lo, hi, what) => { const n = need(v, lo, hi, what); if (!Number.isInteger(n)) throw new RangeError(what + ' must be a whole number'); return n; };
  M.cToF = c => c * 9 / 5 + 32;
  const f = n => String(+n.toFixed(2));

  /* ---------- Milesight EM300 ---------- */
  const ms = M.milesight = {
    port: 85, maxBytes: 11,
    report: sec => 'ff03' + le16(whole(sec, 60, 64800, 'Report interval (seconds)')),
    collect: sec => 'ff02' + le16(whole(sec, 60, 64800, 'Collection interval (seconds)')),
    storage: on => 'ff68' + (on ? '01' : '00'),
    retransmit: on => 'ff69' + (on ? '01' : '00'),
    retransmitEvery: sec => 'ff6a00' + le16(whole(sec, 30, 1200, 'Retransmission interval (seconds)')),
    threshold: (lo, hi) => {
      lo = need(lo, -30, 70, 'Low temperature (C)'); hi = need(hi, -30, 70, 'High temperature (C)');
      if (lo >= hi) throw new RangeError('Low must be below high');
      return 'ff060c' + le16(Math.round(lo * 10)) + le16(Math.round(hi * 10)) + '00000000';
    },
    alarm: (min, times) => 'ff061100000000' + le16(whole(min, 1, 1080, 'Alarm interval (minutes)') * 60) + le16(whole(times, 1, 1000, 'Alarm repeats')),
    /* Keep commands whole and in order, 11 bytes at most per downlink. */
    pack(cmds, max = 11) {
      const out = []; let cur = '';
      for (const c of cmds) {
        if (c.length / 2 > max) throw new RangeError('One command is longer than ' + max + ' bytes');
        if ((cur + c).length / 2 > max) { out.push(cur); cur = c; } else cur += c;
      }
      if (cur) out.push(cur); return out;
    },
    decode(hex) {
      const t = String(hex).replace(/^0x/i, '').replace(/[\s:,-]/g, '');
      if (!t) return [];
      if (!/^([0-9a-f]{2})+$/i.test(t)) return [{ bad: true, text: 'Not valid hex' }];
      const b = t.match(/../g).map(x => parseInt(x, 16)), out = []; let i = 0;
      const time = v => v + ' s (' + f(v / 60) + ' min)';
      const cmds = {
        0x03: [2, j => 'Report every ' + time(u(b, j))], 0x02: [2, j => 'Collect every ' + time(u(b, j))],
        0x68: [1, j => 'Data storage ' + (b[j] ? 'on' : 'off')], 0x69: [1, j => 'Retransmission ' + (b[j] ? 'on' : 'off')],
        0x6a: [3, j => (b[j] === 0 ? 'Retransmission interval ' : 'Interval type ' + b[j] + ': ') + time(u(b, j + 1))],
        0x10: [1, j => b[j] === 0xff ? 'Reboot the device' : 'Unknown reboot value'],
        0x06: [9, j => {
          const kind = b[j] >> 3 & 7, cond = b[j] & 7;
          if (b[j] === 0x11) return 'Alarm reporting every ' + time(u(b, j + 5)) + ', ' + u(b, j + 7) + ' times (not yet verified for the EM300-SLD)';
          const lo = s(b, j + 1) / 10, hi = s(b, j + 3) / 10, F = c => c + ' C (' + f(M.cToF(c)) + ' F)';
          const w = { 1: 'below ' + F(lo), 2: 'above ' + F(hi), 3: 'between ' + F(lo) + ' and ' + F(hi), 4: 'below ' + F(lo) + ' or above ' + F(hi) }[cond];
          return kind === 1 && w ? 'Temperature alarm ' + w : 'Alarm setting of an unknown kind (control byte ' + byte(b[j]) + ')';
        }]
      };
      while (i < b.length) {
        const c = b[i] === 0xff && cmds[b[i + 1]];
        if (!c) { out.push({ bad: true, text: 'Unknown command at byte ' + (i + 1) + ': ' + b.slice(i).map(byte).join('') }); break; }
        if (i + 2 + c[0] > b.length) { out.push({ bad: true, text: 'Command cut short: ' + b.slice(i).map(byte).join('') }); break; }
        out.push({ hex: b.slice(i, i + 2 + c[0]).map(byte).join(''), text: c[1](i + 2) }); i += 2 + c[0];
      }
      return out;
    }
  };

  /* ---------- Dragino LHT65N, ported from the existing builder ---------- */
  M.draginoPresets = [
    { id: 'std', name: 'Standard, 7 °C rise', v: { mode: '2', every: 60, change: 7, range: true, low: 4, high: 44, led: true, tdcOn: true, tdc: 5 } },
    { id: 's5', name: 'Sensitive, 5 °C rise', v: { mode: '2', every: 60, change: 5, range: true, low: 4, high: 44, led: true, tdcOn: true, tdc: 5 } },
    { id: 's3', name: 'Very sensitive, 3 °C rise', v: { mode: '2', every: 60, change: 3, range: true, low: 4, high: 44, led: true, tdcOn: true, tdc: 5 } },
    { id: 'off', name: 'Turn alarm off', v: { mode: '0', range: false, led: false, tdcOn: false } }
  ];
  M.dragino = {
    build(v) {
      const out = [], put = (title, at, hex, note) => out.push({ title, at, hex, note });
      if (v.mode === '2') {
        const i = whole(v.every, 1, 255, 'Sampling interval (s)'), d = whole(v.change, 1, 255, 'Temperature change (C)');
        put('Rate-of-rise alarm', 'AT+WMOD=2,' + i + ',' + d, 'A502' + be(i, 1) + be(d, 1), 'Checks every ' + i + ' s. Alarms on a change of ' + d + ' °C (' + f(d * 9 / 5) + ' °F) since the last uplink.');
      } else if (v.mode === '1') {
        const i = whole(v.every, 1, 255, 'Sampling interval (s)'), lo = need(v.tLow, -55, 125, 'Low (C)'), hi = need(v.tHigh, -55, 125, 'High (C)');
        if (lo >= hi) throw new RangeError('Low must be below high');
        put('Threshold alarm', 'AT+WMOD=1,' + i + ',' + f(lo) + ',' + f(hi), 'A501' + be(i, 1) + be(Math.round(lo * 100), 2) + be(Math.round(hi * 100), 2), f(M.cToF(lo)) + ' to ' + f(M.cToF(hi)) + ' °F');
      } else if (v.mode === '0') put('Alarm off', 'AT+WMOD=0', 'A500');
      if (v.range) {
        const lo = whole(v.low, -55, 125, 'Range low (C)'), hi = whole(v.high, -55, 125, 'Range high (C)');
        if (lo >= hi) throw new RangeError('Range low must be below range high');
        put('Alarm range', 'AT+ARTEMP=' + lo + ',' + hi, 'A7' + be(lo, 2) + be(hi, 2), f(M.cToF(lo)) + ' to ' + f(M.cToF(hi)) + ' °F. This hex is not on the current Dragino page.');
      }
      if (v.led) put('LED alarm on', 'AT+LEDALARM=1', '3601');
      if (v.tdcOn) { const sec = whole(v.tdc, 1, 1440, 'Transmit interval (minutes)') * 60; put('Transmit interval', 'AT+TDC=' + sec * 1000, '01' + be(sec, 3), 'Every ' + v.tdc + ' min, ' + Math.round(1440 / v.tdc) + ' uplinks a day'); }
      if (v.verify) put('Ask for the alarm settings back', '(reply on FPort 8)', 'A5FF', 'Shows whether the settings landed.');
      if (v.reset) put('Reset', 'ATZ', '04FF', 'Not in the LHT65N manual. Test on one sensor first.');
      return out;
    },
    decode(line) {
      const t = String(line).replace(/^0x/i, '').replace(/[\s:,-]/g, '').toUpperCase();
      if (!t) return null;
      if (!/^([0-9A-F]{2})+$/.test(t)) return { bad: true, text: 'Not valid hex' };
      const B = t.match(/../g).map(x => parseInt(x, 16)), n = B.length, u16 = i => B[i] << 8 | B[i + 1], s16 = i => { const v = u16(i); return v > 32767 ? v - 65536 : v; };
      const ok = text => ({ text });
      if (B[0] === 1 && n === 4) { const x = B[1] << 16 | B[2] << 8 | B[3]; return ok('Transmit interval ' + x + ' s (' + f(x / 60) + ' min) · AT+TDC=' + x * 1000); }
      if (B[0] === 0xA5) {
        if (B[1] === 0 && n === 2) return ok('Alarm off · AT+WMOD=0');
        if (B[1] === 0xFF && n === 2) return ok('Ask for the alarm settings (reply on FPort 8)');
        if (B[1] === 2 && n === 4) return ok('Rate of rise: check every ' + B[2] + ' s, alarm on ' + B[3] + ' °C change · AT+WMOD=2,' + B[2] + ',' + B[3]);
        if (B[1] === 1 && n === 7) return ok('Threshold: every ' + B[2] + ' s, ' + s16(3) / 100 + ' to ' + s16(5) / 100 + ' °C · AT+WMOD=1,' + B[2] + ',' + s16(3) / 100 + ',' + s16(5) / 100);
        if (B[1] === 3 && n === 11) return ok('Multi-sample: ' + ({ 1: 'DS18B20', 2: 'TMP117', 3: 'internal' }[B[2]] || 'unknown sensor') + ', every ' + u16(3) + ' s, ' + B[5] + ' samples per uplink, ' + s16(6) / 100 + ' to ' + s16(8) / 100 + ' °C, alarm ' + (B[10] === 1 ? 'on' : 'off'));
      }
      if (B[0] === 0xA7 && n === 5) return ok('Alarm range ' + s16(1) + ' to ' + s16(3) + ' °C · AT+ARTEMP=' + s16(1) + ',' + s16(3));
      if (B[0] === 0xA6 && n === 3) return ok('Alarm check every ' + u16(1) + ' min · AT+CITEMP=' + u16(1));
      if (B[0] === 0x36 && n === 2) return ok('LED alarm ' + (B[1] === 1 ? 'on' : 'off') + ' · AT+LEDALARM=' + B[1]);
      if (B[0] === 0x26 && B[1] === 1 && n === 2) return ok('Ask for device status (reply on FPort 5)');
      if (B[0] === 4 && B[1] === 0xFF && n === 2) return ok('Reset · ATZ');
      if (B[0] === 0xA2 && n >= 2) return ok('External sensor mode · AT+EXT=' + B[1]);
      if (B[0] === 0xA3 && B[1] === 1 && n === 2) return ok('Clear the data log');
      return { bad: true, text: 'Unknown command or wrong length (' + n + ' bytes)' };
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
