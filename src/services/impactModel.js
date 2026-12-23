/**
 * Impact model for the Status page: turns per-node statuses into what a
 * visitor actually wants to know — is everything OK, and if not, what broke
 * and what does that take down with it?
 *
 * Pure functions over the architecture constants; no React, no fetching.
 */
import {
  ALL_NODES,
  ARCHITECTURE_EDGES,
  HOSTING_DEPENDENCIES,
  NODE_STATUS,
} from '../constants/architecture';

/** Coarse health buckets the UI colours by. */
export const HEALTH = {
  UP: 'up',
  DEGRADED: 'degraded',
  DOWN: 'down',
  UNKNOWN: 'unknown',
  UNMONITORED: 'unmonitored',
  EXTERNAL: 'external',
  CHECKING: 'checking',
};

export const HEALTH_LABEL = {
  [HEALTH.UP]: 'Healthy',
  [HEALTH.DEGRADED]: 'Degraded',
  [HEALTH.DOWN]: 'Down',
  [HEALTH.UNKNOWN]: 'Unknown',
  [HEALTH.UNMONITORED]: 'Not monitored',
  [HEALTH.EXTERNAL]: 'Third-party',
  [HEALTH.CHECKING]: 'Checking…',
};

/** Status sources we actually measure (everything else is a description, not a check). */
const MONITORED_KINDS = ['actuator', 'nested-health', 'inferred', 'fleet'];

export function isMonitored(node) {
  return MONITORED_KINDS.includes(node?.statusSource?.kind);
}

export function healthOf(status) {
  switch (status) {
    case NODE_STATUS.ONLINE:
    case NODE_STATUS.INFERRED_ONLINE:
      return HEALTH.UP;
    case NODE_STATUS.DEGRADED:
      return HEALTH.DEGRADED;
    case NODE_STATUS.OFFLINE:
      return HEALTH.DOWN;
    case NODE_STATUS.UNMONITORED:
      return HEALTH.UNMONITORED;
    case NODE_STATUS.EXTERNAL:
      return HEALTH.EXTERNAL;
    case NODE_STATUS.UNKNOWN:
    case NODE_STATUS.INFERRED_UNKNOWN:
    default:
      return HEALTH.UNKNOWN;
  }
}

const nodeById = Object.fromEntries(ALL_NODES.map((n) => [n.id, n]));

export function labelFor(id) {
  if (id === 'visitors') return 'Visitors';
  return nodeById[id]?.label ?? id;
}

/** Dependency edges, dependent → dependency, each with what the dependent loses. */
export const DEPENDENCIES = [
  ...ARCHITECTURE_EDGES.filter((e) => e.impact !== false && e.effect && e.from !== 'visitors').map((e) => ({
    from: e.from,
    to: e.to,
    effect: e.effect,
  })),
  ...HOSTING_DEPENDENCIES,
];

function dependentsOf(id) {
  return DEPENDENCIES.filter((d) => d.to === id);
}

/** What breaks if `id` goes down — direct and knock-on — whatever its current status. */
export function blastRadius(id) {
  const reached = [];
  const seen = new Set([id]);
  const queue = [id];
  while (queue.length) {
    const current = queue.shift();
    dependentsOf(current).forEach((dep) => {
      if (seen.has(dep.from)) return;
      seen.add(dep.from);
      reached.push({ id: dep.from, via: current, effect: dep.effect });
      queue.push(dep.from);
    });
  }
  return reached;
}

/** Why a component can't be seen: its status comes through another one that is down. */
function blindSpot(node, healthById) {
  const { statusSource } = node;
  const sourceId =
    statusSource.kind === 'nested-health'
      ? ALL_NODES.find((n) => n.statusSource.kind === 'actuator' && n.statusSource.configName === statusSource.configName)?.id
      : statusSource.kind === 'inferred'
        ? statusSource.from
        : null;
  if (sourceId && healthById[sourceId] === HEALTH.DOWN) {
    return `Can't be checked while ${labelFor(sourceId)} is down`;
  }
  return null;
}

/**
 * Work out roots (things that are themselves broken), everything impacted by
 * them, and per-node health. `statuses` maps node id → NODE_STATUS.
 */
export function computeImpact(statuses, { checking = false } = {}) {
  const healthById = {};
  ALL_NODES.forEach((node) => {
    healthById[node.id] = checking && isMonitored(node) ? HEALTH.CHECKING : healthOf(statuses[node.id]);
  });

  const roots = ALL_NODES.filter((n) => [HEALTH.DOWN, HEALTH.DEGRADED].includes(healthById[n.id])).map((n) => ({
    id: n.id,
    health: healthById[n.id],
    affects: blastRadius(n.id).filter((hit) => healthById[hit.id] !== HEALTH.DOWN),
  }));

  // impacted[id] = [{ root, via, effect }] — only for things not themselves down
  const impacted = {};
  roots.forEach((root) => {
    root.affects.forEach((hit) => {
      (impacted[hit.id] ??= []).push({ root: root.id, via: hit.via, effect: hit.effect });
    });
  });

  const blind = {};
  ALL_NODES.forEach((node) => {
    if (healthById[node.id] !== HEALTH.UNKNOWN) return;
    const reason = blindSpot(node, healthById);
    if (reason) blind[node.id] = reason;
  });

  return { healthById, roots, impacted, blind };
}

/** The answer at the top of the page. With nothing wrong there is no headline, only the counts. */
export function computeVerdict({ healthById, roots }, { checking = false } = {}) {
  const monitored = ALL_NODES.filter(isMonitored);
  const healthy = monitored.filter((n) => healthById[n.id] === HEALTH.UP).length;
  const counts = {
    monitored: monitored.length,
    healthy,
    unmonitored: ALL_NODES.filter((n) => healthById[n.id] === HEALTH.UNMONITORED).length,
    external: ALL_NODES.filter((n) => healthById[n.id] === HEALTH.EXTERNAL).length,
  };

  if (checking) {
    return { level: 'checking', headline: 'Checking systems…', counts };
  }
  const down = roots.filter((r) => r.health === HEALTH.DOWN);
  if (down.length === 1) {
    return { level: 'outage', headline: `${labelFor(down[0].id)} is down`, counts };
  }
  if (down.length > 1) {
    return { level: 'outage', headline: `${down.length} components are down`, counts };
  }
  if (roots.length) {
    return { level: 'degraded', headline: 'Some systems are degraded', counts };
  }
  return { level: 'operational', headline: null, counts };
}

/**
 * How a link looks: broken when its target is down, flowing when both ends are
 * known to be up, strained when the target is degraded or impacted, quiet when
 * we can't tell, dead when the caller itself is down.
 */
export function linkState(edge, healthById, impacted) {
  const from = edge.from === 'visitors' ? HEALTH.UP : healthById[edge.from];
  const to = healthById[edge.to];
  if (to === HEALTH.DOWN) return 'broken';
  if (from === HEALTH.DOWN) return 'dead';
  if (to === HEALTH.DEGRADED || impacted[edge.to]) return 'strained';
  if (from === HEALTH.UP && [HEALTH.UP, HEALTH.EXTERNAL].includes(to)) return 'flowing';
  return 'quiet';
}

/** Group what a root takes down, by the component it reaches, for display. */
export function describeAffects(root) {
  return root.affects.map((hit) => ({ id: hit.id, label: labelFor(hit.id), effect: hit.effect }));
}
