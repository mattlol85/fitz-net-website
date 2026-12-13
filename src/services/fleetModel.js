/** Pure helpers for the AI worker fleet on the Status page. */

/** A worker that hasn't checked in for this long is shown as late, even if listed online. */
export const HEARTBEAT_WINDOW_MS = 60_000;
export const LATE_AFTER_MS = 2 * HEARTBEAT_WINDOW_MS;

export function isLive(node) {
  return node.status === 'ONLINE' || node.status === 'BUSY';
}

/** VRAM in GB from either the roster's `vramGb` or a richer `vram.totalMb` / `usedMb`. */
export function vramOf(node) {
  const total = node.vramGb ?? (node.vram?.totalMb != null ? node.vram.totalMb / 1024 : null);
  const used = node.vram?.usedMb != null ? node.vram.usedMb / 1024 : null;
  return { total, used };
}

/** Fleet-wide numbers: workers and VRAM online, and which models can be served right now. */
export function summariseFleet(nodes) {
  const live = nodes.filter(isLive);
  const totalVram = nodes.reduce((sum, n) => sum + (vramOf(n).total ?? 0), 0);
  const liveVram = live.reduce((sum, n) => sum + (vramOf(n).total ?? 0), 0);
  const models = new Map();
  nodes.forEach((n) => {
    (n.models ?? []).forEach((m) => {
      const entry = models.get(m) ?? { name: m, liveOn: [], offlineOn: [] };
      (isLive(n) ? entry.liveOn : entry.offlineOn).push(n.name);
      models.set(m, entry);
    });
  });
  const modelList = [...models.values()].sort((a, b) => a.name.localeCompare(b.name));
  return {
    live: live.length,
    total: nodes.length,
    liveVram,
    totalVram,
    models: modelList,
    servable: modelList.filter((m) => m.liveOn.length).length,
  };
}
