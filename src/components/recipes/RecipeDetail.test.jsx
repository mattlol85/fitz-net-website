import React from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecipeBox from './RecipeBox';
import { renderBox, resetStore, stubObjectUrls, tokenFor } from './recipeTestUtils';

vi.mock('../../contexts/AuthContext', async () => (await import('./recipeTestUtils')).authModule('lori'));
vi.mock('../../services/recipesApi', async () => (await import('./recipeTestUtils')).recipesApiModule());

async function openPancakes() {
  const api = await import('../../services/recipesApi');
  const { items } = await api.listRecipes(tokenFor('lori'), { q: 'Pancakes' });
  renderBox(<RecipeBox />, `/recipes/${items[0].id}`);
  await screen.findByRole('heading', { level: 1, name: 'Sunday Buttermilk Pancakes' });
  return items[0];
}

describe('RecipeDetail', () => {
  beforeEach(async () => {
    await resetStore();
    stubObjectUrls();
  });

  it('should show the title, added date, category and facts', async () => {
    await openPancakes();
    expect(screen.getByText('Breakfast')).toBeInTheDocument();
    expect(screen.getByText(/Added Feb 8, 2026/)).toBeInTheDocument();
    const facts = screen.getByRole('list', { name: 'Quick facts' });
    expect(facts).toHaveTextContent('Serves 4');
    expect(facts).toHaveTextContent('Prep 10 min');
    expect(facts).toHaveTextContent('Cook 20 min');
    expect(facts).toHaveTextContent('Total 30 min');
  });

  it('should show the oven temperature beside the cook time', async () => {
    const api = await import('../../services/recipesApi');
    const { items } = await api.listRecipes(tokenFor('lori'), { q: 'Banana' });
    renderBox(<RecipeBox />, `/recipes/${items[0].id}`);
    await screen.findByRole('heading', { level: 1, name: "Grandma's Banana Bread" });
    const facts = within(screen.getByRole('list', { name: 'Quick facts' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(facts.slice(2, 4)).toEqual(['Cook 1 h', 'Oven 175°C']);
  });

  it('should leave the oven out when a recipe has no oven temperature', async () => {
    await openPancakes();
    expect(screen.getByRole('list', { name: 'Quick facts' })).not.toHaveTextContent('Oven');
  });

  it('should show ingredients as a checklist and the steps as a numbered list', async () => {
    await openPancakes();
    const ingredients = within(screen.getByRole('region', { name: 'Ingredients' }));
    expect(ingredients.getAllByRole('checkbox')).toHaveLength(8);
    expect(ingredients.getByText('all-purpose flour')).toBeInTheDocument();
    const steps = within(screen.getByRole('region', { name: 'Method' })).getAllByRole('listitem');
    expect(steps).toHaveLength(6);
    expect(steps[0]).toHaveTextContent('Whisk the flour');
  });

  it('should tick ingredients off for this visit and count them', async () => {
    await openPancakes();
    expect(screen.getByText('Tick things off as you cook.')).toBeInTheDocument();
    const boxes = within(screen.getByRole('region', { name: 'Ingredients' })).getAllByRole('checkbox');
    await userEvent.click(boxes[0]);
    await userEvent.click(boxes[3]);
    expect(boxes[0]).toBeChecked();
    expect(screen.getByText('2 of 8 ready')).toBeInTheDocument();
    await userEvent.click(boxes[0]);
    expect(screen.getByText('1 of 8 ready')).toBeInTheDocument();
  });

  it('should show each method step as a checkbox with its number and count the ones done', async () => {
    await openPancakes();
    const method = within(screen.getByRole('region', { name: 'Method' }));
    const steps = method.getAllByRole('checkbox');
    expect(steps).toHaveLength(6);
    expect(steps[0]).toHaveAccessibleName('Step 1');
    expect(steps[0]).toHaveAccessibleDescription(/Whisk the flour/);
    expect(method.getByText('Tick each step off when it’s done.')).toBeInTheDocument();
    await userEvent.click(steps[0]);
    await userEvent.click(steps[1]);
    expect(steps[0]).toBeChecked();
    expect(steps[0].closest('li')).toHaveClass('step--done');
    expect(method.getByText('2 of 6 steps done')).toBeInTheDocument();
    await userEvent.click(steps[1]);
    expect(method.getByText('1 of 6 steps done')).toBeInTheDocument();
    // Ticking steps leaves the ingredient checklist alone.
    expect(screen.getByText('Tick things off as you cook.')).toBeInTheDocument();
  });

  it('should load the photo with alt text', async () => {
    await openPancakes();
    expect(await screen.findByRole('img', { name: 'Photo of Sunday Buttermilk Pancakes' })).toBeInTheDocument();
  });

  it('should link to the editor', async () => {
    const recipe = await openPancakes();
    expect(screen.getByRole('link', { name: /Edit/ })).toHaveAttribute('href', `/recipes/${recipe.id}/edit`);
  });

  it('should link to a duplicate of the recipe', async () => {
    const recipe = await openPancakes();
    expect(screen.getByRole('link', { name: /Duplicate/ })).toHaveAttribute('href', `/recipes/${recipe.id}/duplicate`);
  });

  it('should ask before deleting, and keep the recipe when you say no', async () => {
    await openPancakes();
    await userEvent.click(screen.getByRole('button', { name: /Delete/ }));
    const dialog = screen.getByRole('dialog', { name: /Delete “Sunday Buttermilk Pancakes”\?/ });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Sunday Buttermilk Pancakes' })).toBeInTheDocument();
  });

  it('should delete after confirming and go back to the box', async () => {
    await openPancakes();
    await userEvent.click(screen.getByRole('button', { name: /Delete/ }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/recipes$/));
    expect(await screen.findByText('7 recipes · 7 categories')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sunday Buttermilk Pancakes' })).not.toBeInTheDocument();
  });

  it('should show the saved rating and change it with a half star', async () => {
    const recipe = await openPancakes();
    const stars = screen.getByRole('radiogroup', { name: 'Rate Sunday Buttermilk Pancakes' });
    expect(within(stars).getByRole('radio', { name: '3 stars' })).toBeChecked();
    expect(screen.getByText('3 of 3')).toBeInTheDocument();

    await userEvent.click(within(stars).getByRole('radio', { name: '1.5 stars' }));
    expect(within(stars).getByRole('radio', { name: '1.5 stars' })).toBeChecked();
    expect(await screen.findByText('Rating saved')).toBeInTheDocument();
    const api = await import('../../services/recipesApi');
    expect((await api.getRecipe(tokenFor('lori'), recipe.id)).rating).toBe(1.5);
  });

  it('should clear the rating with the Clear button or by clicking the same star again', async () => {
    const recipe = await openPancakes();
    const api = await import('../../services/recipesApi');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText('Rating cleared')).toBeInTheDocument();
    expect(screen.getByText('Rate it')).toBeInTheDocument();
    expect((await api.getRecipe(tokenFor('lori'), recipe.id)).rating).toBeNull();

    const half = screen.getByRole('radio', { name: '0.5 stars' });
    await userEvent.click(half);
    await waitFor(async () => expect((await api.getRecipe(tokenFor('lori'), recipe.id)).rating).toBe(0.5));
    await userEvent.click(half);
    await waitFor(async () => expect((await api.getRecipe(tokenFor('lori'), recipe.id)).rating).toBeNull());
    expect(half).not.toBeChecked();
  });

  it('should put the stars back and say why when the rating cannot be saved', async () => {
    const recipe = await openPancakes();
    const api = await import('../../services/recipesApi');
    await api.deleteRecipe(tokenFor('lori'), recipe.id);
    await userEvent.click(screen.getByRole('radio', { name: '1 star' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Recipe not found');
    expect(screen.getByRole('radio', { name: '3 stars' })).toBeChecked();
  });
});
