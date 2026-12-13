import { describe, expect, it } from 'vitest';
import {
  ALL_EDGES,
  ALL_NODES,
  ARCHITECTURE_NODES,
  HOSTING_DEPENDENCIES,
  LINK_KINDS,
  MAP_COLUMNS,
  VISITORS,
  VM_NODES,
} from './architecture';

describe('architecture constants', () => {
  it('should give every node a unique id', () => {
    const ids = [...ALL_NODES, VISITORS].map((n) => n.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('should only link edges between nodes that exist', () => {
    const ids = new Set([...ALL_NODES, VISITORS].map((n) => n.id));

    ALL_EDGES.forEach((edge) => {
      expect(ids.has(edge.from), `missing from: ${edge.from}`).toBe(true);
      expect(ids.has(edge.to), `missing to: ${edge.to}`).toBe(true);
    });
  });

  it('should only use link kinds that are defined in the legend', () => {
    ALL_EDGES.forEach((edge) => {
      expect(LINK_KINDS[edge.kind]).toBeDefined();
    });
  });

  it('should place every map node in its own slot inside the map columns', () => {
    const slots = [VISITORS, ...ARCHITECTURE_NODES].map((n) => `${n.slot.col}:${n.slot.row}`);

    expect(new Set(slots).size).toBe(slots.length);
    [VISITORS, ...ARCHITECTURE_NODES].forEach((n) => {
      expect(n.slot.col).toBeGreaterThanOrEqual(1);
      expect(n.slot.col).toBeLessThanOrEqual(MAP_COLUMNS.length);
    });
  });

  it('should say what each impact-carrying edge costs its caller', () => {
    ALL_EDGES.filter((e) => e.impact !== false && !LINK_KINDS[e.kind].hosting).forEach((edge) => {
      expect(edge.effect, `${edge.from} → ${edge.to}`).toBeTruthy();
    });
  });

  it('should only deploy containers for services that exist', () => {
    const ids = new Set(ALL_NODES.map((n) => n.id));

    VM_NODES.flatMap((vm) => vm.dockerStack).forEach((serviceId) => {
      expect(ids.has(serviceId), serviceId).toBe(true);
    });
  });

  it('should make every service in a VM depend on that VM', () => {
    VM_NODES.forEach((vm) => {
      vm.dockerStack.forEach((serviceId) => {
        expect(HOSTING_DEPENDENCIES).toContainEqual(expect.objectContaining({ from: serviceId, to: vm.id }));
      });
      expect(HOSTING_DEPENDENCIES).toContainEqual(expect.objectContaining({ from: vm.id, to: 'proxmox' }));
    });
  });
});
