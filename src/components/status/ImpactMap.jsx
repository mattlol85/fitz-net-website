import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_NODES,
  ARCHITECTURE_EDGES,
  ARCHITECTURE_NODES,
  LINK_KINDS,
  MAP_COLUMNS,
  PROXMOX_NODE,
  RASPBERRY_PI_NODE,
  STATUS_LABEL,
  VISITORS,
  VM_NODES,
} from '../../constants/architecture';
import { HEALTH, HEALTH_LABEL, labelFor, linkState } from '../../services/impactModel';
import NodeGlyph from './NodeGlyph';
import NodeDetail from './NodeDetail';
import '../../css/ImpactMap.css';

const MAP_NODES = [VISITORS, ...ARCHITECTURE_NODES];
const nodeById = Object.fromEntries([...ALL_NODES, VISITORS].map((n) => [n.id, n]));

/** Ids linked to `id` on the map or in the hosting lanes, for focus highlighting. */
function neighboursOf(id) {
  const set = new Set([id]);
  ARCHITECTURE_EDGES.forEach((e) => {
    if (e.from === id) set.add(e.to);
    if (e.to === id) set.add(e.from);
  });
  VM_NODES.forEach((vm) => {
    if (vm.id === id) vm.dockerStack.forEach((s) => set.add(s));
    if (vm.dockerStack.includes(id)) set.add(vm.id);
  });
  if (id === 'fitz-bot') set.add('raspberry-pi');
  if (id === 'raspberry-pi') set.add('fitz-bot');
  if (id === 'proxmox') VM_NODES.forEach((vm) => set.add(vm.id));
  return set;
}

/** Health → the shared status tone (ui-badge / ui-dot modifier). Unknown and unmonitored stay neutral. */
const TONE = { up: 'success', degraded: 'warning', down: 'danger', external: 'info' };
const badgeClass = (health) => ['ui-badge', TONE[health] && `ui-badge--${TONE[health]}`].filter(Boolean).join(' ');
const dotClass = (health) =>
  ['ui-dot', TONE[health] && `ui-dot--${TONE[health]}`, health === HEALTH.UP && 'ui-dot--live', 'impact-card__dot']
    .filter(Boolean)
    .join(' ');

const LINK_STATE_LABEL = {
  broken: 'broken',
  dead: 'idle — caller is down',
  strained: 'at risk',
  flowing: 'live',
  quiet: 'status unknown',
};

function cardMeta(node, { api, fleet, blindReason }) {
  if (blindReason) return blindReason;
  if (node.statusSource?.kind === 'actuator' && api) {
    if (!api.online) return api.error ? `Unreachable — ${api.error}` : 'Unreachable';
    const parts = [];
    if (api.info?.build?.version) parts.push(`v${api.info.build.version}`);
    if (api.latencyMs != null) parts.push(`${Math.round(api.latencyMs)} ms`);
    return parts.join(' · ') || null;
  }
  if (node.statusSource?.kind === 'fleet' && fleet?.loaded) {
    if (fleet.error) return "Roster unavailable";
    const live = fleet.nodes.filter((n) => n.status === 'ONLINE' || n.status === 'BUSY').length;
    return fleet.nodes.length ? `${live} of ${fleet.nodes.length} workers online` : 'No workers registered';
  }
  if (node.statusSource?.kind === 'inferred') return `Inferred from ${labelFor(node.statusSource.from)}`;
  if (node.statusSource?.kind === 'nested-health') return 'Via fitz-net-api health';
  return null;
}

/** The last few checks as a strip of ticks: colour = result, height = response time. */
function CheckStrip({ history }) {
  if (!history?.length) return null;
  const slowest = Math.max(50, ...history.map((h) => h.latencyMs ?? 0));
  return (
    <span className="impact-card__strip" aria-label={`${history.filter((h) => h.healthy).length} of ${history.length} recent checks healthy`}>
      {history.map((h) => (
        <i
          key={h.at}
          className={h.healthy ? 'ok' : h.online ? 'warn' : 'bad'}
          style={{ height: `${h.healthy || h.online ? 30 + 70 * Math.min(1, (h.latencyMs ?? 0) / slowest) : 100}%` }}
        />
      ))}
    </span>
  );
}

