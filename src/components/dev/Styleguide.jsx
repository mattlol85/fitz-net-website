import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import '../../css/dev/Styleguide.css';

// Dev-only preview of the Fitz-Net design system at /styleguide. App.jsx only routes here when
// import.meta.env.DEV is true, so production builds never include this file.

const SURFACE_TOKENS = ['--surface-0', '--surface-1', '--surface-2', '--surface-inset', '--surface-glass', '--overlay'];
const TEXT_TOKENS = ['--text-1', '--text-2', '--text-3'];
const LINE_TOKENS = ['--line', '--line-strong'];
const ACCENT_TOKENS = ['--accent', '--accent-hover', '--accent-soft', '--accent-contrast'];
const STATUS_TOKENS = [
  '--success', '--success-soft',
  '--warning', '--warning-soft',
  '--danger', '--danger-soft', '--danger-hover',
  '--info', '--info-soft',
];

const TYPE_SCALE = [
  '--text-xs', '--text-sm', '--text-base-sm', '--text-md', '--text-lg',
  '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl',
];
const SPACE_SCALE = [1, 2, 3, 4, 5, 6, 8, 10, 12];
const RADIUS_TOKENS = ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-pill'];
const SHADOW_TOKENS = ['--shadow-sm', '--shadow-md', '--shadow-lg', '--accent-glow', '--focus-ring'];

const RANGES = ['Day', 'Week', 'Month'];
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Swatch({ token, kind = 'fill' }) {
  const chipStyle = kind === 'text' ? { color: `var(${token})` } : { background: `var(${token})` };
  return (
    <div className="styleguide__swatch">
      <div className="styleguide__swatch-chip" style={chipStyle}>
        {kind === 'text' ? 'Aa' : null}
      </div>
      <code className="styleguide__token">{token}</code>
    </div>
  );
}

function SwatchGroup({ title, tokens, kind }) {
  return (
    <div className="styleguide__group">
      <h3 className="styleguide__group-title">{title}</h3>
      <div className="styleguide__swatches">
        {tokens.map((token) => (
          <Swatch key={token} token={token} kind={kind} />
        ))}
      </div>
    </div>
  );
}

const CONTROL_CLASS = { input: 'ui-input', select: 'ui-select', textarea: 'ui-textarea' };

