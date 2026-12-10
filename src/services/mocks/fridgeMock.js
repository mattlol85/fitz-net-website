/**
 * In-memory stand-in for fitz-net-api's `/fridge` endpoints, used when VITE_USE_MOCK_API=true.
 * fridgeApi.js loads it with a dynamic import() and never touches it otherwise. It follows the
 * API contract: one private fridge per user, 404 for anyone else's item, soonest expiry first,
 * and the same validation messages.
 *
 * Seeded user: `lori`, with items relative to today (one expired, two soon, the rest fine).
 */
import { ApiError } from '../apiClient';
import { addDays, parseIsoDate, todayIso } from '../../utils/fridgeDates';

export const mockConfig = { latencyMs: 120 };

export function configureMock(changes) {
  Object.assign(mockConfig, changes);
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let seq = 1;
let items = new Map();

function seed(owner, name, quantity, offsetDays, addedDaysAgo) {
  const today = todayIso();
  const createdAt = new Date(Date.now() - addedDaysAgo * 86400000).toISOString();
  const id = `fridge-${(seq++).toString(36)}`;
  items.set(id, { id, ownerUsername: owner, name, quantity, expiresOn: addDays(today, offsetDays), createdAt, updatedAt: createdAt });
}

/** Back to the seeded fridge. */
export function resetMock() {
  items = new Map();
  seq = 1;
  seed('lori', 'Greek yogurt', '2 cups', -1, 9);
  seed('lori', 'Spinach', '1 bag', 0, 5);
  seed('lori', 'Chicken thighs', '1 kg', 2, 1);
  seed('lori', 'Milk', 'half a carton', 6, 3);
  seed('lori', 'Cheddar', null, 21, 12);
  seed('lori', 'Strawberry jam', '1 jar', 90, 30);
}

resetMock();

function ownerOf(token) {
  try {
    const part = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).sub;
    if (sub) return String(sub).toLowerCase();
  } catch {}
  throw new ApiError('Sign in to open your fridge.', { status: 401 });
}

const badRequest = (message) => new ApiError(message, { status: 400 });
const publicItem = (item) => {
  const copy = { ...item };
  delete copy.ownerUsername;
  return copy;
};

function validated(body) {
  const name = String(body?.name ?? '').trim();
  const quantity = String(body?.quantity ?? '').trim();
  const expiresOn = String(body?.expiresOn ?? '');
  if (!name) throw badRequest('name must not be blank');
  if (name.length > 80) throw badRequest('name must be at most 80 characters');
  if (quantity.length > 40) throw badRequest('quantity must be at most 40 characters');
  if (!parseIsoDate(expiresOn)) throw badRequest('expiresOn must be a real date like 2026-12-31');
  return { name, quantity: quantity || null, expiresOn };
}

function find(owner, id) {
  const item = items.get(id);
  if (!item || item.ownerUsername !== owner) throw new ApiError('Fridge item not found', { status: 404 });
  return item;
}

export async function handleRequest(method, path, { token, body } = {}) {
  if (mockConfig.latencyMs) await delay(mockConfig.latencyMs);
  const owner = ownerOf(token);
  const match = path.match(/^\/fridge(?:\/([^/]+))?$/);
  if (!match) throw new ApiError(`No mock for ${method} ${path}`, { status: 404 });
  const id = match[1] && decodeURIComponent(match[1]);

  if (method === 'GET' && !id) {
    const mine = [...items.values()]
      .filter((item) => item.ownerUsername === owner)
      .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn) || a.createdAt.localeCompare(b.createdAt));
    return { items: mine.map(publicItem), total: mine.length };
  }
  if (method === 'POST' && !id) {
    const now = new Date().toISOString();
    const item = { id: `fridge-${(seq++).toString(36)}`, ownerUsername: owner, ...validated(body), createdAt: now, updatedAt: now };
    items.set(item.id, item);
    return publicItem(structuredClone(item));
  }
  if (method === 'PUT' && id) {
    const fields = validated(body);
    const item = find(owner, id);
    Object.assign(item, fields, { updatedAt: new Date().toISOString() });
    return publicItem(structuredClone(item));
  }
  if (method === 'DELETE' && id) {
    find(owner, id);
    items.delete(id);
    return { id, deleted: true };
  }
  throw new ApiError(`No mock for ${method} ${path}`, { status: 404 });
}
