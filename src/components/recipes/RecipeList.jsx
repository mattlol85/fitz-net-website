import React, { useCallback, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useIngredientIndex, useRecipeList } from '../../hooks/useRecipes';
import { coverStyle } from '../../utils/recipeColors';
import { countLabel } from '../../utils/recipeFormat';
import { PlusIcon } from '../icons';
import EmptyState from './EmptyState';
import RecipeCard from './RecipeCard';
import RecipeSearch from './RecipeSearch';
import { SlidersIcon, SpoonIcon, WhiskIcon } from './doodles';
import '../../css/recipes/RecipeList.css';

const UNCATEGORIZED = 'uncategorized';
const EMPTY_CATEGORIES = [];

/**
 * The recipe box home (/recipes): the book's banner, the search bar and category filters, and a
 * grid of recipe cards. The search lives in the URL (`?q=&ingredient=egg&ingredient=flour&category=<id>`)
 * so it can be shared and survives a reload.
 */
export default function RecipeList({ bookState, version, groceryPlan, onToggleGroceryRecipe, onBatchesChange }) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const legacyCategory = params.get('chapter');
  const requestedCategory = params.get('category') || (legacyCategory === 'unsorted' ? UNCATEGORIZED : legacyCategory) || '';
  const ingredients = params.getAll('ingredient');

  const book = bookState.data;
  const categories = book?.categories || EMPTY_CATEGORIES;
  const knownCategory = categories.some((category) => category.id === requestedCategory);
  const categoryId = !book || knownCategory || requestedCategory === UNCATEGORIZED ? requestedCategory : '';
  const { data: list, error, loading, reload } = useRecipeList({ ingredients, q, categoryId }, version);
  const { data: ingredientIndex } = useIngredientIndex(version);

  const change = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if ('q' in patch) patch.q ? next.set('q', patch.q) : next.delete('q');
          if ('categoryId' in patch) {
            next.delete('chapter');
            patch.categoryId ? next.set('category', patch.categoryId) : next.delete('category');
          }
          if ('ingredients' in patch) {
            next.delete('ingredient');
            patch.ingredients.forEach((name) => next.append('ingredient', name));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const items = list?.items || [];

  const filtered = Boolean(q || ingredients.length || categoryId);
  const clear = () => setParams({}, { replace: true });
  const bookEmpty = book && book.recipeCount === 0 && !filtered;

  return (
    <div className="recipe-list">
      <div className="recipe-list__controls-pane">
        <header className="recipe-banner" style={coverStyle(book?.coverColor)}>
          <WhiskIcon className="recipe-banner__doodle recipe-banner__doodle--whisk" size={64} />
          <SpoonIcon className="recipe-banner__doodle recipe-banner__doodle--spoon" size={56} />
          <div className="recipe-banner__text">
            <h1 className="recipe-banner__title">{book ? book.title : 'Recipe box'}</h1>
            <p className="recipe-banner__count">
              {book ? `${countLabel(book.recipeCount, 'recipe')} · ${countLabel(categories.length, 'category', 'categories')}` : ' '}
            </p>
          </div>
          <div className="recipe-banner__actions">
            {groceryPlan && (
              <Link to="/recipes/grocery-list" className="rb-button">
                Grocery list{groceryPlan.size > 0 && ` (${groceryPlan.size})`}
              </Link>
            )}
            <Link to="/recipes/settings" className="rb-icon-button" aria-label="Book settings" title="Book settings">
              <SlidersIcon size={20} />
            </Link>
            <Link to="/recipes/new" state={{ categoryIds: knownCategory ? [categoryId] : [] }} className="rb-button rb-button--primary">
              <PlusIcon size={18} /> Add recipe
            </Link>
          </div>
        </header>

        {!bookEmpty && !(bookState.error && !book) && (
          <RecipeSearch
            q={q}
            ingredients={ingredients}
            categoryId={categoryId}
            categories={categories}
            total={book?.recipeCount}
            ingredientIndex={ingredientIndex}
            onChange={change}
          />
        )}
      </div>

      <div className="recipe-list__results-pane">
        {bookState.error && !book ? (
          <div className="rb-notice" role="alert">
            <p>{bookState.error}</p>
            <button type="button" className="rb-button" onClick={bookState.reload}>
              Try again
            </button>
          </div>
        ) : bookEmpty ? (
          <EmptyState title="Your recipe box is empty" text="Add your first recipe and it will live here, ready to search. 🍓">
            <Link to="/recipes/new" className="rb-button rb-button--primary">
              <PlusIcon size={18} /> Add your first recipe
            </Link>
          </EmptyState>
        ) : (
          <>
            <div className="recipe-list__status" aria-live="polite">
              {!loading && !error && list && (
                <p>
                  {countLabel(items.length, 'recipe')}
                  {filtered && (
                    <>
                      {' '}
                      found{' '}
                      <button type="button" className="rb-link-button" onClick={clear}>
                        Clear filters
                      </button>
                    </>
                  )}
                </p>
              )}
            </div>

            {error && !list ? (
              <div className="rb-notice" role="alert">
                <p>{error}</p>
                <button type="button" className="rb-button" onClick={reload}>
                  Try again
                </button>
              </div>
            ) : !list ? (
              <ul className="recipe-grid recipe-grid--loading" aria-busy="true" aria-label="Loading recipes">
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} className="recipe-skeleton" />
                ))}
              </ul>
            ) : items.length === 0 ? (
              <EmptyState variant="search" title="No recipes match" text="Try fewer ingredients or a different word.">
                <button type="button" className="rb-button" onClick={clear}>
                  Clear filters
                </button>
              </EmptyState>
            ) : (
              <ul className={`recipe-grid${loading ? ' recipe-grid--refreshing' : ''}`}>
                {items.map((recipe) => (
                  <li key={recipe.id}>
                    <RecipeCard
                      recipe={recipe}
                      categories={recipe.categoryIds.map((id) => categoriesById.get(id)).filter(Boolean)}
                      searched={ingredients}
                      selected={groceryPlan?.has(recipe.id)}
                      batches={groceryPlan?.get(recipe.id)?.batches}
                      onToggleGroceryRecipe={onToggleGroceryRecipe}
                      onBatchesChange={onBatchesChange}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
