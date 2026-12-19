import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ChatSettings from './ChatSettings';
import { useAuth } from '../../contexts/AuthContext';
import * as api from '../../services/aiChatApi';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../services/aiChatApi', () => ({
  getInferenceAccess: vi.fn(),
  createInferenceKey: vi.fn(),
  revokeInferenceKey: vi.fn(),
  setCommunityAccess: vi.fn(),
}));

const access = {
  keys: [], usedRequests: 9, dailyLimit: 50, resetsAt: '2026-12-19T00:00:00Z',
  communityOptIn: false, poolIds: ['private'],
};
const key = { id: 'k1', name: 'Laptop', scopes: ['models:read', 'chat:write'], createdAt: '2026-12-18T00:00:00Z' };
const secret = 'fixture-only-one-time-key';
const page = () => <ChatSettings settings={{}} presets={{ items: [] }} />;

async function open() {
  const user = userEvent.setup();
  const { rerender } = render(page());
  await user.click(screen.getByRole('button', { name: 'Chat settings' }));
  await user.click(screen.getByRole('button', { name: 'API keys, usage & privacy' }));
  return { user, rerender };
}

async function issue(user) {
  await user.type(await screen.findByRole('textbox', { name: 'Key name' }), '  Laptop  ');
  await user.click(screen.getByRole('button', { name: 'Create key' }));
  await screen.findByText(secret);
}

describe('personal API access', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ token: 'token-a', user: { username: 'Alice' } });
    api.getInferenceAccess.mockResolvedValue(access);
    api.createInferenceKey.mockResolvedValue({ key, secret });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('should show usage, reset, empty states and Copilot connection instructions', async () => {
    const { user } = await open();
    expect(await screen.findByText(/No API keys yet/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '9');
    expect(screen.getByText('9 / 50')).toBeInTheDocument();
    expect(screen.getByText(/^Resets/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create key' })).toBeDisabled();
    await user.click(screen.getByText('Connect VS Code Copilot'));
    expect(screen.getByText('https://ai.fitznet.org/v1/chat/completions')).toBeVisible();
    expect(screen.getByText('fitz-auto')).toBeVisible();
    expect(screen.getAllByText('fitz-agent').length).toBeGreaterThan(0);
    expect(screen.getByText('Authorization: Bearer <key>')).toBeVisible();
  });

  it('should show and copy the secret once without persisting it and require confirmation to revoke', async () => {
    const { user } = await open();
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await issue(user);
    expect(api.createInferenceKey).toHaveBeenCalledWith('token-a', 'Laptop');
    await user.click(screen.getByRole('button', { name: 'Copy key' }));
    expect(await navigator.clipboard.readText()).toBe(secret);
    expect(JSON.stringify(write.mock.calls)).not.toContain(secret);
    await user.click(screen.getByRole('button', { name: 'Hide key' }));
    expect(screen.queryByText(secret)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Revoke Laptop' }));
    expect(api.revokeInferenceKey).not.toHaveBeenCalled();
    api.revokeInferenceKey.mockResolvedValue({ ...access, keys: [{ ...key, revokedAt: '2026-12-19T00:00:00Z' }] });
    await user.click(screen.getByRole('button', { name: 'Confirm revocation' }));
    expect(api.revokeInferenceKey).toHaveBeenCalledWith('token-a', key.id);
    expect(await screen.findByText(/^Revoked/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Revoke/ })).toBeNull();
  });

  it('should clear all secrets and labels before switching accounts', async () => {
    const { user, rerender } = await open();
    await issue(user);
    expect(screen.getByText('Laptop')).toBeVisible();
    useAuth.mockReturnValue({ token: 'token-b', user: { username: 'Bob' } });
    rerender(page());
    expect(screen.queryByText(secret)).toBeNull();
    expect(screen.queryByText('Laptop')).toBeNull();
    await screen.findByText(/No API keys yet/);
    expect(api.getInferenceAccess).toHaveBeenLastCalledWith('token-b', expect.anything());
  });

  it('should require explicit consent and only show confirmed changes to pool access', async () => {
    const { user } = await open();
    const checkbox = await screen.findByRole('checkbox', { name: 'Allow community workers' });
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveAccessibleDescription(/operators may see prompts and source code/);
    expect(api.setCommunityAccess).not.toHaveBeenCalled();
    api.setCommunityAccess.mockRejectedValueOnce(new Error('no response'));
    await user.click(checkbox);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save');
    expect(checkbox).not.toBeChecked();
    api.setCommunityAccess.mockResolvedValueOnce({ ...access, poolIds: ['private', 'community'], communityOptIn: true });
    await user.click(checkbox);
    await waitFor(() => expect(checkbox).toBeChecked());
    expect(screen.getByText(/private, community/)).toBeVisible();
    api.setCommunityAccess.mockResolvedValueOnce(access);
    await user.click(checkbox);
    await waitFor(() => expect(checkbox).not.toBeChecked());
    expect(api.setCommunityAccess).toHaveBeenLastCalledWith('token-a', false);
  });

  it('should allow retry after load failure and avoid displaying arbitrary error payloads', async () => {
    api.getInferenceAccess.mockRejectedValueOnce(new Error(secret));
    const { user } = await open();
    expect(await screen.findByRole('alert')).not.toHaveTextContent(secret);
    await user.click(screen.getByRole('button', { name: 'Refresh access' }));
    expect(await screen.findByText(/No API keys yet/)).toBeInTheDocument();
  });
});
