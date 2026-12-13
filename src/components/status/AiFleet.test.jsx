import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import AiFleet from './AiFleet';
import { summariseFleet, vramOf } from '../../services/fleetModel';

const NOW = Date.parse('2026-01-01T12:00:00Z');

const NODES = [
  {
    id: 'n2',
    name: 'brother-pc',
    status: 'OFFLINE',
    vramGb: 24,
    os: 'Windows',
    models: ['qwen3-coder:30b'],
    lastHeartbeatAt: new Date(NOW - 15 * 60_000).toISOString(),
  },
  {
    id: 'n1',
    name: 'local-5070ti',
    status: 'ONLINE',
    vramGb: 16,
    os: 'Windows',
    models: ['qwen3:14b', 'qwen3-coder:30b'],
    lastHeartbeatAt: new Date(NOW - 12_000).toISOString(),
  },
];

describe('summariseFleet', () => {
  it('should total VRAM online against VRAM registered', () => {
    const summary = summariseFleet(NODES);

    expect(summary).toMatchObject({ live: 1, total: 2, liveVram: 16, totalVram: 40 });
  });

  it('should mark a model servable when any online worker has it', () => {
    const { models, servable } = summariseFleet([
      ...NODES,
      { id: 'n3', name: 'old', status: 'OFFLINE', vramGb: 8, models: ['llama3:8b'] },
    ]);

    expect(servable).toBe(2);
    expect(models.find((m) => m.name === 'llama3:8b').liveOn).toEqual([]);
    expect(models.find((m) => m.name === 'qwen3-coder:30b')).toMatchObject({
      liveOn: ['local-5070ti'],
      offlineOn: ['brother-pc'],
    });
  });

  it('should count busy workers as online', () => {
    expect(summariseFleet([{ ...NODES[1], status: 'BUSY' }]).live).toBe(1);
  });
});

describe('vramOf', () => {
  it('should read used and total VRAM from the richer vram shape', () => {
    expect(vramOf({ vram: { totalMb: 16384, usedMb: 4096 } })).toEqual({ total: 16, used: 4 });
  });

  it('should prefer vramGb for the total and leave used unknown', () => {
    expect(vramOf({ vramGb: 12 })).toEqual({ total: 12, used: null });
  });
});

describe('AiFleet', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should summarise workers, VRAM and servable models', () => {
    render(<AiFleet nodes={NODES} error={null} loaded />);

    expect(screen.getByText('workers online').previousSibling).toHaveTextContent('1 / 2');
    expect(screen.getByText('VRAM online').previousSibling).toHaveTextContent('16 GB / 40 GB');
    expect(screen.getByText('models servable now').previousSibling).toHaveTextContent('2 / 2');
  });

  it('should list online workers before offline ones', () => {
    const { container } = render(<AiFleet nodes={NODES} error={null} loaded />);

    const names = [...container.querySelectorAll('.ai-fleet__name')].map((el) => el.textContent);
    expect(names).toEqual(['local-5070ti', 'brother-pc']);
  });

  it('should show each worker with its status, OS, VRAM, heartbeat and models', () => {
    vi.useFakeTimers({ now: NOW });
    const { container } = render(<AiFleet nodes={NODES} error={null} loaded />);

    const online = within(container.querySelector('[data-node-id="n1"]'));
    expect(online.getByText('Online')).toBeInTheDocument();
    expect(online.getByText(/Windows/)).toBeInTheDocument();
    expect(online.getByText('16 GB')).toBeInTheDocument();
    expect(online.getByText('Heartbeat 12s ago')).toBeInTheDocument();
    expect(online.getByText('qwen3:14b')).toBeInTheDocument();

    const offline = within(container.querySelector('[data-node-id="n2"]'));
    expect(offline.getByText('Offline')).toBeInTheDocument();
    expect(offline.getByText('Last seen 15m ago')).toBeInTheDocument();
  });

  it('should flag an online worker whose heartbeat is overdue', () => {
    vi.useFakeTimers({ now: NOW });
    const late = { ...NODES[1], lastHeartbeatAt: new Date(NOW - 5 * 60_000).toISOString() };
    const { container } = render(<AiFleet nodes={[late]} error={null} loaded />);

    expect(container.querySelector('.ai-fleet__card')).toHaveClass('is-late');
    expect(screen.getByText(/late, may be stuck/)).toBeInTheDocument();
  });

  it('should show VRAM in use when the worker reports it', () => {
    render(
      <AiFleet
        nodes={[{ id: 'x', name: 'rich', status: 'ONLINE', vram: { totalMb: 16384, usedMb: 8192 }, models: [] }]}
        error={null}
        loaded
      />
    );

    expect(screen.getByText('8 GB of 16 GB in use')).toBeInTheDocument();
    expect(screen.getByText('No models reported')).toBeInTheDocument();
  });

  it('should say when a worker has never sent a heartbeat', () => {
    render(<AiFleet nodes={[{ id: 'x', name: 'new', status: 'OFFLINE', models: ['a'] }]} error={null} loaded />);

    expect(screen.getByText('No heartbeat yet')).toBeInTheDocument();
  });

  it('should show the empty state when no workers are registered', () => {
    render(<AiFleet nodes={[]} error={null} loaded />);

    expect(screen.getByText(/No AI nodes registered yet/)).toBeInTheDocument();
  });

  it('should show a loading message before the roster arrives', () => {
    render(<AiFleet nodes={[]} error={null} loaded={false} />);

    expect(screen.getByText('Loading the worker roster…')).toBeInTheDocument();
  });

  it('should show the error and keep the last known roster', () => {
    render(<AiFleet nodes={NODES} error="Network down" loaded />);

    expect(screen.getByText("Couldn't load nodes: Network down")).toBeInTheDocument();
    expect(screen.getByText('local-5070ti')).toBeInTheDocument();
  });
});
