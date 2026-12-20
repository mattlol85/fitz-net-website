import React from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecipeBox from './RecipeBox';
import { renderBox, resetStore, stubObjectUrls, tokenFor } from './recipeTestUtils';

vi.mock('../../contexts/AuthContext', async () => (await import('./recipeTestUtils')).authModule('lori'));
vi.mock('../../services/recipesApi', async () => (await import('./recipeTestUtils')).recipesApiModule());

const openNew = async () => {
  renderBox(<RecipeBox />, '/recipes/new');
  await screen.findByRole('heading', { level: 1, name: 'New recipe' });
};

describe('RecipeForm', () => {
  beforeEach(async () => {
    await resetStore();
    stubObjectUrls();
  });

  it('should show validation problems inline and not save an empty form', async () => {
    await openNew();
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
    expect(await screen.findByText('Give the recipe a name.')).toBeInTheDocument();
    expect(screen.getByText('Add at least one ingredient.')).toBeInTheDocument();
    expect(screen.getByText('Write at least one step.')).toBeInTheDocument();
    expect(screen.getByLabelText('Recipe name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('location')).toHaveTextContent('/recipes/new');
    await userEvent.type(screen.getByLabelText('Recipe name'), 'x');
    expect(screen.queryByText('Give the recipe a name.')).not.toBeInTheDocument();
  });

  it('should flag an ingredient with details but no name', async () => {
    await openNew();
    await userEvent.type(screen.getByLabelText('Ingredient 1 quantity'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
    expect(await screen.findByText('This ingredient needs a name.')).toBeInTheDocument();
    expect(screen.getByLabelText('Ingredient 1 name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('should add an ingredient row when Enter is pressed and focus it', async () => {
    await openNew();
    const before = screen.getAllByLabelText(/^Ingredient \d+ name$/).length;
    await userEvent.type(screen.getByLabelText('Ingredient 1 name'), 'flour{Enter}');
    expect(screen.getAllByLabelText(/^Ingredient \d+ name$/)).toHaveLength(before + 1);
    expect(screen.getByLabelText('Ingredient 2 quantity')).toHaveFocus();
  });

  it('should reorder and remove ingredient rows', async () => {
    await openNew();
    await userEvent.type(screen.getByLabelText('Ingredient 1 name'), 'salt');
    await userEvent.type(screen.getByLabelText('Ingredient 2 name'), 'pepper');
    await userEvent.click(screen.getByRole('button', { name: 'Move ingredient 1 down' }));
    expect(screen.getByLabelText('Ingredient 1 name')).toHaveValue('pepper');
    expect(screen.getByLabelText('Ingredient 2 name')).toHaveValue('salt');
    expect(screen.getByRole('button', { name: 'Move ingredient 1 up' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove ingredient 1' }));
    expect(screen.getByLabelText('Ingredient 1 name')).toHaveValue('salt');
  });

  it('should add, reorder and remove steps', async () => {
    await openNew();
    await userEvent.type(screen.getByLabelText('Step 1'), 'First');
    await userEvent.type(screen.getByLabelText('Step 2'), 'Second');
    await userEvent.click(screen.getByRole('button', { name: 'Add step' }));
    expect(screen.getByLabelText('Step 3')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Move step 2 up' }));
    expect(screen.getByLabelText('Step 1')).toHaveValue('Second');
    await userEvent.click(screen.getByRole('button', { name: 'Remove step 3' }));
    expect(screen.queryByLabelText('Step 3')).not.toBeInTheDocument();
  });

  it('should independently toggle multiple categories', async () => {
    await openNew();
    const pills = within(screen.getByRole('group', { name: 'Categories' }));
    const mains = pills.getByRole('button', { name: 'Mains' });
    const sides = pills.getByRole('button', { name: 'Sides' });
    expect(mains).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(mains);
    await userEvent.click(sides);
    expect(mains).toHaveAttribute('aria-pressed', 'true');
    expect(sides).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(mains);
    expect(mains).toHaveAttribute('aria-pressed', 'false');
    expect(sides).toHaveAttribute('aria-pressed', 'true');
  });

  it('should save a full recipe with a photo and open it', async () => {
    await openNew();
    await userEvent.type(screen.getByLabelText('Recipe name'), 'Tart');
    const categories = within(screen.getByRole('group', { name: 'Categories' }));
    await userEvent.click(categories.getByRole('button', { name: 'Desserts' }));
    await userEvent.click(categories.getByRole('button', { name: 'Baking' }));
    await userEvent.type(screen.getByLabelText('Servings'), '8');
    await userEvent.type(screen.getByLabelText('Prep (min)'), '30');
    await userEvent.type(screen.getByLabelText('Cook (min)'), '35');
    await userEvent.type(screen.getByLabelText('Oven temp'), '375');
    await userEvent.type(screen.getByLabelText('Ingredient 1 quantity'), '200');
    await userEvent.type(screen.getByLabelText('Ingredient 1 unit'), 'g');
    await userEvent.type(screen.getByLabelText('Ingredient 1 name'), 'blueberries');
    await userEvent.type(screen.getByLabelText('Step 1'), 'Bake.');
    await userEvent.upload(screen.getByLabelText('Choose a photo'), new File(['x'], 'tart.png', { type: 'image/png' }));
    await screen.findByRole('img', { name: "Your recipe's photo" });
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Tart' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Quick facts' })).toHaveTextContent('Serves 8');
    expect(screen.getByRole('list', { name: 'Quick facts' })).toHaveTextContent('Oven 375°F');
    expect(screen.getByText('200 g')).toBeInTheDocument();

    const api = await import('../../services/recipesApi');
    const { items } = await api.listRecipes(tokenFor('lori'), { q: 'Tart' });
    expect(items[0].imageId).toBeTruthy();
    expect(items[0].categoryIds).toHaveLength(2);
    expect(screen.getByText('Desserts')).toBeInTheDocument();
    expect(screen.getByText('Baking')).toBeInTheDocument();
  });

  it('should remove the photo', async () => {
    await openNew();
    await userEvent.upload(screen.getByLabelText('Choose a photo'), new File(['x'], 'tart.png', { type: 'image/png' }));
    await screen.findByRole('img', { name: "Your recipe's photo" });
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByRole('button', { name: /Add a photo/ })).toBeInTheDocument();
  });

  it('should edit an existing recipe and keep the date added', async () => {
    const api = await import('../../services/recipesApi');
    const token = tokenFor('lori');
    const { items } = await api.listRecipes(token, { q: 'Banana' });
    const original = await api.getRecipe(token, items[0].id);
    renderBox(<RecipeBox />, `/recipes/${original.id}/edit`);
    const title = await screen.findByLabelText('Recipe name');
    await waitFor(() => expect(title).toHaveValue("Grandma's Banana Bread"));
    expect(screen.getAllByLabelText(/^Ingredient \d+ name$/)).toHaveLength(original.ingredients.length);
    expect(screen.getByLabelText('Oven temp')).toHaveValue(175);
    expect(screen.getByLabelText('Oven temperature unit')).toHaveValue('C');
    await userEvent.clear(title);
    await userEvent.type(title, 'Banana Loaf');
    await userEvent.selectOptions(screen.getByLabelText('Oven temperature unit'), 'F');
    await userEvent.clear(screen.getByLabelText('Oven temp'));
    await userEvent.type(screen.getByLabelText('Oven temp'), '350');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Banana Loaf' })).toBeInTheDocument();
    const saved = await api.getRecipe(token, original.id);
    expect(saved.createdAt).toBe(original.createdAt);
    expect(saved).toMatchObject({ ovenTemp: 350, ovenTempUnit: 'F', rating: original.rating });
  });

  it('should duplicate a recipe into a new one to tweak, leaving the original as it was', async () => {
    const api = await import('../../services/recipesApi');
    const token = tokenFor('lori');
    const { items } = await api.listRecipes(token, { q: 'Pancakes' });
    const original = await api.getRecipe(token, items[0].id);
    renderBox(<RecipeBox />, `/recipes/${original.id}/duplicate`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Duplicate recipe' })).toBeInTheDocument();
    const title = screen.getByLabelText('Recipe name');
    await waitFor(() => expect(title).toHaveValue('Sunday Buttermilk Pancakes (copy)'));
    expect(screen.getAllByLabelText(/^Ingredient \d+ name$/)).toHaveLength(original.ingredients.length);
    expect(screen.getAllByLabelText(/^Step \d+$/)).toHaveLength(original.instructions.length);
    await userEvent.clear(title);
    await userEvent.type(title, 'Blueberry Pancakes');
    await userEvent.type(screen.getByLabelText('Ingredient 1 note'), ', plus blueberries');
    await userEvent.click(screen.getByRole('button', { name: 'Save copy' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Blueberry Pancakes' })).toBeInTheDocument();
    const location = screen.getByTestId('location').textContent;
    expect(location).not.toBe(`/recipes/${original.id}`);
    const copyId = decodeURIComponent(location.replace('/recipes/', ''));
    const copy = await api.getRecipe(token, copyId);
    expect(copy).toMatchObject({
      categoryIds: original.categoryIds,
      servings: original.servings,
      instructions: original.instructions,
      rating: null,
    });
    expect(copy.ingredients[0].note).toContain('plus blueberries');
    expect(copy.imageId).toBeTruthy();
    expect(copy.imageId).not.toBe(original.imageId);
    // The original keeps its name, photo and rating.
    const after = await api.getRecipe(token, original.id);
    expect(after).toMatchObject({ title: original.title, imageId: original.imageId, rating: original.rating });
    expect(after.ingredients).toEqual(original.ingredients);
  });

  it('should go back to the original when duplicating is cancelled', async () => {
    const api = await import('../../services/recipesApi');
    const { items } = await api.listRecipes(tokenFor('lori'), { q: 'Pancakes' });
    renderBox(<RecipeBox />, `/recipes/${items[0].id}/duplicate`);
    await waitFor(() => expect(screen.getByLabelText('Recipe name')).toHaveValue('Sunday Buttermilk Pancakes (copy)'));
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', `/recipes/${items[0].id}`);
  });

  it('should say so and save nothing when the photo cannot be copied', async () => {
    const api = await import('../../services/recipesApi');
    vi.spyOn(api, 'copyRecipePhoto').mockRejectedValueOnce(new Error('Photo not found'));
    const create = vi.spyOn(api, 'createRecipe');
    const { items } = await api.listRecipes(tokenFor('lori'), { q: 'Pancakes' });
    renderBox(<RecipeBox />, `/recipes/${items[0].id}/duplicate`);
    await waitFor(() => expect(screen.getByLabelText('Recipe name')).toHaveValue('Sunday Buttermilk Pancakes (copy)'));
    await userEvent.click(screen.getByRole('button', { name: 'Save copy' }));
    expect(await screen.findByText(/The photo could not be copied \(Photo not found\)/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save copy' })).toBeEnabled();
  });

  it('should show the server message when saving fails', async () => {
    const api = await import('../../services/recipesApi');
    vi.spyOn(api, 'createRecipe').mockRejectedValueOnce(new Error('The kitchen is closed.'));
    await openNew();
    await userEvent.type(screen.getByLabelText('Recipe name'), 'Tart');
    await userEvent.type(screen.getByLabelText('Ingredient 1 name'), 'jam');
    await userEvent.type(screen.getByLabelText('Step 1'), 'Eat.');
    await userEvent.click(screen.getByRole('button', { name: 'Save recipe' }));
    expect(await screen.findByText('The kitchen is closed.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save recipe' })).toBeEnabled();
  });
});
