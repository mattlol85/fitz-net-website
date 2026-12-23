import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTreeState, setTreeState } from '../../services/christmasTreeApi';
import TreePreview from './TreePreview';
import {
  availableModes,
  command,
  currentEffect,
  currentMode,
  effectCommands,
  effectGradient,
  effectsOf,
  hexToRgb,
  indexStates,
  namesOf,
  powerOnFirst,
  pretty,
  previewOf,
  rangeOf,
  rgbToHex,
  stateKey,
  switchMode,
  treeFunctions,
  uniqueFunctions,
  valueOf,
} from './treeModel';

/** How often the page re-reads the tree, so changes from the HubSpace app show up. */
export const POLL_MS = 15000;

const SWATCHES = [
  ['Red', '#ff1a1a'],
  ['Green', '#12c74a'],
  ['Warm gold', '#ffb02e'],
  ['Ice blue', '#3fb6ff'],
  ['Royal blue', '#2340ff'],
  ['Purple', '#9b3dff'],
  ['Pink', '#ff4fa3'],
  ['Orange', '#ff6a00'],
  ['Teal', '#00d6b0'],
  ['White', '#ffffff'],
];

const MODE_LABELS = { white: 'White', color: 'Color', sequence: 'Effects' };

/**
 * A range input that only sends when released, so dragging doesn't flood HubSpace. While it's
 * held, polling leaves the value alone.
 */
function CommitSlider({ value, min, max, step, onCommit, label, format = (v) => v, holdRef }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value ?? min;
  const commit = () => {
    if (draft !== null) {
      onCommit(Number(draft));
      setDraft(null);
    }
    holdRef.current = false;
  };
  return (
    <div className="ct-slider">
      <div className="ct-row-between">
        <span>{label}</span>
        <span className="ct-value">{format(shown)}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step || 1}
        value={shown}
        onPointerDown={() => {
          holdRef.current = true;
        }}
        onChange={(e) => setDraft(e.target.value)}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </div>
  );
}