function MapCard({ node, status, health, impactedBy, meta, history, selected, dim, onSelect, onHover, cardRef }) {
  const isVisitors = node.id === VISITORS.id;
  const calls = ARCHITECTURE_EDGES.filter((e) => e.from === node.id && e.impact !== false).map((e) => labelFor(e.to));
  const classes = [
    'impact-card',
    `is-${health}`,
    impactedBy?.length ? 'is-impacted' : '',
    selected ? 'is-selected' : '',
    dim ? 'is-dim' : '',
    isVisitors ? 'impact-card--ghost' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      ref={cardRef}
      className={classes}
      style={{ gridColumn: node.slot.col, gridRow: node.slot.row, order: node.slot.row * 10 + node.slot.col }}
      aria-pressed={selected}
      data-node-id={node.id}
      onClick={() => onSelect(node.id)}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
    >
      <span className="impact-card__title">
        <NodeGlyph type={isVisitors ? 'visitors' : node.type} />
        <span className="impact-card__label">{node.label}</span>
      </span>
      {!isVisitors && (
        <span className="impact-card__status">
          <span className={badgeClass(health)}>
            <i className={dotClass(health)} />
            {health === HEALTH.CHECKING ? 'Checking…' : (STATUS_LABEL[status] ?? HEALTH_LABEL[health])}
          </span>
          {impactedBy?.length > 0 && <span className="ui-badge ui-badge--warning">Impacted</span>}
        </span>
      )}
      {meta && <span className="impact-card__meta">{meta}</span>}
      {isVisitors && <span className="impact-card__meta">{node.detail.role}</span>}
      <CheckStrip history={history} />
      {calls.length > 0 && <span className="impact-card__calls">Calls → {calls.join(', ')}</span>}
    </button>
  );
}

function HostChip({ node, health, selected, dim, onSelect, onHover, children }) {
  return (
    <button
      type="button"
      className={`impact-host__chip is-${health}${selected ? ' is-selected' : ''}${dim ? ' is-dim' : ''}`}
      aria-pressed={selected}
      data-node-id={node.id}
      onClick={() => onSelect(node.id)}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
    >
      <i className={dotClass(health)} />
      {children ?? node.label}
    </button>
  );
}

