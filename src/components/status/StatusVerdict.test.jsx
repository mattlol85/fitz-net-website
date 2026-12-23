import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StatusVerdict from './StatusVerdict';
import { HEALTH } from '../../services/impactModel';

const counts = { monitored: 6, healthy: 5, unmonitored: 5, external: 3 };

function renderVerdict(props = {}) {
  const defaults = {
    verdict: { level: 'operational', headline: null, counts },
    roots: [],
    onSelect: vi.fn(),
    checkedAt: Date.now(),
    onRefresh: vi.fn(),
    refreshing: false,
  };
  return render(<StatusVerdict {...defaults} {...props} />);
}

describe('StatusVerdict', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should show only the healthy count, with no headline, when nothing is wrong', () => {
    renderVerdict();

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText(/5 of 6 monitored components healthy/)).toHaveTextContent('5 not monitored');
    expect(screen.getByText(/5 of 6 monitored components healthy/)).toHaveTextContent('3 third-party');
  });

  it('should say the last check was just now without counting seconds', () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T00:00:20Z') });

    renderVerdict({ checkedAt: Date.parse('2026-01-01T00:00:00Z') });

    expect(screen.getByText('Checked just now')).toBeInTheDocument();
    expect(screen.queryByText(/next in/)).not.toBeInTheDocument();
  });

  it('should say how old the result is once checks have stalled', () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T00:02:10Z') });

    renderVerdict({ checkedAt: Date.parse('2026-01-01T00:00:00Z') });

    expect(screen.getByText('Checked 2m ago')).toBeInTheDocument();
  });

  it('should say the first check is still running before any result', () => {
    renderVerdict({ checkedAt: null, verdict: { level: 'checking', headline: 'Checking systems…', counts } });

    expect(screen.getByText('Checking systems…')).toBeInTheDocument();
    expect(screen.queryByText(/^Checked/)).not.toBeInTheDocument();
  });

  it('should list each outage with what it affects and why', () => {
    renderVerdict({
      verdict: { level: 'outage', headline: 'GamerBell is down', counts },
      roots: [
        {
          id: 'gamerbell',
          health: HEALTH.DOWN,
          affects: [{ id: 'fitz-net-website', via: 'gamerbell', effect: 'the live bell button' }],
        },
      ],
    });

    const issue = screen.getByRole('listitem');
    expect(issue).toHaveTextContent('GamerBell is down — affects fitz-net-website (the live bell button)');
  });

  it('should say when nothing depends on a failed component', () => {
    renderVerdict({
      verdict: { level: 'degraded', headline: 'Some systems are degraded', counts },
      roots: [{ id: 'esp32-bell', health: HEALTH.DEGRADED, affects: [] }],
    });

    expect(screen.getByRole('listitem')).toHaveTextContent('ESP32 Bell is degraded — nothing else depends on it');
  });

  it('should focus a component on the map when its name is clicked', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    renderVerdict({
      onSelect,
      verdict: { level: 'outage', headline: 'GamerBell is down', counts },
      roots: [
        {
          id: 'gamerbell',
          health: HEALTH.DOWN,
          affects: [{ id: 'fitz-net-website', via: 'gamerbell', effect: 'the live bell button' }],
        },
      ],
    });

    await user.click(screen.getByRole('button', { name: 'GamerBell' }));
    await user.click(screen.getByRole('button', { name: 'fitz-net-website' }));

    expect(onSelect).toHaveBeenNthCalledWith(1, 'gamerbell');
    expect(onSelect).toHaveBeenNthCalledWith(2, 'fitz-net-website');
  });

  it('should run a check when Check now is pressed and disable it while one runs', async () => {
    const onRefresh = vi.fn();
    const user = userEvent.setup();
    const { rerender } = renderVerdict({ onRefresh });

    await user.click(screen.getByRole('button', { name: 'Check now' }));
    expect(onRefresh).toHaveBeenCalled();

    rerender(
      <StatusVerdict
        verdict={{ level: 'operational', headline: null, counts }}
        roots={[]}
        onSelect={vi.fn()}
        checkedAt={Date.now()}
        onRefresh={onRefresh}
        refreshing
      />
    );
    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  });
});
