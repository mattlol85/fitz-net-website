import React from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecipeBox from './RecipeBox';
import { renderBox, resetStore, stubObjectUrls } from './recipeTestUtils';

vi.mock('../../contexts/AuthContext', async () => (await import('./recipeTestUtils')).authModule('lori'));
vi.mock('../../services/recipesApi', async () => (await import('./recipeTestUtils')).recipesApiModule());

describe('Grocery list', () => {
  beforeEach(async () => {
    localStorage.clear();
    await resetStore();
    stubObjectUrls();
  });

  it('should combine selected recipes, persist partial batches and scale the recipe detail', async () => {
    const user = userEvent.setup();
    const page = renderBox(<RecipeBox />);
    await user.click(await screen.findByRole('button', { name: 'Plan Garlic Butter Green Beans for the grocery list' }));
    await user.click(screen.getByRole('button', { name: 'Plan Lemon & Herb Roast Chicken for the grocery list' }));
    await user.click(screen.getByRole('link', { name: 'Grocery list (2)' }));
    expect(await screen.findByLabelText(/^6 tbsp butter/)).toBeInTheDocument();

    const beans = screen.getByRole('spinbutton', { name: 'Batches for Garlic Butter Green Beans' });
    await user.clear(beans);
    await user.type(beans, '0.5');
    const chicken = screen.getByRole('spinbutton', { name: 'Batches for Lemon & Herb Roast Chicken' });
    await user.clear(chicken);
    await user.type(chicken, '2');
    const butter = screen.getByLabelText(/^9 tbsp butter/);
    await user.click(butter);
    expect(butter).toBeChecked();

    page.unmount();
    renderBox(<RecipeBox />, '/recipes/grocery-list');
    expect(await screen.findByLabelText(/^9 tbsp butter/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Garlic Butter Green Beans' }));
    expect(await screen.findByText('250 g')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Quick facts' })).toHaveTextContent('Serves 2');
  });

  it('should remove a recipe and recalculate the list', async () => {
    const user = userEvent.setup();
    renderBox(<RecipeBox />);
    await user.click(await screen.findByRole('button', { name: 'Plan Garlic Butter Green Beans for the grocery list' }));
    await user.click(screen.getByRole('link', { name: 'Grocery list (1)' }));
    await user.click(screen.getByRole('button', { name: 'Remove Garlic Butter Green Beans' }));
    expect(screen.getByRole('link', { name: 'Choose recipes' })).toBeInTheDocument();
  });

  it('should add a recipe from its card with the batches set on the card, and change them there', async () => {
    const user = userEvent.setup();
    renderBox(<RecipeBox />);
    const beans = await screen.findByRole('group', { name: 'Batches of Garlic Butter Green Beans' });
    await user.click(within(beans).getByRole('button', { name: 'More batches' }));
    await user.click(within(beans).getByRole('button', { name: 'More batches' }));
    expect(beans).toHaveTextContent('2× batches');
    await user.click(screen.getByRole('button', { name: 'Plan Garlic Butter Green Beans for the grocery list' }));
    await user.click(within(beans).getByRole('button', { name: 'More batches' }));
    await user.click(screen.getByRole('link', { name: 'Grocery list (1)' }));
    expect(await screen.findByRole('spinbutton', { name: 'Batches for Garlic Butter Green Beans' })).toHaveValue(2.5);
  });

  it('should scale a recipe page with its own batches, and add it to the list with them', async () => {
    const user = userEvent.setup();
    renderBox(<RecipeBox />);
    await user.click(await screen.findByRole('link', { name: 'Garlic Butter Green Beans' }));
    await screen.findByRole('heading', { level: 1, name: 'Garlic Butter Green Beans' });
    const stepper = within(screen.getByRole('region', { name: 'Ingredients' })).getByRole('group', { name: 'Batches of Garlic Butter Green Beans' });
    await user.click(within(stepper).getByRole('button', { name: 'More batches' }));
    await user.click(within(stepper).getByRole('button', { name: 'More batches' }));
    expect(screen.getByText('Amounts for 2× this recipe.')).toBeInTheDocument();
    expect(screen.getByText('1000 g')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Quick facts' })).toHaveTextContent('Serves 8');

    await user.click(screen.getByRole('button', { name: 'Add to grocery list' }));
    await user.click(within(stepper).getByRole('button', { name: 'Fewer batches' }));
    await user.click(screen.getByRole('link', { name: 'View grocery list' }));
    expect(await screen.findByRole('spinbutton', { name: 'Batches for Garlic Butter Green Beans' })).toHaveValue(1.5);
  });
});
