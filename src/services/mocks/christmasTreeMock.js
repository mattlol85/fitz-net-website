/**
 * In-memory stand-in for fitz-net-api's `/christmas-tree` endpoints and HubSpace behind them, used
 * when VITE_USE_MOCK_API=true. christmasTreeApi.js loads it with a dynamic import() and never
 * touches it otherwise. It follows the API contract: CHRISTMAS_TREE (or ADMIN) to use it, ADMIN to
 * link the account and choose the device, 412 until the tree is set up.
 *
 * Linking: any email and password; HubSpace then "emails" the code 123456. The account holds a
 * demo tree (hardware id A1B2C3D4E5F60718, so a QR code containing that matches it) and a lock.
 * Mock users: `changmin` / `testing123` (ADMIN), `testuser` / `password123` (CHRISTMAS_TREE).
 */
import { ApiError } from '../apiClient';

export const mockConfig = { latencyMs: 150 };

export function configureMock(changes) {
  Object.assign(mockConfig, changes);
}

/** The mock users' permissions (as in services/mockApi.js); anyone else has none. */
const PERMISSIONS = {
  changmin: ['AI_USER', 'ADMIN'],
  testuser: ['AI_USER', 'MARINE_PARK_GAME', 'CHRISTMAS_TREE'],
};
const mockUserPermissions = (username) => PERMISSIONS[username] ?? [];

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const clone = (v) => JSON.parse(JSON.stringify(v));

export const DEMO_CODE = '123456';

const TREE_FUNCTIONS = [
  { functionClass: 'power', functionInstance: 'light-power', type: 'category', values: [{ name: 'on' }, { name: 'off' }] },
  { functionClass: 'brightness', functionInstance: null, type: 'numeric', values: [{ name: 'brightness', range: { min: 1, max: 100, step: 1 } }] },
  { functionClass: 'color-mode', functionInstance: null, type: 'category', values: [{ name: 'white' }, { name: 'color' }, { name: 'sequence' }] },
  { functionClass: 'color-rgb', functionInstance: null, type: 'object', values: [{ name: 'rgb' }] },
  {
    functionClass: 'color-temperature',
    functionInstance: null,
    type: 'category',
    values: ['2700K', '3000K', '3500K', '4000K', '5000K', '6500K'].map((name) => ({ name })),
  },
  {
    functionClass: 'color-sequence',
    functionInstance: 'preset',
    type: 'category',
    values: ['custom', 'classic-multicolor', 'fade-7-colors', 'twinkle', 'rainbow', 'candy-cane', 'winter-wonderland', 'fireworks', 'snowfall'].map(
      (name) => ({ name })
    ),
  },
  { functionClass: 'color-sequence', functionInstance: 'custom', type: 'category', values: [{ name: 'warm-white-twinkle' }, { name: 'red-green-chase' }] },
  { functionClass: 'speed', functionInstance: 'color-sequence', type: 'numeric', values: [{ name: 'speed', range: { min: 1, max: 10, step: 1 } }] },
  { functionClass: 'timer', functionInstance: 'auto-off', type: 'numeric', values: [{ name: 'minutes', range: { min: 0, max: 720, step: 30 } }] },
];

const TREE_STATES = [
  ['power', 'light-power', 'on'],
  ['brightness', null, 80],
  ['color-mode', null, 'sequence'],
  ['color-rgb', null, { 'color-rgb': { r: 255, g: 40, b: 40 } }],
  ['color-temperature', null, '2700K'],
  ['color-sequence', 'preset', 'classic-multicolor'],
  ['color-sequence', 'custom', 'warm-white-twinkle'],
  ['speed', 'color-sequence', 5],
  ['timer', 'auto-off', 0],
  ['wifi-rssi', null, -52],
];

const DEVICES = [
  {
    id: 'mock-tree-1',
    deviceId: 'a1b2c3d4e5f60718',
    name: 'Living Room Tree',
    deviceClass: 'light',
    model: '7.5 ft Pre-Lit Tree',
    manufacturer: 'Home Accents Holiday',
    image: 'christmas-tree-icon',
    children: [],
  },
  { id: 'mock-lock-1', deviceId: '99aa88bb77cc66dd', name: 'Front Door', deviceClass: 'door-lock', model: 'Smart Lock', manufacturer: 'Defiant', image: null, children: [] },
];

let store;

/** Back to an unlinked account with the tree off the list of choices. */
export function resetMock({ linked = false, deviceId = null } = {}) {
  const now = Date.now();
  store = {
    link: linked ? { email: 'me@example.com', deviceId } : null,
    pendingEmail: null,
    states: TREE_STATES.map(([functionClass, functionInstance, value]) => ({ functionClass, functionInstance, value, lastUpdateTime: now })),
  };
}

