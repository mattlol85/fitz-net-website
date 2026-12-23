import React from 'react';

/**
 * One panel of a Joenet section: a shared `ui-card` with an optional title row. `flush` drops the
 * body padding so a table runs edge to edge inside the card.
 */
function JoenetCard({ title, actions, flush = false, className = '', children, ...rest }) {
  const classes = ['ui-card', 'joenet-card', flush && 'joenet-card--flush', className].filter(Boolean).join(' ');
  return (
    <section className={classes} {...rest}>
      {(title || actions) && (
        <header className="ui-card__header">
          {title && <h2 className="ui-card__title">{title}</h2>}
          {actions && <div className="ui-cluster joenet-card__actions">{actions}</div>}
        </header>
      )}
      <div className="ui-card__body">{children}</div>
    </section>
  );
}

export default JoenetCard;
