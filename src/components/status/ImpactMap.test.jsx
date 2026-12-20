import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImpactMap from './ImpactMap';
import { ALL_NODES, ARCHITECTURE_NODES, LINK_KINDS, NODE_STATUS, VM_NODES } from '../../constants/architecture';
import { HEALTH, computeImpact, linkState } from '../../services/impactModel';

function healthyStatuses(overrides = {}) {
  const base = Object.fromEntries(
    ALL_NODES.map((n) => {
      const kind = n.statusSource.kind;
      if (kind === 'external') return [n.id, NODE_STATUS.EXTERNAL];
      if (kind === 'unmonitored') return [n.id, NODE_STATUS.UNMONITORED];
      if (kind === 'inferred') return [n.id, NODE_STATUS.INFERRED_ONLINE];
      return [n.id, NODE_STATUS.ONLINE];
    })
  );
  return { ...base, ...overrides };
}

const API_STATUSES = [
  { name: 'fitz-net-website', online: true, info: { build: { version: '0.46.0' } }, health: { status: 'UP' }, latencyMs: null },
  {
    name: 'fitz-net-api',
    online: true,
    info: { build: { version: '0.9.1', time: '2026-01-01T00:00:00Z' }, java: { version: '21' }, os: { name: 'Linux' } },
    health: { status: 'UP' },
    latencyMs: 42.4,
  },
  { name: 'gamerbell', online: false, info: null, health: null, latencyMs: null, error: 'connection refused' },
];

const FLEET = { loaded: true, error: null, nodes: [{ status: 'ONLINE' }, { status: 'OFFLINE' }] };

function renderMap({ overrides = {}, selectedId = null, onSelect = vi.fn(), onJumpToFleet = vi.fn(), history = {} } = {}) {
  const statuses = healthyStatuses(overrides);
  const impact = computeImpact(statuses);
  const utils = render(
    <ImpactMap
      statuses={statuses}
      impact={impact}
      apiStatuses={API_STATUSES}
      history={history}
      fleet={FLEET}
      selectedId={selectedId}
      onSelect={onSelect}
      onJumpToFleet={onJumpToFleet}
    />
  );
  return { ...utils, onSelect, onJumpToFleet };
}

const card = (container, id) => container.querySelector(`.impact-card[data-node-id="${id}"]`);

describe('linkState', () => {
  const edge = { from: 'fitz-net-website', to: 'gamerbell' };

  it('should flow when both ends are healthy', () => {
    expect(linkState(edge, { 'fitz-net-website': HEALTH.UP, gamerbell: HEALTH.UP }, {})).toBe('flowing');
  });

  it('should break when the callee is down', () => {
    expect(linkState(edge, { 'fitz-net-website': HEALTH.UP, gamerbell: HEALTH.DOWN }, {})).toBe('broken');
  });

  it('should go dead when the caller is down', () => {
    expect(linkState(edge, { 'fitz-net-website': HEALTH.DOWN, gamerbell: HEALTH.UP }, {})).toBe('dead');
  });

  it('should strain when the callee is impacted by something further down', () => {
    expect(linkState(edge, { 'fitz-net-website': HEALTH.UP, gamerbell: HEALTH.UP }, { gamerbell: [{}] })).toBe('strained');
  });

  it('should stay quiet when either end cannot be checked', () => {
    expect(linkState(edge, { 'fitz-net-website': HEALTH.UP, gamerbell: HEALTH.UNKNOWN }, {})).toBe('quiet');
  });

  it('should treat visitors as always up', () => {
    expect(linkState({ from: 'visitors', to: 'fitz-net-website' }, { 'fitz-net-website': HEALTH.UP }, {})).toBe('flowing');
  });
});