/** One generic control for any HubSpace function, by its type. */
function FunctionControl({ fn, value, onSend }) {
  const title = fn.functionInstance ? `${fn.functionClass} · ${fn.functionInstance}` : fn.functionClass;
  const range = rangeOf(fn);
  const options = namesOf(fn);
  const [text, setText] = useState('');
  const editing = useRef(false);

  useEffect(() => {
    if (!editing.current) setText(value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value));
  }, [value]);

  let control;
  if (fn.type === 'numeric' && range) {
    control = (
      <input
        className="ui-input"
        type="number"
        aria-label={title}
        min={range.min}
        max={range.max}
        step={range.step || 1}
        defaultValue={value ?? ''}
        key={String(value)}
        onBlur={(e) => e.target.value !== '' && Number(e.target.value) !== value && onSend([command(fn, Number(e.target.value))], `${title} → ${e.target.value}`)}
      />
    );
  } else if (fn.type === 'category' && options.length) {
    control = (
      <select className="ui-select" aria-label={title} value={value ?? ''} onChange={(e) => onSend([command(fn, e.target.value)], `${title} → ${e.target.value}`)}>
        {value === undefined && <option value="">—</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  } else {
    control = (
      <>
        <textarea
          className="ui-textarea ct-mono"
          aria-label={title}
          rows={2}
          spellCheck="false"
          value={text}
          onFocus={() => {
            editing.current = true;
          }}
          onBlur={() => {
            editing.current = false;
          }}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="button"
          className="ui-btn ui-btn--secondary"
          onClick={() => {
            let parsed;
            try {
              parsed = JSON.parse(text);
            } catch {
              parsed = text;
            }
            onSend([command(fn, parsed)], `${title} updated`);
          }}
        >
          Set
        </button>
      </>
    );
  }
  return (
    <div className="ct-fn">
      <div className="ct-row-between">
        <span className="ct-fn__name">{title}</span>
        <span className="ct-muted ct-small">{fn.type}</span>
      </div>
      <div className="ct-fn__control">{control}</div>
    </div>
  );
}

/**
 * Full control of the tree: power, brightness, white / colour / effects, effect speed, every
 * function the tree reports, and a raw command box. Changes show at once and roll back if HubSpace
 * refuses them; the page re-reads the tree every 15 seconds.
 */
export default function TreeControls({ token, tree, onNotReady }) {
  const functions = tree.functions || [];
  const [states, setStates] = useState(() => indexStates(tree.states));
  const [sync, setSync] = useState({ text: '', error: false });
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState(null);
  const [rawText, setRawText] = useState('[{"functionClass": "power", "functionInstance": "light-power", "value": "on"}]');
  const pending = useRef(0);
  const holding = useRef(false);
  const statesRef = useRef(states);
  statesRef.current = states;

  const fns = useMemo(() => treeFunctions(functions, states), [functions, states]);
  const modes = useMemo(() => availableModes(fns), [fns]);
  const effects = useMemo(() => effectsOf(functions), [functions]);
  const mode = currentMode(fns, states);
  const shownTab = tab && modes.includes(tab) ? tab : modes.includes(mode) ? mode : modes[0];
  const effect = currentEffect(functions, fns, states);
  const power = valueOf(states, fns.power);
  const isOn = fns.power ? power === 'on' : true;

  const showToast = useCallback((text, error = false) => {
    setToast({ text, error, at: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.error ? 5000 : 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const handleError = useCallback(
    (err, fallback) => {
      if (err?.status === 412) {
        onNotReady?.();
        return;
      }
      showToast(err?.message || fallback, true);
    },
    [onNotReady, showToast]
  );

  const send = useCallback(
    async (values, label) => {
      const before = statesRef.current;
      const next = new Map(before);
      values.forEach((v) => next.set(stateKey(v.functionClass, v.functionInstance), { ...v, lastUpdateTime: Date.now() }));
      setStates(next);
      pending.current += 1;
      setSync({ text: 'Sending…', error: false });
      try {
        await setTreeState(token, values);
        setSync({ text: `Updated ${new Date().toLocaleTimeString()}`, error: false });
        if (label) showToast(label);
      } catch (err) {
        setStates(before);
        setSync({ text: 'The last command failed', error: true });
        handleError(err, 'HubSpace did not accept that.');
      } finally {
        pending.current -= 1;
      }
    },
    [token, showToast, handleError]
  );

  const refresh = useCallback(
    async (signal) => {
      if (pending.current || holding.current) return;
      try {
        const data = await getTreeState(token, { signal });
        if (signal?.aborted || pending.current || holding.current) return;
        setStates((prev) => {
          const next = new Map(prev);
          (data.states || []).forEach((s) => next.set(stateKey(s.functionClass, s.functionInstance), s));
          return next;
        });
        setSync({ text: `Synced ${new Date().toLocaleTimeString()}`, error: false });
      } catch (err) {
        if (signal?.aborted) return;
        if (err?.status === 412) onNotReady?.();
        else setSync({ text: `Couldn’t sync: ${err.message}`, error: true });
      }
    },
    [token, onNotReady]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setInterval(() => refresh(controller.signal), POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refresh(controller.signal);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  const setColor = (hex, name) =>
    fns.rgb && send([...powerOnFirst(fns, states), ...switchMode(fns, 'color'), command(fns.rgb, { 'color-rgb': hexToRgb(hex) })], name ? `Color: ${name}` : 'Color set');

  const rgb = valueOf(states, fns.rgb)?.['color-rgb'];
  const currentHex = rgb ? rgbToHex(rgb) : '#ff2828';
  const tempRange = rangeOf(fns.temperature);
  const tempValue = valueOf(states, fns.temperature);
  const briRange = rangeOf(fns.brightness) || { min: 1, max: 100, step: 1 };
  const speedRange = rangeOf(fns.speed) || { min: 1, max: 10, step: 1 };

  const sendRaw = () => {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (err) {
      showToast(`Not valid JSON: ${err.message}`, true);
      return;
    }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    if (!list.length || !list.every((v) => v && typeof v === 'object' && v.functionClass)) {
      showToast('Each command needs a functionClass.', true);
      return;
    }
    send(
      list.map((v) => ({ functionClass: v.functionClass, functionInstance: v.functionInstance ?? null, value: v.value })),
      'Raw command sent'
    );
  };

  const allStates = [...states.values()].sort((a, b) =>
    stateKey(a.functionClass, a.functionInstance).localeCompare(stateKey(b.functionClass, b.functionInstance))
  );

  return (
    <div className="ct-grid">
      <div className="ct-stage">
        <section className="ui-card ct-panel ct-tree-card" aria-label="Tree">
          <div className="ct-tree-head">
            <div>
              <h2>{tree.device?.name || 'Tree'}</h2>
              <p className="ct-muted ct-small">{[tree.device?.manufacturer, tree.device?.model].filter(Boolean).join(' · ')}</p>
            </div>
            {fns.power && (
              <button
                type="button"
                className="ct-power"
                aria-pressed={isOn}
                aria-label={isOn ? 'Turn the tree off' : 'Turn the tree on'}
                onClick={() => send([command(fns.power, isOn ? 'off' : 'on')], isOn ? 'Tree off' : 'Tree on')}
              >
                <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
                  <path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
          <div className="ct-tree-viz">
            <TreePreview preview={previewOf(functions, fns, states)} />
          </div>
          <div className="ct-sync" role="status">
            {sync.text && (
              <span className={`ui-badge${sync.error ? ' ui-badge--danger' : ''}`}>
                <span className={`ui-dot ${sync.error ? 'ui-dot--danger' : 'ui-dot--success ui-dot--live'}`} aria-hidden="true" />
                {sync.text}
              </span>
            )}
          </div>
        </section>
        {fns.brightness && (
          <section className="ui-card ct-panel ct-brightness">
            <CommitSlider
              label="Brightness"
              value={valueOf(states, fns.brightness)}
              min={briRange.min}
              max={briRange.max}
              step={briRange.step}
              format={(v) => `${v}%`}
              holdRef={holding}
              onCommit={(v) => send([...powerOnFirst(fns, states), command(fns.brightness, v)])}
            />
          </section>
        )}
      </div>

      <div className="ct-controls">
        {modes.length > 0 && (
          <section className="ui-card ct-panel">
            {modes.length > 1 && (
              <div className="ui-segmented ct-tabs" role="tablist" aria-label="Light mode">
                {modes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={shownTab === m}
                    className="ui-segmented__item ct-tab"
                    onClick={() => setTab(m)}
                  >
                    {MODE_LABELS[m]}
                    {mode === m && <span className="ct-tab__dot" aria-label="(current)" />}
                  </button>
                ))}
              </div>
            )}

            {shownTab === 'white' && (
              <div role="tabpanel" aria-label="White">
                {fns.temperature && tempRange && (
                  <CommitSlider
                    label="Warm ↔ Cool"
                    value={tempValue}
                    min={tempRange.min}
                    max={tempRange.max}
                    step={tempRange.step || 100}
                    format={(v) => `${v}K`}
                    holdRef={holding}
                    onCommit={(v) => send([...powerOnFirst(fns, states), ...switchMode(fns, 'white'), command(fns.temperature, v)])}
                  />
                )}
                {fns.temperature && !tempRange && (
                  <div className="ui-segmented ct-chips">
                    {namesOf(fns.temperature).map((n) => (
                      <button
                        key={n}
                        type="button"
                        className="ui-segmented__item"
                        aria-pressed={mode === 'white' && String(tempValue) === n}
                        onClick={() => send([...powerOnFirst(fns, states), ...switchMode(fns, 'white'), command(fns.temperature, n)], `White ${n}`)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}
                {!fns.temperature && (
                  <button type="button" className="ui-btn ui-btn--secondary" onClick={() => send([...powerOnFirst(fns, states), ...switchMode(fns, 'white')], 'White')}>
                    Switch to white
                  </button>
                )}
              </div>
            )}

            {shownTab === 'color' && (
              <div role="tabpanel" aria-label="Color">
                <div className="ct-swatches">
                  {SWATCHES.map(([name, hex]) => (
                    <button
                      key={hex}
                      type="button"
                      className={`ct-swatch${mode === 'color' && currentHex === hex ? ' is-active' : ''}`}
                      style={{ background: hex }}
                      aria-label={name}
                      aria-pressed={mode === 'color' && currentHex === hex}
                      onClick={() => setColor(hex, name)}
                    />
                  ))}
                </div>
                <label className="ct-color-pick">
                  Any color
                  <input type="color" value={currentHex} onChange={(e) => setColor(e.target.value)} />
                </label>
              </div>
            )}

            {shownTab === 'sequence' && (
              <div role="tabpanel" aria-label="Effects">
                <div className="ct-effects">
                  {effects.map((e) => {
                    const active = mode === 'sequence' && effect?.group === e.group && effect?.name === e.name;
                    return (
                      <button
                        key={`${e.group}:${e.name}`}
                        type="button"
                        className="ct-effect"
                        aria-pressed={active}
                        onClick={() => send(effectCommands(fns, states, e), `Effect: ${pretty(e.name)}`)}
                      >
                        <span className="ct-effect__preview" style={{ backgroundImage: effectGradient(e.name) }} aria-hidden="true" />
                        <span className="ct-effect__name">{pretty(e.name)}</span>
                        {e.group !== 'preset' && <span className="ct-effect__group">{pretty(e.group)}</span>}
                      </button>
                    );
                  })}
                  {effects.length === 0 && <p className="ct-muted">This tree didn’t report any effects.</p>}
                </div>
                {fns.speed && (
                  <CommitSlider
                    label="Effect speed"
                    value={valueOf(states, fns.speed)}
                    min={speedRange.min}
                    max={speedRange.max}
                    step={speedRange.step}
                    holdRef={holding}
                    onCommit={(v) => send([command(fns.speed, v)])}
                  />
                )}
              </div>
            )}
          </section>
        )}

        <details className="ui-card ct-panel ct-details">
          <summary>
            <h3>All controls</h3>
            <span className="ct-muted ct-small">every function the tree reports</span>
          </summary>
          {uniqueFunctions(functions).map((f) => (
            <FunctionControl
              key={stateKey(f.functionClass, f.functionInstance)}
              fn={f}
              value={valueOf(states, f)}
              onSend={send}
            />
          ))}
          {functions.length === 0 && <p className="ct-muted">This device didn’t describe its functions.</p>}
          <h4>Send a raw command</h4>
          <p className="ct-muted ct-small">For anything not listed above. Sent to the tree exactly as written.</p>
          <textarea className="ui-textarea ct-raw" aria-label="Raw command" rows={4} spellCheck="false" value={rawText} onChange={(e) => setRawText(e.target.value)} />
          <div className="ct-actions">
            <button type="button" className="ui-btn ui-btn--secondary" onClick={sendRaw}>
              Send
            </button>
          </div>
          <h4>Current state</h4>
          <div className="ct-table-wrap">
            <table className="ui-table ct-table">
              <thead>
                <tr>
                  <th scope="col">Function</th>
                  <th scope="col">Instance</th>
                  <th scope="col">Value</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {allStates.map((s) => (
                  <tr key={stateKey(s.functionClass, s.functionInstance)}>
                    <td>{s.functionClass}</td>
                    <td>{s.functionInstance ?? '—'}</td>
                    <td>
                      <code>{typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value)}</code>
                    </td>
                    <td className="ct-muted">{s.lastUpdateTime ? new Date(s.lastUpdateTime).toLocaleTimeString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>

      {toast && (
        <div className={`ct-toast${toast.error ? ' is-error' : ''}`} role={toast.error ? 'alert' : 'status'} key={toast.at}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
