import { describe, expect, it } from 'vitest';
import { ALL_NODES, NODE_STATUS } from '../constants/architecture';
import { HEALTH, blastRadius, computeImpact, computeVerdict, healthOf, isMonitored, labelFor } from './impactModel';

/** Every monitored node healthy; everything else as it would normally report. */
function healthyStatuses(overrides = {}) {
  const base = Object.fromEntries(
    ALL_NODES.map((n) => {
      switch (n.statusSource.kind) {
        case 'external':
          return [n.id, NODE_STATUS.EXTERNAL];
        case 'unmonitored':
          return [n.id, NODE_STATUS.UNMONITORED];
        case 'inferred':
          return [n.id, NODE_STATUS.INFERRED_ONLINE];
        default:
          return [n.id, NODE_STATUS.ONLINE];
      }
    })
  );
  return { ...base, ...overrides };
}

describe('healthOf', () => {
  it('should bucket inferred-online as up and inferred-unknown as unknown', () => {
    expect(healthOf(NODE_STATUS.INFERRED_ONLINE)).toBe(HEALTH.UP);
    expect(healthOf(NODE_STATUS.INFERRED_UNKNOWN)).toBe(HEALTH.UNKNOWN);
  });

  it('should treat a missing status as unknown', () => {
    expect(healthOf(undefined)).toBe(HEALTH.UNKNOWN);
  });
});

describe('blastRadius', () => {
  it('should take the API, the website and the ESP32-free paths down with Mongo', () => {
    const ids = blastRadius('mongo').map((hit) => hit.id);

    expect(ids).toContain('fitz-net-api');
    expect(ids).toContain('fitz-net-website');
    expect(ids).not.toContain('gamerbell');
  });

  it('should let the bell keep working when the API is down', () => {
    const ids = blastRadius('fitz-net-api').map((hit) => hit.id);

    expect(ids).toEqual(['fitz-net-website']);
  });

  it('should take everything in the Docker VM down with the Proxmox host', () => {
    const ids = blastRadius('proxmox').map((hit) => hit.id);

    ['vm-docker', 'vm-gameserver', 'fitz-net-website', 'fitz-net-api', 'gamerbell', 'mongo', 'esp32-bell'].forEach((id) =>
      expect(ids).toContain(id)
    );
    expect(ids).not.toContain('fitz-bot');
  });

  it('should take Fitz-Bot down with the Raspberry Pi and nothing else', () => {
    expect(blastRadius('raspberry-pi').map((hit) => hit.id)).toEqual(['fitz-bot']);
  });

  it('should say what each dependent loses', () => {
    const hit = blastRadius('gamerbell').find((h) => h.id === 'esp32-bell');

    expect(hit.effect).toMatch(/bell presses/);
  });

  it('should not treat GamerBell serving OTA as the bell being a dependency of GamerBell', () => {
    expect(blastRadius('esp32-bell')).toEqual([]);
  });
});

describe('computeImpact', () => {
  it('should report no roots or impact when everything is healthy', () => {
    const { roots, impacted } = computeImpact(healthyStatuses());

    expect(roots).toEqual([]);
    expect(impacted).toEqual({});
  });

  it('should mark the down node as a root and its dependents as impacted', () => {
    const { roots, impacted, healthById } = computeImpact(healthyStatuses({ gamerbell: NODE_STATUS.OFFLINE }));

    expect(roots.map((r) => r.id)).toEqual(['gamerbell']);
    expect(healthById.gamerbell).toBe(HEALTH.DOWN);
    expect(impacted['fitz-net-website'][0]).toMatchObject({ root: 'gamerbell', effect: 'the live bell button' });
    expect(impacted['esp32-bell']).toBeDefined();
  });

  it('should not list a node as impacted when it is itself down', () => {
    const { roots, impacted } = computeImpact(
      healthyStatuses({ 'fitz-net-api': NODE_STATUS.OFFLINE, 'fitz-net-website': NODE_STATUS.OFFLINE })
    );

    expect(impacted['fitz-net-website']).toBeUndefined();
    expect(roots.find((r) => r.id === 'fitz-net-api').affects).toEqual([]);
  });

  it('should treat degraded nodes as roots too', () => {
    const { roots } = computeImpact(healthyStatuses({ mongo: NODE_STATUS.DEGRADED }));

    expect(roots).toEqual([expect.objectContaining({ id: 'mongo', health: HEALTH.DEGRADED })]);
  });

  it('should explain that Mongo cannot be checked while the API is down', () => {
    const { blind } = computeImpact(
      healthyStatuses({ 'fitz-net-api': NODE_STATUS.OFFLINE, mongo: NODE_STATUS.UNKNOWN })
    );

    expect(blind.mongo).toBe("Can't be checked while fitz-net-api is down");
  });

  it('should explain that the bell cannot be checked while GamerBell is down', () => {
    const { blind } = computeImpact(
      healthyStatuses({ gamerbell: NODE_STATUS.OFFLINE, 'esp32-bell': NODE_STATUS.INFERRED_UNKNOWN })
    );

    expect(blind['esp32-bell']).toMatch(/GamerBell/);
  });

  it('should show monitored nodes as checking before the first check lands', () => {
    const { healthById } = computeImpact({}, { checking: true });

    expect(healthById['fitz-net-api']).toBe(HEALTH.CHECKING);
    expect(healthById.discord).toBe(HEALTH.UNKNOWN);
  });
});

describe('computeVerdict', () => {
  it('should say all systems operational when nothing is down', () => {
    const verdict = computeVerdict(computeImpact(healthyStatuses()));

    expect(verdict.level).toBe('operational');
    expect(verdict.headline).toBe('All systems operational');
    expect(verdict.counts.healthy).toBe(verdict.counts.monitored);
  });

  it('should name the one component that is down', () => {
    const verdict = computeVerdict(computeImpact(healthyStatuses({ gamerbell: NODE_STATUS.OFFLINE })));

    expect(verdict.level).toBe('outage');
    expect(verdict.headline).toBe(`${labelFor('gamerbell')} is down`);
  });

  it('should count several components that are down', () => {
    const verdict = computeVerdict(
      computeImpact(healthyStatuses({ gamerbell: NODE_STATUS.OFFLINE, 'fitz-net-api': NODE_STATUS.OFFLINE }))
    );

    expect(verdict.headline).toBe('2 components are down');
  });

  it('should call out degraded systems when nothing is fully down', () => {
    const verdict = computeVerdict(computeImpact(healthyStatuses({ mongo: NODE_STATUS.DEGRADED })));

    expect(verdict.level).toBe('degraded');
  });

  it('should report checking before the first check lands', () => {
    const verdict = computeVerdict(computeImpact({}, { checking: true }), { checking: true });

    expect(verdict.level).toBe('checking');
  });

  it('should count the monitored, unmonitored and third-party components', () => {
    const { counts } = computeVerdict(computeImpact(healthyStatuses()));

    expect(counts.monitored).toBe(ALL_NODES.filter(isMonitored).length);
    expect(counts.external).toBe(3);
    expect(counts.unmonitored).toBeGreaterThan(0);
  });
});
