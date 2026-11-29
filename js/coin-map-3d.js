/** Three.js raster layer; receives ONLY the public coin-map.js model. */
import * as THREE from "../vendor/three.module.min.js";
import { COIN_MAP_STATES } from "./coin-map.js";

export function buildCoinMapLayer(model) {
  const group = new THREE.Group();
  group.name = "asset-derivations";
  for (const [status, style] of Object.entries(COIN_MAP_STATES)) {
    const nodes = model.visibleNodes.filter((node) => node.status === status);
    if (!nodes.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(nodes.flatMap((node) => node.position), 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: style.color, size: style.size, sizeAttenuation: false, depthWrite: false,
    }));
    points.name = `asset-nodes:${status}`;
    points.userData = { assetIds: nodes.map((node) => node.id) };
    group.add(points);
  }
  if (model.selected) {
    const geometry = new THREE.SphereGeometry(0.085, 12, 8);
    const highlight = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, depthTest: false }));
    highlight.name = "asset-selection";
    highlight.position.set(...model.selected.position);
    group.add(highlight);
  }
  return group;
}

/** Screen-space nearest-point picking, in CSS pixels; works with touch + zoom. */
export function pickCoinMap(model, camera, rect, x, y, radius = 14) {
  if (!rect.width || !rect.height) return null;
  let best = null, nearest = radius * radius;
  const projected = new THREE.Vector3();
  for (const node of model.visibleNodes) {
    projected.set(...node.position).project(camera);
    if (projected.z < -1 || projected.z > 1) continue;
    const dx = rect.left + (projected.x + 1) * rect.width / 2 - x;
    const dy = rect.top + (1 - projected.y) * rect.height / 2 - y;
    const distance = dx * dx + dy * dy;
    if (distance < nearest) { nearest = distance; best = node; }
  }
  return best;
}
