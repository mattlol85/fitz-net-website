import React, { useCallback, useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useRecipeBook } from '../../hooks/useRecipes';
import EmptyState from './EmptyState';
import GroceryList from './GroceryList';
import RecipeDetail from './RecipeDetail';
import RecipeForm from './RecipeForm';
import RecipeList from './RecipeList';
import RecipeSettings from './RecipeSettings';
// The one friendly heading font, self-hosted and only in this lazy chunk (no third-party requests).
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '../../css/recipes/RecipeBox.css';

/** Waits for the book (categories, title, colour) before showing a page that needs it. */
function NeedsBook({ bookState, children }) {
  if (bookState.data) return children(bookState.data);
  if (bookState.error) {
    return (
      <div className="rb-notice" role="alert">
        <p>{bookState.error}</p>
        <button type="button" className="rb-button" onClick={bookState.reload}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <p className="rb-loading" role="status">
      Opening your recipe box…
    </p>
  );
}

/**
 * Lori-Net's recipe box, mounted at /recipes/*. It owns the book, and a `version` that every save
 * or delete bumps so the lists and details refetch.
 *
 *   /recipes            the box: banner, search, grid
 *   /recipes/new        add a recipe          /recipes/:id/edit   edit one
 *   /recipes/:id        a recipe              /recipes/settings   the book and its categories
 *   /recipes/:id/duplicate  a new recipe that starts as a copy of one
 */
export default function RecipeBox() {
  const { user } = useAuth();
  const storageKey = user?.username ? `lori-grocery-plan:${user.username}` : null;
  return <RecipeBoxRoutes key={storageKey} storageKey={storageKey} />;
}

function RecipeBoxRoutes({ storageKey }) {
  const [version, setVersion] = useState(0);
  const onChanged = useCallback(() => setVersion((v) => v + 1), []);
  const bookState = useRecipeBook(version);
  const shared = { version, onChanged };
  const [groceryPlan, setGroceryPlan] = useState(() => {
    if (storageKey) {
      try {
        const entries = JSON.parse(localStorage.getItem(storageKey));
        return new Map(entries);
      } catch {
        // The plan can still be used in memory if storage is unavailable.
      }
    }
    return new Map();
  });

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify([...groceryPlan]));
    } catch {
      // Keep the current plan available when browser storage is unavailable.
    }
  }, [groceryPlan, storageKey]);

  // `batches` is what the card or recipe page was set to before the recipe was added.
  const toggleGroceryRecipe = (recipe, batches = '1') => setGroceryPlan((plan) => {
    const next = new Map(plan);
    if (next.has(recipe.id)) next.delete(recipe.id);
    else next.set(recipe.id, { title: recipe.title, batches: String(batches) });
    return next;
  });

  const removeGroceryRecipe = (id) => setGroceryPlan((plan) => {
    if (!plan.has(id)) return plan;
    const next = new Map(plan);
    next.delete(id);
    return next;
  });

  const changeBatches = (id, batches) => setGroceryPlan((plan) => {
    if (!plan.has(id)) return plan;
    return new Map(plan).set(id, { ...plan.get(id), batches });
  });

  return (
    <div className="recipe-box">
      <Routes>
        <Route index element={<RecipeList bookState={bookState} version={version} groceryPlan={groceryPlan} onToggleGroceryRecipe={toggleGroceryRecipe} onBatchesChange={changeBatches} />} />
        <Route path="grocery-list" element={<GroceryList plan={groceryPlan} version={version} onBatchesChange={changeBatches} onRemove={removeGroceryRecipe} />} />
        <Route path="new" element={<NeedsBook bookState={bookState}>{(book) => <RecipeForm book={book} {...shared} />}</NeedsBook>} />
        <Route path="settings" element={<NeedsBook bookState={bookState}>{(book) => <RecipeSettings book={book} {...shared} />}</NeedsBook>} />
        <Route path=":id" element={<NeedsBook bookState={bookState}>{(book) => (
          <RecipeDetail book={book} {...shared} groceryPlan={groceryPlan} onToggleGroceryRecipe={toggleGroceryRecipe} onRemoveGroceryRecipe={removeGroceryRecipe} onBatchesChange={changeBatches} />
        )}</NeedsBook>} />
        <Route path=":id/edit" element={<NeedsBook bookState={bookState}>{(book) => <RecipeForm book={book} {...shared} />}</NeedsBook>} />
        <Route path=":id/duplicate" element={<NeedsBook bookState={bookState}>{(book) => <RecipeForm book={book} {...shared} duplicate />}</NeedsBook>} />
        <Route
          path="*"
          element={
            <EmptyState variant="search" title="That page isn't in the box" text="Maybe it was moved.">
              <Link to="/recipes" className="rb-button rb-button--primary">
                Back to the recipe box
              </Link>
            </EmptyState>
          }
        />
      </Routes>
    </div>
  );
}
