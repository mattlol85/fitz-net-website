import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { fetchNodes } from '../services/nodeService';
import { createRendererOrNull } from '../utils/webgl';
import { useThreeHoverRaycast } from '../hooks/useThreeHoverRaycast';
import {
  STAGE_COLOR,
  addDust,
  addGridFloor,
  createBloomComposer,
  createIntro,
  createLabelRenderer,
  disposeObject3D,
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
} from '../utils/cinematicStage';
import '../css/AiNodesGraph.css';

const STATUS_COLOR = {
  ONLINE: 0x10b981,
  BUSY: 0xf59e0b,
  OFFLINE: 0x6b7280,
};

function statusColor(status) {
  return STATUS_COLOR[status] || STATUS_COLOR.OFFLINE;
}

const HUB_COLOR = 0x22d3ee;
const ORBIT_RADII = [3, 4.2, 5.4];
/** Data packets run hub → node on live links; a busy node's stream runs faster. */
const PACKET_SPEED = { ONLINE: 0.45, BUSY: 0.95 };

function isLive(status) {
  return status === 'ONLINE' || status === 'BUSY';
}

/** "16 GB · 2 models" — whatever the node reports. */
export function nodeSubtitle(node) {
  const parts = [];
  if (node.vramGb) parts.push(`${node.vramGb} GB`);
  const count = node.models?.length ?? 0;
  if (count) parts.push(`${count} model${count === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

/** Remove one node's sphere, label, beam and packet from the scene and free them. */
function disposeNodeEntry(scene, { mesh, beam, packet }) {
  removeLabelElements(mesh);
  scene.remove(mesh);
  disposeObject3D(mesh);
  if (beam) {
    scene.remove(beam);
    beam.geometry.dispose();
    beam.material.dispose();
  }
  if (packet) {
    scene.remove(packet);
    packet.material.dispose();
  }
}

export default function AiNodesGraph() {
  const containerRef = useRef(null);
  const nodesRef = useRef([]); // [{ mesh, node }]
  const [nodes, setNodes] = useState([]);
  const { hovered, setHovered, bindPointerEvents } = useThreeHoverRaycast();
  const [error, setError] = useState(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Poll the node list
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const list = await fetchNodes();
        if (!cancelled) {
          setNodes(list);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    };

    load();
    const interval = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Three.js scene setup (once)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(STAGE_COLOR, 13, 28);
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    const reducedMotion = prefersReducedMotion();
    const intro = createIntro(camera, {
      from: new THREE.Vector3(0, 6, 16),
      to: new THREE.Vector3(0, 2.5, 9),
      duration: 1.8,
      reducedMotion,
    });

    const renderer = createRendererOrNull({ antialias: true, alpha: true });
    if (!renderer) {
      setWebglUnavailable(true);
      return undefined;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const composer = createBloomComposer(renderer, scene, camera, { width, height, strength: 0.85, threshold: 0.7 });
    const labelRenderer = createLabelRenderer(container, width, height);
    const haloTexture = makeHaloTexture();

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const pointLight = new THREE.PointLight(0xffffff, 1.2);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);
    // The core lights the nodes around it
    const coreLight = new THREE.PointLight(HUB_COLOR, 6, 9, 1.6);
    scene.add(coreLight);
    const rimViolet = new THREE.DirectionalLight(0xa78bfa, 0.8);
    rimViolet.position.set(8, 2, -6);
    scene.add(rimViolet);

    // Scenery: floor grid, dust, faint orbit tracks. Disposed together on unmount.
    const scenery = new THREE.Group();
    scene.add(scenery);
    addGridFloor(scenery, { y: -1.6, size: 26, divisions: 26 });
    const dust = addDust(scenery, { count: 220, spread: [18, 8, 14], texture: haloTexture, size: 0.08 });
    ORBIT_RADII.forEach((radius) => {
      const track = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.008, 6, 160),
        new THREE.MeshBasicMaterial({ color: HUB_COLOR, transparent: true, opacity: 0.16 })
      );
      track.rotation.x = Math.PI / 2;
      track.raycast = () => {};
      scenery.add(track);
    });

    // Hub: a glowing core inside a counter-rotating wireframe shell, with an equatorial ring
    const hubGeometry = new THREE.IcosahedronGeometry(0.9, 1);
    const hubMaterial = new THREE.MeshStandardMaterial({
      color: HUB_COLOR,
      emissive: HUB_COLOR,
      emissiveIntensity: 0.6,
      wireframe: true,
      transparent: true,
      opacity: 0.7,
    });
    const hub = new THREE.Mesh(hubGeometry, hubMaterial);
    scene.add(hub);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.48, 1),
      new THREE.MeshStandardMaterial({ color: HUB_COLOR, emissive: HUB_COLOR, emissiveIntensity: 1.3, flatShading: true })
    );
    scenery.add(core);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.018, 8, 120),
      new THREE.MeshBasicMaterial({ color: HUB_COLOR, transparent: true, opacity: 0.75 })
    );
    ring.rotation.x = Math.PI / 2.3;
    scenery.add(ring);
    const coreHalo = makeHalo(haloTexture, HUB_COLOR, 2.8, 0.4);
    if (coreHalo) scenery.add(coreHalo);

    let animationId;
    let onScreen = startsVisible();
    let introStart = null;
    const clock = new THREE.Timer();

    const animate = () => {
      animationId = requestAnimationFrame(animate);
      if (!onScreen) return;
      clock.update();
      const elapsed = clock.getElapsed();
      // This graph sits below the fold: start the fly-in when it is first seen
      if (introStart === null) introStart = elapsed;
      intro(elapsed - introStart);
      updateDust(dust, elapsed, reducedMotion);

      hub.rotation.y = -elapsed * 0.2;
      hub.rotation.x = elapsed * 0.1;
      core.rotation.y = elapsed * 0.5;
      const breath = reducedMotion ? 0 : Math.sin(elapsed * 2.2);
      core.scale.setScalar(1 + breath * 0.07);
      ring.rotation.z = elapsed * 0.35;
      if (coreHalo) coreHalo.material.opacity = 0.32 + breath * 0.08;

      nodesRef.current.forEach(({ mesh, beam, packet, speed }, i) => {
        const angle = elapsed * 0.3 + (i / Math.max(1, nodesRef.current.length)) * Math.PI * 2;
        const radius = mesh.userData.orbitRadius;
        mesh.position.x = Math.cos(angle) * radius;
        mesh.position.z = Math.sin(angle) * radius;
        mesh.position.y = Math.sin(elapsed * 0.6 + i) * 0.3;
        mesh.rotation.y += 0.01;

        if (beam) {
          const attr = beam.geometry.attributes.position;
          attr.setXYZ(1, mesh.position.x, mesh.position.y, mesh.position.z);
          attr.needsUpdate = true;
        }
        if (packet) {
          const k = (elapsed * speed + i * 0.37) % 1;
          packet.position.copy(mesh.position).multiplyScalar(k);
        }
      });

      if (composer) composer.render();
      else renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();
    const unobserveVisibility = observeVisibility(container, (visible) => {
      onScreen = visible;
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      labelRenderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    const unbindPointerEvents = bindPointerEvents(renderer.domElement, camera, nodesRef);

    // Expose for the nodes-sync effect below
    container.__scene = scene;
    container.__haloTexture = haloTexture;

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      unobserveVisibility();
      unbindPointerEvents();
      nodesRef.current.forEach((entry) => disposeNodeEntry(scene, entry));
      nodesRef.current = [];
      hubGeometry.dispose();
      hubMaterial.dispose();
      disposeObject3D(scenery);
      haloTexture?.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      labelRenderer.domElement.remove();
      delete container.__scene;
      delete container.__haloTexture;
    };
  }, []);

  // Sync node meshes whenever the fetched node list changes
  useEffect(() => {
    const container = containerRef.current;
    const scene = container?.__scene;
    if (!scene) return;

    const haloTexture = container.__haloTexture ?? null;

    nodesRef.current.forEach((entry) => disposeNodeEntry(scene, entry));
    nodesRef.current = [];

    nodes.forEach((node, i) => {
      const color = statusColor(node.status);
      const live = isLive(node.status);
      const size = 0.25 + Math.min(0.35, (node.vramGb || 8) / 64);
      const geometry = new THREE.SphereGeometry(size, 24, 24);
      const material = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: live ? 0.8 : 0.15,
        roughness: 0.35,
        metalness: 0.2,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.orbitRadius = ORBIT_RADII[i % ORBIT_RADII.length];

      const halo = makeHalo(haloTexture, color, size * (live ? 6 : 3.5), live ? 0.7 : 0.25);
      if (halo) mesh.add(halo);

      const label = makeLabel({ title: node.name, subtitle: nodeSubtitle(node), accent: hexToCss(color) });
      label.center.set(0.5, 1.15);
      label.position.y = -size;
      setLabelStatus(label, hexToCss(color));
      mesh.add(label);
      scene.add(mesh);

      // Link back to the hub: bright with a travelling packet when live, a faint thread when not
      const beam = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({
          color: live ? color : 0x475569,
          transparent: true,
          opacity: live ? 0.55 : 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beam.raycast = () => {};
      scene.add(beam);

      const packet = live ? makeHalo(haloTexture, color, 0.45, 0.95) : null;
      if (packet) scene.add(packet);

      nodesRef.current.push({ mesh, node, beam, packet, speed: PACKET_SPEED[node.status] ?? 0 });
    });
  }, [nodes]);

  return (
    <div className="ai-nodes-graph">
      <h2>AI Worker Nodes</h2>
      {error && <div className="ai-nodes-graph__error">Couldn't load nodes: {error}</div>}
      {nodes.length === 0 && !error && (
        <div className="ai-nodes-graph__empty">No AI nodes registered yet.</div>
      )}
      {webglUnavailable && (
        <div className="ai-nodes-graph__empty">
          WebGL isn't available in this browser — showing node list only.
        </div>
      )}
      <div className={`ai-nodes-graph__canvas cinematic-stage${webglUnavailable ? ' cinematic-stage--empty' : ''}`} ref={containerRef} data-testid="ai-nodes-canvas" />
      {webglUnavailable && nodes.length > 0 && (
        <ul className="ai-nodes-graph__fallback-list">
          {nodes.map((node) => (
            <li key={node.id}>
              <strong>{node.name}</strong> — {node.status}
              {node.models?.length > 0 && ` (${node.models.join(', ')})`}
            </li>
          ))}
        </ul>
      )}
      {hovered && (
        <div
          className="ai-nodes-graph__tooltip"
          style={{ left: hovered.x + 12, top: hovered.y + 12 }}
        >
          <strong>{hovered.node.name}</strong>
          <div>Status: {hovered.node.status}</div>
          {hovered.node.models?.length > 0 && <div>Models: {hovered.node.models.join(', ')}</div>}
          {hovered.node.lastHeartbeatAt && (
            <div>Last heartbeat: {new Date(hovered.node.lastHeartbeatAt).toLocaleTimeString()}</div>
          )}
        </div>
      )}
    </div>
  );
}