function HostingLanes({ healthById, selectedId, isDim, onSelect, onHover }) {
  const chip = (node, extra) => (
    <HostChip
      key={node.id}
      node={node}
      health={healthById[node.id]}
      selected={selectedId === node.id}
      dim={isDim(node.id)}
      onSelect={onSelect}
      onHover={onHover}
    >
      {extra}
    </HostChip>
  );

  return (
    <div className="impact-hosting">
      <h3 className="impact-hosting__title">Runs on</h3>
      <div className="impact-host">
        <div className="impact-host__machine">
          <NodeGlyph type={PROXMOX_NODE.type} />
          {chip(PROXMOX_NODE)}
        </div>
        <div className="impact-host__vms">
          {VM_NODES.map((vm) => (
            <div key={vm.id} className={`impact-host__vm${isDim(vm.id) ? ' is-dim' : ''}`}>
              {chip(vm)}
              <div className="impact-host__stack">
                {vm.dockerStack.length ? (
                  vm.dockerStack.map((serviceId) => chip(nodeById[serviceId]))
                ) : (
                  <span className="impact-host__empty">nothing deployed</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="impact-host">
        <div className="impact-host__machine">
          <NodeGlyph type={RASPBERRY_PI_NODE.type} />
          {chip(RASPBERRY_PI_NODE)}
        </div>
        <div className="impact-host__vms">
          <div className="impact-host__stack">{chip(nodeById['fitz-bot'])}</div>
        </div>
      </div>
    </div>
  );
}

function Legend() {
  return (
    <div className="impact-legend">
      <div className="impact-legend__group">
        <span className="impact-legend__title">Health</span>
        {[HEALTH.UP, HEALTH.DEGRADED, HEALTH.DOWN].map((h) => (
          <span key={h} className={`impact-legend__chip is-${h}`}>
            <i />
            {HEALTH_LABEL[h]}
          </span>
        ))}
        <span className="impact-legend__chip is-impacted">
          <i />
          Impacted by an outage
        </span>
        {[HEALTH.UNKNOWN, HEALTH.UNMONITORED, HEALTH.EXTERNAL].map((h) => (
          <span key={h} className={`impact-legend__chip is-${h}`}>
            <i />
            {HEALTH_LABEL[h]}
          </span>
        ))}
      </div>
      <div className="impact-legend__group">
        <span className="impact-legend__title">Link</span>
        {Object.entries(LINK_KINDS)
          .filter(([, kind]) => !kind.hosting)
          .map(([key, kind]) => (
            <span key={key} className="impact-legend__chip impact-legend__chip--link">
              <i style={{ background: kind.color }} />
              {kind.label}
            </span>
          ))}
        <span className="impact-legend__note">Moving dashes = traffic is flowing · red = broken link</span>
      </div>
    </div>
  );
}

/**
 * The request path, left to right, with everything an outage takes down lit
 * up. Hosting sits underneath as lanes. Click anything for the full story.
 */
export default function ImpactMap({ statuses, impact, apiStatuses, history, fleet, selectedId, onSelect, onJumpToFleet }) {
  const { healthById, impacted, blind } = impact;
  const [hoveredId, setHoveredId] = useState(null);
  const [paths, setPaths] = useState([]);
  const frameRef = useRef(null);
  const cardRefs = useRef({});
  const [layoutTick, setLayoutTick] = useState(0);

  const healthOf = useCallback((id) => (id === VISITORS.id ? HEALTH.UP : healthById[id]), [healthById]);
  const focusId = hoveredId ?? selectedId;
  const focusSet = useMemo(() => (focusId ? neighboursOf(focusId) : null), [focusId]);
  const isDim = useCallback((id) => !!focusSet && !focusSet.has(id), [focusSet]);

  const apiFor = (node) =>
    node.statusSource?.kind === 'actuator'
      ? apiStatuses?.find((a) => a.name === node.statusSource.configName) ?? null
      : null;

  // Measure the cards and draw the links between them
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const origin = frame.getBoundingClientRect();
    const next = ARCHITECTURE_EDGES.map((edge) => {
      const a = cardRefs.current[edge.from]?.getBoundingClientRect();
      const b = cardRefs.current[edge.to]?.getBoundingClientRect();
      if (!a || !b) return null;
      const backwards = b.left < a.left;
      // A link running against the flow (GamerBell serving OTA to the bell) runs a little lower
      const lift = backwards ? 10 : 0;
      const x1 = (backwards ? a.left : a.right) - origin.left;
      const y1 = a.top + a.height / 2 - origin.top + lift;
      const x2 = (backwards ? b.right : b.left) - origin.left;
      const y2 = b.top + b.height / 2 - origin.top + lift;
      const dx = Math.max(28, Math.abs(x2 - x1) / 2) * (backwards ? -1 : 1);
      return {
        key: `${edge.from}-${edge.to}-${edge.kind}`,
        edge,
        d: `M${x1.toFixed(1)},${y1.toFixed(1)} C${(x1 + dx).toFixed(1)},${y1.toFixed(1)} ${(x2 - dx).toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
      };
    }).filter(Boolean);
    setPaths((prev) =>
      prev.length === next.length && prev.every((p, i) => p.d === next[i].d) ? prev : next
    );
  });

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setLayoutTick((t) => t + 1));
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!selectedId) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onSelect(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selectedId, onSelect]);

  const selectNode = (id) => onSelect(id === selectedId ? null : id);
  const selected = selectedId ? nodeById[selectedId] : null;

  return (
    <section className="impact-map ui-card" aria-labelledby="impact-map-title" data-layout={layoutTick}>
      <div className="impact-map__head">
        <h2 id="impact-map-title">How it fits together</h2>
        <p>Requests flow left to right. When something breaks, everything that depends on it lights up.</p>
      </div>

      <div className="impact-map__body">
        <div className="impact-map__frame" ref={frameRef}>
          <div className="impact-map__columns" aria-hidden="true">
            {MAP_COLUMNS.map((title) => (
              <span key={title}>{title}</span>
            ))}
          </div>

          <svg className="impact-map__links" aria-hidden="true" focusable="false">
            {paths.map(({ key, edge, d }) => {
              const state = linkState(edge, healthById, impacted);
              const touching = focusId && (edge.from === focusId || edge.to === focusId);
              return (
                <path
                  key={key}
                  d={d}
                  className={`impact-link is-${state}${focusId ? (touching ? ' is-focus' : ' is-dim') : ''}`}
                  style={{ '--link-color': LINK_KINDS[edge.kind].color }}
                  data-link={key}
                  data-state={state}
                >
                  <title>{`${labelFor(edge.from)} → ${labelFor(edge.to)}: ${edge.note} (${LINK_STATE_LABEL[state]})`}</title>
                </path>
              );
            })}
          </svg>

          <div className="impact-map__grid">
            {MAP_NODES.map((node) => (
              <MapCard
                key={node.id}
                node={node}
                status={statuses[node.id]}
                health={healthOf(node.id)}
                impactedBy={impacted[node.id]}
                meta={cardMeta(node, { api: apiFor(node), fleet, blindReason: blind[node.id] })}
                history={node.statusSource?.kind === 'actuator' ? history?.[node.statusSource.configName] : null}
                selected={selectedId === node.id}
                dim={isDim(node.id)}
                onSelect={selectNode}
                onHover={setHoveredId}
                cardRef={(el) => {
                  cardRefs.current[node.id] = el;
                }}
              />
            ))}
          </div>
        </div>

        {selected && (
          <NodeDetail
            node={selected}
            status={statuses[selected.id]}
            health={healthOf(selected.id)}
            impactedBy={impacted[selected.id]}
            blindReason={blind[selected.id]}
            api={apiFor(selected)}
            history={selected.statusSource?.kind === 'actuator' ? history?.[selected.statusSource.configName] : null}
            // Open on the side away from the selected card so it never covers it
            side={selected.slot && selected.slot.col >= 3 ? 'left' : 'right'}
            onClose={() => onSelect(null)}
            onSelect={onSelect}
            onJumpToFleet={onJumpToFleet}
          />
        )}
      </div>

      <HostingLanes healthById={healthById} selectedId={selectedId} isDim={isDim} onSelect={selectNode} onHover={setHoveredId} />
      <Legend />
    </section>
  );
}
