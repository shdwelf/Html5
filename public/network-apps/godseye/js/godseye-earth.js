// Shared local Earth renderer for GodEye and News Globe. No provider requests,
// telemetry, external imagery, account keys or automatic network consent here.
// Extracted from this repository's Three.js GodEye conversion (MIT attribution
// in GODSEYE-LICENSE.txt). Natural Earth retains its separate public-domain notice.
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
export { THREE };
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
export function latLngToVector3(lat, lon, r, out = new THREE.Vector3()) {
  const phi = rad(90 - lat);
  const theta = rad(lon + 180);
  out.set(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

export function vector3ToLatLng(v) {
  const r = v.length();
  const lat = 90 - deg(Math.acos(clamp(v.y / r, -1, 1)));
  let lon = deg(Math.atan2(v.z, -v.x)) - 180;
  if (lon < -180) lon += 360;
  if (lon > 180) lon -= 360;
  return { lat, lon, r };
}


export function createGodseyeEarth({ canvas, width = 800, height = 600,
    home = {lat:34.10,lon:-118.00}, radius = 100 } = {}) {
  if (!canvas || ![width,height,radius,home.lat,home.lon].every(Number.isFinite)
      || width <= 0 || height <= 0 || radius <= 0 || Math.abs(home.lat)>90 || Math.abs(home.lon)>180) throw new Error('Invalid Earth viewport.');
  const R = radius;
  let countries = null;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010403);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.05, 14000);
  camera.position.copy(latLngToVector3(home.lat, home.lon, R * 3.1));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.55;
  controls.enablePan = false;
  controls.minDistance = R * 1.004;
  controls.maxDistance = R * 9;

  /* stars */
  {
    const n = 2600;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(2400 + Math.random() * 900);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({
      color: 0x9fd8c0, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75, depthWrite: false,
    })));
  }

  /* atmosphere glow */
  {
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.16, 48, 48),
      new THREE.ShaderMaterial({
        uniforms: { c: { value: 0.42 }, p: { value: 4.2 }, glowColor: { value: new THREE.Color(0x2f8f6a) } },
        vertexShader: `
          varying float intensity;
          uniform float c; uniform float p;
          void main() {
            vec3 vNormal = normalize(normalMatrix * normal);
            intensity = pow(c - dot(vNormal, vec3(0.0, 0.0, 1.0)), p);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 glowColor; varying float intensity;
          void main() { gl_FragColor = vec4(glowColor * intensity, intensity); }`,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    scene.add(glow);
  }

  /* globe */
  const globeCanvas = document.createElement("canvas");
  globeCanvas.width = 2048;
  globeCanvas.height = 1024;
  const globeTexture = new THREE.CanvasTexture(globeCanvas);
  globeTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  globeTexture.colorSpace = THREE.SRGBColorSpace;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(R, 96, 96),
    new THREE.MeshBasicMaterial({ map: globeTexture })
  );
  scene.add(globe);

  /* ------------------------------------------------------------------ */
  /* vector basemap (Natural Earth → canvas)                             */
  /* ------------------------------------------------------------------ */
  function drawBaseTexture() {
    const ctx = globeCanvas.getContext("2d");
    const w = globeCanvas.width, h = globeCanvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#041018");
    grad.addColorStop(0.5, "#03141d");
    grad.addColorStop(1, "#041018");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const px = (lon) => ((lon + 180) / 360) * w;
    const py = (lat) => ((90 - lat) / 180) * h;

    if (countries) {
      ctx.fillStyle = "#0a1c12";
      ctx.strokeStyle = "rgba(88, 200, 140, 0.42)";
      ctx.lineWidth = 1;
      const drawRing = (ring) => {
        ctx.beginPath();
        ring.forEach(([lon, lat], i) => {
          const x = px(lon), y = py(lat);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      };
      for (const f of countries.features) {
        const g = f.geometry;
        if (!g) continue;
        if (g.type === "Polygon") g.coordinates.forEach(drawRing);
        else if (g.type === "MultiPolygon") g.coordinates.forEach((poly) => poly.forEach(drawRing));
      }
    }

    /* graticule */
    ctx.strokeStyle = "rgba(92, 214, 255, 0.07)";
    ctx.lineWidth = 1;
    for (let lon = -180; lon <= 180; lon += 15) {
      ctx.beginPath(); ctx.moveTo(px(lon), 0); ctx.lineTo(px(lon), h); ctx.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      ctx.beginPath(); ctx.moveTo(0, py(lat)); ctx.lineTo(w, py(lat)); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(92, 214, 255, 0.16)";
    ctx.beginPath(); ctx.moveTo(0, py(0)); ctx.lineTo(w, py(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px(0), 0); ctx.lineTo(px(0), h); ctx.stroke();
    globeTexture.needsUpdate = true;
  }


  drawBaseTexture();
  function setCountries(value) {
    if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features) || value.features.length>2000) throw new Error('Invalid local country geometry.');
    countries=value; drawBaseTexture();
  }
  function resize(w,h) {
    if (![w,h].every(Number.isFinite) || w<=0 || h<=0) return;
    width=w; height=h; camera.aspect=w/h; camera.updateProjectionMatrix(); renderer.setSize(w,h,false);
  }
  function project(lon,lat) {
    if (![lon,lat].every(Number.isFinite) || Math.abs(lat)>90 || Math.abs(lon)>180) return null;
    camera.updateMatrixWorld();
    const world=latLngToVector3(lat,lon,R*1.006), facing=world.clone().normalize().dot(camera.position)>R;
    const ndc=world.project(camera);
    return {x:(ndc.x+1)*width/2,y:(1-ndc.y)*height/2,visible:facing && ndc.z>=-1 && ndc.z<=1};
  }
  function dispose() {
    controls.dispose();
    scene.traverse(object=>{object.geometry?.dispose(); for(const material of [object.material].flat().filter(Boolean)) material.dispose();});
    globeTexture.dispose(); renderer.dispose();
  }
  return {renderer,scene,camera,controls,globe,globeCanvas,globeTexture,drawBaseTexture,setCountries,resize,project,dispose};
}
