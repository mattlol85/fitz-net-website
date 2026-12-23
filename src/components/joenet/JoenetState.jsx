import React from 'react';

/** Loading placeholder: two skeleton bars with a screen-reader label. */
function JoenetLoading() {
  return (
    <div className="joenet-loading" role="status">
      <span className="ui-visually-hidden">Loading…</span>
      <span className="ui-skeleton joenet-loading__bar" aria-hidden="true" />
      <span className="ui-skeleton joenet-loading__bar joenet-loading__bar--short" aria-hidden="true" />
    </div>
  );
}

/** Shared loading / error wrapper for a section's data; renders children once loaded. */
function JoenetState({ loading, error, onRetry, children }) {
  if (error) {
    return (
      <div role="alert" className="ui-alert ui-alert--danger joenet-state-error">
        <span>{error}</span>
        {onRetry && (
          <button type="button" className="ui-btn ui-btn--sm" onClick={onRetry}>
            Retry
          </button>
        )}
      </div>
    );
  }
  if (loading) return <JoenetLoading />;
  return children;
}

export default JoenetState;
