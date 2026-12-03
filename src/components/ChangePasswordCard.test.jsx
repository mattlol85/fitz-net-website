import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ChangePasswordCard from './ChangePasswordCard';

const renderCard = (props = {}) => {
  const onSubmit = props.onSubmit ?? vi.fn().mockResolvedValue({ success: true });
  const onCancel = props.onCancel ?? vi.fn();
  render(
    <ChangePasswordCard username="alice" temporaryPassword="temp-pass-1" onSubmit={onSubmit} onCancel={onCancel} />
  );
  return { onSubmit, onCancel, user: userEvent.setup() };
};

const fill = async (user, newPassword, confirm = newPassword) => {
  await user.type(screen.getByLabelText('New password'), newPassword);
  await user.type(screen.getByLabelText('Confirm new password'), confirm);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
};

describe('ChangePasswordCard', () => {
  it('should show the username and focus the new password field', () => {
    renderCard();

    expect(screen.getByRole('dialog', { name: 'Change your password' })).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveValue('alice');
    expect(screen.getByLabelText('New password')).toHaveFocus();
  });

  it('should submit a valid new password', async () => {
    const { onSubmit, user } = renderCard();

    await fill(user, 'brandNew123');

    expect(onSubmit).toHaveBeenCalledWith('brandNew123');
  });

  it('should reject a short password without calling the API', async () => {
    const { onSubmit, user } = renderCard();

    await fill(user, 'short');

    expect(screen.getByRole('alert')).toHaveTextContent('at least 8 characters');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should reject passwords that do not match', async () => {
    const { onSubmit, user } = renderCard();

    await fill(user, 'brandNew123', 'brandNew124');

    expect(screen.getByRole('alert')).toHaveTextContent('do not match');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should reject reusing the temporary password', async () => {
    const { onSubmit, user } = renderCard();

    await fill(user, 'temp-pass-1');

    expect(screen.getByRole('alert')).toHaveTextContent('different from the temporary one');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should show the API message and clear the fields when the change fails', async () => {
    const { user } = renderCard({
      onSubmit: vi.fn().mockResolvedValue({ success: false, message: 'Ask an admin to reset it again.' }),
    });

    await fill(user, 'brandNew123');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ask an admin to reset it again.');
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
  });

  it('should fall back to a generic message when the change throws', async () => {
    const { user } = renderCard({ onSubmit: vi.fn().mockRejectedValue(new Error('boom')) });

    await fill(user, 'brandNew123');

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not change your password');
  });

  it('should cancel', async () => {
    const { onCancel, user } = renderCard();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('should keep keyboard focus inside the card', async () => {
    const { user } = renderCard();

    // The last enabled control is Cancel while the form is empty; Tab wraps back to the first field.
    screen.getByRole('button', { name: 'Cancel' }).focus();
    await user.tab();
    expect(screen.getByLabelText('New password')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });
});
