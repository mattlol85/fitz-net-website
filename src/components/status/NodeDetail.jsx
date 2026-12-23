import React, { useEffect, useRef } from 'react';
import {
  ALL_EDGES,
  LINK_KINDS,
  RASPBERRY_PI_NODE,
  STATUS_LABEL,
  VM_NODES,
  VISITORS,
} from '../../constants/architecture';
import { HEALTH_LABEL, blastRadius, labelFor } from '../../services/impactModel';
import NodeGlyph from './NodeGlyph';

function whereItRuns(node) {
  const vm = VM_NODES.find((v) => v.dockerStack.includes(node.id));
  if (vm) return `Docker container on ${vm.label} (Proxmox VE)`;
  if (node.id === 'fitz-bot') return RASPBERRY_PI_NODE.label;
  return null;
}

function SourceNote({ node }) {
  switch (node.statusSource.kind) {
    case 'inferred':
      return (
        <p className="node-detail__note">
          No health endpoint of its own — status is inferred from {labelFor(node.statusSource.from)}'s reachability.
        </p>
      );
    case 'nested-health':
      return <p className="node-detail__note">Health is read through fitz-net-api's actuator, not probed directly.</p>;
    case 'fleet':
      return (
        <p className="node-detail__note">Healthy while at least one AI worker is online. Each worker is listed in the fleet below.</p>
      );
    case 'external':
      return <p className="node-detail__note">Third-party service — Fitz-Net doesn't monitor it.</p>;
    case 'unmonitored':
      return <p className="node-detail__note">No live health monitoring wired up yet.</p>;
    default:
      return null;
  }
}

/** Everything known about one component, including what it would take down. */
export default function NodeDetail({
  node,
  status,
  health,
  impactedBy,
  blindReason,
  api,
  history,
  side = 'right',
  onClose,
  onSelect,
  onJumpToFleet,
}) {
  const isVisitors = node.id === VISITORS.id;
  const radius = isVisitors ? [] : blastRadius(node.id);
  const links = ALL_EDGES.filter(
    (e) => (e.from === node.id || e.to === node.id) && e.note && !LINK_KINDS[e.kind]?.hosting
  );
  const runsOn = whereItRuns(node);
  const recent = history ?? [];
  const recentHealthy = recent.filter((h) => h.healthy).length;
  const sheetRef = useRef(null);

  // Where the detail lands below the map on a narrow screen, bring it into view
  useEffect(() => {
    if (window.matchMedia?.('(max-width: 767.98px)')?.matches) {
      sheetRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
  }, [node.id]);

  return (
    <aside ref={sheetRef} className={`node-detail node-detail--${side} is-${health}`} aria-labelledby="node-detail-title">
      <div className="node-detail__head">
        <NodeGlyph type={isVisitors ? 'visitors' : node.type} className="node-detail__glyph" />
        <div>
          <h3 id="node-detail-title">{node.label}</h3>
          {!isVisitors && (
            <span className="node-detail__status">
              <i /> {STATUS_LABEL[status] ?? HEALTH_LABEL[health]}
            </span>
          )}
        </div>
        <button type="button" className="node-detail__close ui-icon-btn" onClick={onClose} aria-label="Close details">
          ✕
        </button>
      </div>

      {node.detail?.role && <p className="node-detail__role">{node.detail.role}</p>}
      {blindReason && <p className="node-detail__warn">{blindReason}</p>}

      {impactedBy?.length > 0 && (
        <section>
          <h4>Affected right now</h4>
          <ul className="node-detail__list">
            {impactedBy.map((hit) => (
              <li key={`${hit.root}-${hit.via}`}>
                <button type="button" onClick={() => onSelect(hit.root)}>
                  {labelFor(hit.root)}
                </button>{' '}
                is down — loses {hit.effect}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isVisitors && (
        <section>
          <h4>If it fails</h4>
          {radius.length ? (
            <ul className="node-detail__list">
              {radius.map((hit) => (
                <li key={hit.id}>
                  <button type="button" onClick={() => onSelect(hit.id)}>
                    {labelFor(hit.id)}
                  </button>{' '}
                  loses {hit.effect}
                </li>
              ))}
            </ul>
          ) : (
            <p className="node-detail__muted">Nothing else depends on it.</p>
          )}
        </section>
      )}

      {api && (
        <section>
          <h4>Checks</h4>
          {(api.latencyMs != null || recent.length > 0) && (
            <div className="node-detail__stats">
              {api.latencyMs != null && (
                <div className="ui-stat">
                  <span className="ui-stat__value">
                    {Math.round(api.latencyMs)}
                    <span className="ui-stat__unit"> ms</span>
                  </span>
                  <span className="ui-stat__label">Response</span>
                </div>
              )}
              {recent.length > 0 && (
                <div className="ui-stat">
                  <span className="ui-stat__value">
                    {recentHealthy}
                    <span className="ui-stat__unit"> of {recent.length}</span>
                  </span>
                  <span className="ui-stat__label">Recent checks healthy</span>
                </div>
              )}
            </div>
          )}
          <dl className="node-detail__grid">
            {api.online && api.info?.build?.version && (
              <>
                <dt>Version</dt>
                <dd>{api.info.build.version}</dd>
              </>
            )}
            {api.online && api.info?.build?.time && (
              <>
                <dt>Built</dt>
                <dd>{new Date(api.info.build.time).toLocaleString()}</dd>
              </>
            )}
            {api.online && api.info?.java?.version && (
              <>
                <dt>Java</dt>
                <dd>{api.info.java.version}</dd>
              </>
            )}
            {api.online && api.info?.os?.name && (
              <>
                <dt>OS</dt>
                <dd>{api.info.os.name}</dd>
              </>
            )}
          </dl>
          {!api.online && (
            <div className="node-detail__offline">
              <p>Currently offline or unreachable</p>
              {api.error && <code>{api.error}</code>}
            </div>
          )}
        </section>
      )}

      {(node.detail?.repo || runsOn || node.dockerStack) && (
        <section>
          <h4>Where it lives</h4>
          <dl className="node-detail__grid">
            {node.detail?.repo && (
              <>
                <dt>Repo</dt>
                <dd>{node.detail.repo}</dd>
              </>
            )}
            {runsOn && (
              <>
                <dt>Runs on</dt>
                <dd>{runsOn}</dd>
              </>
            )}
            {node.dockerStack && (
              <>
                <dt>Containers</dt>
                <dd>{node.dockerStack.length ? node.dockerStack.map(labelFor).join(', ') : 'None — nothing deployed yet'}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      {node.detail?.facts?.length > 0 && (
        <section>
          <h4>What it does</h4>
          <ul className="node-detail__list node-detail__list--plain">
            {node.detail.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </section>
      )}

      {links.length > 0 && (
        <section>
          <h4>Connections</h4>
          <ul className="node-detail__list">
            {links.map((link) => {
              const outgoing = link.from === node.id;
              const other = outgoing ? link.to : link.from;
              return (
                <li key={`${link.from}-${link.to}-${link.kind}`}>
                  <span className="node-detail__swatch" style={{ background: LINK_KINDS[link.kind].color }} />
                  {outgoing ? '→ ' : '← '}
                  <button type="button" onClick={() => onSelect(other)}>
                    {labelFor(other)}
                  </button>
                  <em> — {link.note}</em>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!isVisitors && <SourceNote node={node} />}

      {node.id === 'ai-nodes' && (
        <button type="button" className="node-detail__jump ui-btn ui-btn--secondary ui-btn--sm" onClick={onJumpToFleet}>
          Jump to the AI worker fleet →
        </button>
      )}
    </aside>
  );
}
