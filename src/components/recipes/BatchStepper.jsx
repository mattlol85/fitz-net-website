import React from 'react';
import { validBatches } from '../../utils/groceryQuantities';
import '../../css/recipes/BatchStepper.css';

export const BATCH_STEP = 0.5;
export const BATCH_MAX = 20;

/** A batch count as a number: 1 for anything that isn't a valid amount. */
export const toBatches = (value) => (validBatches(value) ? Number(value) : 1);

/**
 * − 2× + : how many batches of a recipe to make, in half-batch steps from 0.5 to 20. A value the
 * grocery list allowed that isn't on the half steps (say 1.25) moves to the next step either way.
 */
export default function BatchStepper({ value, onChange, recipeTitle, size = 'md' }) {
  const batches = toBatches(value);
  const down = Math.max(BATCH_STEP, Math.ceil(batches / BATCH_STEP) * BATCH_STEP - BATCH_STEP);
  const up = Math.min(BATCH_MAX, Math.floor(batches / BATCH_STEP) * BATCH_STEP + BATCH_STEP);
  const shown = Number(batches.toPrecision(12));
  return (
    <div className={`batch-stepper batch-stepper--${size}`} role="group" aria-label={`Batches of ${recipeTitle}`}>
      <button
        type="button"
        className="batch-stepper__button"
        aria-label="Fewer batches"
        disabled={batches <= BATCH_STEP}
        onClick={() => onChange(String(down))}
      >
        −
      </button>
      <output className="batch-stepper__value" aria-live="polite">
        {shown}× <span className="batch-stepper__word">{shown === 1 ? 'batch' : 'batches'}</span>
      </output>
      <button
        type="button"
        className="batch-stepper__button"
        aria-label="More batches"
        disabled={batches >= BATCH_MAX}
        onClick={() => onChange(String(up))}
      >
        +
      </button>
    </div>
  );
}
