import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatAdded, formatMinutes, totalMinutes } from '../../utils/recipeFormat';
import { ingredientTerms, normalizeIngredient } from '../../utils/ingredientNormalizer';
import BatchStepper from './BatchStepper';
import CategoryPill from './CategoryPill';
import RecipePhoto from './RecipePhoto';
import StarRating from './StarRating';
import { ClockIcon, PeopleIcon } from './doodles';
import '../../css/recipes/RecipeCard.css';

/** The recipe's ingredient names that satisfy one of the searched-for ingredients. */
export function matchedIngredients(recipe, searched) {
  if (!searched?.length) return [];
  const wanted = searched.map(normalizeIngredient).filter(Boolean);
  return (recipe.ingredientNames || []).filter((name) => {
    const terms = ingredientTerms(name);
    return wanted.some((w) => terms.includes(w));
  });
}

/**
 * One recipe in the grid: photo, title (the card's link), its stars once rated, categories,
 * servings and total time chips, and the date it was added. While ingredient chips are active it lists the matching
 * ingredients, highlighted. With a grocery list it has a batch stepper and the Add button: the
 * batches go with the recipe when it's added, and change the list's batches once it's on it.
 */
export default function RecipeCard({ recipe, categories = [], searched, selected, batches, onToggleGroceryRecipe, onBatchesChange }) {
  const [draftBatches, setDraftBatches] = useState('1');
  const total = totalMinutes(recipe);
  const matches = matchedIngredients(recipe, searched);
  const added = formatAdded(recipe.createdAt);
  return (
    <article className="recipe-card">
      <RecipePhoto imageId={recipe.imageId} tabColor={categories[0]?.tabColor} size="card" />
      <div className="recipe-card__body">
        <div className="recipe-card__meta">
          {categories.map((category) => <CategoryPill key={category.id} name={category.name} tabColor={category.tabColor} size="sm" />)}
          {categories.length === 0 && <CategoryPill name="Uncategorized" tabColor="paper" size="sm" />}
        </div>
        <h3 className="recipe-card__title">
          <Link to={`/recipes/${encodeURIComponent(recipe.id)}`} className="recipe-card__link">
            {recipe.title}
          </Link>
        </h3>
        {recipe.rating ? <StarRating value={recipe.rating} size="sm" /> : null}
        {(recipe.servings || total) && (
          <ul className="recipe-card__chips" aria-label="Quick facts">
            {recipe.servings ? (
              <li className="recipe-chip">
                <PeopleIcon size={14} />
                <span>
                  {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}
                </span>
              </li>
            ) : null}
            {total ? (
              <li className="recipe-chip">
                <ClockIcon size={14} />
                <span>
                  <span className="rb-visually-hidden">Total time </span>
                  {formatMinutes(total)}
                </span>
              </li>
            ) : null}
          </ul>
        )}
        {matches.length > 0 && (
          <p className="recipe-card__matches">
            <span className="recipe-card__matches-label">Has </span>
            {matches.map((name, i) => (
              <React.Fragment key={name}>
                {i > 0 && ', '}
                <mark className="recipe-card__match">{name}</mark>
              </React.Fragment>
            ))}
          </p>
        )}
        {added && <p className="recipe-card__added">Added {added}</p>}
        {onToggleGroceryRecipe && (
          <div className="recipe-card__plan">
            <BatchStepper
              size="sm"
              recipeTitle={recipe.title}
              value={selected ? batches : draftBatches}
              onChange={(next) => (selected && onBatchesChange ? onBatchesChange(recipe.id, next) : setDraftBatches(next))}
            />
            <button
              type="button"
              className={`rb-button recipe-card__grocery${selected ? ' rb-button--primary' : ''}`}
              aria-label={`Plan ${recipe.title} for the grocery list`}
              aria-pressed={selected}
              onClick={() => {
                // Taking it off the list keeps the batches it had on the stepper.
                if (selected && batches) setDraftBatches(batches);
                onToggleGroceryRecipe(recipe, draftBatches);
              }}
            >
              {selected ? 'On grocery list' : 'Add to grocery list'}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
