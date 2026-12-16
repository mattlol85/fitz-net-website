/**
 * HubSpace Christmas tree client for fitz-net-api's `/christmas-tree` endpoints. One function per
 * REST endpoint; each takes the caller's JWT first, resolves with the parsed JSON body and throws
 * ApiError on HTTP failures. Controlling the tree needs CHRISTMAS_TREE (or ADMIN); linking the
 * HubSpace account and choosing the device need ADMIN. 412 means the tree isn't set up yet; 502
 * means HubSpace itself failed.
 *
 * Status: `{ success, message, linked, hubspaceUsername, codePending, deviceId, deviceName, canManage }`.
 * State: `{ functionClass, functionInstance, value, lastUpdateTime }`.
 *
 * With VITE_USE_MOCK_API=true every call is answered by services/mocks/christmasTreeMock.js,
 * loaded lazily so it never ships in the production path.
 */
import { USE_MOCK_API, request } from './apiClient';

let mockModule = null;
const loadMock = () => {
  mockModule ??= import('./mocks/christmasTreeMock.js');
  return mockModule;
};

async function call(method, path, { token, body, signal } = {}) {
  if (USE_MOCK_API) return (await loadMock()).handleRequest(method, path, { token, body, signal });
  return request(method, path, { token, body, signal });
}

/** GET /christmas-tree -> status. */
export const getTreeStatus = (token, { signal } = {}) => call('GET', '/christmas-tree', { token, signal });

/** POST /christmas-tree/hubspace/login `{ email, password }` -> status (`codePending` when HubSpace emailed a code). */
export const loginToHubspace = (token, email, password, { signal } = {}) =>
  call('POST', '/christmas-tree/hubspace/login', { token, body: { email, password }, signal });

/** POST /christmas-tree/hubspace/code `{ code }` -> status. */
export const submitHubspaceCode = (token, code, { signal } = {}) =>
  call('POST', '/christmas-tree/hubspace/code', { token, body: { code }, signal });

/** DELETE /christmas-tree/hubspace -> status. */
export const unlinkHubspace = (token, { signal } = {}) => call('DELETE', '/christmas-tree/hubspace', { token, signal });

/** GET /christmas-tree/hubspace/devices -> `{ devices[] }`. */
export const listHubspaceDevices = (token, { signal } = {}) =>
  call('GET', '/christmas-tree/hubspace/devices', { token, signal });

/** PUT /christmas-tree/device `{ deviceId }` -> status. */
export const selectTreeDevice = (token, deviceId, { signal } = {}) =>
  call('PUT', '/christmas-tree/device', { token, body: { deviceId }, signal });

/** GET /christmas-tree/tree -> `{ device, functions[], states[] }`. */
export const getTree = (token, { signal } = {}) => call('GET', '/christmas-tree/tree', { token, signal });

/** GET /christmas-tree/tree/state -> `{ states[] }`. */
export const getTreeState = (token, { signal } = {}) => call('GET', '/christmas-tree/tree/state', { token, signal });

/** PUT /christmas-tree/tree/state `{ values[] }` -> `{ states[] }` (what HubSpace accepted). */
export const setTreeState = (token, values, { signal } = {}) =>
  call('PUT', '/christmas-tree/tree/state', { token, body: { values }, signal });