function Field({ label, hint, error, control = 'input', ...controlProps }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const Control = control;
  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={id}>{label}</label>
      <Control
        id={id}
        className={CONTROL_CLASS[control]}
        aria-describedby={describedBy}
        aria-invalid={error ? 'true' : undefined}
        {...controlProps}
      />
      {error ? (
        <span className="ui-error" id={errorId}>{error}</span>
      ) : hint ? (
        <span className="ui-hint" id={hintId}>{hint}</span>
      ) : null}
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function trapTab(event, container) {
  const focusables = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => !el.disabled);
  if (focusables.length === 0) {
    event.preventDefault();
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === container)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function DialogDemo() {
  const [open, setOpen] = useState(false);
  const openerRef = useRef(null);
  const dialogRef = useRef(null);
  const titleId = useId();

  const closeDialog = useCallback(() => {
    setOpen(false);
    openerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (open) dialogRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
      } else if (event.key === 'Tab' && dialogRef.current) {
        trapTab(event, dialogRef.current);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, closeDialog]);

  return (
    <>
      <button ref={openerRef} type="button" className="ui-btn ui-btn--secondary" onClick={() => setOpen(true)}>
        Open dialog
      </button>
      {open && (
        <div
          className="ui-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <div
            ref={dialogRef}
            className="ui-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="ui-card__header">
              <h3 className="ui-card__title" id={titleId}>Discard changes?</h3>
            </div>
            <div className="ui-card__body">
              <p className="styleguide__prose">Your edits to this page have not been saved.</p>
            </div>
            <div className="ui-card__footer">
              <button type="button" className="ui-btn ui-btn--secondary" onClick={closeDialog}>
                Keep editing
              </button>
              <button type="button" className="ui-btn ui-btn--danger" onClick={closeDialog}>
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Segmented() {
  const [range, setRange] = useState('Week');
  return (
    <div className="ui-segmented" role="group" aria-label="Time range">
      {RANGES.map((item) => (
        <button
          key={item}
          type="button"
          className="ui-segmented__item"
          aria-pressed={range === item}
          onClick={() => setRange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

export default function Styleguide() {
  return (
    <div className="ui-page styleguide">
      <header className="ui-page-header">
        <div>
          <p className="ui-eyebrow">Design system</p>
          <h1 className="ui-page-header__title">Styleguide</h1>
          <p className="ui-page-header__subtitle">
            Use the navbar toggle to compare light and dark. Dev only: this page is not in production builds.
          </p>
        </div>
      </header>

      <section className="styleguide__section" aria-labelledby="sg-colour">
        <h2 id="sg-colour" className="styleguide__heading">Colour</h2>
        <SwatchGroup title="Surfaces" tokens={SURFACE_TOKENS} />
        <SwatchGroup title="Text" tokens={TEXT_TOKENS} kind="text" />
        <SwatchGroup title="Lines" tokens={LINE_TOKENS} />
        <SwatchGroup title="Accent" tokens={ACCENT_TOKENS} />
        <SwatchGroup title="Status" tokens={STATUS_TOKENS} />
      </section>

      <section className="styleguide__section" aria-labelledby="sg-type">
        <h2 id="sg-type" className="styleguide__heading">Type scale</h2>
        {TYPE_SCALE.map((token) => (
          <div key={token} className="styleguide__type-row">
            <code className="styleguide__token">{token}</code>
            <span className="styleguide__type-sample" style={{ fontSize: `var(${token})` }}>
              The quick brown fox jumps over the lazy dog
            </span>
          </div>
        ))}
      </section>

      <section className="styleguide__section" aria-labelledby="sg-spacing">
        <h2 id="sg-spacing" className="styleguide__heading">Spacing</h2>
        {SPACE_SCALE.map((n) => (
          <div key={n} className="styleguide__space-row">
            <code className="styleguide__token">--space-{n}</code>
            <span className="styleguide__space-bar" style={{ width: `var(--space-${n})` }} />
          </div>
        ))}
      </section>

      <section className="styleguide__section" aria-labelledby="sg-radius">
        <h2 id="sg-radius" className="styleguide__heading">Radius</h2>
        <div className="styleguide__samples">
          {RADIUS_TOKENS.map((token) => (
            <div key={token} className="styleguide__sample">
              <div className="styleguide__radius-sample" style={{ borderRadius: `var(${token})` }} />
              <code className="styleguide__token">{token}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-shadow">
        <h2 id="sg-shadow" className="styleguide__heading">Shadow and focus</h2>
        <div className="styleguide__samples">
          {SHADOW_TOKENS.map((token) => (
            <div key={token} className="styleguide__sample">
              <div className="styleguide__shadow-sample" style={{ boxShadow: `var(${token})` }} />
              <code className="styleguide__token">{token}</code>
            </div>
          ))}
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-buttons">
        <h2 id="sg-buttons" className="styleguide__heading">Buttons</h2>
        <div className="styleguide__demo">
          <button type="button" className="ui-btn ui-btn--primary">Primary</button>
          <button type="button" className="ui-btn ui-btn--secondary">Secondary</button>
          <button type="button" className="ui-btn ui-btn--ghost">Ghost</button>
          <button type="button" className="ui-btn ui-btn--danger">Danger</button>
        </div>
        <div className="styleguide__demo">
          <button type="button" className="ui-btn ui-btn--primary ui-btn--sm">Small</button>
          <button type="button" className="ui-btn ui-btn--primary">Default</button>
          <button type="button" className="ui-btn ui-btn--primary ui-btn--lg">Large</button>
          <button type="button" className="ui-btn ui-btn--primary" disabled>Disabled</button>
          <button type="button" className="ui-btn ui-btn--secondary" aria-disabled="true">Aria disabled</button>
        </div>
        <div className="styleguide__demo">
          <button type="button" className="ui-icon-btn" aria-label="Close">
            <CloseIcon />
          </button>
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--block">Block button</button>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-forms">
        <h2 id="sg-forms" className="styleguide__heading">Form fields</h2>
        <div className="styleguide__form-grid">
          <Field label="Display name" hint="Shown next to your posts." placeholder="Matt" />
          <Field label="Email" error="Enter an email address like name@example.com" defaultValue="matt@" />
          <Field label="Locked field" hint="Managed by an admin." disabled defaultValue="admin-set" />
          <Field label="Region" control="select" defaultValue="us">
            <option value="us">United States</option>
            <option value="uk">United Kingdom</option>
          </Field>
          <Field label="Notes" control="textarea" rows={3} hint="Markdown is supported." />
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-cards">
        <h2 id="sg-cards" className="styleguide__heading">Cards</h2>
        <div className="ui-grid">
          <div className="ui-card">
            <div className="ui-card__body">
              <p className="styleguide__prose">A plain card with a body.</p>
            </div>
          </div>
          <div className="ui-card">
            <div className="ui-card__header">
              <h3 className="ui-card__title">With header and footer</h3>
            </div>
            <div className="ui-card__body">
              <p className="styleguide__prose">Header and footer hairlines separate the regions.</p>
            </div>
            <div className="ui-card__footer">
              <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm">Cancel</button>
              <button type="button" className="ui-btn ui-btn--primary ui-btn--sm">Save</button>
            </div>
          </div>
          <button type="button" className="ui-card ui-card--interactive styleguide__card-button">
            <span className="ui-card__body">
              <span className="ui-card__title styleguide__block">Interactive card</span>
              <span className="styleguide__prose">Lifts and glows on hover.</span>
            </span>
          </button>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-badges">
        <h2 id="sg-badges" className="styleguide__heading">Badges and dots</h2>
        <div className="styleguide__demo">
          <span className="ui-badge">Default</span>
          <span className="ui-badge ui-badge--success">Success</span>
          <span className="ui-badge ui-badge--warning">Warning</span>
          <span className="ui-badge ui-badge--danger">Danger</span>
          <span className="ui-badge ui-badge--info">Info</span>
          <span className="ui-badge ui-badge--accent">Accent</span>
        </div>
        <div className="styleguide__demo">
          <span className="ui-dot" aria-hidden="true" /> Idle
          <span className="ui-dot ui-dot--success" aria-hidden="true" /> Online
          <span className="ui-dot ui-dot--warning" aria-hidden="true" /> Degraded
          <span className="ui-dot ui-dot--danger" aria-hidden="true" /> Down
          <span className="ui-dot ui-dot--info" aria-hidden="true" /> Syncing
          <span className="ui-dot ui-dot--success ui-dot--live" aria-hidden="true" /> Live
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-alerts">
        <h2 id="sg-alerts" className="styleguide__heading">Alerts</h2>
        <div className="ui-stack">
          <div className="ui-alert" role="status">Information: a scheduled restart is planned for tonight.</div>
          <div className="ui-alert ui-alert--success" role="status">Saved. Your profile is up to date.</div>
          <div className="ui-alert ui-alert--warning" role="status">Warning: the disk is nearly full.</div>
          <div className="ui-alert ui-alert--danger" role="alert">Error: the server could not be reached.</div>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-page">
        <h2 id="sg-page" className="styleguide__heading">Page header and eyebrow</h2>
        <div className="styleguide__demo styleguide__demo--block">
          <p className="ui-eyebrow">Monitoring</p>
          <div className="ui-page-header">
            <div>
              <h3 className="ui-page-header__title">Fleet status</h3>
              <p className="ui-page-header__subtitle">Subtitle explains what the page shows.</p>
            </div>
            <div className="ui-page-header__actions">
              <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm">Export</button>
              <button type="button" className="ui-btn ui-btn--primary ui-btn--sm">Refresh</button>
            </div>
          </div>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-stats">
        <h2 id="sg-stats" className="styleguide__heading">Stats</h2>
        <div className="ui-grid">
          <div className="ui-stat">
            <span className="ui-stat__label">Uptime</span>
            <span className="ui-stat__value">
              99.97<span className="ui-stat__unit">%</span>
            </span>
          </div>
          <div className="ui-stat">
            <span className="ui-stat__label">Requests</span>
            <span className="ui-stat__value">
              1,284<span className="ui-stat__unit">/min</span>
            </span>
          </div>
          <div className="ui-stat">
            <span className="ui-stat__label">Latency</span>
            <span className="ui-stat__value">
              42<span className="ui-stat__unit">ms</span>
            </span>
          </div>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-table">
        <h2 id="sg-table" className="styleguide__heading">Table</h2>
        <div className="styleguide__scroll">
          <table className="ui-table">
            <caption className="ui-visually-hidden">Recent deployments</caption>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Version</th>
                <th scope="col">Status</th>
                <th scope="col">Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>api</td>
                <td>0.52.0</td>
                <td><span className="ui-badge ui-badge--success">Passed</span></td>
                <td>1m 12s</td>
              </tr>
              <tr>
                <td>web</td>
                <td>0.52.0</td>
                <td><span className="ui-badge ui-badge--warning">Queued</span></td>
                <td>0m 00s</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-segmented">
        <h2 id="sg-segmented" className="styleguide__heading">Segmented control</h2>
        <Segmented />
      </section>

      <section className="styleguide__section" aria-labelledby="sg-skeleton">
        <h2 id="sg-skeleton" className="styleguide__heading">Skeleton</h2>
        <div className="styleguide__skeleton-stack" aria-hidden="true">
          <span className="ui-skeleton styleguide__skeleton-title" />
          <span className="ui-skeleton" />
          <span className="ui-skeleton styleguide__skeleton-short" />
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-empty">
        <h2 id="sg-empty" className="styleguide__heading">Empty state</h2>
        <div className="ui-empty">
          <p className="styleguide__prose">Nothing here yet.</p>
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm">Add the first item</button>
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-dialog">
        <h2 id="sg-dialog" className="styleguide__heading">Dialog</h2>
        <div className="styleguide__demo">
          <DialogDemo />
        </div>
      </section>

      <section className="styleguide__section" aria-labelledby="sg-layout">
        <h2 id="sg-layout" className="styleguide__heading">Layout helpers</h2>
        <div className="ui-stack">
          <p className="styleguide__prose">Stacked items, spaced by --stack-gap.</p>
          <p className="styleguide__prose">A second item in the same stack.</p>
        </div>
        <div className="ui-cluster">
          <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm">
            <CloseIcon />
            <span className="ui-visually-hidden">Dismiss</span>
          </button>
          <span className="styleguide__prose">Clustered items wrap, spaced by --cluster-gap.</span>
        </div>
        <div className="ui-grid">
          <div className="ui-card"><div className="ui-card__body">ui-grid cell one</div></div>
          <div className="ui-card"><div className="ui-card__body">ui-grid cell two</div></div>
          <div className="ui-card"><div className="ui-card__body">ui-grid cell three</div></div>
        </div>
      </section>
    </div>
  );
}
