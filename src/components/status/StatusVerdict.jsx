import React from 'react';
import { HEALTH, describeAffects, labelFor } from '../../services/impactModel';
import { formatAge, useNow } from '../../hooks/useNow';
import '../../css/StatusVerdict.css';

const ICON = {
  operational: (
    <path d="M5 12.5l4.2 4.2L19 7" />
  ),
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
  checking: <path d="M12 6v6l4 2" />,
};

/**
 * The page's headline answer: is everything OK? If not, what broke and what
 * does it take down with it. Also says how fresh the answer is.
 */
export default function StatusVerdict({ verdict, roots, onSelect, checkedAt, intervalMs, onRefresh, refreshing }) {
  const now = useNow(1000);
  const { level, headline, counts } = verdict;
  const age = checkedAt ? now - checkedAt : null;
  const progress = checkedAt ? Math.min(1, age / intervalMs) : 0;
  const nextIn = checkedAt ? Math.max(0, Math.ceil((intervalMs - age) / 1000)) : null;

  return (
    <section className={`status-verdict ui-card status-verdict--${level}`} aria-labelledby="status-verdict-headline">
      <div className="status-verdict__main">
        <span className="status-verdict__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            {ICON[level]}
          </svg>
        </span>
        <div className="status-verdict__text">
          <h2 id="status-verdict-headline" aria-live="polite">
            {headline}
          </h2>
          <p className="status-verdict__counts">
            {counts.healthy} of {counts.monitored} monitored components healthy
            {counts.unmonitored > 0 && ` · ${counts.unmonitored} not monitored`}
            {counts.external > 0 && ` · ${counts.external} third-party`}
          </p>
        </div>
        <div className="status-verdict__freshness">
          <span>
            {checkedAt ? `Checked ${formatAge(age)}` : 'First check running…'}
            {nextIn != null && <span className="status-verdict__next"> · next in {nextIn}s</span>}
          </span>
          <button type="button" className="ui-btn ui-btn--primary ui-btn--sm" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? 'Checking…' : 'Check now'}
          </button>
          <span className="status-verdict__progress" aria-hidden="true">
            <span style={{ transform: `scaleX(${progress})` }} />
          </span>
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
