import React, { useId } from 'react';

function PermissionCatalogue({
  available,
  pendingDelete,
  onDelete,
  onCancelDelete,
  newName,
  newDescription,
  onNameChange,
  onDescriptionChange,
  onCreate,
}) {
  const titleId = useId();
  const nameId = useId();
  const descriptionId = useId();

  return (
    <section className="ui-card admin-catalogue" aria-labelledby={titleId}>
      <header className="ui-card__header">
        <h2 id={titleId} className="ui-card__title">Permission catalogue</h2>
        <span className="ui-badge">{available.length}</span>
      </header>

      <div className="ui-card__body">
        {available.length === 0 ? (
          <div className="ui-empty">No permissions defined yet.</div>
        ) : (
          <ul className="admin-permissions-list">
            {available.map((p) => (
              <li key={p.name} className="admin-permission-row">
                <div className="admin-permission-info">
                  <span className="admin-permission-name">{p.name}</span>
                  {p.description && <span className="admin-permission-desc">{p.description}</span>}
                </div>
                {p.name !== 'ADMIN' && (
                  <button
                    type="button"
                    className={`ui-btn ui-btn--sm ${pendingDelete === p.name ? 'ui-btn--danger armed' : 'ui-btn--ghost'}`}
                    onClick={() => onDelete(p.name)}
                    onBlur={onCancelDelete}
                  >
                    {pendingDelete === p.name ? 'Confirm delete' : `Delete ${p.name}`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <form className="admin-permission-form" onSubmit={onCreate}>
          <div className="ui-field">
            <label className="ui-label" htmlFor={nameId}>Name</label>
            <input
              id={nameId}
              className="ui-input admin-permission-form__name"
              aria-label="New permission name"
              placeholder="NAME (e.g. RADARR)"
              value={newName}
              onChange={(e) => onNameChange(e.target.value)}
            />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor={descriptionId}>Description</label>
            <input
              id={descriptionId}
              className="ui-input"
              aria-label="New permission description"
              placeholder="Optional"
              value={newDescription}
              onChange={(e) => onDescriptionChange(e.target.value)}
            />
          </div>
          <button type="submit" className="ui-btn ui-btn--sm ui-btn--primary admin-permission-form__submit" disabled={!newName.trim()}>
            Add permission
          </button>
        </form>
      </div>
    </section>
  );
}

export default PermissionCatalogue;
