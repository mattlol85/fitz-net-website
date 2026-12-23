import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StatusDashboard from './StatusDashboard';
import packageJson from '../../package.json';

// The impact map, verdict and fleet have their own test files; stub them here
// so this file can focus on StatusDashboard's fetch/polling behaviour. The
// ImpactMap stub renders the apiStatuses prop as JSON so assertions can check
// what the dashboard fed it. The fleet hook is stubbed so it doesn't consume
// this file's mocked global.fetch responses.
vi.mock('./status/AiFleet', () => ({
  default: () => <div data-testid="ai-fleet-stub" />,
}));
vi.mock('./status/ImpactMap', () => ({
  default: ({ apiStatuses }) => <div data-testid="impact-map-stub">{JSON.stringify(apiStatuses)}</div>,
}));
vi.mock('../hooks/useAiFleet', () => ({
  useAiFleet: () => ({ nodes: [], error: null, loaded: true }),
}));

// EnrollmentTokenPanel needs an AuthProvider (via useAuth()) that this file's
// bare render(<StatusDashboard />) doesn't supply; it has its own dedicated
// test file, so stub it here too.
vi.mock('./EnrollmentTokenPanel', () => ({
  default: () => <div data-testid="enrollment-token-panel-stub" />,
}));

// Mock fetch
global.fetch = vi.fn();

describe('StatusDashboard', () => {
  beforeEach(() => {
    fetch.mockClear();
  });

  it('should render the dashboard title', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });

    render(<StatusDashboard />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Status' })).toBeInTheDocument();
    });
  });

  it('should fetch info and health from APIs', async () => {
    const mockInfo = {
      build: {
        artifact: 'fitz-net-api',
        name: 'fitz-net-api',
        time: '2026-02-25T03:34:15.562Z',
        version: '0.3.0',
        group: 'org.fitznet',
      },
      java: { version: '21.0.10' },
      os: { name: 'Linux', version: '6.8.0-101-generic', arch: 'amd64' },
    };

    const mockHealth = {
      status: 'UP',
      components: {
        mongo: { status: 'UP' },
      },
    };

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockInfo,
    });
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockHealth,
    });
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });
    fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({}),
    });

    render(<StatusDashboard />);

    await waitFor(() => {
      // fitz-net-api's fetched health/build info should reach the impact map as a prop
      expect(screen.getByTestId('impact-map-stub')).toHaveTextContent('"name":"fitz-net-api"');
      expect(screen.getByTestId('impact-map-stub')).toHaveTextContent('"online":true');
    });

    await waitFor(() => {
      // Check for the website version from embedded actuator (dynamically from package.json)
      expect(screen.getByTestId('impact-map-stub')).toHaveTextContent(packageJson.version);
    });
  });

  it('should mark an API offline when unreachable', async () => {
    fetch.mockRejectedValue(new Error('Network error'));

    render(<StatusDashboard />);

    await waitFor(() => {
      expect(screen.getByTestId('impact-map-stub')).toHaveTextContent('"online":false');
    });
  });
});

describe('StatusDashboard endpoint handling', () => {
  beforeEach(() => {
    fetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('should check the API directly and GamerBell through the same-origin proxy in production builds', async () => {
    vi.stubEnv('PROD', true);
    fetch.mockImplementation(async (url) => ({
      ok: true,
      json: async () => (url.endsWith('/info') ? { build: { version: '9.9.9' } } : { status: 'UP' }),
    }));

    render(<StatusDashboard />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('https://api.fitznet.org/actuator/info', expect.anything())
    );
    expect(fetch).toHaveBeenCalledWith('/actuator-gamerbell/health', expect.anything());
    expect(fetch.mock.calls.some(([url]) => url.startsWith('https://gamerbell.'))).toBe(false);
  });

  it.each([502, 504])('should report GamerBell down when the proxy answers %i', async (status) => {
    fetch.mockImplementation(async (url) => (
      url.includes('gamerbell')
        ? { ok: false, status }
        : { ok: true, json: async () => ({ status: 'UP' }) }
    ));

    render(<StatusDashboard />);

    expect(await screen.findByRole('heading', { name: 'GamerBell is down' })).toBeInTheDocument();
  });

  it('should record a service as having no health when its health endpoint errors', async () => {
    fetch.mockImplementation(async (url) => (
      url.endsWith('/health')
        ? { ok: false, status: 503 }
        : { ok: true, json: async () => ({ build: { version: '1.0.0' } }) }
    ));

    render(<StatusDashboard />);

    await waitFor(() => expect(screen.getByTestId('impact-map-stub').textContent).toContain('"health":null'));
    expect(screen.getByTestId('impact-map-stub').textContent).toContain('"info":{"build":{"version":"1.0.0"}}');
  });

  it('should record a service as having no info when its info endpoint errors', async () => {
    fetch.mockImplementation(async (url) => (
      url.endsWith('/info')
        ? { ok: false, status: 500 }
        : { ok: true, json: async () => ({ status: 'UP' }) }
    ));

    render(<StatusDashboard />);

    await waitFor(() => expect(screen.getByTestId('impact-map-stub').textContent).toContain('"info":null'));
  });
});

describe('StatusDashboard verdict', () => {
  beforeEach(() => {
    fetch.mockReset();
  });

  it('should show the healthy count without a banner when all checks pass', async () => {
    fetch.mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        url.endsWith('/info') ? { build: { version: '1.0.0' } } : { status: 'UP', components: { mongo: { status: 'UP' } } },
    }));

    render(<StatusDashboard />);

    expect(await screen.findByText(/monitored components healthy/)).toBeInTheDocument();
    expect(screen.queryByText('All systems operational')).not.toBeInTheDocument();
  });

  it('should name what is down and what it takes with it', async () => {
    fetch.mockImplementation(async (url) => {
      if (url.includes('gamerbell')) throw new Error('connection refused');
      return {
        ok: true,
        json: async () =>
          url.endsWith('/info') ? { build: { version: '1.0.0' } } : { status: 'UP', components: { mongo: { status: 'UP' } } },
      };
    });

    render(<StatusDashboard />);

    expect(await screen.findByRole('heading', { name: 'GamerBell is down' })).toBeInTheDocument();
    expect(screen.getByText('(the live bell button)')).toBeInTheDocument();
  });

  it('should check again when Check now is pressed', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation(async () => ({ ok: true, json: async () => ({ status: 'UP' }) }));

    render(<StatusDashboard />);
    const button = await screen.findByRole('button', { name: 'Check now' });
    const before = fetch.mock.calls.length;
    await user.click(button);

    await waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(before));
  });
});

describe('StatusDashboard unexpected failures', () => {
  afterEach(() => {
    vi.doUnmock('../constants');
    vi.resetModules();
  });

  it('should show an error banner when the status refresh itself fails', async () => {
    vi.resetModules();
    vi.doMock('../constants', () => ({
      API_CONFIGS: { map: () => { throw new Error('config exploded'); } },
    }));
    vi.doMock('./status/AiFleet', () => ({ default: () => null }));
    vi.doMock('./status/ImpactMap', () => ({ default: () => null }));
    vi.doMock('./EnrollmentTokenPanel', () => ({ default: () => null }));
    const { default: Dashboard } = await import('./StatusDashboard');

    render(<Dashboard />);

    expect(await screen.findByText('Error loading statuses: config exploded')).toBeInTheDocument();
  });
});
