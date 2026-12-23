import { render, screen, fireEvent, within } from '@testing-library/react';
import Styleguide from './Styleguide';

describe('Styleguide', () => {
  it('should render a heading for each section', () => {
    render(<Styleguide />);

    const sections = [
      'Colour',
      'Type scale',
      'Spacing',
      'Radius',
      'Shadow and focus',
      'Buttons',
      'Form fields',
      'Cards',
      'Badges and dots',
      'Alerts',
      'Page header and eyebrow',
      'Stats',
      'Table',
      'Segmented control',
      'Skeleton',
      'Empty state',
      'Dialog',
      'Layout helpers',
    ];
    sections.forEach((name) => {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Styleguide' })).toBeInTheDocument();
  });

  it('should switch the segmented control selection when an item is clicked', () => {
    render(<Styleguide />);

    const group = screen.getByRole('group', { name: 'Time range' });
    const week = within(group).getByRole('button', { name: 'Week' });
    const month = within(group).getByRole('button', { name: 'Month' });

    expect(week).toHaveAttribute('aria-pressed', 'true');
    expect(month).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(month);

    expect(month).toHaveAttribute('aria-pressed', 'true');
    expect(week).toHaveAttribute('aria-pressed', 'false');
  });

  it('should open the dialog and close it with Escape, returning focus to the opener', () => {
    render(<Styleguide />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    fireEvent.click(opener);

    const dialog = screen.getByRole('dialog', { name: 'Discard changes?' });
    expect(dialog).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('should close the dialog when the overlay is clicked', () => {
    const { container } = render(<Styleguide />);

    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }));
    fireEvent.click(container.querySelector('.ui-overlay'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
