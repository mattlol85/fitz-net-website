import React, { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useRecipe } from '../../hooks/useRecipes';
import { deleteRecipe, rateRecipe } from '../../services/recipesApi';
import { scaleQuantity, validBatches } from '../../utils/groceryQuantities';
import { formatAdded, formatMinutes, formatOvenTemp, totalMinutes } from '../../utils/recipeFormat';
import { CopyIcon, PencilIcon, TrashIcon } from '../icons';
import BatchStepper from './BatchStepper';
import CategoryPill from './CategoryPill';
import ConfirmDialog from './ConfirmDialog';
import RecipePhoto from './RecipePhoto';
import StarRating, { RATING_MAX } from './StarRating';
import { ArrowLeftIcon, ClockIcon, HeartIcon, OvenIcon, PeopleIcon, SpoonIcon, WhiskIcon } from './doodles';
import '../../css/recipes/RecipeDetail.css';

function Fact({ icon, label, value }) {
  if (!value) return null;
  return (
    <li className="recipe-chip recipe-chip--lg">
      {icon}
      <span>
        <span className="recipe-chip__label">{label}</span> {value}
      </span>
    </li>
  );
}

/** A recipe's ingredient line: "2 cups all-purpose flour, sifted". */
function IngredientLine({ row, batches }) {
  const amount = [scaleQuantity(row.quantity, batches), row.unit].filter(Boolean).join(' ');
  return (
    <>
      {amount && <span className="ingredient__amount">{amount}</span>} <span className="ingredient__name">{row.name}</span>
      {row.note && <span className="ingredient__note">, {row.note}</span>}
    </>
  );
}

/**
 * The recipe's own rating, saved as soon as a star is picked. The stars move at once; if the save
 * fails they go back to the last saved rating and say why. Mounted per recipe (keyed by id).
 */
function RecipeRating({ recipe, onChanged }) {
  const { token } = useAuth();
  const [rating, setRating] = useState(recipe.rating ?? null);
  const [status, setStatus] = useState({ kind: 'idle', message: '' });
  const saved = useRef(recipe.rating ?? null);
  const latest = useRef(0);

  const change = async (next) => {
    const request = ++latest.current;
    setRating(next);
    setStatus({ kind: 'saving', message: '' });
    try {
      const result = await rateRecipe(token, recipe.id, next);
      saved.current = result?.rating ?? next;
      if (request !== latest.current) return;
      setStatus({ kind: 'saved', message: next ? 'Rating saved' : 'Rating cleared' });
      onChanged?.();
    } catch (err) {
      if (request !== latest.current) return;
      setRating(saved.current);
      setStatus({ kind: 'error', message: err.message || 'The rating could not be saved.' });
    }
  };

  return (
    <div className="recipe-rating">
      <span className="recipe-rating__label">
        {rating ? `${rating} of ${RATING_MAX}` : 'Rate it'}
      </span>
      <StarRating value={rating} onChange={change} label={`Rate ${recipe.title}`} size="lg" />
      {rating ? (
        <button type="button" className="recipe-rating__clear" onClick={() => change(null)}>
          Clear
        </button>
      ) : null}
      <span
        className={`recipe-rating__status${status.kind === 'error' ? ' recipe-rating__status--error' : ''}`}
        role={status.kind === 'error' ? 'alert' : 'status'}
      >
        {status.message}
      </span>
    </div>
  );
}

/** The ticked rows of one checklist for this visit, starting fresh when another recipe opens. */
function useTicks(id) {
  const [ticks, setTicks] = useState({ id, set: new Set() });
  const ticked = ticks.id === id ? ticks.set : new Set();
  const toggle = (index) =>
    setTicks((prev) => {
      const next = new Set(prev.id === id ? prev.set : []);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return { id, set: next };
    });
  return [ticked, toggle];
}

/**
 * /recipes/:id. The photo, title, facts and rating; ingredients and method steps as checklists to
 * tick while cooking (kept for this visit only); Edit, Duplicate and Delete (which asks first).
 * One column on a phone, ingredients beside the steps on a wide screen.
 */
