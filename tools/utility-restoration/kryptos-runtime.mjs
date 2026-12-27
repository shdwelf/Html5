import { SCULPTURES } from './kryptos-data.mjs';

/** Reviewed local runtime for the retained Kryptos reference scene. The complete
 * 11-sculpture database, panel content and cipher facts are retained verbatim as
 * inert curated data. Rendering starts ONLY on explicit user action, stops on
 * STOP/CLEAR, hidden tab and context loss, and falls back to a 2D canvas when
 * WebGL is unavailable. No storage, network, XR guarantee or persistence.
 * This is a curated informational reference, NOT a CIA/NSA-affiliated
 * application, a cryptographic authority, or confirmation of any K4/K5 plaintext. */
export function installKryptos({ source }) {
  const $ = id => document.getElementById(id);
  const ui = {
    loading: $('loading-screen'), loaderFill: $('loader-fill'), loaderStatus: $('loading-status'),
    canvas: $('main-canvas'), overlay: $('overlay-canvas'), minimap: $('minimap-canvas'),
    hudSub: $('hud-sub'), btnInfo: $('btn-info'), btnCipher: $('btn-cipher'), btnK4: $('btn-k4'), btnResearch: $('btn-research'), btnAuto: $('btn-auto'),
    btnStart: $('btn-start'), btnStop: $('btn-stop'), vrBtn: $('vr-btn'),
    panel: $('info-panel'), panelTitle: $('panel-title'), panelLoc: $('panel-loc'), tabs: $('sculpt-tabs'),
    pDesc: $('p-desc'), pCipherInfo: $('p-cipher-info'), pPlain: $('p-plain'), pCipher: $('p-cipher'),
    pK4: $('p-k4'), pK4Info: $('p-k4-info'), pK42025: $('p-k4-2025'), pClues: $('p-clues'),
    simType: $('sim-type'), simVOpts: $('sim-v-opts'), simKw: $('sim-kw'), simAlph: $('sim-alph'), simIn: $('sim-in'), simOut: $('sim-out')
  };
  for (const [key, node] of Object.entries(ui)) if (!node) throw Error('Missing retained Kryptos control: ' + key);

  const status = message => { ui.loaderStatus.textContent = message; };
  const showLoader = on => { ui.loading.classList.toggle('hidden', !on); if (!on) ui.loading.style.display = 'none'; else ui.loading.style.display = 'flex'; };

  const state = { engine: null, running: false, raf: 0, last: 0, time: 0, autoRotate: true, panelOpen: true, sculpture: 'kryptos', gl: null, ctx2d: null, urls: new Set() };

  // ─── RETAINED 11-SCULPTURE DATABASE (verbatim inert curated data) ───

  // ─── MATRIX MATH (column-major, retained) ───
  const M4 = {
    identity() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
    perspective(fov, aspect, near, far) { const m = new Float32Array(16), f = 1 / Math.tan(fov / 2); m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far); return m; },
    lookAt(eye, center, up) {
      const m = new Float32Array(16);
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0; m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0; m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
      m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]); m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]); m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]); m[15] = 1; return m;
    },
    multiply(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { o[c * 4 + r] = 0; for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; } return o; },
    translate(m, v) { const t = M4.identity(); t[12] = v[0]; t[13] = v[1]; t[14] = v[2]; return M4.multiply(m, t); },
    rotateY(m, a) { const r = M4.identity(); const c = Math.cos(a), s = Math.sin(a); r[0] = c; r[2] = s; r[8] = -s; r[10] = c; return M4.multiply(m, r); },
    normalMat3(m) {
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g), id = 1 / det, o = new Float32Array(9);
      o[0] = (e * i - f * h) * id; o[1] = (c * h - b * i) * id; o[2] = (b * f - c * e) * id;
      o[3] = (f * g - d * i) * id; o[4] = (a * i - c * g) * id; o[5] = (c * d - a * f) * id;
      o[6] = (d * h - e * g) * id; o[7] = (b * g - a * h) * id; o[8] = (a * e - b * d) * id; return o;
    }
  };

  // ─── GEOMETRY (retained shapes) ───
  function buildCube(w, h, d) {
    const HX = w / 2, HY = h / 2, HZ = d / 2;
    const v = [-HX,-HY,-HZ, HX,-HY,-HZ, HX,HY,-HZ, -HX,HY,-HZ, HX,-HY,HZ, -HX,-HY,HZ, -HX,HY,HZ, HX,HY,HZ, -HX,HY,-HZ, HX,HY,-HZ, HX,HY,HZ, -HX,HY,HZ, -HX,-HY,HZ, HX,-HY,HZ, HX,-HY,-HZ, -HX,-HY,-HZ, HX,-HY,-HZ, HX,-HY,HZ, -HX,-HY,HZ, -HX,-HY,-HZ, HX,HY,-HZ, HX,-HY,-HZ, -HX,-HY,-HZ, -HX,HY,-HZ, HX,-HY,HZ, HX,HY,HZ, -HX,HY,HZ, -HX,-HY,HZ];
    const n = [0,0,-1,0,0,-1,0,0,-1,0,0,-1, 0,0,1,0,0,1,0,0,1,0,0,1, 0,1,0,0,1,0,0,1,0,0,1,0, 0,-1,0,0,-1,0,0,-1,0,0,-1,0, 1,0,0,1,0,0,1,0,0,1,0,0, -1,0,0,-1,0,0,-1,0,0,-1,0,0];
    const idx = []; for (let i = 0; i < 6; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    return { v: new Float32Array(v), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function buildCylinder(r, h, segs) {
    segs = segs || 32; const v = [], n = [], idx = [];
    for (let i = 0; i <= segs; i++) { const a = i / segs * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; v.push(x, -h / 2, z, x, h / 2, z); n.push(x, 0, z, x, 0, z); }
    for (let i = 0; i < segs; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    const to = v.length / 3;
    for (let i = 0; i <= segs; i++) { const a = i / segs * Math.PI * 2; v.push(Math.cos(a) * r, h / 2, Math.sin(a) * r); n.push(0, 1, 0); } v.push(0, h / 2, 0); n.push(0, 1, 0);
    for (let i = 0; i < segs; i++) idx.push(to + i, to + segs, to + i + 1);
    const bo = v.length / 3 - 1;
    for (let i = 0; i <= segs; i++) { const a = i / segs * Math.PI * 2; v.push(Math.cos(a) * r, -h / 2, Math.sin(a) * r); n.push(0, -1, 0); } v.push(0, -h / 2, 0); n.push(0, -1, 0);
    for (let i = 0; i < segs; i++) idx.push(bo + i + 1, bo + i, bo + segs);
    return { v: new Float32Array(v), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function buildSphere(r, segs) {
    segs = segs || 24; const v = [], n = [], idx = [];
    for (let lat = 0; lat <= segs; lat++) { const th = lat / segs * Math.PI, st = Math.sin(th), ct = Math.cos(th); for (let lon = 0; lon <= segs; lon++) { const ph = lon / segs * Math.PI * 2, sx = Math.sin(ph), cx = Math.cos(ph), x = cx * st, y = ct, z = sx * st; v.push(x * r, y * r, z * r); n.push(x, y, z); } }
    for (let lat = 0; lat < segs; lat++) for (let lon = 0; lon < segs; lon++) { const a = lat * (segs + 1) + lon, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return { v: new Float32Array(v), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function buildCurvedScreen(w, h, d, cv) {
    cv = cv || 0.4; const SW = 24, SH = 14, v = [], n = [], idx = [];
    for (let j = 0; j <= SH; j++) { const y = (j / SH - 0.5) * h; for (let i = 0; i <= SW; i++) { const t = (i / SW - 0.5) * 2, ang = t * cv, R = w / (2 * Math.sin(cv)), x = Math.sin(ang) * R, z = Math.cos(ang) * R - R + d; v.push(x, y, z); const nx = Math.sin(ang + Math.PI / 2), nz = Math.cos(ang + Math.PI / 2); n.push(nx, 0, nz); } }
    for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) { const a = j * (SW + 1) + i, b = a + SW + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return { v: new Float32Array(v), n: new Float32Array(n), idx: new Uint16Array(idx) };
  }
  function buildGround(s) { return { v: new Float32Array([-s,0,-s, s,0,-s, s,0,s, -s,0,s]), n: new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]), idx: new Uint16Array([0,1,2,0,2,3]) }; }

  // ─── WEBGL SHADERS (retained) ───
  const VS_SRC = 'attribute vec3 aPos;attribute vec3 aNormal;attribute vec2 aUV;uniform mat4 uProj;uniform mat4 uView;uniform mat4 uModel;uniform mat3 uNormalMat;varying vec3 vNormal;varying vec3 vWorldPos;varying vec2 vUV;void main(){vec4 wp=uModel*vec4(aPos,1.0);vWorldPos=wp.xyz;vNormal=normalize(uNormalMat*aNormal);vUV=aUV;gl_Position=uProj*uView*wp;}';
  const FS_SRC = 'precision mediump float;varying vec3 vNormal;varying vec3 vWorldPos;uniform vec3 uColor;uniform vec3 uLightDir;uniform vec3 uEyePos;uniform float uTime;uniform float uVerdigris;void main(){vec3 N=normalize(vNormal);vec3 L=normalize(uLightDir);vec3 V=normalize(uEyePos-vWorldPos);vec3 H=normalize(L+V);vec3 baseColor=uColor;vec3 vCol=vec3(0.29,0.49,0.35);vec3 fc=mix(baseColor,vCol,uVerdigris*0.35);float n=sin(vWorldPos.x*8.0+uTime*0.2)*sin(vWorldPos.z*6.0)*0.5+0.5;fc=mix(fc,vCol,n*uVerdigris*0.15);float diff=max(dot(N,L),0.0);float spec=pow(max(dot(N,H),0.0),48.0);float amb=0.2;float rim=pow(1.0-max(dot(N,V),0.0),3.0)*0.3;vec3 lc=vec3(1.0,0.95,0.8);vec3 col=fc*amb+fc*diff*lc*0.65+lc*spec*0.35+vec3(0.9,0.6,0.2)*rim;float dist=length(vWorldPos-uEyePos);float fog=1.0-smoothstep(12.0,35.0,dist);col=mix(vec3(0.04,0.05,0.08),col,fog);gl_FragColor=vec4(col,1.0);}';

  // ─── SCENE CONSTRUCTION (retained object placement) ───
  let sceneObjs = [];
  function buildScene(name) {
    const sc = SCULPTURES[name]; if (!sc) { sceneObjs = []; return; }
    const objs = [];
    objs.push({ geo: buildGround(30), color: [0.03, 0.04, 0.07], verdigris: 0, model: M4.identity() });
    if (sc.pieces) for (const p of sc.pieces) {
      let geo; const mod = M4.identity(); const X = p.x || 0, Y = p.y || 0, Z = p.z || 0;
      if (p.type === 'screen' && p.curved !== false) { geo = buildCurvedScreen(p.w, p.h, p.d); M4.translate(mod, [X, Y + p.h / 2, Z]); }
      else if (p.type === 'cylinder') { geo = buildCylinder(p.w / 2 || p.r || 1, p.h); M4.translate(mod, [X, Y + p.h / 2, Z]); }
      else if (p.type === 'sphere' || p.type === 'lodestone') { geo = buildSphere(p.r || p.w / 2 || 0.6); M4.translate(mod, [X, Y, Z]); }
      else { geo = buildCube(p.w || 1, p.h || 1, p.d || 1); M4.translate(mod, [X, Y + (p.h || 1) / 2, Z]); }
      const R = ((p.color >> 16) & 255) / 255, G = ((p.color >> 8) & 255) / 255, B = (p.color & 255) / 255;
      objs.push({ geo, color: [R, G, B], verdigris: p.type === 'screen' ? 0.35 : p.type === 'water' ? 1.0 : 0.1, model: mod });
    }
    sceneObjs = objs;
  }

  // ─── RENDER ENGINES ───
  const camera = { theta: 0.5, phi: 0.55, dist: 14, target: [0, 1.5, 0], fov: 45 };

  function makeWebglEngine() {
    const gl = ui.canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return null;
    const compile = (src, type) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null; return s; };
    const vs = compile(VS_SRC, gl.VERTEX_SHADER), fs = compile(FS_SRC, gl.FRAGMENT_SHADER);
    if (!vs || !fs) return null;
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const loc = {};
    for (const name of ['uProj', 'uView', 'uModel', 'uNormalMat', 'uColor', 'uLightDir', 'uEyePos', 'uTime', 'uVerdigris']) loc[name] = gl.getUniformLocation(prog, name);
    const aPos = gl.getAttribLocation(prog, 'aPos'), aNormal = gl.getAttribLocation(prog, 'aNormal');
    const upload = mesh => {
      const pb = gl.createBuffer(), nb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, mesh.v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, mesh.n, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
      return { pb, nb, ib, count: mesh.idx.length };
    };
    return {
      kind: 'webgl', gl, prog, loc, aPos, aNormal, upload, gpu: new Map(),
      resize() { gl.viewport(0, 0, ui.canvas.width, ui.canvas.height); },
      draw(ex, ey, ez, projMat, viewMat) {
        const width = ui.canvas.width, height = ui.canvas.height;
        gl.clearColor(0.035, 0.045, 0.075, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        gl.useProgram(prog);
        gl.uniformMatrix4fv(loc.uProj, false, projMat); gl.uniformMatrix4fv(loc.uView, false, viewMat);
        gl.uniform3f(loc.uLightDir, 0.3, 0.8, 0.5); gl.uniform3f(loc.uEyePos, ex, ey, ez); gl.uniform1f(loc.uTime, state.time);
        for (const obj of sceneObjs) {
          if (!this.gpu.has(obj)) this.gpu.set(obj, upload(obj.geo));
          const mesh = this.gpu.get(obj);
          gl.uniformMatrix4fv(loc.uModel, false, obj.model); gl.uniformMatrix3fv(loc.uNormalMat, false, M4.normalMat3(obj.model));
          gl.uniform3fv(loc.uColor, obj.color); gl.uniform1f(loc.uVerdigris, obj.verdigris || 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pb); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb); gl.enableVertexAttribArray(aNormal); gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
        }
      },
      dispose() { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
    };
  }

  function make2dEngine() {
    const ctx = ui.canvas.getContext('2d');
    if (!ctx) return null;
    return {
      kind: '2d', ctx,
      resize() { /* 2d canvas sized by host */ },
      draw(ex, ey, ez, projMat, viewMat) {
        const width = ui.canvas.width, height = ui.canvas.height;
        const mvp = M4.multiply(projMat, viewMat);
        ctx.fillStyle = '#0a0e17'; ctx.fillRect(0, 0, width, height);
        // Ground grid
        ctx.strokeStyle = 'rgba(201,168,76,0.12)'; ctx.lineWidth = 1;
        for (let i = -14; i <= 14; i += 2) {
          for (const [a, b] of [[[i, -14], [i, 14]], [[-14, i], [14, i]]]) {
            const p1 = project2d(a[0], 0, a[1], mvp, width, height), p2 = project2d(b[0], 0, b[1], mvp, width, height);
            if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
          }
        }
        // Sculpture pieces as projected boxes (sorted far→near by depth).
        const items = sceneObjs.map(obj => {
          const c = centroid(obj.geo);
          const p = project2d(c[0], c[1], c[2], M4.multiply(mvp, obj.model), width, height);
          return p ? { obj, p, depth: p.z } : null;
        }).filter(Boolean).sort((a, b) => b.depth - a.depth);
        for (const { obj, p } of items) {
          const size = scaleFor(obj.geo) * (14 / Math.max(1, p.z + 6)) * (height / 600);
          const col = obj.color;
          ctx.fillStyle = `rgba(${Math.round(col[0] * 255)},${Math.round(col[1] * 255)},${Math.round(col[2] * 255)},0.9)`;
          ctx.strokeStyle = 'rgba(201,168,76,0.35)';
          ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
          ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);
        }
        // Label
        const lp = project2d(0, 6, 0, mvp, width, height);
        if (lp) { ctx.fillStyle = 'rgba(201,168,76,0.95)'; ctx.font = `600 ${Math.max(12, height / 40)}px Georgia,serif`; ctx.textAlign = 'center'; ctx.fillText(SCULPTURES[state.sculpture].name, lp.x, lp.y); }
      },
      dispose() { ctx.clearRect(0, 0, ui.canvas.width, ui.canvas.height); }
    };
  }
  function centroid(geo) { let x = 0, y = 0, z = 0, n = geo.v.length / 3; for (let i = 0; i < geo.v.length; i += 3) { x += geo.v[i]; y += geo.v[i + 1]; z += geo.v[i + 2]; } return [x / n, y / n, z / n]; }
  function scaleFor(geo) { let min = Infinity, max = -Infinity; for (let i = 0; i < geo.v.length; i++) { min = Math.min(min, geo.v[i]); max = Math.max(max, geo.v[i]); } return Math.max(6, (max - min) * 10); }
  function project2d(wx, wy, wz, mvp, width, height) {
    const c0 = mvp[0] * wx + mvp[4] * wy + mvp[8] * wz + mvp[12];
    const c1 = mvp[1] * wx + mvp[5] * wy + mvp[9] * wz + mvp[13];
    const c2 = mvp[2] * wx + mvp[6] * wy + mvp[10] * wz + mvp[14];
    const c3 = mvp[3] * wx + mvp[7] * wy + mvp[11] * wz + mvp[15];
    if (c3 < 0.01) return null;
    const nx = c0 / c3, ny = c1 / c3;
    return { x: (nx + 1) / 2 * width, y: (1 - ny) / 2 * height, z: c2 };
  }

  // ─── OVERLAY + MINIMAP (2D) ───
  const particles = [];
  function initParticles() {
    if (particles.length) return;
    const chars = 'KRYPTOSABCDEFGHIJLMNQUVWXZ0123456789'.split('');
    for (let i = 0; i < 120; i++) particles.push({ x: (Math.random() - 0.5) * 35, y: Math.random() * 10 + 1, z: (Math.random() - 0.5) * 35, vx: (Math.random() - 0.5) * 0.004, vy: Math.random() * 0.006 + 0.002, vz: (Math.random() - 0.5) * 0.004, ch: chars[i % chars.length], life: Math.random(), size: Math.random() * 0.1 + 0.06 });
  }
  function drawOverlay(mvp, width, height) {
    const octx = ui.overlay.getContext('2d');
    ui.overlay.width = width; ui.overlay.height = height;
    octx.clearRect(0, 0, width, height);
    const sc = SCULPTURES[state.sculpture]; if (!sc) return;
    initParticles();
    // Floating ciphertext ring
    const ct = (sc.ciphertext || '').replace(/\s/g, '');
    if (ct.length > 10) {
      for (let i = 0; i < Math.min(ct.length, 97); i++) {
        const ang = i / 97 * Math.PI * 2 + state.time * 0.04, hh = 0.7 + (i % 10) * 0.25, dist = 3.5 + Math.sin(i * 1.2) * 0.7;
        const pp = project2d(Math.cos(ang) * dist, hh, Math.sin(ang) * dist, mvp, width, height);
        if (pp && pp.z > 0 && pp.z < 20) { const a = Math.max(0.06, (1 - pp.z / 20) * 0.5), sz = Math.max(6, (1 - pp.z / 20) * 13); octx.font = `bold ${sz}px Courier New,monospace`; octx.fillStyle = `rgba(180,140,80,${a})`; octx.textAlign = 'center'; octx.fillText(ct[i], pp.x, pp.y); }
      }
    }
    // Particles
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; if (p.y > 12) { p.y = 1; p.x = (Math.random() - 0.5) * 30; p.z = (Math.random() - 0.5) * 30; }
      p.life += 0.0012; if (p.life > 1) { p.life = 0; p.y = 1; }
      const pp = project2d(p.x, p.y, p.z, mvp, width, height);
      if (pp && pp.z > 0 && pp.z < 22) { const a = (1 - p.life) * Math.max(0.04, 1 - pp.z / 22) * 0.35, sz = Math.max(5, p.size * (1 - pp.z / 22) * 35); octx.font = `${sz}px Courier New,monospace`; octx.fillStyle = `rgba(180,160,120,${a})`; octx.textAlign = 'center'; octx.fillText(p.ch, pp.x, pp.y); }
    }
    // Minimap
    const mctx = ui.minimap.getContext('2d'); const W = 140, H = 140;
    mctx.fillStyle = '#0a0e17'; mctx.fillRect(0, 0, W, H);
    mctx.strokeStyle = 'rgba(201,168,76,0.25)'; mctx.beginPath(); mctx.arc(W / 2, H / 2, 48, 0, Math.PI * 2); mctx.stroke();
    mctx.fillStyle = '#c9a84c'; mctx.beginPath(); mctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2); mctx.fill();
    mctx.fillStyle = 'rgba(201,168,76,0.4)'; mctx.font = '7px Courier New,monospace'; mctx.textAlign = 'center'; mctx.fillText('N', W / 2, 9); mctx.fillText('MAP', W / 2, H - 3);
  }

  // ─── RENDER LOOP (explicit start/stop) ───
  function frame(now) {
    if (!state.running) return;
    state.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - state.last) / 1000); state.last = now; state.time += dt;
    if (state.autoRotate) camera.theta += dt * 0.12;
    const wrap = $('canvas-wrap'), dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, wrap.clientWidth * dpr), h = Math.max(1, wrap.clientHeight * dpr);
    if (ui.canvas.width !== w || ui.canvas.height !== h) { ui.canvas.width = w; ui.canvas.height = h; state.engine.resize(); }
    const ex = camera.target[0] + Math.sin(camera.theta) * Math.cos(camera.phi) * camera.dist;
    const ey = camera.target[1] + Math.sin(camera.phi) * camera.dist;
    const ez = camera.target[2] + Math.cos(camera.theta) * Math.cos(camera.phi) * camera.dist;
    const projMat = M4.perspective(camera.fov * Math.PI / 180, w / h, 0.1, 120);
    const viewMat = M4.lookAt([ex, ey, ez], camera.target, [0, 1, 0]);
    state.engine.draw(ex, ey, ez, projMat, viewMat);
    drawOverlay(M4.multiply(projMat, viewMat), w, h);
  }

  function start() {
    if (state.running) return;
    showLoader(true);
    status('Initializing renderer…');
    ui.loaderFill.style.width = '30%';
    if (!state.engine) {
      state.engine = makeWebglEngine();
      if (state.engine) { state.gl = state.engine.gl; status('WebGL renderer ready.'); }
      else { state.engine = make2dEngine(); if (!state.engine) { status('No canvas renderer available in this browser.'); showLoader(false); return; } status('WebGL unavailable — using 2D fallback renderer.'); }
      buildScene(state.sculpture);
      state.engine.resize();
    }
    if (document.body) document.body.dataset.kryptosEngine = state.engine.kind;
    ui.loaderFill.style.width = '100%';
    state.running = true; state.last = performance.now();
    ui.btnStart.disabled = true; ui.btnStop.disabled = false; ui.btnAuto.classList.toggle('active', state.autoRotate);
    setTimeout(() => { showLoader(false); state.raf = requestAnimationFrame(frame); }, 250);
  }
  function stop(note = 'Render stopped; scene cleared') {
    state.running = false; cancelAnimationFrame(state.raf);
    ui.btnStart.disabled = false; ui.btnStop.disabled = true;
    if (state.engine) { state.engine.dispose(); state.engine = null; state.gl = null; }
    const octx = ui.overlay.getContext('2d'); octx.clearRect(0, 0, ui.overlay.width, ui.overlay.height);
    for (const url of state.urls) URL.revokeObjectURL(url); state.urls.clear();
    if (document.body) delete document.body.dataset.kryptosEngine;
    showLoader(true); status(note); ui.loaderFill.style.width = '0%';
  }

  // ─── PANEL / TABS / HUD (inert, no navigation) ───
  function select(name) {
    if (!SCULPTURES[name]) return;
    state.sculpture = name; const sc = SCULPTURES[name];
    ui.panelTitle.textContent = sc.name;
    ui.panelLoc.textContent = sc.loc + ' — ' + sc.year;
    ui.pDesc.textContent = sc.desc;
    ui.pCipherInfo.innerHTML = sc.cipherInfo || '';
    ui.pPlain.textContent = sc.plaintext || '';
    ui.pCipher.textContent = sc.ciphertext || '';
    ui.pK4Info.textContent = sc.k4plain || '';
    ui.pK42025.innerHTML = sc.k4news || '';
    ui.pClues.replaceChildren(...(sc.clues || []).map(c => { const li = document.createElement('li'); li.textContent = c; return li; }));
    for (const tab of ui.tabs.querySelectorAll('.tab')) tab.classList.toggle('active', tab.dataset.sculpt === name);
    ui.hudSub.textContent = sc.loc + ' — ' + sc.year;
    if (state.running) { if (state.engine.gpu) state.engine.gpu.clear(); buildScene(name); }
  }
  function buildTabs() {
    ui.tabs.replaceChildren(...Object.entries(SCULPTURES).map(([key, value]) => {
      const tab = document.createElement('div');
      tab.className = 'tab' + (key === 'kryptos' ? ' active' : ''); tab.dataset.sculpt = key; tab.textContent = value.name; tab.setAttribute('role', 'button'); tab.tabIndex = 0;
      tab.addEventListener('click', () => select(key));
      tab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(key); } });
      return tab;
    }));
  }
  function togglePanel() { state.panelOpen = !state.panelOpen; ui.panel.classList.toggle('collapsed', !state.panelOpen); ui.btnInfo.classList.toggle('active', state.panelOpen); ui.btnInfo.setAttribute('aria-expanded', String(state.panelOpen)); }
  function toggleAuto() { state.autoRotate = !state.autoRotate; ui.btnAuto.classList.toggle('active', state.autoRotate); ui.btnAuto.setAttribute('aria-pressed', String(state.autoRotate)); }

  // ─── CIPHER SIMULATOR (inert, reviewed UTF-8-safe Vigenere) ───
  function updSim() { ui.simVOpts.style.display = ui.simType.value === 'vigenere' ? 'block' : 'none'; }
  function runSim() {
    const type = ui.simType.value;
    const input = ui.simIn.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (type === 'vigenere') {
      const kw = ui.simKw.value.toUpperCase().replace(/[^A-Z]/g, '');
      const alph = ui.simAlph.value.toUpperCase().replace(/[^A-Z]/g, '');
      if (!alph.length || !kw.length) { ui.simOut.textContent = 'Error: alphabet + keyword required.'; return; }
      let enc = '', dec = '', ki = 0;
      for (let i = 0; i < input.length; i++) {
        const pti = alph.indexOf(input[i]); if (pti === -1) { enc += input[i]; dec += input[i]; continue; }
        const ki2 = alph.indexOf(kw[ki % kw.length]); if (ki2 === -1) { enc += '?'; dec += '?'; ki++; continue; }
        enc += alph[(pti + ki2) % alph.length]; dec += alph[(pti - ki2 + alph.length) % alph.length]; ki++;
      }
      ui.simOut.textContent = 'ENC: ' + enc + '\nDEC: ' + dec + '\n\nTry keyword PALIMPSEST (K1) or ABSCISSA (K2)!';
    } else if (type === 'caesar') {
      const out = []; for (let i = 0; i < input.length; i++) { const c = input.charCodeAt(i); out.push(c >= 65 && c <= 90 ? String.fromCharCode((c - 65 + 3) % 26 + 65) : input[i]); }
      ui.simOut.textContent = 'CAESAR +3: ' + out.join('');
    } else if (type === 'transposition') {
      ui.simOut.textContent = 'K3: DOUBLE COLUMNAR TRANSPOSITION\n\nPlaintext: "SLOWLY DESPARATLY SLOWLY THE REMAINS OF PASSAGE DEBRIS..."\n\nSolved by David Stein (1998) and Jim Gillogly (1999).';
    } else {
      ui.simOut.textContent = 'Playfair: Elonka Dunin & Klaus Schmeh set world records in breaking Playfair (Cryptologia 2022).';
    }
  }
  function tryK4() {
    ui.simIn.value = 'K4 GUESS';
    ui.simOut.textContent = 'K4 STATUS (informational only)\n\nKNOWN FACTS:\n- 97 characters: OBKRUOXOGHULBSOLIFBBWFLRVQQPRNGKSSOTWTQSJQSSEKZZWATJKLUDIAWINFBNYPVTTMZFPKWGDKZXTJCDIGKUHUAUEKCAR\n- Clues: "BERLIN" "CLOCK" "NORTHEAST" "EAST" "KNOWLEDGE"\n- 2025: plaintext reportedly found in Smithsonian archives (Kobek & Byrne) - NOT cryptanalytically solved\n- This local review does not confirm any K4/K5 plaintext or method.\n\nUse the simulator to test classical ciphers locally.';
  }

  // ─── CAMERA INPUT (retained interactions, on the canvas) ───
  let isDrag = false, isPan = false, lastX = 0, lastY = 0, touches = [];
  ui.canvas.addEventListener('mousedown', e => { if (e.button === 0) isDrag = true; if (e.button === 2) isPan = true; lastX = e.clientX; lastY = e.clientY; e.preventDefault(); });
  ui.canvas.addEventListener('mousemove', e => {
    if (isDrag) { camera.theta -= (e.clientX - lastX) * 0.005; camera.phi = Math.max(0.1, Math.min(1.45, camera.phi - (e.clientY - lastY) * 0.005)); }
    if (isPan) { camera.target[0] += (e.clientX - lastX) * 0.012; camera.target[2] += (e.clientY - lastY) * 0.012; }
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('mouseup', () => { isDrag = false; isPan = false; });
  ui.canvas.addEventListener('wheel', e => { camera.dist = Math.max(3, Math.min(50, camera.dist + e.deltaY * 0.01)); e.preventDefault(); }, { passive: false });
  ui.canvas.addEventListener('contextmenu', e => e.preventDefault());
  ui.canvas.addEventListener('touchstart', e => { touches = [...e.touches]; e.preventDefault(); }, { passive: false });
  ui.canvas.addEventListener('touchmove', e => {
    const t = [...e.touches];
    if (t.length === 1 && touches.length === 1) { camera.theta -= (t[0].clientX - touches[0].clientX) * 0.005; camera.phi = Math.max(0.1, Math.min(1.45, camera.phi - (t[0].clientY - touches[0].clientY) * 0.005)); }
    if (t.length === 2 && touches.length === 2) { const d1 = Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY), d2 = Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); camera.dist = Math.max(3, Math.min(50, camera.dist * (d1 / d2))); }
    touches = t; e.preventDefault();
  }, { passive: false });
  ui.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state.running) { stop('WebGL context lost — switched to 2D fallback.'); state.engine = null; start(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state.running) stop('Hidden tab: render stopped (no persistence)'); });
  window.addEventListener('pagehide', () => stop('Unloaded'));
  window.addEventListener('keydown', e => {
    if (e.key === 'i' || e.key === 'I') togglePanel();
    if (e.key === 'r' || e.key === 'R') toggleAuto();
    if (e.key >= '1' && e.key <= '9') { const names = Object.keys(SCULPTURES); if (e.key - 1 < names.length) select(names[e.key - 1]); }
  });

  // ─── WIRE CONTROLS ───
  ui.btnStart.addEventListener('click', start);
  ui.btnStop.addEventListener('click', () => stop());
  ui.btnInfo.addEventListener('click', togglePanel);
  ui.btnAuto.addEventListener('click', toggleAuto);
  for (const [button, target] of [[ui.btnCipher, 'sec-ciphertext'], [ui.btnK4, 'sec-k4'], [ui.btnResearch, 'sec-elonka']])
    button.addEventListener('click', () => { if (!state.panelOpen) togglePanel(); document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' }); });
  ui.simType.addEventListener('change', updSim);
  ui.simIn.addEventListener('input', () => { /* inert text field */ });
  const simButtons = ui.simOut.parentElement.querySelectorAll('button');
  if (simButtons[0]) simButtons[0].addEventListener('click', runSim);
  if (simButtons[1]) simButtons[1].addEventListener('click', tryK4);
  // VR button is capability-gated and never auto-shown.
  if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) ui.vrBtn.style.display = 'block'; }).catch(() => {});

  buildTabs(); select('kryptos'); updSim();
  ui.btnStop.disabled = true;
  // The loader is also a full-viewport overlay. Keep it out of the hit-testing
  // tree while idle so the explicit START control and the retained HUD remain
  // genuinely usable before rendering begins.
  showLoader(false); status('Idle — choose START RENDER to begin the local review scene.');
}
