import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getRecipe } from '../../services/recipesApi';
import { buildGroceryList, validBatches } from '../../utils/groceryQuantities';
import { ArrowLeftIcon } from './doodles';
import '../../css/recipes/GroceryList.css';

export default function GroceryList({ plan, version, onBatchesChange, onRemove }) {
  const { token } = useAuth();
  const recipeIds = JSON.stringify([...plan.keys()]);
  const requestKey = `${recipeIds}:${version}`;
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [checked, setChecked] = useState(new Set());

  useEffect(() => {
    const controller = new AbortController();
    const ids = JSON.parse(recipeIds);
    if (token && ids.length > 0) {
      Promise.allSettled(ids.map((id) => getRecipe(token, id, { signal: controller.signal })))
        .then((recipes) => {
          if (!controller.signal.aborted) setResult({ requestKey, attempt, recipes });
        });
    }
    return () => controller.abort();
  }, [token, recipeIds, requestKey, attempt]);

  const current = result?.requestKey === requestKey && result.attempt === attempt ? result.recipes : null;
  const valid = [...plan.values()].every(({ batches }) => validBatches(batches));
  const failed = current?.some((entry) => entry.status === 'rejected');
  const items = current && !failed && valid
    ? buildGroceryList(current.map(({ value: recipe }) => ({ recipe, batches: Number(plan.get(recipe.id).batches) })))
    : [];

  return (
    <div className="grocery-list">
      <Link to="/recipes" className="recipe-back"><ArrowLeftIcon size={18} /> Recipe box</Link>
      <h1>Grocery list</h1>
      {plan.size === 0 ? (
        <section className="grocery-list__panel">
          <p>Choose recipes in your recipe box to build a grocery list.</p>
          <Link to="/recipes" className="rb-button rb-button--primary">Choose recipes</Link>
        </section>
      ) : (
        <div className="grocery-list__layout">
          <section className="grocery-list__panel" aria-labelledby="grocery-recipes">
            <h2 id="grocery-recipes">Recipes to make</h2>
            <p>Use 0.5 for half a recipe or 2 for a double batch.</p>
            <ul className="grocery-list__recipes">
              {[...plan].map(([id, { title, batches }], index) => {
                const recipe = current?.[index]?.value;
                const name = recipe?.title || title;
                return (
                  <li className="grocery-list__recipe" key={id}>
                    <Link to={`/recipes/${encodeURIComponent(id)}`}>{name}</Link>
                    <label className="grocery-list__batches">
                      Batches
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={batches}
                        aria-label={`Batches for ${name}`}
                        aria-invalid={!validBatches(batches)}
                        onChange={(event) => onBatchesChange(id, event.target.value)}
                      />
                    </label>
                    <button type="button" className="rb-link-button" aria-label={`Remove ${name}`} onClick={() => onRemove(id)}>
                      Remove
                    </button>
                    {recipe?.servings && validBatches(batches) && (
                      <span className="grocery-list__servings">
                        Serves {Number((recipe.servings * Number(batches)).toPrecision(12))}
                      </span>
                    )}
                    {current?.[index]?.status === 'rejected' && (
                      <span className="grocery-list__error">Ingredients unavailable</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <Link to="/recipes" className="rb-button">Add recipes</Link>
          </section>
          <section className="grocery-list__panel" aria-labelledby="grocery-ingredients">
            <h2 id="grocery-ingredients">Ingredients to buy</h2>
            {!valid && <p role="alert">Enter a valid positive batch amount for each recipe.</p>}
            {!current && <p role="status">Loading ingredients…</p>}
            {failed && (
              <div role="alert">
                <p>Some recipes could not be loaded. Retry or remove any unavailable recipes.</p>
                <button type="button" className="rb-button" onClick={() => setAttempt((count) => count + 1)}>Try again</button>
              </div>
            )}
            {items.length > 0 && (
              <ul className="grocery-list__items">
                {items.map(({ key, quantity, unit, name, notes }) => {
                  const checkKey = JSON.stringify([key, quantity]);
                  return (
                    <li key={key}>
                      <label>
                        <input
                          type="checkbox"
                          checked={checked.has(checkKey)}
                          onChange={(event) => {
                            const isChecked = event.target.checked;
                            setChecked((previous) => {
                              const next = new Set(previous);
                              if (isChecked) next.add(checkKey);
                              else next.delete(checkKey);
                              return next;
                            });
                          }}
                        />
                        <span>
                          {[quantity, unit, name].filter(Boolean).join(' ')}
                          {notes.length > 0 && <small>{notes.join(' · ')}</small>}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
