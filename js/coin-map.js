/**
 * Public-only presentation model for the entire historical asset registry.
 * Positions are host-grouped display slots, NOT cryptographic coordinates,
 * independent keys, network topology, holdings or a wallet-recovery scan.
 * No DOM, storage, randomness, derivation or network access in this module.
 */
import { networksForCoin } from "./coin-networks.js";

export const COIN_MAP_STATES = Object.freeze({
  pending: { label: "not derived", color: 0x5ce1ff, size: 7 },
  derived: { label: "derived · unqueried", color: 0x3dffb0, size: 8 },
  unsupported: { label: "unsupported", color: 0xffb020, size: 6 },
  error: { label: "derivation error", color: 0xff5d6c, size: 8 },
});

/** Stable slots do not move when filters, results or the selected asset change. */
export function buildCoinMap(coins, networks, { rows = [], single = null, visibleIds = null, selectedId = null } = {}) {
  const ids = new Set();
  for (const coin of coins) {
    if (!coin?.id || ids.has(coin.id)) throw new Error("Asset map requires unique, nonempty asset IDs");
    ids.add(coin.id);
  }
  const results = new Map(rows.map((row) => [row.id, row]));
  if (single) results.set(single.id, single);
  const visible = visibleIds === null ? ids : new Set(visibleIds);
  const defaults = new Map(coins.map((coin) => {
    const choices = networksForCoin(networks, coin);
    return [coin.id, choices.find((network) => !network.environment || network.environment === "mainnet") || choices[0]];
  }));
  const host = (coin) => defaults.get(coin.id)?.hostChain || coin.chain || "unmapped";
  const ordered = [...coins].sort((a, b) => {
    const ah = host(a), bh = host(b);
    if (ah !== bh) return ah === "unmapped" ? 1 : bh === "unmapped" ? -1 : ah < bh ? -1 : 1;
    return (a.rank - b.rank) || (a.id < b.id ? -1 : 1);
  });
  const hosts = [...new Set(ordered.map(host))];
  const columns = Math.max(1, Math.ceil(Math.sqrt(ordered.length * 1.25)));
  const rowCount = Math.ceil(ordered.length / columns);
  const nodes = ordered.map((coin, index) => {
    const result = results.get(coin.id);
    const network = result?.networkId
      ? networksForCoin(networks, coin).find((item) => item.id === result.networkId)
      : defaults.get(coin.id);
    const derived = coin.derive && result?.status === "derived" && network &&
      typeof result.address === "string" && result.address.length > 0 && typeof result.path === "string" && result.path.length > 0;
    const status = !coin.derive ? "unsupported" : derived ? "derived" : result ? "error" : "pending";
    const hostIndex = hosts.indexOf(host(coin));
    // Small depth bands make this an orbitable 3-D register without stacking
    // tokens that share the same host address on top of one another.
    const position = [
      (index % columns - (columns - 1) / 2) * 0.25,
      ((rowCount - 1) / 2 - Math.floor(index / columns)) * 0.25,
      hosts.length > 1 ? (hostIndex / (hosts.length - 1) - 0.5) * 0.6 : 0,
    ];
    return {
      id: coin.id, symbol: coin.symbol, name: coin.name, rank: coin.rank,
      host: network?.hostChain || host(coin), networkId: network?.id || null,
      networkName: network?.name || "Unmapped network", supported: Boolean(coin.derive), status,
      path: derived ? result.path : coin.path || null,
      address: derived ? result.address : null,
      pubkeyHex: derived && typeof result.pubkeyHex === "string" ? result.pubkeyHex : null,
      reason: status === "unsupported" ? coin.reason || "Derivation unsupported" : status === "error" ? "Default-leaf derivation failed or returned an unknown network" : null,
      holdings: derived ? result.holdings?.status || "unqueried" : "unqueried",
      position, visible: visible.has(coin.id),
    };
  });
  const visibleNodes = nodes.filter((node) => node.visible);
  const counts = Object.fromEntries(Object.keys(COIN_MAP_STATES).map((status) => [status, visibleNodes.filter((node) => node.status === status).length]));
  const selected = visibleNodes.find((node) => node.id === selectedId) || visibleNodes[0] || null;
  return {
    nodes, visibleNodes, selected, counts, total: coins.length, visible: visibleNodes.length,
    hosts: hosts.length, supported: coins.filter((coin) => coin.derive).length,
    width: Math.max(0, columns - 1) * 0.25, height: Math.max(0, rowCount - 1) * 0.25,
  };
}

/** Fit all display slots into the *unobscured canvas*, including narrow phones. */
export function coinMapCameraDistance(model, aspect, fov = 55) {
  const tangent = Math.tan(fov * Math.PI / 360);
  return Math.max(4, Math.max((model.width / 2 + 0.4) / (Math.max(0.1, aspect) * tangent), (model.height / 2 + 0.4) / tangent) + 1);
}
