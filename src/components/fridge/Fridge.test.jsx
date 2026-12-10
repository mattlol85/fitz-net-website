import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Fridge, { sortItems } from './Fridge';
import { addDays, todayIso } from '../../utils/fridgeDates';

vi.mock('../../contexts/AuthContext', async () => (await import('../recipes/recipeTestUtils')).authModule('lori'));
vi.mock('../../services/fridgeApi', async () => {
  const mock = await import('../../services/mocks/fridgeMock');
  mock.configureMock({ latencyMs: 0 });
  const call = (method, path, options) => mock.handleRequest(method, path, options);
  const body = ({ name, quantity, expiresOn }) => ({ name, quantity: quantity || null, expiresOn });
  return {
    listFridgeItems: (token) => call('GET', '/fridge', { token }),
    createFridgeItem: (token, item) => call('POST', '/fridge', { token, body: body(item) }),
    updateFridgeItem: (token, id, item) => call('PUT', `/fridge/${id}`, { token, body: body(item) }),
    deleteFridgeItem: (token, id) => call('DELETE', `/fridge/${id}`, { token }),
  };
});

const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getByRole('rowheader').textContent);

describe('Pantry (Fridge)', () => {
  beforeEach(async () => {
    localStorage.clear();
    (await import('../../services/mocks/fridgeMock')).resetMock();
  });

  it('should list soonest expiry first and flag expired and soon items', async () => {
    render(<Fridge />);
    expect(await screen.findByRole('rowheader', { name: 'Greek yogurt' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Pantry' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['Greek yogurt', 'Spinach', 'Chicken thighs', 'Milk', 'Cheddar', 'Strawberry jam']);
    expect(screen.getByRole('columnheader', { name: /Expires/ })).toHaveAttribute('aria-sort', 'ascending');

    const yogurt = screen.getByRole('rowheader', { name: 'Greek yogurt' }).closest('tr');
    expect(yogurt).toHaveClass('fridge__row--expired');
    expect(within(yogurt).getByText('expired yesterday')).toBeInTheDocument();
    const spinach = screen.getByRole('rowheader', { name: 'Spinach' }).closest('tr');
    expect(spinach).toHaveClass('fridge__row--soon');
    expect(within(spinach).getByText('expires today')).toBeInTheDocument();
    expect(screen.getByText('1 expired')).toBeInTheDocument();
    expect(screen.getByText('2 expiring soon')).toBeInTheDocument();
  });

  it('should sort by a column, reverse it on a second click and remember the choice', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Fridge />);
    await screen.findByRole('rowheader', { name: 'Milk' });

    await user.click(screen.getByRole('button', { name: /^Name/ }));
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: /Expires/ })).toHaveAttribute('aria-sort', 'none');
    expect(rowNames()).toEqual(['Cheddar', 'Chicken thighs', 'Greek yogurt', 'Milk', 'Spinach', 'Strawberry jam']);

    await user.click(screen.getByRole('button', { name: /^Name/ }));
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'descending');
    expect(rowNames()[0]).toBe('Strawberry jam');

    unmount();
    render(<Fridge />);
    await screen.findByRole('rowheader', { name: 'Milk' });
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'descending');
  });

  it('should add an item that expires a week out by default', async () => {
    const user = userEvent.setup();
    render(<Fridge />);
    await screen.findByRole('rowheader', { name: 'Milk' });

    expect(screen.getByLabelText('Expires')).toHaveValue(addDays(todayIso(), 7));
    await user.type(screen.getByLabelText('Item'), 'Butter');
    await user.type(screen.getByLabelText('Quantity'), '1 block');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    const butter = (await screen.findByRole('rowheader', { name: 'Butter' })).closest('tr');
    expect(within(butter).getByText('1 block')).toBeInTheDocument();
    expect(within(butter).getByText('in 7 days')).toBeInTheDocument();
    // Milk expires in 6 days, Cheddar in 21: Butter lands between them.
    expect(rowNames().indexOf('Butter')).toBe(rowNames().indexOf('Milk') + 1);
    expect(screen.getByLabelText('Item')).toHaveValue('');
  });

  it('should edit a row in place', async () => {
    const user = userEvent.setup();
    render(<Fridge />);
    await user.click(await screen.findByRole('button', { name: 'Edit Milk' }));

    const name = screen.getByLabelText('Name for Milk');
    await user.clear(name);
    await user.type(name, 'Oat milk');
    const date = screen.getByLabelText('Expiration date for Milk');
    await user.clear(date);
    await user.type(date, addDays(todayIso(), -2));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const oat = (await screen.findByRole('rowheader', { name: 'Oat milk' })).closest('tr');
    expect(within(oat).getByText('expired 2 days ago')).toBeInTheDocument();
    expect(rowNames()[0]).toBe('Oat milk');
  });

  it('should delete an item after asking', async () => {
    const user = userEvent.setup();
    render(<Fridge />);
    await user.click(await screen.findByRole('button', { name: 'Delete Spinach' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Spinach?' });
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Spinach' })).not.toBeInTheDocument();
    expect(rowNames()).toHaveLength(5);
  });
});

describe('sortItems', () => {
  const items = [
    { id: '1', name: 'b', quantity: '10', expiresOn: '2026-12-02', createdAt: '2026-12-01T00:00:00Z' },
    { id: '2', name: 'A', quantity: null, expiresOn: '2026-12-01', createdAt: '2026-12-03T00:00:00Z' },
    { id: '3', name: 'c', quantity: '9', expiresOn: '2026-12-01', createdAt: '2026-12-02T00:00:00Z' },
  ];
  const ids = (sorted) => sorted.map((i) => i.id);

  it('should break ties by expiry and keep empty quantities last both ways', () => {
    expect(ids(sortItems(items, { key: 'expiresOn', dir: 'asc' }))).toEqual(['2', '3', '1']);
    expect(ids(sortItems(items, { key: 'name', dir: 'asc' }))).toEqual(['2', '1', '3']);
    expect(ids(sortItems(items, { key: 'quantity', dir: 'asc' }))).toEqual(['3', '1', '2']);
    expect(ids(sortItems(items, { key: 'quantity', dir: 'desc' }))).toEqual(['1', '3', '2']);
    expect(ids(sortItems(items, { key: 'createdAt', dir: 'desc' }))).toEqual(['2', '3', '1']);
  });
});
