import React from 'react';
import { HEALTH, describeAffects, labelFor } from '../../services/impactModel';
import { formatAge, useNow } from '../../hooks/useNow';
import '../../css/StatusVerdict.css';

const ICON = {
  degraded: (
    <>
      <path d="M12 8v5" />
      <path d="M12 16.5v.01" />
    </>
  ),
  outage: (
    <>
      <path d="M8 8l8 8" />
      <path d="M16 8l-8 8" />
    </>
  ),
};

/** Checks run every 30s, so a label counting seconds would never rest. It only changes when they stall. */
function checkedLabel(age) {
  return `Checked ${age < 60_000 ? 'just now' : formatAge(age)}`;
}

/**
 * The page's answer to "is everything OK?". While it is (or the first check is
 * running) this is one quiet line; a banner appears only when something broke,
 * saying what and what it takes down with it. Also says how fresh the answer is.
 */
export default function StatusVerdict({ verdict, roots, onSelect, checkedAt, onRefresh, refreshing }) {
  const now = useNow(10_000);
  const { level, headline, counts } = verdict;
  const quiet = level === 'operational' || level === 'checking';

  return (
    <section
      className={`status-verdict ${quiet ? 'status-verdict--quiet' : 'ui-card'} status-verdict--${level}`}
      aria-label="System health"
    >
      <div className="status-verdict__main">
        {!quiet && (
          <span className="status-verdict__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              {ICON[level]}
            </svg>
          </span>
        )}
        <div className="status-verdict__text" aria-live="polite">
          {!quiet && <h2>{headline}</h2>}
          {level === 'checking' ? (
            <p className="status-verdict__counts">{headline}</p>
          ) : (
            <p className="status-verdict__counts">
              {counts.healthy} of {counts.monitored} monitored components healthy
              {counts.unmonitored > 0 && ` · ${counts.unmonitored} not monitored`}
              {counts.external > 0 && ` · ${counts.external} third-party`}
            </p>
          )}
        </div>
        <div className="status-verdict__freshness">
          {checkedAt && <span>{checkedLabel(now - checkedAt)}</span>}
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? 'Checking…' : 'Check now'}
          </button>
        </div>
      </div>

      {roots.length > 0 && (
        <ul className="status-verdict__issues">
          {roots.map((root) => {
            const affects = describeAffects(root);
            return (
              <li key={root.id} className={`status-verdict__issue is-${root.health}`}>
                <button type="button" className="status-verdict__issue-name" onClick={() => onSelect(root.id)}>
                  {labelFor(root.id)}
                </button>{' '}
                <span className="status-verdict__issue-state">
                  {root.health === HEALTH.DOWN ? 'is down' : 'is degraded'}
                </span>{' '}
                {affects.length > 0 ? (
                  <span className="status-verdict__issue-affects">
                    — affects{' '}
                    {affects.map((hit, i) => (
                      <React.Fragment key={hit.id}>
                        {i > 0 && ', '}
                        <button type="button" onClick={() => onSelect(hit.id)}>
                          {hit.label}
                        </button>{' '}
                        <em>({hit.effect})</em>
                      </React.Fragment>
                    ))}
                  </span>
                ) : (
                  <span className="status-verdict__issue-affects">— nothing else depends on it</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
