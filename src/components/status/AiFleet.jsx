import React from 'react';
import { formatAge, useNow } from '../../hooks/useNow';
import { HEARTBEAT_WINDOW_MS, LATE_AFTER_MS, isLive, summariseFleet, vramOf } from '../../services/fleetModel';
import '../../css/AiFleet.css';

const STATUS_TEXT = { ONLINE: 'Online', BUSY: 'Busy — generating', OFFLINE: 'Offline' };

const gb = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)} GB`;

/** A ring that drains as the last heartbeat ages; empty once it's a full window old. */
function HeartbeatRing({ ageMs, live }) {
  const r = 15;
  const circumference = 2 * Math.PI * r;
  const fresh = live && ageMs != null ? Math.max(0, 1 - ageMs / HEARTBEAT_WINDOW_MS) : 0;
  return (
    <svg className="ai-fleet__ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r={r} className="ai-fleet__ring-track" />
      <circle
        cx="18"
        cy="18"
        r={r}
        className="ai-fleet__ring-fill"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - fresh)}
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}

function WorkerCard({ node, maxVram, now, sharedModels }) {
  const live = isLive(node);
  const beatAt = node.lastHeartbeatAt ? Date.parse(node.lastHeartbeatAt) : null;
  const age = beatAt ? now - beatAt : null;
  const late = live && age != null && age > LATE_AFTER_MS;
  const { total, used } = vramOf(node);
  const state = node.status === 'BUSY' ? 'busy' : live ? 'online' : 'offline';

  return (
    <li className={`ai-fleet__card is-${state}${late ? ' is-late' : ''}`} data-node-id={node.id}>
      <div className="ai-fleet__card-head">
        <HeartbeatRing ageMs={age} live={live} />
        <div className="ai-fleet__card-title">
          <span className="ai-fleet__name">{node.name}</span>
          <span className="ai-fleet__state">
            <i />
            {STATUS_TEXT[node.status] ?? node.status}
            {node.os && <span className="ai-fleet__os"> · {node.os}</span>}
          </span>
        </div>
      </div>

      <p className="ai-fleet__beat">
        {beatAt ? `${live ? 'Heartbeat' : 'Last seen'} ${formatAge(age)}` : 'No heartbeat yet'}
        {late && <span className="ai-fleet__late"> — late, may be stuck</span>}
      </p>

      {total != null && (
        <div className="ai-fleet__vram">
          <div className="ai-fleet__vram-label">
            <span>VRAM</span>
            <span>{used != null ? `${gb(used)} of ${gb(total)} in use` : gb(total)}</span>
          </div>
          <div
            className="ai-fleet__vram-bar"
            role="img"
            aria-label={`${gb(total)} VRAM${used != null ? `, ${gb(used)} in use` : ''}`}
          >
            <span className="ai-fleet__vram-cap" style={{ width: `${(total / maxVram) * 100}%` }}>
              {used != null && <span className="ai-fleet__vram-used" style={{ width: `${(used / total) * 100}%` }} />}
            </span>
          </div>
        </div>
      )}

      {node.models?.length > 0 ? (
        <ul className="ai-fleet__models" aria-label="Models">
          {node.models.map((m) => (
            <li key={m} className={sharedModels.has(m) ? 'is-shared' : ''} title={sharedModels.has(m) ? 'Also on another worker' : undefined}>
              {m}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ai-fleet__muted">No models reported</p>
      )}
    </li>
  );
}

/**
 * The AI worker fleet as capacity: how much is online, which models can run
 * right now, and each worker's health, VRAM and heartbeat.
 */
export default function AiFleet({ nodes, error, loaded }) {
  const now = useNow(1000);
  const sorted = [...nodes].sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || a.name.localeCompare(b.name));
  const summary = summariseFleet(nodes);
  const maxVram = Math.max(1, ...nodes.map((n) => vramOf(n).total ?? 0));
  const sharedModels = new Set(summary.models.filter((m) => m.liveOn.length + m.offlineOn.length > 1).map((m) => m.name));

  return (
    <section className="ai-fleet" aria-labelledby="ai-fleet-title">
      <h2 id="ai-fleet-title">AI Worker Fleet</h2>

      {error && <div className="ai-fleet__error">Couldn't load nodes: {error}</div>}
      {!loaded && !error && <div className="ai-fleet__muted">Loading the worker roster…</div>}
      {loaded && !error && nodes.length === 0 && (
        <div className="ai-fleet__empty">No AI nodes registered yet. Generate an enrollment token above to add one.</div>
      )}

      {nodes.length > 0 && (
        <>
          <div className="ai-fleet__summary">
            <div className="ai-fleet__stat">
              <span className="ai-fleet__stat-value">
                {summary.live}
                <small> / {summary.total}</small>
              </span>
              <span className="ai-fleet__stat-label">workers online</span>
            </div>
            <div className="ai-fleet__stat ai-fleet__stat--wide">
              <span className="ai-fleet__stat-value">
                {gb(summary.liveVram)}
                <small> / {gb(summary.totalVram)}</small>
              </span>
              <span className="ai-fleet__stat-label">VRAM online</span>
              <span
                className="ai-fleet__capacity"
                role="img"
                aria-label={`${gb(summary.liveVram)} of ${gb(summary.totalVram)} VRAM online`}
              >
                <span style={{ width: `${summary.totalVram ? (summary.liveVram / summary.totalVram) * 100 : 0}%` }} />
              </span>
            </div>
            <div className="ai-fleet__stat ai-fleet__stat--models">
              <span className="ai-fleet__stat-value">
                {summary.servable}
                <small> / {summary.models.length}</small>
              </span>
              <span className="ai-fleet__stat-label">models servable now</span>
              <ul className="ai-fleet__model-status">
                {summary.models.map((m) => (
                  <li key={m.name} className={m.liveOn.length ? 'is-servable' : 'is-unavailable'}>
                    {m.name}
                    <span className="ai-fleet__sr">{m.liveOn.length ? ` — on ${m.liveOn.join(', ')}` : ' — unavailable'}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <ul className="ai-fleet__grid">
            {sorted.map((node) => (
              <WorkerCard key={node.id} node={node} maxVram={maxVram} now={now} sharedModels={sharedModels} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
