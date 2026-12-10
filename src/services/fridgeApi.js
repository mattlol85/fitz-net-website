/**
 * Lori-Net fridge client for fitz-net-api's `/fridge` endpoints (the expiration tracker). One
 * function per REST endpoint; each takes the caller's JWT first, resolves with the parsed JSON
 * body and throws ApiError on HTTP failures. Every fridge is private to its owner: anyone else's
 * item is a 404.
 *
 * Item: `{ id, name, quantity, expiresOn: 'yyyy-MM-dd', createdAt, updatedAt }`.
 *
 * With VITE_USE_MOCK_API=true every call is answered by services/mocks/fridgeMock.js, loaded
 * lazily so it never ships in the production path.
 */
import { USE_MOCK_API, request } from './apiClient';

let mockModule = null;
const loadMock = () => {
  mockModule ??= import('./mocks/fridgeMock.js');
  return mockModule;
};

async function call(method, path, { token, body, signal } = {}) {
  if (USE_MOCK_API) return (await loadMock()).handleRequest(method, path, { token, body, signal });
  return request(method, path, { token, body, signal });
}

const id = encodeURIComponent;
const itemBody = ({ name, quantity, expiresOn }) => ({ name, quantity: quantity || null, expiresOn });

/** GET /fridge -> `{ items[], total }`, soonest expiry first. */
export const listFridgeItems = (token, { signal } = {}) => call('GET', '/fridge', { token, signal });

/** POST /fridge `{ name, quantity?, expiresOn }` -> the new item. */
export const createFridgeItem = (token, item, { signal } = {}) =>
  call('POST', '/fridge', { token, body: itemBody(item), signal });

/** PUT /fridge/{id} `{ name, quantity?, expiresOn }` -> the item. `createdAt` never changes. */
export const updateFridgeItem = (token, itemId, item, { signal } = {}) =>
  call('PUT', `/fridge/${id(itemId)}`, { token, body: itemBody(item), signal });

/** DELETE /fridge/{id} -> `{ id, deleted: true }`. */
export const deleteFridgeItem = (token, itemId, { signal } = {}) =>
  call('DELETE', `/fridge/${id(itemId)}`, { token, signal });
