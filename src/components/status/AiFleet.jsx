import React from 'react';
import { formatAge, useNow } from '../../hooks/useNow';
import { HEARTBEAT_WINDOW_MS, LATE_AFTER_MS, isLive, summariseFleet, vramOf } from '../../services/fleetModel';
import '../../css/AiFleet.css';

const STATUS_TEXT = { ONLINE: 'Online', BUSY: 'Busy — generating', OFFLINE: 'Offline' };

/** Tone for a worker's state: the same colours as its card's top edge and heartbeat ring. */
const TONE = { busy: 'warning', online: 'success', offline: 'danger' };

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
  const tone = late ? 'warning' : TONE[state];

  return (
    <li className={`ai-fleet__card ui-card is-${state}${late ? ' is-late' : ''}`} data-node-id={node.id}>
      <header className="ui-card__header ai-fleet__card-head">
        <HeartbeatRing ageMs={age} live={live} />
        <div className="ai-fleet__card-title">
          <span className="ai-fleet__name">{node.name}</span>
          <span className={`ui-badge ui-badge--${tone} ai-fleet__state`}>
            <i className={`ui-dot ui-dot--${tone}${live ? ' ui-dot--live' : ''}`} />
            {STATUS_TEXT[node.status] ?? node.status}
            {node.os && <span className="ai-fleet__os"> · {node.os}</span>}
          </span>
        </div>
      </header>

      <div className="ai-fleet__card-body">
        <p className="ai-fleet__beat">
          {beatAt ? `${live ? 'Heartbeat' : 'Last seen'} ${formatAge(age)}` : 'No heartbeat yet'}
          {late && <span className="ai-fleet__late"> — late, may be stuck</span>}
        </p>

        {total != null && (
          <div className="ai-fleet__vram">
            <div className="ai-fleet__vram-label">
              <span>VRAM</span>
              <span className="ai-fleet__mono">{used != null ? `${gb(used)} of ${gb(total)} in use` : gb(total)}</span>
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
      </div>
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
    <section className="ai-fleet ui-card" aria-labelledby="ai-fleet-title">
      <header className="ui-card__header">
        <h2 id="ai-fleet-title" className="ui-card__title">AI Worker Fleet</h2>
      </header>

      <div className="ai-fleet__body">
        {error && (
          <div className="ui-alert ui-alert--danger ai-fleet__error" role="alert">
            Couldn't load nodes: {error}
          </div>
        )}
        {!loaded && !error && (
          <div className="ai-fleet__loading" aria-busy="true">
            <span className="ui-visually-hidden" role="status">Loading the worker roster…</span>
            <span className="ui-skeleton ai-fleet__skeleton" />
            <span className="ui-skeleton ai-fleet__skeleton ai-fleet__skeleton--short" />
            <span className="ui-skeleton ai-fleet__skeleton" />
          </div>
        )}
        {loaded && !error && nodes.length === 0 && (
          <div className="ui-empty ai-fleet__empty">No AI nodes registered yet. Generate an enrollment token to add one.</div>
        )}

        {nodes.length > 0 && (
          <>
            <div className="ai-fleet__summary">
              <div className="ui-stat ai-fleet__stat">
                <span className="ui-stat__value">
                  {summary.live}
                  <span className="ui-stat__unit"> / {summary.total}</span>
                </span>
                <span className="ui-stat__label">workers online</span>
              </div>
              <div className="ui-stat ai-fleet__stat ai-fleet__stat--wide">
                <span className="ui-stat__value">
                  {gb(summary.liveVram)}
                  <span className="ui-stat__unit"> / {gb(summary.totalVram)}</span>
                </span>
                <span className="ui-stat__label">VRAM online</span>
                <span
                  className="ai-fleet__capacity"
                  role="img"
                  aria-label={`${gb(summary.liveVram)} of ${gb(summary.totalVram)} VRAM online`}
                >
                  <span style={{ width: `${summary.totalVram ? (summary.liveVram / summary.totalVram) * 100 : 0}%` }} />
                </span>
              </div>
              <div className="ui-stat ai-fleet__stat ai-fleet__stat--models">
                <span className="ui-stat__value">
                  {summary.servable}
                  <span className="ui-stat__unit"> / {summary.models.length}</span>
                </span>
                <span className="ui-stat__label">models servable now</span>
                <ul className="ai-fleet__model-status">
                  {summary.models.map((m) => (
                    <li key={m.name} className={m.liveOn.length ? 'is-servable' : 'is-unavailable'}>
                      {m.name}
                      <span className="ui-visually-hidden">{m.liveOn.length ? ` — on ${m.liveOn.join(', ')}` : ' — unavailable'}</span>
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
      </div>
    </section>
  );
}
