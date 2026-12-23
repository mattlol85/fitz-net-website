import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import Homepage from './Homepage.jsx';
import { useAuth } from '../contexts/AuthContext';
import { getSite, SITES } from '../site';

vi.mock('../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../site', async (importOriginal) => ({
  ...(await importOriginal()),
  getSite: vi.fn(),
}));

function signIn(permissions = []) {
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: () => true,
    hasPermission: (permission) => permissions.includes(permission),
  });
}

function signOut() {
  vi.mocked(useAuth).mockReturnValue({
    isAuthenticated: () => false,
    hasPermission: () => false,
  });
}

function renderHomepage() {
  return render(
    <MemoryRouter>
      <Homepage />
    </MemoryRouter>
  );
}

// On desktop the quick links are display:none, which also hides them from role queries and their
// accessible names, so these helpers include hidden elements and match the label attribute directly.
const quickLinksNav = () =>
  screen.queryAllByRole('navigation', { hidden: true }).find((nav) => nav.getAttribute('aria-label') === 'Quick links') ?? null;

// Fitz-Net cards also carry a description; the label is the card's own element.
function quickLinkNames() {
  const nav = quickLinksNav();
  if (!nav) return [];
  return within(nav)
    .getAllByRole('link', { hidden: true })
    .map((link) => link.querySelector('.homepage-quick__label')?.textContent ?? link.textContent);
}

describe('Homepage Component', () => {
  beforeEach(() => {
    vi.mocked(getSite).mockReturnValue(SITES.fitznet);
  });

  test('renders without crashing', () => {
    signOut();
    renderHomepage();
  });

  test('renders homepage title', () => {
    signOut();
    renderHomepage();
    const title = screen.getByRole('heading');
    expect(title).toHaveClass('homepage-title');
  });

  test('renders BoxLogo component', () => {
    signOut();
    renderHomepage();
    const logo = screen.getByAltText(/Logo/i);
    expect(logo).toBeInTheDocument();
  });

  test('should offer only Status to a guest on Fitz-Net', () => {
    signOut();
    renderHomepage();
    expect(quickLinkNames()).toEqual(['Status']);
  });

  test('should offer the Board, WebSocket and Status to a signed-in user without extra permissions', () => {
    signIn();
    renderHomepage();
    expect(quickLinkNames()).toEqual(['Status', '\u201cThe Board\u201d', 'WebSocket']);
  });

  test('should offer gated pages only to people holding their permission', () => {
    signIn(['AI_USER', 'ADMIN']);
    renderHomepage();
    expect(quickLinkNames()).toEqual([
      'Status',
      '\u201cThe Board\u201d',
      'WebSocket',
      'Matt-GPT',
      'Admin',
    ]);
  });

  test('should link each quick link to its page', () => {
    signIn(['ADMIN']);
    renderHomepage();
    const nav = quickLinksNav();
    expect(nav).not.toBeNull();
    expect(within(nav).getByText('WebSocket').closest('a')).toHaveAttribute('href', '/websocket');
    expect(within(nav).getByText('Admin').closest('a')).toHaveAttribute('href', '/admin');
  });

  test('should offer Recipes, Pantry and Spider on Lori-Net once signed in', () => {
    vi.mocked(getSite).mockReturnValue(SITES.lori);
    signIn();
    renderHomepage();
    expect(quickLinkNames()).toEqual(['Recipes', 'Pantry', 'Spider']);
  });

  test('should offer no quick links on Lori-Net when signed out', () => {
    vi.mocked(getSite).mockReturnValue(SITES.lori);
    signOut();
    renderHomepage();
    expect(quickLinksNav()).not.toBeInTheDocument();
  });

  test('should show a tagline and a Log in call to action to guests on Fitz-Net', () => {
    signOut();
    renderHomepage();
    expect(screen.getByText('The family homelab: services, games and tools in one place.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  });

  test('should describe each quick link on Fitz-Net', () => {
    signIn(['ADMIN']);
    renderHomepage();
    const nav = quickLinksNav();
    expect(within(nav).getByText('Users, permissions and enrollment tokens.')).toBeInTheDocument();
    expect(within(nav).getByText('A shared real-time message board.')).toBeInTheDocument();
  });

  test('should not show the Fitz-Net tagline or Log in call to action on Lori-Net', () => {
    vi.mocked(getSite).mockReturnValue(SITES.lori);
    signOut();
    renderHomepage();
    expect(screen.queryByText('The family homelab: services, games and tools in one place.')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
  });
});
