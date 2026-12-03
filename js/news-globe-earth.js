// News uses the SAME Earth renderer/geometry as GodEye, not a remote iframe,
// screenshot, or a second CDN implementation. Article pins are inferred places,
// never satellite/aircraft observations. All dependencies stay in this app bundle.
import { THREE, createGodseyeEarth, latLngToVector3 } from './godseye-earth.js';

const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, attributes = {}) => {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};
// Low precision astronomical visualization, not a measured terminator.
function subSolar(date) {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.528 + .9856003 * n) * Math.PI / 180;
  const L = (280.460 + .9856474 * n) * Math.PI / 180;
  const lambda = L + (1.915 * Math.sin(g) + .020 * Math.sin(2 * g)) * Math.PI / 180;
  const epsilon = (23.439 - .0000004 * n) * Math.PI / 180;
  const dec = Math.asin(Math.sin(epsilon) * Math.sin(lambda)) * 180 / Math.PI;
  const y = Math.tan(epsilon / 2) ** 2;
  const eot = 4 * 180 / Math.PI * (y * Math.sin(2 * L) - 2 * .0167 * Math.sin(g) + 4 * .0167 * y * Math.sin(g) * Math.cos(2 * L) - .5 * y * y * Math.sin(4 * L) - 1.25 * .0167 ** 2 * Math.sin(2 * g));
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lon = ((-((hours - 12) * 15 + eot / 4) + 180) % 360 + 360) % 360 - 180;
  return latLngToVector3(dec, lon, 1);
}

export async function createNewsGlobeEarth(stage, { loadJson, onDrag = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'GodEye local vector Earth with approximate news locations');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  stage.append(canvas);
  let earth;
  try {
    earth = createGodseyeEarth({ canvas, width: Math.max(1, stage.clientWidth), height: Math.max(1, stage.clientHeight), home: { lat: 15, lon: 0 } });
  } catch {
    canvas.remove();
    const message = document.createElement('p');
    message.textContent = '3D Earth unavailable (WebGL). News reading still works; no external renderer was substituted.';
    message.style.cssText = 'padding:5rem 2rem;text-align:center;color:#8aa0bd';
    stage.append(message);
    stage.dataset.earth = 'unavailable';
    return null;
  }
  const overlay = node('svg', { 'aria-hidden': 'true', class: 'news-earth-pins' });
  overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  stage.append(overlay);
  let tween = null, selected = null, hovered = new Set(), events = [], shadowTime = -Infinity;
  const pins = new Map();
  const shadeMaterial = new THREE.ShaderMaterial({
    uniforms: { sun: { value: subSolar(new Date()) } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 worldNormal; void main(){worldNormal=normalize((modelMatrix*vec4(normal,0.0)).xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 sun; varying vec3 worldNormal; void main(){float night=1.0-smoothstep(-0.12,0.12,dot(normalize(worldNormal),sun));gl_FragColor=vec4(0.0,0.005,0.035,night*0.62);}',
  });
  const shade = new THREE.Mesh(new THREE.SphereGeometry(100.08, 64, 48), shadeMaterial);
  earth.scene.add(shade);
  earth.controls.minDistance = 115;
  earth.controls.maxDistance = 650;
  earth.controls.autoRotateSpeed = .6;
  earth.controls.addEventListener('start', () => { tween = null; onDrag(); });
  let viewportScale = 1;
  function resize() {
    const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
    const scale = Math.max(1, height / width);
    const ratio = scale / viewportScale;
    earth.camera.position.multiplyScalar(ratio);
    if (tween) tween.from.multiplyScalar(ratio);
    earth.controls.maxDistance = 650 * scale;
    viewportScale = scale; earth.resize(width, height);
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  stage.dataset.earth = 'ready';
  try {
    const url = new URL('../vendor/world/countries.geo.json', import.meta.url);
    const countries = loadJson ? await loadJson(url.href) : await fetch(url).then(response => { if (!response.ok) throw new Error('Missing local basemap'); return response.json(); });
    earth.setCountries(countries);
    stage.dataset.basemap = 'local';
  } catch { stage.dataset.basemap = 'unavailable'; }

  function frame(now, { autoRotate = true, shadows = true } = {}) {
    earth.controls.autoRotate = autoRotate && !tween;
    if (tween) {
      const t = Math.min(1, (now - tween.at) / 1200), eased = t * t * (3 - 2 * t);
      const rotation = new THREE.Quaternion().slerp(tween.rotation, eased);
      earth.camera.position.copy(tween.from).applyQuaternion(rotation);
      if (t === 1) tween = null;
    }
    earth.controls.update();
    shade.visible = shadows;
    if (shadows && now - shadowTime > 60000) { shadeMaterial.uniforms.sun.value.copy(subSolar(new Date())); shadowTime = now; }
    earth.renderer.render(earth.scene, earth.camera);
    const current = new Set(events.map(event => event.id));
    for (const [id, element] of pins) if (!current.has(id)) { element.remove(); pins.delete(id); }
    for (const event of events) {
      let element = pins.get(event.id);
      if (!element) {
        element = node('g', { class: 'event' });
        const ring = node('circle', { class: 'ring', fill: 'none', stroke: '#ff5e7a', 'stroke-width': 1.5 });
        const dot = node('circle', { class: 'dot', r: 4, fill: '#ffd166', stroke: '#fff', 'stroke-width': .8 });
        dot.style.pointerEvents = 'none';
        element.append(node('circle', { class: 'halo', r: 10 }), ring, dot);
        overlay.append(element); pins.set(event.id, element);
      }
      const point = earth.project(event.lon, event.lat);
      element.style.display = point?.visible ? '' : 'none';
      if (!point?.visible) continue;
      element.setAttribute('transform', `translate(${point.x},${point.y})`);
      element.classList.toggle('selected', selected === event.id);
      element.classList.toggle('hover', hovered.has(event.id));
      const phase = ((now - event.added) / 3000) % 1;
      element.querySelector('.ring').setAttribute('r', String(4 + phase * 22));
      element.querySelector('.ring').setAttribute('opacity', String((1 - phase) * .8));
    }
  }
  return {
    frame,
    project: (lon, lat) => earth.project(lon, lat),
    setEvents: value => { events = value; },
    setSelected: value => { selected = value; },
    setHovered: value => { hovered = new Set(value || []); },
    flyTo(lon, lat, instant = false) {
      const from = earth.camera.position.clone();
      const to = latLngToVector3(lat, lon, from.length());
      if (instant) { earth.camera.position.copy(to); tween = null; }
      else tween = { from, at: performance.now(), rotation: new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.normalize()) };
    },
    dispose() { observer.disconnect(); earth.dispose(); overlay.remove(); },
  };
}
