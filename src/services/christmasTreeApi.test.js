import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from './christmasTreeApi';
import { DEMO_CODE, configureMock, handleRequest, resetMock } from './mocks/christmasTreeMock';
import { tokenFor } from '../components/recipes/recipeTestUtils';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function stubFetch(body = {}) {
  const fetchMock = vi.fn().mockImplementation(async () => json(body));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const last = (fetchMock) => {
  const [url, options] = fetchMock.mock.calls.at(-1);
  return {
    url: url.replace(/^.*?\/(christmas-tree)/, '/$1'),
    method: options.method || 'GET',
    body: options.body && JSON.parse(options.body),
    headers: options.headers,
  };
};

describe('christmasTreeApi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('should call each /christmas-tree endpoint with the token', async () => {
    const f = stubFetch({});
    await api.getTreeStatus('jwt');
    expect(last(f)).toMatchObject({ url: '/christmas-tree', method: 'GET' });
    expect(last(f).headers.Authorization).toBe('Bearer jwt');

    await api.loginToHubspace('jwt', 'me@example.com', 'pw');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/hubspace/login', method: 'POST', body: { email: 'me@example.com', password: 'pw' } });

    await api.submitHubspaceCode('jwt', '123456');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/hubspace/code', method: 'POST', body: { code: '123456' } });

    await api.unlinkHubspace('jwt');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/hubspace', method: 'DELETE' });

    await api.listHubspaceDevices('jwt');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/hubspace/devices', method: 'GET' });

    await api.selectTreeDevice('jwt', 'dev-1');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/device', method: 'PUT', body: { deviceId: 'dev-1' } });

    await api.getTree('jwt');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/tree', method: 'GET' });

    await api.getTreeState('jwt');
    expect(last(f)).toMatchObject({ url: '/christmas-tree/tree/state', method: 'GET' });

    const values = [{ functionClass: 'power', functionInstance: 'light-power', value: 'on' }];
    await api.setTreeState('jwt', values);
    expect(last(f)).toMatchObject({ url: '/christmas-tree/tree/state', method: 'PUT', body: { values } });
  });
});

describe('christmas tree mock', () => {
  const admin = tokenFor('changmin');
  const member = tokenFor('testuser');
  const outsider = tokenFor('lori');

  beforeEach(() => {
    configureMock({ latencyMs: 0 });
    resetMock();
  });

  it('should refuse users without CHRISTMAS_TREE and keep setup to admins', async () => {
    await expect(handleRequest('GET', '/christmas-tree', { token: outsider })).rejects.toMatchObject({ status: 403 });
    expect(await handleRequest('GET', '/christmas-tree', { token: member })).toMatchObject({ linked: false, canManage: false });
    await expect(
      handleRequest('POST', '/christmas-tree/hubspace/login', { token: member, body: { email: 'a@b.c', password: 'x' } })
    ).rejects.toMatchObject({ status: 403 });
    await expect(handleRequest('GET', '/christmas-tree/tree', { token: member })).rejects.toMatchObject({ status: 412 });
  });

  it('should link with the emailed code, choose the tree and remember commands', async () => {
    const pending = await handleRequest('POST', '/christmas-tree/hubspace/login', {
      token: admin,
      body: { email: 'me@example.com', password: 'pw' },
    });
    expect(pending).toMatchObject({ codePending: true, linked: false });
    await expect(handleRequest('POST', '/christmas-tree/hubspace/code', { token: admin, body: { code: '000000' } })).rejects.toMatchObject({
      status: 400,
    });
    const linked = await handleRequest('POST', '/christmas-tree/hubspace/code', { token: admin, body: { code: DEMO_CODE } });
    expect(linked).toMatchObject({ linked: true, hubspaceUsername: 'me@example.com', codePending: false });

    const { devices } = await handleRequest('GET', '/christmas-tree/hubspace/devices', { token: admin });
    expect(devices.map((d) => d.name)).toContain('Living Room Tree');
    const chosen = await handleRequest('PUT', '/christmas-tree/device', { token: admin, body: { deviceId: 'mock-tree-1' } });
    expect(chosen).toMatchObject({ deviceId: 'mock-tree-1', deviceName: 'Living Room Tree' });

    await handleRequest('PUT', '/christmas-tree/tree/state', {
      token: member,
      body: { values: [{ functionClass: 'power', functionInstance: 'light-power', value: 'off' }] },
    });
    const { states } = await handleRequest('GET', '/christmas-tree/tree/state', { token: member });
    expect(states.find((s) => s.functionClass === 'power').value).toBe('off');
    expect((await handleRequest('GET', '/christmas-tree', { token: member })).hubspaceUsername).toBeNull();
  });
});
