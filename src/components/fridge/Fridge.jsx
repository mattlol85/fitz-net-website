import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { createFridgeItem, deleteFridgeItem, listFridgeItems, updateFridgeItem } from '../../services/fridgeApi';
import { addDays, daysUntil, formatAdded, formatDate, relativeLabel, todayIso, urgency } from '../../utils/fridgeDates';
import ConfirmDialog from '../recipes/ConfirmDialog';
// The recipe box's tokens, buttons and fields, so the pantry looks like the rest of Lori-Net.
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '../../css/recipes/RecipeBox.css';
import '../../css/fridge/Fridge.css';

/** A new item expires a week from today unless you change it. */
const DEFAULT_SHELF_DAYS = 7;
const SORT_STORAGE_KEY = 'lori-fridge-sort';
const DEFAULT_SORT = { key: 'expiresOn', dir: 'asc' };

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'expiresOn', label: 'Expires' },
  { key: 'createdAt', label: 'Added' },
];

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

/** The rows in the chosen order. Empty quantities always go last; ties fall back to expiry, then name. */
export function sortItems(items, { key, dir }) {
  const sign = dir === 'desc' ? -1 : 1;
  const byExpiry = (a, b) => a.expiresOn.localeCompare(b.expiresOn) || collator.compare(a.name, b.name);
  return [...items].sort((a, b) => {
    if (key === 'quantity' && Boolean(a.quantity) !== Boolean(b.quantity)) return a.quantity ? -1 : 1;
    const primary =
      key === 'name' || key === 'quantity'
        ? collator.compare(a[key] || '', b[key] || '')
        : String(a[key]).localeCompare(String(b[key]));
    return sign * primary || byExpiry(a, b);
  });
}

function loadSort() {
  try {
    const saved = JSON.parse(localStorage.getItem(SORT_STORAGE_KEY));
    if (COLUMNS.some((c) => c.key === saved?.key) && (saved.dir === 'asc' || saved.dir === 'desc')) return saved;
  } catch {
    // Fall back to the default order.
  }
  return DEFAULT_SORT;
}

const emptyDraft = (today) => ({ name: '', quantity: '', expiresOn: addDays(today, DEFAULT_SHELF_DAYS) });

/**
 * Lori-Net's pantry, at /pantry (the API calls it the fridge): what's in it and when each thing expires. Add items in the row
 * at the top, sort by any column, edit a row in place, delete what's eaten or thrown out.
 */