export default function RecipeDetail({ book, version, onChanged, groceryPlan, onToggleGroceryRecipe, onRemoveGroceryRecipe, onBatchesChange }) {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, error, loading, reload } = useRecipe(id, version);
  // The hook keeps the previous recipe while the next one loads; never show it under another id.
  const recipe = data?.id === id ? data : null;
  const [ticked, toggle] = useTicks(id);
  const [stepsDone, toggleStep] = useTicks(id);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const categories = recipe ? book.categories.filter((category) => recipe.categoryIds.includes(category.id)) : [];
  const planned = groceryPlan?.get(id);
  // Batches for this visit until the recipe is on the grocery list; then the list's batches.
  const [draft, setDraft] = useState({ id, batches: '1' });
  const draftBatches = draft.id === id ? draft.batches : '1';
  const setDraftBatches = (next) => setDraft({ id, batches: next });
  const batchValue = planned ? planned.batches : draftBatches;
  const batches = validBatches(batchValue) ? Number(batchValue) : 1;
  const changeBatches = (next) => (planned && onBatchesChange ? onBatchesChange(id, next) : setDraftBatches(next));

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteRecipe(token, id);
      onRemoveGroceryRecipe?.(id);
      onChanged();
      navigate('/recipes', { replace: true });
    } catch (err) {
      setDeleting(false);
      setDeleteError(err.message || 'The recipe could not be deleted.');
    }
  };

  const back = (
    <Link to="/recipes" className="recipe-back">
      <ArrowLeftIcon size={18} /> Recipe box
    </Link>
  );

  if (!recipe) {
    return (
      <div className="recipe-detail">
        {back}
        {error ? (
          <div className="rb-notice" role="alert">
            <p>{error}</p>
            <button type="button" className="rb-button" onClick={reload}>
              Try again
            </button>
          </div>
        ) : (
          loading && <p className="rb-loading" role="status">Opening the recipe…</p>
        )}
      </div>
    );
  }

  const total = totalMinutes(recipe);
  const added = formatAdded(recipe.createdAt);
  const tickedCount = ticked.size;

  return (
    <div className="recipe-detail">
      <div className="recipe-detail__bar">
        {back}
        <div className="recipe-detail__actions">
          {onToggleGroceryRecipe && (
            <button
              type="button"
              className={`rb-button${planned ? ' rb-button--primary' : ''}`}
              aria-pressed={Boolean(planned)}
              onClick={() => {
                // Taking it off the list keeps the batches it had on the stepper.
                if (planned) setDraftBatches(planned.batches);
                onToggleGroceryRecipe(recipe, draftBatches);
              }}
            >
              {planned ? 'On grocery list' : 'Add to grocery list'}
            </button>
          )}
          {planned && <Link to="/recipes/grocery-list" className="rb-button">View grocery list</Link>}
          <Link to={`/recipes/${encodeURIComponent(recipe.id)}/edit`} className="rb-button">
            <PencilIcon size={16} /> Edit
          </Link>
          <Link to={`/recipes/${encodeURIComponent(recipe.id)}/duplicate`} className="rb-button">
            <CopyIcon size={16} /> Duplicate
          </Link>
          <button type="button" className="rb-button rb-button--danger-outline" onClick={() => setConfirming(true)}>
            <TrashIcon size={16} /> Delete
          </button>
        </div>
      </div>

      <article className="recipe-detail__card">
        <div className="recipe-detail__body">
          <div className="recipe-detail__side">
            <header className="recipe-detail__hero">
              <RecipePhoto imageId={recipe.imageId} tabColor={categories[0]?.tabColor} alt={`Photo of ${recipe.title}`} size="hero" tilt />
              <div className="recipe-detail__heading">
                <div className="recipe-detail__badges">
                  {categories.map((category) => <CategoryPill key={category.id} name={category.name} tabColor={category.tabColor} />)}
                  {added && (
                    <span className="added-badge">
                      <HeartIcon size={14} filled /> Added {added}
                    </span>
                  )}
                  {location.state?.saved && (
                    <span className="saved-flash" role="status">
                      Saved!
                    </span>
                  )}
                </div>
                <h1 className="recipe-detail__title">{recipe.title}</h1>
                <ul className="recipe-detail__facts" aria-label="Quick facts">
                  <Fact
                    icon={<PeopleIcon size={18} />}
                    label="Serves"
                    value={recipe.servings ? Number((recipe.servings * batches).toPrecision(12)) : ''}
                  />
                  <Fact icon={<WhiskIcon size={18} />} label="Prep" value={formatMinutes(recipe.prepMinutes)} />
                  <Fact icon={<SpoonIcon size={18} />} label="Cook" value={formatMinutes(recipe.cookMinutes)} />
                  <Fact icon={<OvenIcon size={18} />} label="Oven" value={formatOvenTemp(recipe)} />
                  {total && recipe.prepMinutes && recipe.cookMinutes ? (
                    <Fact icon={<ClockIcon size={18} />} label="Total" value={formatMinutes(total)} />
                  ) : null}
                </ul>
                <RecipeRating key={recipe.id} recipe={recipe} onChanged={onChanged} />
              </div>
            </header>
            <section className="recipe-detail__ingredients" aria-labelledby="ingredients-heading">
              <h2 id="ingredients-heading">Ingredients</h2>
              <BatchStepper recipeTitle={recipe.title} value={batchValue} onChange={changeBatches} />
              {batches !== 1 && <p className="recipe-detail__progress">Amounts for {batches}× this recipe.</p>}
              <p className="recipe-detail__progress" aria-live="polite">
                {tickedCount === 0 ? 'Tick things off as you cook.' : `${tickedCount} of ${recipe.ingredients.length} ready`}
              </p>
              <ul className="ingredient-list">
                {recipe.ingredients.map((row, index) => (
                  <li key={`${index}-${row.name}`}>
                    <label className={`ingredient${ticked.has(index) ? ' ingredient--done' : ''}`}>
                      <input type="checkbox" checked={ticked.has(index)} onChange={() => toggle(index)} />
                      <span className="ingredient__box" aria-hidden="true" />
                      <span className="ingredient__text">
                        <IngredientLine row={row} batches={batches} />
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <section className="recipe-detail__steps" aria-labelledby="steps-heading">
            <h2 id="steps-heading">Method</h2>
            <p className="recipe-detail__progress" aria-live="polite">
              {stepsDone.size === 0
                ? 'Tick each step off when it’s done.'
                : `${stepsDone.size} of ${recipe.instructions.length} steps done`}
            </p>
            <ol className="step-list">
              {recipe.instructions.map((text, index) => {
                const done = stepsDone.has(index);
                return (
                  <li key={`${index}-${text.slice(0, 12)}`} className={`step${done ? ' step--done' : ''}`}>
                    <label className="step__label">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleStep(index)}
                        aria-label={`Step ${index + 1}`}
                        aria-describedby={`step-${index}-text`}
                      />
                      <span className="step__box" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span id={`step-${index}-text`} className="step__text">
                        {text}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </article>

      {confirming && (
        <ConfirmDialog
          title={`Delete “${recipe.title}”?`}
          message="This removes the recipe and its photo from your box for good."
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={() => {
            setConfirming(false);
            setDeleteError('');
          }}
        />
      )}
    </div>
  );
}
