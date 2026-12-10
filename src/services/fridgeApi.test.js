import { afterEach, describe, expect, it, vi } from 'vitest';
import * as api from './fridgeApi';
import { configureMock, handleRequest, resetMock } from './mocks/fridgeMock';
import { tokenFor } from '../components/recipes/recipeTestUtils';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function stubFetch(body = {}) {
  const fetchMock = vi.fn().mockImplementation(async () => json(body));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const last = (fetchMock) => {
  const [url, options] = fetchMock.mock.calls.at(-1);
  return { url: url.replace(/^.*?\/(fridge)/, '/$1'), method: options.method || 'GET', body: options.body && JSON.parse(options.body), headers: options.headers };
};

describe('fridgeApi', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('should call each /fridge endpoint with the token', async () => {
    const f = stubFetch({ items: [], total: 0 });
    await api.listFridgeItems('jwt');
    expect(last(f)).toMatchObject({ url: '/fridge', method: 'GET' });
    expect(last(f).headers.Authorization).toBe('Bearer jwt');

    await api.createFridgeItem('jwt', { name: 'Milk', quantity: '', expiresOn: '2026-12-10', busy: true });
    expect(last(f)).toMatchObject({ url: '/fridge', method: 'POST', body: { name: 'Milk', quantity: null, expiresOn: '2026-12-10' } });

    await api.updateFridgeItem('jwt', 'a/b', { name: 'Milk', quantity: '1', expiresOn: '2026-12-11' });
    expect(last(f)).toMatchObject({ url: '/fridge/a%2Fb', method: 'PUT', body: { name: 'Milk', quantity: '1', expiresOn: '2026-12-11' } });

    await api.deleteFridgeItem('jwt', 'x');
    expect(last(f)).toMatchObject({ url: '/fridge/x', method: 'DELETE' });
  });
});

describe('fridge mock', () => {
  configureMock({ latencyMs: 0 });
  afterEach(() => resetMock());

  it('should keep each fridge private and list soonest expiry first', async () => {
    const lori = tokenFor('lori');
    const other = tokenFor('changmin');
    const { items } = await handleRequest('GET', '/fridge', { token: lori });
    expect(items.map((i) => i.expiresOn)).toEqual([...items.map((i) => i.expiresOn)].sort());
    expect(items[0]).not.toHaveProperty('ownerUsername');
    expect((await handleRequest('GET', '/fridge', { token: other })).total).toBe(0);
    await expect(handleRequest('DELETE', `/fridge/${items[0].id}`, { token: other })).rejects.toMatchObject({ status: 404 });
  });

  it('should validate like the API', async () => {
    const token = tokenFor('lori');
    await expect(handleRequest('POST', '/fridge', { token, body: { name: ' ', expiresOn: '2026-12-10' } })).rejects.toMatchObject({ status: 400 });
    await expect(handleRequest('POST', '/fridge', { token, body: { name: 'Milk', expiresOn: '2026-02-30' } })).rejects.toMatchObject({ status: 400 });
    const made = await handleRequest('POST', '/fridge', { token, body: { name: ' Milk ', quantity: ' ', expiresOn: '2026-12-10' } });
    expect(made).toMatchObject({ name: 'Milk', quantity: null, expiresOn: '2026-12-10' });
  });
});