resetMock();

function caller(token) {
  try {
    const part = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).sub;
    if (sub) return String(sub).toLowerCase();
  } catch {}
  throw new ApiError('Unauthorized', { status: 401 });
}

const fail = (status, message) => new ApiError(message, { status, data: { message } });

function status(isAdmin, message) {
  const device = DEVICES.find((d) => d.id === store.link?.deviceId);
  const linked = Boolean(store.link);
  return {
    success: true,
    message:
      message ||
      (!linked ? 'No HubSpace account is linked yet.' : !device ? 'Choose which HubSpace device is the tree.' : 'The tree is ready.'),
    linked,
    hubspaceUsername: isAdmin && linked ? store.link.email : null,
    codePending: isAdmin && Boolean(store.pendingEmail),
    deviceId: device?.id ?? null,
    deviceName: device?.name ?? null,
    canManage: isAdmin,
  };
}

function requireTree() {
  if (!store.link) throw fail(412, 'No HubSpace account is linked yet.');
  if (!store.link.deviceId) throw fail(412, "The tree hasn't been chosen yet.");
  return DEVICES.find((d) => d.id === store.link.deviceId);
}

export async function handleRequest(method, path, { token, body } = {}) {
  if (mockConfig.latencyMs) await delay(mockConfig.latencyMs);
  const permissions = mockUserPermissions(caller(token));
  const isAdmin = permissions.includes('ADMIN');
  if (!isAdmin && !permissions.includes('CHRISTMAS_TREE')) throw fail(403, 'Forbidden');
  const adminOnly = () => {
    if (!isAdmin) throw fail(403, 'Forbidden');
  };
  const route = `${method} ${path}`;

  switch (route) {
    case 'GET /christmas-tree':
      return status(isAdmin);
    case 'POST /christmas-tree/hubspace/login':
      adminOnly();
      if (!body?.email?.trim() || !body?.password) throw fail(400, 'email must not be blank');
      store.pendingEmail = body.email.trim();
      return status(true, 'HubSpace emailed a code. Enter it to finish linking.');
    case 'POST /christmas-tree/hubspace/code':
      adminOnly();
      if (!store.pendingEmail) throw fail(412, 'No login is waiting for a code. Log in again.');
      if (String(body?.code ?? '').trim() !== DEMO_CODE) throw fail(400, `That code didn't work. (The demo code is ${DEMO_CODE}.)`);
      store.link = { email: store.pendingEmail, deviceId: store.link?.deviceId ?? null };
      store.pendingEmail = null;
      return status(true, 'HubSpace account linked.');
    case 'DELETE /christmas-tree/hubspace':
      adminOnly();
      store.link = null;
      store.pendingEmail = null;
      return status(true, 'HubSpace account unlinked.');
    case 'GET /christmas-tree/hubspace/devices':
      adminOnly();
      if (!store.link) throw fail(412, 'No HubSpace account is linked yet.');
      return { devices: clone(DEVICES) };
    case 'PUT /christmas-tree/device': {
      adminOnly();
      if (!store.link) throw fail(412, 'No HubSpace account is linked yet.');
      const device = DEVICES.find((d) => d.id === body?.deviceId);
      if (!device) throw fail(404, "That device isn't on the linked HubSpace account.");
      store.link.deviceId = device.id;
      return status(true, `“${device.name}” is now the tree.`);
    }
    case 'GET /christmas-tree/tree': {
      const device = requireTree();
      const isTree = device.id === 'mock-tree-1';
      return {
        device: clone(device),
        functions: isTree ? clone(TREE_FUNCTIONS) : [],
        states: isTree ? clone(store.states) : [],
      };
    }
    case 'GET /christmas-tree/tree/state':
      requireTree();
      return { states: clone(store.states) };
    case 'PUT /christmas-tree/tree/state': {
      requireTree();
      const values = body?.values;
      if (!Array.isArray(values) || values.length === 0) throw fail(400, 'values must not be empty');
      if (values.some((v) => !v?.functionClass)) throw fail(400, 'functionClass must not be blank');
      const now = Date.now();
      values.forEach((v) => {
        const instance = v.functionInstance ?? null;
        const existing = store.states.find((s) => s.functionClass === v.functionClass && (s.functionInstance ?? null) === instance);
        if (existing) Object.assign(existing, { value: v.value, lastUpdateTime: now });
        else store.states.push({ functionClass: v.functionClass, functionInstance: instance, value: v.value, lastUpdateTime: now });
      });
      return { states: clone(values) };
    }
    default:
      throw fail(404, `No mock for ${route}`);
  }
}
