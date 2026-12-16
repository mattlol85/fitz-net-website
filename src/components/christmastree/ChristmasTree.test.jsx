import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ChristmasTree from './ChristmasTree';

const auth = vi.hoisted(() => ({ username: 'changmin' }));

vi.mock('../../contexts/AuthContext', async () => {
  const { tokenFor } = await import('../recipes/recipeTestUtils');
  return { useAuth: () => ({ user: { username: auth.username }, token: tokenFor(auth.username), hasPermission: () => true }) };
});

vi.mock('../../services/christmasTreeApi', async () => {
  const mock = await import('../../services/mocks/christmasTreeMock');
  const call = (method, path, options) => mock.handleRequest(method, path, options);
  return {
    getTreeStatus: (token) => call('GET', '/christmas-tree', { token }),
    loginToHubspace: (token, email, password) => call('POST', '/christmas-tree/hubspace/login', { token, body: { email, password } }),
    submitHubspaceCode: (token, code) => call('POST', '/christmas-tree/hubspace/code', { token, body: { code } }),
    unlinkHubspace: (token) => call('DELETE', '/christmas-tree/hubspace', { token }),
    listHubspaceDevices: (token) => call('GET', '/christmas-tree/hubspace/devices', { token }),
    selectTreeDevice: (token, deviceId) => call('PUT', '/christmas-tree/device', { token, body: { deviceId } }),
    getTree: (token) => call('GET', '/christmas-tree/tree', { token }),
    getTreeState: (token) => call('GET', '/christmas-tree/tree/state', { token }),
    setTreeState: (token, values) => call('PUT', '/christmas-tree/tree/state', { token, body: { values } }),
  };
});

vi.mock('./qrDecode', () => ({ decodeQr: vi.fn(async () => null), decodeQrFromFile: vi.fn(async () => null) }));

const mock = () => import('../../services/mocks/christmasTreeMock');

describe('ChristmasTree', () => {
  beforeEach(async () => {
    auth.username = 'changmin';
    const m = await mock();
    m.configureMock({ latencyMs: 0 });
    m.resetMock();
  });

  it('should tell users without ADMIN that the tree is not linked yet', async () => {
    auth.username = 'testuser';
    render(<ChristmasTree />);
    expect(await screen.findByText(/An admin needs to link it/)).toBeInTheDocument();
    expect(screen.queryByLabelText('HubSpace password')).not.toBeInTheDocument();
  });

  it('should walk an admin through linking HubSpace, the emailed code and finding the tree by its QR code', async () => {
    const user = userEvent.setup();
    render(<ChristmasTree />);

    await user.type(await screen.findByLabelText('HubSpace email'), 'me@example.com');
    await user.type(screen.getByLabelText('HubSpace password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Link account' }));

    await user.type(await screen.findByLabelText('Code'), '000000');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/didn.t work/);
    await user.clear(screen.getByLabelText('Code'));
    await user.type(screen.getByLabelText('Code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByRole('heading', { name: 'Find the tree' })).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Use Front Door as the tree' });
    await user.type(screen.getByLabelText('QR code identifier'), 'HS:A1B2-C3D4-E5F6-0718');
    expect(screen.getByRole('status')).toHaveTextContent('Matches “Living Room Tree”');
    const match = screen.getByRole('button', { name: 'Use Living Room Tree as the tree' });
    expect(within(match).getByText('QR match')).toBeInTheDocument();
    await user.click(match);

    expect(await screen.findByRole('heading', { name: 'Living Room Tree' })).toBeInTheDocument();
    expect(screen.getByText('me@example.com')).toBeInTheDocument();
  });

  it('should let a CHRISTMAS_TREE user switch the tree off, pick a colour and an effect', async () => {
    (await mock()).resetMock({ linked: true, deviceId: 'mock-tree-1' });
    auth.username = 'testuser';
    const user = userEvent.setup();
    render(<ChristmasTree />);

    const power = await screen.findByRole('button', { name: 'Turn the tree off' });
    expect(power).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Tree settings')).not.toBeInTheDocument();
    await user.click(power);
    expect(await screen.findByRole('button', { name: 'Turn the tree on' })).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('tab', { name: /Color/ }));
    await user.click(screen.getByRole('button', { name: 'Green' }));
    await waitFor(async () => {
      const { states } = await (await mock()).handleRequest('GET', '/christmas-tree/tree/state', { token: (await import('../recipes/recipeTestUtils')).tokenFor('testuser') });
      const get = (c) => states.find((s) => s.functionClass === c)?.value;
      expect(get('power')).toBe('on');
      expect(get('color-mode')).toBe('color');
      expect(get('color-rgb')).toEqual({ 'color-rgb': { r: 18, g: 199, b: 74 } });
    });
    expect(screen.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('tab', { name: /Effects/ }));
    await user.click(screen.getByRole('button', { name: /candy cane/i }));
    expect(screen.getByRole('button', { name: /candy cane/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('should roll a change back and say so when HubSpace refuses it', async () => {
    const m = await mock();
    m.resetMock({ linked: true, deviceId: 'mock-tree-1' });
    const user = userEvent.setup();
    render(<ChristmasTree />);
    const power = await screen.findByRole('button', { name: 'Turn the tree off' });

    const api = await import('../../services/christmasTreeApi');
    const set = vi.spyOn(api, 'setTreeState').mockRejectedValueOnce(Object.assign(new Error('HubSpace is down.'), { status: 502 }));
    await user.click(power);
    expect(await screen.findByText('HubSpace is down.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turn the tree off' })).toHaveAttribute('aria-pressed', 'true');
    set.mockRestore();
  });
});
