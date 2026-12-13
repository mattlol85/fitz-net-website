/**
 * Shared "cinematic stage" pieces for the three.js scenes on the Status page:
 * bloom post-processing, crisp HTML labels that bloom can't blur, a grid floor,
 * drifting dust, glow halos and an intro camera move. Everything degrades to a
 * no-op (or null) where the browser or the test environment can't support it.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import '../css/CinematicStage.css';

/** Deep navy the CSS stage gradient fades to; fog matches it so depth falls off into it. */
export const STAGE_COLOR = 0x050b1a;

/**
 * Bloom composer over a real WebGLRenderer. Returns null for anything else
 * (e.g. the fake renderers in tests), so callers fall back to renderer.render.
 */
export function createBloomComposer(renderer, scene, camera, opts = {}) {
  if (!renderer?.isWebGLRenderer) return null;
  const { strength = 0.85, radius = 0.55, threshold = 0.62, width = 1, height = 1 } = opts;
  try {
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), strength, radius, threshold);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setSize(width, height);
    return {
      bloom,
      render: () => composer.render(),
      setSize: (w, h) => composer.setSize(w, h),
      dispose: () => {
        composer.passes.forEach((pass) => pass.dispose?.());
        composer.dispose();
      },
    };
  } catch {
    return null;
  }
}

/**
 * HTML label layer laid over the canvas. Pointer events pass through to the canvas.
 * With `backdrop`, the layer goes *behind* the (transparent) canvas instead, so 3D
 * objects cover its labels — for scenery captions that must not sit on top of icons.
 */
export function createLabelRenderer(container, width, height, { backdrop = false } = {}) {
  const labelRenderer = new CSS2DRenderer();
  const el = labelRenderer.domElement;
  el.className = backdrop ? 'stage-labels stage-labels--backdrop' : 'stage-labels';
  el.style.position = 'absolute';
  el.style.inset = '0';
  el.style.pointerEvents = 'none';
  // The tooltip, detail panel and fallback list carry the same text for assistive tech
  el.setAttribute('aria-hidden', 'true');
  labelRenderer.setSize(width, height);
  if (backdrop) container.insertBefore(el, container.firstChild);
  else container.appendChild(el);
  return labelRenderer;
}

/**
 * A HUD chip: optional status dot, title, optional subtitle.
 * `variant` is '' | 'small' | 'tier'.
 */
export function makeLabel({ title, subtitle, accent, variant = '', showDot = true }) {
  const el = document.createElement('div');
  el.className = `stage-label${variant ? ` stage-label--${variant}` : ''}`;
  if (accent) el.style.setProperty('--stage-label-accent', accent);

  let dotEl = null;
  if (showDot) {
    dotEl = document.createElement('i');
    dotEl.className = 'stage-label__dot';
    el.appendChild(dotEl);
  }
  const titleEl = document.createElement('span');
  titleEl.className = 'stage-label__title';
  titleEl.textContent = title;
  el.appendChild(titleEl);

  let subEl = null;
  if (subtitle) {
    subEl = document.createElement('span');
    subEl.className = 'stage-label__sub';
    subEl.textContent = subtitle;
    el.appendChild(subEl);
  }

  const label = new CSS2DObject(el);
  label.userData.dotEl = dotEl;
  label.userData.subEl = subEl;
  return label;
}

/** Colour a label's status dot (and its glow). */
export function setLabelStatus(label, cssColor) {
  const dot = label?.userData?.dotEl;
  if (!dot) return;
  dot.style.background = cssColor;
  dot.style.boxShadow = `0 0 8px ${cssColor}`;
}

/**
 * CSS2DObject only removes its element when *it* is detached, not when an
 * ancestor is. Call this on any subtree that is being thrown away.
 */
export function removeLabelElements(root) {
  root?.traverse?.((obj) => {
    if (obj.isCSS2DObject && obj.element?.parentNode) obj.element.remove();
  });
}

/** A faint neon floor grid that fades into the fog. */
export function addGridFloor(parent, { y = 0, size = 44, divisions = 44, color = 0x22d3ee, opacity = 0.13 } = {}) {
  const grid = new THREE.GridHelper(size, divisions, color, color);
  grid.position.y = y;
  const materials = Array.isArray(grid.material) ? grid.material : [grid.material];
  materials.forEach((m) => {
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
  });
  grid.userData.stageFloor = true;
  parent.add(grid);
  return grid;
}

/** Soft radial-gradient texture for halos, dust and comet trails. Null without a 2D context. */
export function makeHaloTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.createRadialGradient !== 'function') return null;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** An additive glow sprite. Ignored by raycasts so it never widens a hover target. */
export function makeHalo(texture, color, scale = 1, opacity = 0.75) {
  if (!texture) return null;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sprite.scale.setScalar(scale);
  sprite.raycast = () => {};
  return sprite;
}

/** Drifting dust motes. */
export function addDust(parent, { count = 300, spread = [30, 14, 16], color = 0x93c5fd, size = 0.07, texture = null } = {}) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * spread[0];
    positions[i * 3 + 1] = (Math.random() - 0.5) * spread[1];
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread[2];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color,
    size,
    map: texture,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.raycast = () => {};
  points.userData.stageDust = true;
  parent.add(points);
  return points;
}

export function updateDust(points, t, reducedMotion = false) {
  if (!points || reducedMotion) return;
  points.rotation.y = t * 0.012;
  points.position.y = Math.sin(t * 0.15) * 0.25;
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Whether a stage should start out rendering: until the observer reports, only when there is none. */
export function startsVisible() {
  return typeof IntersectionObserver === 'undefined';
}

/** Dispose a subtree's geometries and materials. Sprites share one geometry inside three, so skip theirs. */
export function disposeObject3D(root) {
  root?.traverse?.((child) => {
    if (child.geometry && !child.isSprite) child.geometry.dispose();
    child.material?.dispose?.();
  });
}

/** Calls `cb(isVisible)` as the element scrolls in and out of view. No-op without IntersectionObserver. */
export function observeVisibility(el, cb) {
  if (!el || typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (entry) cb(entry.isIntersecting);
  });
  io.observe(el);
  return () => io.disconnect();
}

export const easeOutCubic = (k) => 1 - (1 - k) ** 3;

/**
 * Camera dolly from `from` to `to` over `duration` seconds, looking at `target`.
 * Returns step(t) to call each frame; jumps straight to the end under reduced motion.
 */
export function createIntro(camera, { from, to, target = new THREE.Vector3(), duration = 1.6, reducedMotion = false }) {
  const start = from.clone();
  const end = to.clone();
  let done = false;
  const step = (t) => {
    if (done) return;
    const k = reducedMotion ? 1 : Math.min(1, t / duration);
    camera.position.lerpVectors(start, end, easeOutCubic(k));
    camera.lookAt(target);
    if (k >= 1) done = true;
  };
  step(0);
  return step;
}

/** Number → '#rrggbb'. */
export function hexToCss(hex) {
  return `#${hex.toString(16).padStart(6, '0')}`;
}
