import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import BatchStepper, { toBatches } from './BatchStepper';

const show = (value, onChange = vi.fn()) => {
  render(<BatchStepper value={value} onChange={onChange} recipeTitle="Pancakes" />);
  return onChange;
};

describe('BatchStepper', () => {
  it('should read anything that is not a positive amount as one batch', () => {
    expect(toBatches('2')).toBe(2);
    expect(toBatches('')).toBe(1);
    expect(toBatches('-1')).toBe(1);
    expect(toBatches(undefined)).toBe(1);
  });

  it('should show the batches and step by half a batch', async () => {
    const onChange = show('1');
    expect(screen.getByRole('group', { name: 'Batches of Pancakes' })).toHaveTextContent('1× batch');
    await userEvent.click(screen.getByRole('button', { name: 'More batches' }));
    expect(onChange).toHaveBeenLastCalledWith('1.5');
    await userEvent.click(screen.getByRole('button', { name: 'Fewer batches' }));
    expect(onChange).toHaveBeenLastCalledWith('0.5');
  });

  it('should move an amount between steps to the next step either way', async () => {
    const onChange = show('1.25');
    expect(screen.getByRole('group')).toHaveTextContent('1.25× batches');
    await userEvent.click(screen.getByRole('button', { name: 'Fewer batches' }));
    expect(onChange).toHaveBeenLastCalledWith('1');
    await userEvent.click(screen.getByRole('button', { name: 'More batches' }));
    expect(onChange).toHaveBeenLastCalledWith('1.5');
  });

  it('should stop at half a batch and at 20 batches', () => {
    show('0.5');
    expect(screen.getByRole('button', { name: 'Fewer batches' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More batches' })).toBeEnabled();
  });

  it('should not go past 20 batches', () => {
    show('20');
    expect(screen.getByRole('button', { name: 'More batches' })).toBeDisabled();
  });
});
