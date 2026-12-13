import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import StarRating, { starFill, starsLabel } from './StarRating';

function Controlled({ initial = null, onChange = () => {} }) {
  const [value, setValue] = useState(initial);
  return (
    <StarRating
      value={value}
      label="Rate it"
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe('StarRating', () => {
  it('should fill whole and half stars from a rating', () => {
    expect([1, 2, 3].map((n) => starFill(n, 2.5))).toEqual(['full', 'full', 'half']);
    expect([1, 2, 3].map((n) => starFill(n, 0.5))).toEqual(['half', 'empty', 'empty']);
    expect([1, 2, 3].map((n) => starFill(n, null))).toEqual(['empty', 'empty', 'empty']);
  });

  it('should say star or stars', () => {
    expect(starsLabel(1)).toBe('1 star');
    expect(starsLabel(1.5)).toBe('1.5 stars');
  });

  it('should show a read-only rating as one labelled picture', () => {
    const { container, rerender } = render(<StarRating value={1.5} />);
    expect(screen.getByRole('img', { name: 'Rated 1.5 out of 3 stars' })).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.star-rating__star--full')).toHaveLength(1);
    expect(container.querySelectorAll('.star-rating__star--half')).toHaveLength(1);
    rerender(<StarRating value={null} />);
    expect(screen.getByRole('img', { name: 'Not rated' })).toBeInTheDocument();
  });

  it('should offer six half-star choices from 0.5 to 3', () => {
    render(<Controlled />);
    const names = screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'));
    expect(names).toEqual(['0.5 stars', '1 star', '1.5 stars', '2 stars', '2.5 stars', '3 stars']);
  });

  it('should pick a rating, and clear it when the same choice is clicked again', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: '2.5 stars' }));
    expect(onChange).toHaveBeenLastCalledWith(2.5);
    expect(screen.getByRole('radio', { name: '2.5 stars' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '2.5 stars' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('radio', { name: '2.5 stars' })).not.toBeChecked();
  });

  it('should ignore clicks while disabled', async () => {
    const onChange = vi.fn();
    render(<StarRating value={1} onChange={onChange} disabled />);
    await userEvent.click(screen.getByRole('radio', { name: '2 stars' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
