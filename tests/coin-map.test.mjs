import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as THREE from "../vendor/three.module.min.js";
import { buildCoinMap, coinMapCameraDistance } from "../js/coin-map.js";
import { buildCoinMapLayer, pickCoinMap } from "../js/coin-map-3d.js";
import { researchedNetworks } from "../js/coin-research.js";
import { deriveInvestigations } from "../js/wallet-investigation.js";

const load = (path) => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
const coins = load("config/coins-top500.json").assets;
const networks = researchedNetworks(coins, load("config/token-networks.json"), load("config/chain-research.json"));
const phrase = "abandon ".repeat(11) + "about"; // published BIP-39 vector, never user secrets
let rows;
const results = async () => rows ||= await deriveInvestigations(coins, networks, phrase, { yieldControl: async () => {} });
const pointCount = (layer) => layer.children.filter((object) => object.name.startsWith("asset-nodes:")).reduce((sum, object) => sum + object.geometry.attributes.position.count, 0);

test("all registry rows have finite distinct render slots before any wallet derivation", () => {
  const model = buildCoinMap(coins, networks);
  assert.equal(model.total, 500);
  assert.equal(model.supported, 347);
  assert.deepEqual(model.counts, { pending: 347, derived: 0, unsupported: 153, error: 0 });
  assert.equal(new Set(model.nodes.map((node) => node.id)).size, coins.length);
  assert.equal(new Set(model.nodes.map((node) => node.position.join(","))).size, coins.length);
  assert.ok(model.nodes.every((node) => node.position.every(Number.isFinite) && node.address === null));
  assert.equal(pointCount(buildCoinMapLayer(model)), coins.length, "not a fixed COINS sample or a hidden readout canvas");
  assert.throws(() => buildCoinMap([coins[0], coins[0]], networks), /unique/);
});

test("the real default-leaf sweep drives all render states without inventing support or independent addresses", async () => {
  const derived = await results();
  const model = buildCoinMap(coins, networks, { rows: derived, selectedId: "eth-ethereum" });
  assert.deepEqual(model.counts, { pending: 0, derived: 347, unsupported: 153, error: 0 });
  assert.equal(pointCount(buildCoinMapLayer(model)), coins.length);
  assert.equal(model.selected.address, "0x9858EfFD232B4033E47d90003D41EC34EcaEda94");
  assert.equal(model.selected.path, "m/44'/60'/0'/0/0");
  const token = model.nodes.find((node) => node.id === "usdt-tether");
  assert.equal(token.address, model.selected.address, "shared host receive address is explicit");
  assert.notDeepEqual(token.position, model.selected.position, "tokens must not collapse to an invisible shared point");
  assert.ok(model.nodes.every((node) => node.holdings === "unqueried"));
  assert.doesNotMatch(JSON.stringify(model), /abandon abandon|privateKey|seedHex|passphrase|rootPrivate|\bxprv\b/);
});

test("filtering retains stable slots, includes unsupported assets and never changes the registry", async () => {
  const model = buildCoinMap(coins, networks);
  const unsupported = model.nodes.find((node) => !node.supported);
  const filtered = buildCoinMap(coins, networks, { rows: await results(), visibleIds: [unsupported.id], selectedId: "eth-ethereum" });
  assert.equal(filtered.total, 500); assert.equal(filtered.visible, 1);
  assert.deepEqual(filtered.selected.position, unsupported.position);
  assert.equal(filtered.selected.status, "unsupported");
  assert.equal(filtered.selected.address, null);
  assert.equal(pointCount(buildCoinMapLayer(filtered)), 1);
  const empty = buildCoinMap(coins, networks, { visibleIds: [] });
  assert.equal(pointCount(buildCoinMapLayer(empty)), 0); assert.equal(empty.selected, null);
  assert.deepEqual(buildCoinMap([...coins].reverse(), networks).nodes, model.nodes, "source order cannot scramble the map");
});

test("unknown networks, incomplete results and unsupported promotions fail closed; a single alternate-network leaf is explicit", () => {
  const unsupported = coins.find((coin) => !coin.derive);
  const model = buildCoinMap(coins, networks, { rows: [
    { id: unsupported.id, status: "derived", address: "not proof", path: "m/0" },
    { id: "btc-bitcoin", status: "derived", address: "not proof", path: "m/0", networkId: "unknown" },
    { id: "eth-ethereum", status: "derived" },
  ] });
  assert.equal(model.nodes.find((node) => node.id === unsupported.id).status, "unsupported");
  assert.equal(model.nodes.find((node) => node.id === "btc-bitcoin").status, "error");
  assert.equal(model.nodes.find((node) => node.id === "eth-ethereum").address, null);
  const single = buildCoinMap(coins, networks, { single: { id: "usdt-tether", status: "derived", networkId: "bsc", path: "m/44'/60'/0'/0/0", address: "public-fixture" }, selectedId: "usdt-tether" });
  assert.equal(single.selected.networkId, "bsc"); assert.equal(single.selected.host, "BSC");
  assert.equal(single.counts.derived, 1);
});

test("geometry contains every public row exactly once, and screen-space picking reaches the actual selected slot", () => {
  const model = buildCoinMap(coins, networks, { selectedId: "eth-ethereum" });
  for (const [width, height] of [[968, 684], [390, 374], [320, 278]]) {
    const camera = new THREE.PerspectiveCamera(55, width / height, 0.05, 80);
    camera.position.set(0, 0, coinMapCameraDistance(model, camera.aspect));
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const rect = { left: 0, top: 72, width, height };
    for (const node of model.nodes) {
      const point = new THREE.Vector3(...node.position).project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, `${node.id} fits ${width}px`);
    }
    const target = new THREE.Vector3(...model.selected.position).project(camera);
    assert.equal(pickCoinMap(model, camera, rect, (target.x + 1) * width / 2, rect.top + (1 - target.y) * height / 2)?.id, model.selected.id);
    assert.equal(pickCoinMap(model, camera, rect, -50, -50), null);
  }
  const layer = buildCoinMapLayer(model), assetIds = [];
  layer.traverse((object) => { if (object.name.startsWith("asset-nodes:")) assetIds.push(...object.userData.assetIds); });
  assert.deepEqual(assetIds.sort(), coins.map((coin) => coin.id).sort());
});

test("clearing results returns every derived leaf to not-derived without retaining public output", async () => {
  assert.equal(buildCoinMap(coins, networks, { rows: await results() }).counts.derived, 347);
  const cleared = buildCoinMap(coins, networks, { rows: [] });
  assert.equal(cleared.counts.derived, 0);
  assert.equal(cleared.counts.pending, 347);
  assert.ok(cleared.nodes.every((node) => node.address === null && node.pubkeyHex === null));
});
