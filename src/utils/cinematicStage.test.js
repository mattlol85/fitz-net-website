import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  addDust,
  addGridFloor,
  createBloomComposer,
  createIntro,
  createLabelRenderer,
  disposeObject3D,
  easeOutCubic,
  hexToCss,
  makeHalo,
  makeHaloTexture,
  makeLabel,
  observeVisibility,
  prefersReducedMotion,
  removeLabelElements,
  setLabelStatus,
  startsVisible,
  updateDust,
} from './cinematicStage';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('cinematicStage', () => {
  it('should skip bloom for anything that is not a real WebGL renderer', () => {
    const fake = { render: vi.fn() };
    expect(createBloomComposer(fake, new THREE.Scene(), new THREE.PerspectiveCamera())).toBeNull();
    expect(createBloomComposer(null, new THREE.Scene(), new THREE.PerspectiveCamera())).toBeNull();
  });

  it('should return null for bloom when the composer cannot be built', () => {
    const broken = { isWebGLRenderer: true };
    expect(createBloomComposer(broken, new THREE.Scene(), new THREE.PerspectiveCamera())).toBeNull();
  });

  it('should read reduced motion from matchMedia', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })));
    expect(prefersReducedMotion()).toBe(true);
    expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('should assume motion is fine when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('should do nothing when IntersectionObserver is unavailable', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const cb = vi.fn();
    const stop = observeVisibility(document.createElement('div'), cb);
    expect(() => stop()).not.toThrow();
    expect(cb).not.toHaveBeenCalled();
  });

  it('should report visibility changes and disconnect on cleanup', () => {
    let fire;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      vi.fn(function FakeObserver(callback) {
        fire = callback;
        this.observe = vi.fn();
        this.disconnect = disconnect;
      })
    );
    const cb = vi.fn();
    const stop = observeVisibility(document.createElement('div'), cb);

    fire([{ isIntersecting: false }]);
    expect(cb).toHaveBeenCalledWith(false);
    stop();
    expect(disconnect).toHaveBeenCalled();
  });

  it('should return no halo texture without a 2D context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(makeHaloTexture()).toBeNull();
    expect(makeHalo(null, 0xffffff)).toBeNull();
  });

  it('should build an additive halo that ignores raycasts', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillRect: vi.fn(),
    });
    const texture = makeHaloTexture();
    const halo = makeHalo(texture, 0xef4444, 2, 0.5);

    expect(texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(halo.material.blending).toBe(THREE.AdditiveBlending);
    expect(halo.material.color.getHex()).toBe(0xef4444);
    expect(halo.scale.x).toBe(2);
    const hits = [];
    halo.raycast(new THREE.Raycaster(), hits);
    expect(hits).toHaveLength(0);
  });

  it('should build a HUD label with a status dot, title and subtitle', () => {
    const label = makeLabel({ title: 'node-a', subtitle: '16 GB', accent: '#22d3ee', variant: 'small' });
    const el = label.element;

    expect(el.className).toBe('stage-label stage-label--small');
    expect(el.style.getPropertyValue('--stage-label-accent')).toBe('#22d3ee');
    expect(el.textContent).toBe('node-a16 GB');
    setLabelStatus(label, '#ef4444');
    expect(label.userData.dotEl.style.background).toBe('rgb(239, 68, 68)');
  });

  it('should leave out the dot and subtitle when not asked for', () => {
    const label = makeLabel({ title: 'Applications', variant: 'tier', showDot: false });
    expect(label.element.querySelector('.stage-label__dot')).toBeNull();
    expect(label.element.querySelector('.stage-label__sub')).toBeNull();
    expect(() => setLabelStatus(label, '#fff')).not.toThrow();
  });

  it('should remove label elements of a discarded subtree', () => {
    const container = document.createElement('div');
    const labelRenderer = createLabelRenderer(container, 300, 200);
    const scene = new THREE.Scene();
    const parent = new THREE.Group();
    parent.add(makeLabel({ title: 'gone soon' }));
    scene.add(parent);
    const camera = new THREE.PerspectiveCamera(50, 1.5, 0.1, 100);
    camera.position.z = 5;

    labelRenderer.render(scene, camera);
    expect(container.textContent).toContain('gone soon');
    expect(labelRenderer.domElement.style.pointerEvents).toBe('none');

    removeLabelElements(parent);
    expect(container.textContent).not.toContain('gone soon');
  });

  it('should put a backdrop label layer behind existing content', () => {
    const container = document.createElement('div');
    const canvas = document.createElement('canvas');
    container.appendChild(canvas);

    const backdrop = createLabelRenderer(container, 10, 10, { backdrop: true });

    expect(container.firstChild).toBe(backdrop.domElement);
    expect(backdrop.domElement.className).toBe('stage-labels stage-labels--backdrop');
  });

  it('should add a translucent grid floor and drifting dust', () => {
    const parent = new THREE.Group();
    const grid = addGridFloor(parent, { y: -2 });
    const dust = addDust(parent, { count: 10 });

    expect(grid.position.y).toBe(-2);
    expect(grid.material.transparent).toBe(true);
    expect(dust.geometry.attributes.position.count).toBe(10);
    updateDust(dust, 10);
    expect(dust.rotation.y).toBeGreaterThan(0);
    const still = addDust(parent, { count: 1 });
    updateDust(still, 10, true);
    expect(still.rotation.y).toBe(0);
  });

  it('should ease the camera from the start to the end of the intro', () => {
    const camera = new THREE.PerspectiveCamera();
    const step = createIntro(camera, {
      from: new THREE.Vector3(0, 0, 30),
      to: new THREE.Vector3(0, 0, 10),
      duration: 2,
    });
    expect(camera.position.z).toBe(30);
    step(1);
    expect(camera.position.z).toBeCloseTo(30 - 20 * easeOutCubic(0.5));
    step(5);
    expect(camera.position.z).toBe(10);
  });

  it('should jump straight to the end of the intro under reduced motion', () => {
    const camera = new THREE.PerspectiveCamera();
    createIntro(camera, {
      from: new THREE.Vector3(0, 0, 30),
      to: new THREE.Vector3(0, 0, 10),
      reducedMotion: true,
    });
    expect(camera.position.z).toBe(10);
  });

  it('should start rendering at once only when visibility cannot be observed', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    expect(startsVisible()).toBe(true);
    vi.stubGlobal('IntersectionObserver', vi.fn());
    expect(startsVisible()).toBe(false);
  });

  it('should hide label layers from assistive tech', () => {
    const labels = createLabelRenderer(document.createElement('div'), 10, 10);
    expect(labels.domElement.getAttribute('aria-hidden')).toBe('true');
  });

  it('should dispose meshes but leave the shared sprite geometry alone', () => {
    const root = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
    root.add(mesh, sprite);
    const meshGeo = vi.spyOn(mesh.geometry, 'dispose');
    const spriteGeo = vi.spyOn(sprite.geometry, 'dispose');
    const spriteMat = vi.spyOn(sprite.material, 'dispose');

    disposeObject3D(root);

    expect(meshGeo).toHaveBeenCalled();
    expect(spriteMat).toHaveBeenCalled();
    expect(spriteGeo).not.toHaveBeenCalled();
  });

  it('should format colours as CSS hex', () => {
    expect(hexToCss(0x0a0b0c)).toBe('#0a0b0c');
  });
});
