import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import coastlines from '../data/world-coastlines.json';

// Data-driven sibling of MegaTreeGlobe: instead of procedural random points, this
// plots real lat/lng — a family's members, or (for the historical demo) a real
// documented lineage — as glowing leaf nodes on a globe with recognizable real
// geography (actual coastlines, not an abstract grid), connected by root arcs
// back to a hub location. Fully interactive — drag to rotate, scroll to zoom,
// hover a marker to see what it represents — not an ambient animation loop.
const RADIUS = 2.2;

function latLngToVector3(lat, lng, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function buildArcPoints(p1, p2, bulge) {
  const points = [];
  const segments = 48;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = new THREE.Vector3().copy(p1).lerp(p2, t).normalize();
    const radius = RADIUS + Math.sin(t * Math.PI) * bulge;
    points.push(point.multiplyScalar(radius));
  }
  return points;
}

function buildCoastlineLines() {
  const group = new THREE.Group();
  const material = new THREE.LineBasicMaterial({
    color: 0x6ee7a0,
    transparent: true,
    opacity: 0.55,
  });
  for (const ring of coastlines) {
    const pts = ring.map(([lng, lat]) => latLngToVector3(lat, lng, RADIUS * 1.002));
    const geometry = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(geometry, material));
  }
  return { group, material };
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export default function FamilyFootprintGlobe({ points = [], hub, height = 420 }) {
  const containerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null); // { x, y, text }

  useEffect(() => {
    const container = containerRef.current;
    const hasContent = hub || (points && points.length > 0);
    if (!container || !hasContent) return undefined;
    if (!supportsWebGL()) return undefined;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth;
    const h = container.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / h, 0.1, 100);
    camera.position.set(0, 0.5, 6.5);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, h);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 12;
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = 0.6;

    const group = new THREE.Group();
    scene.add(group);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS * 0.97, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x08160f, transparent: true, opacity: 0.85 })
    );
    group.add(core);

    const graticule = new THREE.Mesh(
      new THREE.SphereGeometry(RADIUS * 0.995, 18, 12),
      new THREE.MeshBasicMaterial({ color: 0x2ecc71, wireframe: true, transparent: true, opacity: 0.06 })
    );
    group.add(graticule);

    const { group: coastlineGroup } = buildCoastlineLines();
    group.add(coastlineGroup);

    const hubVec = hub ? latLngToVector3(hub.lat, hub.lng, RADIUS) : null;
    if (hubVec) {
      // Face the hub toward the camera's default viewing direction (+Z) instead
      // of leaving whatever region happens to be at lng=0 in view — otherwise a
      // story centered on, say, Europe or Appalachia opens looking at the wrong
      // side of the planet with no visible sign anything is there.
      group.rotation.y = -Math.atan2(hubVec.x, hubVec.z);
    }
    const pickable = []; // { mesh, label }
    if (hubVec) {
      const hubMarker = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.06, 1),
        new THREE.MeshBasicMaterial({ color: 0xffe9a8 })
      );
      hubMarker.position.copy(hubVec);
      group.add(hubMarker);
      pickable.push({ mesh: hubMarker, label: hub.label ?? 'Base location' });
    }

    const markers = [hubVec ? pickable[0].mesh : null].filter(Boolean);
    const arcLines = [];
    for (const p of points) {
      const vec = latLngToVector3(p.lat, p.lng, RADIUS);
      const size = 0.03 + Math.min(p.weight ?? 1, 10) * 0.006;
      const marker = new THREE.Mesh(
        new THREE.IcosahedronGeometry(size, 0),
        new THREE.MeshBasicMaterial({ color: p.color ?? 0xffb703 })
      );
      marker.position.copy(vec);
      group.add(marker);
      markers.push(marker);
      pickable.push({ mesh: marker, label: p.label ?? 'Member' });

      if (hubVec && vec.distanceTo(hubVec) > 0.01) {
        const bulge = 0.25 + Math.min(vec.distanceTo(hubVec) / RADIUS, 1.5) * 0.5;
        const geometry = new THREE.BufferGeometry().setFromPoints(buildArcPoints(hubVec, vec, bulge));
        const material = new THREE.LineBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const line = new THREE.Line(geometry, material);
        group.add(line);
        arcLines.push({ line, phase: Math.random() * Math.PI * 2 });
      }
    }

    const raycaster = new THREE.Raycaster();
    raycaster.params.Mesh.threshold = 0.05;
    const pointerNdc = new THREE.Vector2();
    let hovered = null;

    function handlePointerMove(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(markers, false);
      if (hits.length > 0) {
        const hit = pickable.find((p) => p.mesh === hits[0].object);
        hovered = hit ?? null;
        renderer.domElement.style.cursor = hovered ? 'pointer' : 'default';
        if (hovered) {
          setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, text: hovered.label });
        } else {
          setTooltip(null);
        }
      } else {
        hovered = null;
        renderer.domElement.style.cursor = 'default';
        setTooltip(null);
      }
    }
    function handlePointerLeave() {
      hovered = null;
      setTooltip(null);
    }
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const clock = new THREE.Clock();
    let frameId;
    function animate() {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      controls.update();
      for (const { line, phase } of arcLines) {
        line.material.opacity = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(elapsed * 0.8 + phase));
      }
      renderer.render(scene, camera);
    }
    animate();

    function handleResize() {
      const w = container.clientWidth;
      const hh = container.clientHeight;
      camera.aspect = w / hh;
      camera.updateProjectionMatrix();
      renderer.setSize(w, hh);
    }
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      controls.dispose();
      container.removeChild(renderer.domElement);
      core.geometry.dispose();
      core.material.dispose();
      graticule.geometry.dispose();
      graticule.material.dispose();
      coastlineGroup.children.forEach((l) => l.geometry.dispose());
      coastlineGroup.children[0]?.material.dispose();
      markers.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      arcLines.forEach(({ line }) => {
        line.geometry.dispose();
        line.material.dispose();
      });
      renderer.dispose();
    };
  }, [points, hub]);

  return (
    <div
      ref={containerRef}
      className="family-footprint-globe"
      style={{ height, position: 'relative' }}
    >
      {tooltip && (
        <div
          className="globe-tooltip"
          style={{ left: tooltip.x + 12, top: tooltip.y + 12 }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
