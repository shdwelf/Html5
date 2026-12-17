/** Reviewed local runtime for the retained Vincennes/Nimitz Graybook vector
 * plot. Both verbatim extract datasets (12 fixes) are retained as inert curated
 * data. Rendering starts ONLY on explicit REPLOT and stops on CLEAR/STOP and
 * hidden tab; pasted logs are bounded and parsed as inert data (never fetched,
 * stored or evaluated). No storage, network or persistence. This is an
 * educational reconstruction from cited extract positions — NOT a complete
 * official track chart, navigation product or historical-authority endorsement. */
export function installVincennes({ source }) {
  const $ = id => document.getElementById(id);
  const ui = {
    canvas: $('cv'), hint: $('hint'), log: $('log'), count: $('count'),
    theater: $('theater'), scale: $('scale'), extra: $('extra'),
    apply: $('apply'), reset: $('reset'), toggleAscii: $('toggleAscii'), stop: $('stop')
  };
  for (const [key, node] of Object.entries(ui)) if (!node) throw Error('Missing retained Vincennes control: ' + key);
  const ctx = ui.canvas.getContext('2d');

  // ─── RETAINED VERBATIM EXTRACT DATASETS (12 fixes, inert curated data) ───
  const GRAYBOOK_FORMOSA = [
    { ship: 'USS Canberra (CA-70 / CL-64 Screen)', time: '14 Oct 0700I', lat: 22.56, lon: 123.43, course: 140, speed: 4.5, status: 'Torpedoed east of Formosa — damaged, in tow', src: 'Graybook Vol 5 p.270' },
    { ship: 'USS Canberra (CA-70 / CL-64 Screen)', time: '15 Oct 0600I', lat: 17.00, lon: 130.00, course: 140, speed: 4.5, status: 'Retiring towards Ulithi', src: 'Graybook Vol 5 p.270' },
    { ship: 'USS Houston (CL-81)', time: '14 Oct 1800I', lat: 22.51, lon: 124.08, course: 110, speed: 3.0, status: 'Hit aft, in tow', src: 'Graybook Vol 5 p.270' },
    { ship: 'USS Houston (CL-81)', time: '16 Oct 1422I', lat: 20.75, lon: 125.40, course: 100, speed: 3.0, status: 'Hit 2nd time, still in tow', src: 'Graybook Vol 5 p.272' },
    { ship: 'TG 34.5 (CL-64 Vincennes)', time: '25 Oct 1100I', lat: 17.30, lon: 126.18, course: 180, speed: 25.0, status: 'Formed under VAdm Lee', src: 'Graybook Vol 5 p.282' },
    { ship: 'TG 34.5 (CL-64 Vincennes)', time: '25 Oct 1734I', lat: 12.58, lon: 125.53, course: 270, speed: 20.0, status: 'San Bernardino sweep', src: 'Graybook Vol 5 p.426' },
    { ship: 'IJN Cruiser Force (Besugo)', time: '14 Oct 2300GCT', lat: 32.50, lon: 132.60, course: 140, speed: 18.0, status: 'Enemy contact off Bungo Suido', src: 'Graybook Vol 5 p.271' }
  ];
  const GRAYBOOK_SAVO = [
    { ship: 'IJN Cruiser Force (Mikawa)', time: '7 Aug 1130L', lat: -5.817, lon: 156.117, course: 120, speed: 15.0, status: 'Off Bougainville, closing Savo', src: 'NHHC Savo / Graybook Solomons' },
    { ship: 'USS Vincennes (CA-44)', time: '9 Aug 0200L', lat: -9.133, lon: 160.033, course: 310, speed: 10.0, status: 'Northern screen, east of Savo', src: 'NHHC Savo analysis' },
    { ship: 'USS Vincennes (CA-44)', time: '9 Aug 0250L', lat: -9.167, lon: 159.867, course: 0, speed: 0.0, status: 'Capsized and sunk, Iron Bottom Sound', src: '9°10′S 159°52′E wreck' },
    { ship: 'USS Quincy (CA-39)', time: '9 Aug 0235L', lat: -9.200, lon: 159.920, course: 280, speed: 5.0, status: 'Northern group, sinking', src: 'NHHC Savo' },
    { ship: 'USS Astoria (CA-34)', time: '9 Aug 0215L', lat: -9.150, lon: 159.950, course: 300, speed: 8.0, status: 'Northern group, on fire', src: 'NHHC Savo' }
  ];
  const GRAY_COLORS = {
    'USS Canberra (CA-70 / CL-64 Screen)': '#4cc9f0', 'USS Houston (CL-81)': '#f72585',
    'TG 34.5 (CL-64 Vincennes)': '#c39df3', 'IJN Cruiser Force (Besugo)': '#ffb703',
    'IJN Cruiser Force (Mikawa)': '#ffb703', 'USS Vincennes (CA-44)': '#4cc9f0',
    'USS Quincy (CA-39)': '#f72585', 'USS Astoria (CA-34)': '#5ce4a0'
  };

  const LIMITS = Object.freeze({ inputBytes: 64 * 1024, fixes: 512, latDeg: 90, lonDeg: 180, courseDeg: 360, speedKts: 60 });
  const state = { logs: [], hover: -1, rendered: false };

  const IDLE_HINT = 'Idle — press REPLOT to render the Graybook vector plot.';
  const HOVER_HINT = 'Hover a pip for the Graybook fix. White arrows = course/speed. Dashed lines = ship tracks.';

  // ─── BOUNDED INERT LOG PARSER (reviewed replacement) ───
  function parseExtra(text) {
    const out = [];
    if (!text) return out;
    const raw = String(text);
    if (raw.length > LIMITS.inputBytes) throw Error('Pasted logs exceed the 64 KiB bound');
    const trimmed = raw.trim();
    if (!trimmed) return out;
    if (trimmed[0] === '[') {
      let parsed; try { parsed = JSON.parse(trimmed); } catch { throw Error('Invalid JSON array of log entries'); }
      if (!Array.isArray(parsed)) throw Error('JSON logs must be an array');
      for (const e of parsed.slice(0, LIMITS.fixes)) {
        const lat = +e.lat, lon = +e.lon;
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        out.push(clean(e.ship, e.time, lat, lon, e.course, e.speed, e.status, e.src));
      }
      return out;
    }
    for (const line of trimmed.split(/\n+/)) {
      const s = line.trim();
      if (!s || s[0] === '#') continue;
      const p = s.split('|').map(x => x.trim());
      if (p.length >= 4 && Number.isFinite(+p[2]) && Number.isFinite(+p[3]))
        out.push(clean(p[0], p[1], +p[2], +p[3], p[4], p[5], p[6], 'input'));
      if (out.length >= LIMITS.fixes) break;
    }
    return out;
  }
  function clean(ship, time, lat, lon, course, speed, status, src) {
    const num = (v, max, label) => {
      const n = +v; if (!Number.isFinite(n) || Math.abs(n) > max) throw Error('Invalid ' + label + ': ' + String(v).slice(0, 30));
      return n;
    };
    const txt = v => String(v == null ? '' : v).slice(0, 80);
    return { ship: txt(ship) || 'Unknown', time: txt(time), lat: num(lat, LIMITS.latDeg, 'latitude'), lon: num(lon, LIMITS.lonDeg, 'longitude'), course: num(course ?? 0, LIMITS.courseDeg, 'course'), speed: num(speed ?? 0, LIMITS.speedKts, 'speed'), status: txt(status), src: txt(src) || 'input' };
  }

  function headingUV(course, speed, scale) {
    const rad = (90 - course) * Math.PI / 180;
    return { u: speed * Math.cos(rad) * scale, v: speed * Math.sin(rad) * scale };
  }

  function collect() {
    const theater = ui.theater.value;
    let logs = [];
    if (theater === 'formosa' || theater === 'all') logs = logs.concat(GRAYBOOK_FORMOSA);
    if (theater === 'savo' || theater === 'all') logs = logs.concat(GRAYBOOK_SAVO);
    return logs.concat(parseExtra(ui.extra.value));
  }

  function asciiTable(logs, theater) {
    const lines = ['════ NIMITZ GRAYBOOK — POSITION PIPS & VECTORS ════',
      'Theater : ' + theater + '   Fixes : ' + logs.length,
      'Heading : 0°=N  90°=E     u,v = speed·(cos,sin)(90°-course)',
      '─────────────────────────────────────────────────────────────',
      'SHIP'.padEnd(38) + 'TIME'.padEnd(16) + 'LAT'.padStart(8) + ' LON'.padStart(8) + ' CSE SPD  STATUS'];
    for (const e of logs) {
      const hemiLat = e.lat >= 0 ? e.lat.toFixed(2) + 'N' : (-e.lat).toFixed(2) + 'S';
      const hemiLon = e.lon >= 0 ? e.lon.toFixed(2) + 'E' : (-e.lon).toFixed(2) + 'W';
      lines.push((e.ship || '').slice(0, 37).padEnd(38) + (e.time || '').slice(0, 15).padEnd(16) +
        hemiLat.padStart(8) + ' ' + hemiLon.padStart(7) + ' ' + String(e.course).padStart(3) + ' ' +
        String(e.speed).padStart(4) + '  ' + (e.status || ''));
    }
    lines.push('', 'Educational reconstruction from Graybook extract positions (Vol 5 Formosa/Leyte + Savo NHHC). Not a complete official track chart.');
    return lines.join('\n');
  }

  function setButtons() {
    ui.apply.disabled = state.rendered;
    ui.stop.disabled = !state.rendered;
    if (document.body) document.body.dataset.vincennesRendered = String(state.rendered);
  }

  function clear() {
    state.rendered = false; state.logs = []; state.hover = -1;
    ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, ui.canvas.width, ui.canvas.height);
    ui.count.textContent = ''; ui.hint.textContent = IDLE_HINT;
    setButtons();
  }

  function render() {
    let logs;
    try { logs = collect(); }
    catch (error) { ui.hint.textContent = 'Error: ' + error.message; ui.hint.dataset.error = 'true'; return; }
    delete ui.hint.dataset.error;
    state.logs = logs; state.rendered = true; state.hover = -1;
    const scale = Math.max(0.005, Math.min(0.2, parseFloat(ui.scale.value) || 0.04));
    ui.count.textContent = logs.length + ' fixes';
    ui.log.textContent = asciiTable(logs, ui.theater.value);
    if (!logs.length) {
      ui.hint.textContent = 'No Graybook fixes to plot.';
      ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, ui.canvas.width, ui.canvas.height);
      setButtons(); return;
    }

    const W = ui.canvas.width, H = ui.canvas.height, pad = 70;
    const lons = logs.map(e => e.lon), lats = logs.map(e => e.lat);
    let minX = Math.min(...lons), maxX = Math.max(...lons), minY = Math.min(...lats), maxY = Math.max(...lats);
    const dx = maxX - minX || 1, dy = maxY - minY || 1;
    minX -= dx * 0.18; maxX += dx * 0.28; minY -= dy * 0.22; maxY += dy * 0.22;
    const sx = (W - pad * 2) / (maxX - minX), sy = (H - pad * 2) / (maxY - minY);
    const toX = lon => pad + (lon - minX) * sx, toY = lat => H - pad - (lat - minY) * sy;
    const ships = [...new Set(logs.map(e => e.ship))];
    const color = name => GRAY_COLORS[name] || '#e0e1dd';
    state.project = { toX, toY };

    const draw = hover => {
      ctx.fillStyle = '#0d1b2a'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#415a77'; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      ctx.font = '11px sans-serif'; ctx.fillStyle = '#9aa3b2';
      for (let i = 0; i <= 8; i++) {
        const lon = minX + (maxX - minX) * i / 8, x = toX(lon);
        ctx.beginPath(); ctx.moveTo(x, pad); ctx.lineTo(x, H - pad); ctx.stroke();
        ctx.fillText(lon.toFixed(1) + '°', x - 12, H - pad + 16);
      }
      for (let i = 0; i <= 6; i++) {
        const lat = minY + (maxY - minY) * i / 6, y = toY(lat);
        ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
        ctx.fillText(lat >= 0 ? lat.toFixed(1) + 'N' : (-lat).toFixed(1) + 'S', 8, y + 4);
      }
      ctx.setLineDash([]); ctx.strokeStyle = '#415a77'; ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      ctx.fillStyle = '#e0e1dd'; ctx.font = '12px sans-serif';
      ctx.fillText('Longitude (°)', W / 2 - 40, H - 18);
      ctx.save(); ctx.translate(16, H / 2 + 40); ctx.rotate(-Math.PI / 2); ctx.fillText('Latitude (°)', 0, 0); ctx.restore();

      for (const ship of ships) {
        const pts = logs.filter(e => e.ship === ship);
        if (pts.length < 2) continue;
        ctx.strokeStyle = color(ship); ctx.lineWidth = 1.6; ctx.setLineDash([7, 5]); ctx.globalAlpha = 0.7;
        ctx.beginPath();
        pts.forEach((e, i) => { const x = toX(e.lon), y = toY(e.lat); i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); });
        ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      for (const e of logs) {
        const x = toX(e.lon), y = toY(e.lat), uv = headingUV(e.course, e.speed, scale);
        const x2 = toX(e.lon + uv.u), y2 = toY(e.lat + uv.v);
        ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
        const ang = Math.atan2(y2 - y, x2 - x);
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 8 * Math.cos(ang - 0.4), y2 - 8 * Math.sin(ang - 0.4));
        ctx.lineTo(x2 - 8 * Math.cos(ang + 0.4), y2 - 8 * Math.sin(ang + 0.4));
        ctx.closePath(); ctx.fill();
      }
      logs.forEach((e, i) => {
        const x = toX(e.lon), y = toY(e.lat), hot = hover === i;
        ctx.beginPath(); ctx.arc(x, y, hot ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = color(e.ship); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = hot ? 2 : 1.2; ctx.stroke();
        if (hot) {
          const box = e.ship + '  [' + e.time + ']\n' + e.lat.toFixed(2) + ', ' + e.lon.toFixed(2) + '   cse ' + e.course + '°  ' + e.speed + ' kts\n' + (e.status || '') + (e.src ? '\n' + e.src : '');
          const lines = box.split('\n');
          ctx.font = '12px sans-serif';
          const tw = Math.max(...lines.map(s => ctx.measureText(s).width)) + 16;
          let bx = x + 12, by = y - 10 - lines.length * 16;
          if (bx + tw > W - 8) bx = x - tw - 12;
          if (by < 8) by = y + 14;
          ctx.fillStyle = '#1b263b'; ctx.strokeStyle = color(e.ship); ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.rect(bx, by, tw, lines.length * 16 + 10); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#e0e1dd';
          lines.forEach((ln, k) => ctx.fillText(ln, bx + 8, by + 16 + k * 16));
        }
      });
      let ly = pad + 8;
      ctx.font = '11px sans-serif';
      for (const ship of ships) {
        ctx.fillStyle = color(ship); ctx.fillRect(W - pad - 210, ly, 12, 12);
        ctx.fillStyle = '#e0e1dd'; ctx.fillText(ship, W - pad - 194, ly + 10);
        ly += 16;
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(W - pad - 210, ly + 2, 18, 2);
      ctx.beginPath(); ctx.moveTo(W - pad - 192, ly + 3); ctx.lineTo(W - pad - 196, ly); ctx.lineTo(W - pad - 196, ly + 6); ctx.fill();
      ctx.fillStyle = '#e0e1dd'; ctx.fillText('Course / speed vector', W - pad - 190, ly + 6);
    };

    ui.canvas.onmousemove = ev => {
      const r = ui.canvas.getBoundingClientRect(), sc = ui.canvas.width / r.width;
      const mx = (ev.clientX - r.left) * sc, my = (ev.clientY - r.top) * sc;
      let best = -1, bd = 14;
      logs.forEach((e, i) => {
        const d = Math.hypot(toX(e.lon) - mx, toY(e.lat) - my);
        if (d < bd) { bd = d; best = i; }
      });
      state.hover = best; draw(best);
      ui.hint.textContent = best >= 0
        ? logs[best].ship + '  ' + logs[best].time + '  ' + logs[best].lat.toFixed(2) + ', ' + logs[best].lon.toFixed(2) + '  ' + logs[best].course + '° / ' + logs[best].speed + ' kts — ' + logs[best].status
        : HOVER_HINT;
    };
    ui.canvas.onmouseleave = () => { state.hover = -1; draw(-1); ui.hint.textContent = HOVER_HINT; };
    draw(-1);
    ui.hint.textContent = HOVER_HINT;
    setButtons();
  }

  // ─── WIRE CONTROLS (explicit start; no auto-render) ───
  ui.apply.addEventListener('click', render);
  ui.reset.addEventListener('click', () => { ui.extra.value = ''; clear(); ui.hint.textContent = IDLE_HINT; });
  ui.stop.addEventListener('click', clear);
  ui.toggleAscii.addEventListener('click', () => ui.log.classList.toggle('on'));
  ui.theater.addEventListener('change', () => { if (state.rendered) render(); });
  ui.scale.addEventListener('change', () => { if (state.rendered) render(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.rendered) clear(); });
  window.addEventListener('pagehide', clear);

  // Idle initial state (no auto-render, unlike the original).
  clear();
}
