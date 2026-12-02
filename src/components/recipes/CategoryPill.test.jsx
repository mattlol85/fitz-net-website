import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CategoryPill from './CategoryPill';

describe('CategoryPill', () => {
  it('should render a plain label tinted by the category colour', () => {
    const { container } = render(<CategoryPill name="Baking" tabColor="coral" />);
    expect(screen.getByText('Baking')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(container.firstChild.style.getPropertyValue('--tint-h')).toBe('12');
  });

  it('should render a toggle button that reports whether it is selected', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<CategoryPill name="Mains" tabColor="rose" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Mains' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<CategoryPill name="Mains" tabColor="rose" onClick={onClick} active />);
    expect(screen.getByRole('button', { name: 'Mains' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('should show a count when given one', () => {
    render(<CategoryPill name="Desserts" tabColor="plum" count={3} onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Desserts 3' })).toBeInTheDocument();
  });
});
