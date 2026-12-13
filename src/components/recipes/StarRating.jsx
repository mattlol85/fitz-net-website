import React, { useId, useState } from 'react';
import '../../css/recipes/StarRating.css';

/** Recipes are rated out of three stars, in half-star steps (the API's limits). */
export const RATING_MAX = 3;
export const RATING_STEP = 0.5;

const STAR_PATH = 'M12 3.2l2.65 5.5 6.05.82-4.42 4.13 1.1 5.95L12 16.7l-5.38 2.9 1.1-5.95L3.3 9.52l6.05-.82L12 3.2Z';
const STARS = Array.from({ length: RATING_MAX }, (_, i) => i + 1);

/** "1 star", "2.5 stars". */
export const starsLabel = (value) => `${value} ${value === 1 ? 'star' : 'stars'}`;

/** How much of star `n` (1-based) a rating fills: 'full', 'half' or 'empty'. */
export function starFill(n, rating) {
  if (!rating) return 'empty';
  if (rating >= n) return 'full';
  return rating >= n - RATING_STEP ? 'half' : 'empty';
}

function Star({ fill }) {
  return (
    <span className={`star-rating__star star-rating__star--${fill}`} aria-hidden="true">
      <svg className="star-rating__outline" viewBox="0 0 24 24" focusable="false">
        <path d={STAR_PATH} />
      </svg>
      <span className="star-rating__fill">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d={STAR_PATH} />
        </svg>
      </span>
    </span>
  );
}

/**
 * Up to three stars in half-star steps. Without `onChange` it is a picture of the rating
 * (one `img` with a spoken label). With `onChange` it is a radio group: click the left or right
 * half of a star, or use the arrow keys; clicking the current rating again clears it.
 */
export default function StarRating({ value = null, onChange, label = 'Rating', size = 'md', disabled = false }) {
  const name = useId();
  const [hover, setHover] = useState(null);

  if (!onChange) {
    return (
      <span
        className={`star-rating star-rating--${size}`}
        role="img"
        aria-label={value ? `Rated ${value} out of ${RATING_MAX} stars` : 'Not rated'}
      >
        {STARS.map((n) => <Star key={n} fill={starFill(n, value)} />)}
      </span>
    );
  }

  const shown = hover ?? value;
  const pick = (next) => {
    if (!disabled) onChange(next);
  };

  return (
    <div
      className={`star-rating star-rating--${size} star-rating--input${disabled ? ' star-rating--disabled' : ''}`}
      role="radiogroup"
      aria-label={label}
      onMouseLeave={() => setHover(null)}
    >
      {STARS.map((n) => (
        <span key={n} className="star-rating__slot">
          <Star fill={starFill(n, shown)} />
          {[n - RATING_STEP, n].map((option) => (
            <label
              key={option}
              className={`star-rating__half star-rating__half--${option === n ? 'right' : 'left'}`}
              onMouseEnter={() => !disabled && setHover(option)}
            >
              <input
                type="radio"
                name={name}
                value={option}
                checked={value === option}
                disabled={disabled}
                aria-label={starsLabel(option)}
                onChange={() => pick(option)}
                // A radio that is already checked fires no change: a second click clears it.
                onClick={() => value === option && pick(null)}
              />
            </label>
          ))}
        </span>
      ))}
    </div>
  );
}