describe('ImpactMap', () => {
  it('should draw a card for every system on the request path, plus visitors', () => {
    const { container } = renderMap();

    ARCHITECTURE_NODES.forEach((node) => expect(card(container, node.id), node.id).not.toBeNull());
    expect(card(container, 'visitors')).toHaveTextContent('Visitors');
  });

  it('should show each card with its status label', () => {
    const { container } = renderMap();

    expect(card(container, 'fitz-net-api')).toHaveTextContent('Online');
    expect(card(container, 'esp32-bell')).toHaveTextContent('Reachable (inferred)');
    expect(card(container, 'discord')).toHaveTextContent('External service');
    expect(card(container, 'fitz-bot')).toHaveTextContent('Not monitored');
  });

  it('should show version and response time on checked services', () => {
    const { container } = renderMap();

    expect(card(container, 'fitz-net-api')).toHaveTextContent('v0.9.1 · 42 ms');
    expect(card(container, 'fitz-net-website')).toHaveTextContent('v0.46.0');
  });

  it('should show the reason a service is unreachable', () => {
    const { container } = renderMap({ overrides: { gamerbell: NODE_STATUS.OFFLINE } });

    expect(card(container, 'gamerbell')).toHaveTextContent('Unreachable — connection refused');
  });

  it('should show how many AI workers are online on the AI card', () => {
    const { container } = renderMap();

    expect(card(container, 'ai-nodes')).toHaveTextContent('1 of 2 workers online');
  });

  it('should light up everything an outage takes down', () => {
    const { container } = renderMap({ overrides: { gamerbell: NODE_STATUS.OFFLINE } });

    expect(card(container, 'gamerbell')).toHaveClass('is-down');
    expect(card(container, 'fitz-net-website')).toHaveClass('is-impacted');
    expect(within(card(container, 'fitz-net-website')).getByText('Impacted')).toBeInTheDocument();
    expect(card(container, 'fitz-net-api')).not.toHaveClass('is-impacted');
  });

  it('should draw every link with its state', () => {
    const { container } = renderMap({ overrides: { gamerbell: NODE_STATUS.OFFLINE } });

    expect(container.querySelector('[data-link="fitz-net-website-gamerbell-ws"]')).toHaveAttribute('data-state', 'broken');
    expect(container.querySelector('[data-link="fitz-net-website-fitz-net-api-http"]')).toHaveAttribute(
      'data-state',
      'flowing'
    );
    expect(container.querySelector('[data-link="fitz-net-website-gamerbell-ws"] title')).toHaveTextContent(
      'fitz-net-website → GamerBell: /ws — button events (broken)'
    );
  });

  it('should draw the recent-check strip from the check history', () => {
    const history = {
      'fitz-net-api': [
        { at: 1, online: true, healthy: true, latencyMs: 40 },
        { at: 2, online: false, healthy: false, latencyMs: null },
      ],
    };
    renderMap({ history });

    expect(screen.getByLabelText('1 of 2 recent checks healthy')).toBeInTheDocument();
  });

  it('should list the hosting lanes with every VM and container', () => {
    const { container } = renderMap();
    const hosting = container.querySelector('.impact-hosting');

    expect(within(hosting).getByRole('button', { name: 'Proxmox VE' })).toBeInTheDocument();
    expect(within(hosting).getByRole('button', { name: 'Raspberry Pi' })).toBeInTheDocument();
    VM_NODES.forEach((vm) => expect(within(hosting).getByRole('button', { name: vm.label })).toBeInTheDocument());
    expect(within(hosting).getByText('nothing deployed')).toBeInTheDocument();
    expect(within(hosting).getAllByRole('button', { name: 'fitz-net-api' })).toHaveLength(1);
  });

  it('should list every protocol in the legend', () => {
    const { container } = renderMap();
    const legend = container.querySelector('.impact-legend');

    Object.values(LINK_KINDS)
      .filter((kind) => !kind.hosting)
      .forEach((kind) => expect(legend).toHaveTextContent(kind.label));
    expect(legend).toHaveTextContent('Impacted by an outage');
  });

  it('should select a component when its card is clicked and clear it on a second click', async () => {
    const user = userEvent.setup();
    const { container, onSelect, rerender } = renderMap();

    await user.click(card(container, 'mongo'));
    expect(onSelect).toHaveBeenLastCalledWith('mongo');

    const statuses = healthyStatuses();
    rerender(
      <ImpactMap
        statuses={statuses}
        impact={computeImpact(statuses)}
        apiStatuses={API_STATUSES}
        history={{}}
        fleet={FLEET}
        selectedId="mongo"
        onSelect={onSelect}
        onJumpToFleet={vi.fn()}
      />
    );
    await user.click(card(container, 'mongo'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('should dim everything not connected to the hovered component', () => {
    const { container } = renderMap();

    fireEvent.mouseEnter(card(container, 'fitz-bot'));

    expect(card(container, 'discord')).not.toHaveClass('is-dim');
    expect(card(container, 'mongo')).toHaveClass('is-dim');
    fireEvent.mouseLeave(card(container, 'fitz-bot'));
    expect(card(container, 'mongo')).not.toHaveClass('is-dim');
  });

  describe('detail panel', () => {
    it('should show the role, checks, location, facts and connections of the selected component', () => {
      renderMap({ selectedId: 'fitz-net-api' });
      const panel = screen.getByRole('complementary');

      expect(within(panel).getByRole('heading', { name: 'fitz-net-api' })).toBeInTheDocument();
      expect(panel).toHaveTextContent('0.9.1');
      expect(panel).toHaveTextContent('42 ms');
      expect(panel).toHaveTextContent('Docker container on docker-vm (Proxmox VE)');
      expect(panel).toHaveTextContent('→ MongoDB — Spring Data MongoDB');
      expect(panel).toHaveTextContent('← fitz-net-website — /user/*, /node/list');
    });

    it('should say what the selected component takes down if it fails', () => {
      renderMap({ selectedId: 'mongo' });
      const panel = screen.getByRole('complementary');

      expect(panel).toHaveTextContent('If it fails');
      expect(panel).toHaveTextContent('fitz-net-api loses everything that reads or writes users and nodes');
    });

    it('should say what is hurting an impacted component right now', () => {
      renderMap({ selectedId: 'fitz-net-website', overrides: { gamerbell: NODE_STATUS.OFFLINE } });

      expect(screen.getByRole('complementary')).toHaveTextContent('GamerBell is down — loses the live bell button');
    });

    it('should show the error for an unreachable service', () => {
      renderMap({ selectedId: 'gamerbell', overrides: { gamerbell: NODE_STATUS.OFFLINE } });

      expect(screen.getByRole('complementary')).toHaveTextContent('Currently offline or unreachable');
      expect(screen.getByRole('complementary')).toHaveTextContent('connection refused');
    });

    it('should list the containers of a VM and say an empty VM runs nothing', () => {
      const { unmount } = renderMap({ selectedId: 'vm-docker' });
      expect(screen.getByRole('complementary')).toHaveTextContent('fitz-net-website, fitz-net-api, GamerBell, MongoDB');
      unmount();

      renderMap({ selectedId: 'vm-gameserver' });
      expect(screen.getByRole('complementary')).toHaveTextContent('None — nothing deployed yet');
    });

    it('should explain how an inferred status is worked out', () => {
      renderMap({ selectedId: 'esp32-bell' });

      expect(screen.getByRole('complementary')).toHaveTextContent("inferred from GamerBell's reachability");
    });

    it('should jump to the fleet from the AI workers panel', async () => {
      const user = userEvent.setup();
      const { onJumpToFleet } = renderMap({ selectedId: 'ai-nodes' });

      await user.click(screen.getByRole('button', { name: /Jump to the AI worker fleet/ }));

      expect(onJumpToFleet).toHaveBeenCalled();
    });

    it('should scroll the detail into view on a narrow screen', () => {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      window.matchMedia = vi.fn(() => ({ matches: true }));
      try {
        renderMap({ selectedId: 'mongo' });

        expect(scrollIntoView).toHaveBeenCalled();
      } finally {
        delete window.matchMedia;
        delete Element.prototype.scrollIntoView;
      }
    });

    it('should leave the page alone when the detail opens on a wide screen', () => {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      window.matchMedia = vi.fn(() => ({ matches: false }));
      try {
        renderMap({ selectedId: 'mongo' });

        expect(scrollIntoView).not.toHaveBeenCalled();
      } finally {
        delete window.matchMedia;
        delete Element.prototype.scrollIntoView;
      }
    });

    it('should move to another component from a link in the panel', async () => {
      const user = userEvent.setup();
      const { onSelect } = renderMap({ selectedId: 'mongo' });

      await user.click(within(screen.getByRole('complementary')).getAllByRole('button', { name: 'fitz-net-api' })[0]);

      expect(onSelect).toHaveBeenCalledWith('fitz-net-api');
    });

    it('should close on the close button and on Escape', async () => {
      const user = userEvent.setup();
      const { onSelect } = renderMap({ selectedId: 'mongo' });

      await user.click(screen.getByRole('button', { name: 'Close details' }));
      expect(onSelect).toHaveBeenLastCalledWith(null);

      onSelect.mockClear();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(onSelect).toHaveBeenCalledWith(null);
    });

    it('should describe the visitors entry point without a status', () => {
      renderMap({ selectedId: 'visitors' });
      const panel = screen.getByRole('complementary');

      expect(panel).toHaveTextContent('Anyone opening fitznet.org in a browser');
      expect(panel).not.toHaveTextContent('If it fails');
    });
  });
});
