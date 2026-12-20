import React, { useEffect, useState } from 'react';
import { usePosture } from '../contexts/DevicePostureContext';
import '../css/DuoDevSimulator.css';

const OPTIONS = [
  { id: null, label: 'Real' },
  { id: 'cover', label: 'Cover' },
  { id: 'cover-wide', label: 'Cover wide' },
  { id: 'flat', label: 'Flat' },
  { id: 'book', label: 'Book' },
  { id: 'tabletop', label: 'Tabletop' },
];

/**
 * Dev-only floating posture switcher & translucent hinge guide for testing iPhone Duo
 * screen positions in a desktop browser. Activated by `?duo=<posture>` or `Alt+Shift+D`.
 */
export default function DuoDevSimulator({ forceVisible = false }) {
  const { posture, simulatedPosture, setSimulatedPosture, isBook, isTabletop } = usePosture();
  const [open, setOpen] = useState(() => forceVisible || Boolean(simulatedPosture));

  useEffect(() => {
    if (simulatedPosture) setOpen(true);
  }, [simulatedPosture]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) return null;

  return (
    <>
      {(isBook || isTabletop) && simulatedPosture && (
        <div
          className={`duo-sim-hinge duo-sim-hinge--${isBook ? 'vertical' : 'horizontal'}`}
          aria-hidden="true"
        >
          <span className="duo-sim-hinge__label">HINGE</span>
        </div>
      )}
      <aside className="duo-sim-bar" aria-label="iPhone Duo posture simulator">
        <span className="duo-sim-bar__badge">Duo: {posture}</span>
        <div className="duo-sim-bar__buttons" role="group" aria-label="Select posture">
          {OPTIONS.map((opt) => {
            const active = simulatedPosture === opt.id;
            return (
              <button
                key={opt.label}
                type="button"
                className={`duo-sim-bar__btn${active ? ' duo-sim-bar__btn--active' : ''}`}
                aria-pressed={active}
                onClick={() => setSimulatedPosture(opt.id)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="duo-sim-bar__close"
          aria-label="Hide Duo simulator"
          onClick={() => {
            setSimulatedPosture(null);
            setOpen(false);
          }}
        >
          ×
        </button>
      </aside>
    </>
  );
}
