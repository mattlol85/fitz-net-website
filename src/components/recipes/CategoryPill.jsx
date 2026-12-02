import React from 'react';
import { categoryStyle } from '../../utils/recipeColors';
import '../../css/recipes/CategoryPill.css';

/**
 * A soft pastel pill tinted by a category's `tabColor`. With `onClick` it is a toggle button
 * (`active` -> aria-pressed) used by the filter row and the form's category picker; without, it is
 * a plain label on a card.
 */
export default function CategoryPill({ name, tabColor, count, active = false, onClick, size = 'md', children, ...rest }) {
  const className = `category-pill category-pill--${size}${active ? ' category-pill--active' : ''}`;
  const label = (
    <>
      <span className="category-pill__dot" aria-hidden="true" />
      <span className="category-pill__name">{children ?? name}</span>
      {typeof count === 'number' && <span className="category-pill__count">{count}</span>}
    </>
  );
  if (!onClick) {
    return (
      <span className={className} style={categoryStyle(tabColor)} {...rest}>
        {label}
      </span>
    );
  }
  return (
    <button type="button" className={className} style={categoryStyle(tabColor)} aria-pressed={active} onClick={onClick} {...rest}>
      {label}
    </button>
  );
}