export default function Fridge() {
  const { token } = useAuth();
  const today = todayIso();
  const [list, setList] = useState({ items: null, error: '', loading: true });
  const [sort, setSort] = useState(loadSort);
  const [draft, setDraft] = useState(() => emptyDraft(today));
  const [adding, setAdding] = useState({ busy: false, error: '' });
  const [editing, setEditing] = useState(null); // { id, name, quantity, expiresOn, busy, error }
  const [deleting, setDeleting] = useState(null); // { item, busy, error }
  const nameRef = useRef(null);

  const load = useCallback(
    (signal) =>
      listFridgeItems(token, { signal }).then(
        (data) => !signal?.aborted && setList({ items: data.items, error: '', loading: false }),
        (err) => !signal?.aborted && setList((prev) => ({ ...prev, error: err.message || 'Could not open the pantry.', loading: false }))
      ),
    [token]
  );

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [token, load]);

  useEffect(() => {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(sort));
    } catch {
      // The order still works for this visit.
    }
  }, [sort]);

  const rows = useMemo(() => (list.items ? sortItems(list.items, sort) : []), [list.items, sort]);

  const toggleSort = (key) =>
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));

  const replaceItem = (item) => setList((prev) => ({ ...prev, items: prev.items.map((i) => (i.id === item.id ? item : i)) }));

  const onAdd = async (event) => {
    event.preventDefault();
    setAdding({ busy: true, error: '' });
    try {
      const item = await createFridgeItem(token, draft);
      setList((prev) => ({ ...prev, items: [...(prev.items || []), item] }));
      setDraft(emptyDraft(today));
      setAdding({ busy: false, error: '' });
      nameRef.current?.focus();
    } catch (err) {
      setAdding({ busy: false, error: err.message || 'Could not add that.' });
    }
  };

  const onSave = async (event) => {
    event.preventDefault();
    setEditing((prev) => ({ ...prev, busy: true, error: '' }));
    try {
      replaceItem(await updateFridgeItem(token, editing.id, editing));
      setEditing(null);
    } catch (err) {
      setEditing((prev) => ({ ...prev, busy: false, error: err.message || 'Could not save that.' }));
    }
  };

  const onDelete = async () => {
    setDeleting((prev) => ({ ...prev, busy: true, error: '' }));
    try {
      await deleteFridgeItem(token, deleting.item.id);
      setList((prev) => ({ ...prev, items: prev.items.filter((i) => i.id !== deleting.item.id) }));
      setDeleting(null);
    } catch (err) {
      setDeleting((prev) => ({ ...prev, busy: false, error: err.message || 'Could not delete that.' }));
    }
  };

  const counts = useMemo(() => {
    const c = { expired: 0, soon: 0 };
    (list.items || []).forEach((item) => {
      const u = urgency(daysUntil(item.expiresOn, today));
      if (u in c) c[u] += 1;
    });
    return c;
  }, [list.items, today]);

  const sortLabel = COLUMNS.find((c) => c.key === sort.key).label;

  return (
    <div className="recipe-box fridge">
      <div className="fridge__controls-pane">
        <header className="fridge__header">
          <h1>Pantry</h1>
          {list.items && list.items.length > 0 && (
            <p className="fridge__summary" role="status">
              {list.items.length} {list.items.length === 1 ? 'item' : 'items'}
              {counts.expired > 0 && <span className="fridge__pill fridge__pill--expired">{counts.expired} expired</span>}
              {counts.soon > 0 && <span className="fridge__pill fridge__pill--soon">{counts.soon} expiring soon</span>}
            </p>
          )}
        </header>

        <form className="fridge__add" onSubmit={onAdd} aria-label="Add to the pantry">
          <label className="fridge__field fridge__field--name">
            <span>Item</span>
            <input
              ref={nameRef}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              maxLength={80}
              placeholder="Milk"
              required
            />
          </label>
          <label className="fridge__field">
            <span>Quantity</span>
            <input
              value={draft.quantity}
              onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
              maxLength={40}
              placeholder="1 carton"
            />
          </label>
          <label className="fridge__field">
            <span>Expires</span>
            <input
              type="date"
              value={draft.expiresOn}
              onChange={(e) => setDraft({ ...draft, expiresOn: e.target.value })}
              required
            />
          </label>
          <button type="submit" className="rb-button rb-button--primary fridge__add-button" disabled={adding.busy}>
            {adding.busy ? 'Adding…' : 'Add'}
          </button>
          {adding.error && (
            <p className="form-error" role="alert">
              {adding.error}
            </p>
          )}
        </form>
      </div>

      <div className="fridge__list-pane">
        {list.error && (
          <div className="rb-notice" role="alert">
            <p>{list.error}</p>
            <button type="button" className="rb-button" onClick={() => load()}>
              Try again
            </button>
          </div>
        )}

      {list.loading && !list.items && (
        <p className="rb-loading" role="status">
          Opening the pantry…
        </p>
      )}

      {list.items && list.items.length === 0 && (
        <p className="fridge__empty">The pantry is empty. Add something above to start tracking it.</p>
      )}

      {rows.length > 0 && (
        <form onSubmit={onSave}>
          <table className="fridge__table">
            <caption className="fridge__caption">
              Pantry items, sorted by {sortLabel}, {sort.dir === 'asc' ? 'ascending' : 'descending'}
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((column) => {
                  const active = sort.key === column.key;
                  return (
                    <th key={column.key} scope="col" aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                      <button type="button" className={`fridge__sort${active ? ' is-active' : ''}`} onClick={() => toggleSort(column.key)}>
                        {column.label}
                        <span className="fridge__arrow" aria-hidden="true">
                          {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
                        </span>
                      </button>
                    </th>
                  );
                })}
                <th scope="col">
                  <span className="fridge__caption">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const days = daysUntil(item.expiresOn, today);
                const level = urgency(days);
                if (editing?.id === item.id) {
                  return (
                    <tr key={item.id} className={`fridge__row fridge__row--${level} is-editing`}>
                      <td data-label="Name">
                        <input
                          aria-label={`Name for ${item.name}`}
                          value={editing.name}
                          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                          maxLength={80}
                          required
                          autoFocus
                        />
                      </td>
                      <td data-label="Quantity">
                        <input
                          aria-label={`Quantity for ${item.name}`}
                          value={editing.quantity}
                          onChange={(e) => setEditing({ ...editing, quantity: e.target.value })}
                          maxLength={40}
                        />
                      </td>
                      <td data-label="Expires">
                        <input
                          type="date"
                          aria-label={`Expiration date for ${item.name}`}
                          value={editing.expiresOn}
                          onChange={(e) => setEditing({ ...editing, expiresOn: e.target.value })}
                          required
                        />
                      </td>
                      <td data-label="Added">{formatAdded(item.createdAt)}</td>
                      <td className="fridge__actions">
                        {/* Keyed so React never turns the clicked Edit button into this submit
                            button: the browser would then submit the form as that click's default. */}
                        <button key="save" type="submit" className="rb-button rb-button--primary rb-button--small" disabled={editing.busy}>
                          {editing.busy ? 'Saving…' : 'Save'}
                        </button>
                        <button key="cancel" type="button" className="rb-button rb-button--ghost rb-button--small" onClick={() => setEditing(null)} disabled={editing.busy}>
                          Cancel
                        </button>
                        {editing.error && (
                          <p className="form-error" role="alert">
                            {editing.error}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                }
                return (
                  <tr key={item.id} className={`fridge__row fridge__row--${level}`}>
                    <th scope="row" data-label="Name" className="fridge__name">
                      {item.name}
                    </th>
                    <td data-label="Quantity" className="fridge__quantity">
                      {item.quantity || <span className="fridge__none">—</span>}
                    </td>
                    <td data-label="Expires" className="fridge__expires">
                      <time dateTime={item.expiresOn}>{formatDate(item.expiresOn, today)}</time>
                      <span className={`fridge__badge fridge__badge--${level}`}>{relativeLabel(days)}</span>
                    </td>
                    <td data-label="Added" className="fridge__added">
                      {formatAdded(item.createdAt)}
                    </td>
                    <td className="fridge__actions">
                      <button
                        key="edit"
                        type="button"
                        className="rb-button rb-button--ghost rb-button--small"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => setEditing({ id: item.id, name: item.name, quantity: item.quantity || '', expiresOn: item.expiresOn, busy: false, error: '' })}
                      >
                        Edit
                      </button>
                      <button
                        key="delete"
                        type="button"
                        className="rb-button rb-button--danger-outline rb-button--small"
                        aria-label={`Delete ${item.name}`}
                        onClick={() => setDeleting({ item, busy: false, error: '' })}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </form>
      )}
      </div>

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.item.name}?`}
          message="It comes out of the pantry for good."
          busy={deleting.busy}
          error={deleting.error}
          onConfirm={onDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
