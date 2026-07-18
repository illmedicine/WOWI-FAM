import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Decorative landing-page hero background: a "mega tree" grown across a data-sphere
// standing in for the planet ("our mother is earth"). Deliberately procedural, not
// tied to real family data — see LocationFields/createFamily for the real data model.
//
// Performance approach, matching what a scene with thousands of moving points
// actually requires: leaves are one InstancedMesh (a single draw call) with a
// custom vertex/fragment shader doing the per-leaf pulsing on the GPU rather than
// touching each instance's matrix from JS every frame. Root/branch connections are
// a small recycled pool of THREE.Line arcs — new ones keep "growing" without the
// object count ever growing unbounded.
const LEAF_COUNT = 2200;
const ARC_COUNT = 46;
const SPHERE_RADIUS = 2.4;

const LEAF_VERTEX_SHADER = `
  attribute float aPhase;
  uniform float uTime;
  varying float vGlow;
  void main() {
    vGlow = 0.5 + 0.5 * sin(uTime * 1.4 + aPhase);
    vec4 worldPos = instanceMatrix * vec4(position, 1.0);
    vec3 dir = normalize((instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
    worldPos.xyz += dir * (0.05 * vGlow);
    gl_Position = projectionMatrix * modelViewMatrix * worldPos;
  }
`;

const LEAF_FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vGlow;
  void main() {
    vec3 color = mix(uColorA, uColorB, vGlow);
    gl_FragColor = vec4(color, 0.35 + 0.55 * vGlow);
  }
`;

function randomPointOnSphere(radius) {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  return new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function buildArcPoints(p1, p2, bulge) {
  const points = [];
  const segments = 40;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = new THREE.Vector3().copy(p1).lerp(p2, t).normalize();
    const radius = SPHERE_RADIUS + Math.sin(t * Math.PI) * bulge;
    points.push(point.multiplyScalar(radius));
  }
  return points;
}

const ARC_COLORS = [0x4ade80, 0xd4a017, 0x60a5fa];

function makeArc() {
  const p1 = randomPointOnSphere(SPHERE_RADIUS);
  const p2 = randomPointOnSphere(SPHERE_RADIUS);
  const bulge = 0.3 + Math.random() * 0.9;
  const geometry = new THREE.BufferGeometry().setFromPoints(buildArcPoints(p1, p2, bulge));
  const material = new THREE.LineBasicMaterial({
    color: ARC_COLORS[Math.floor(Math.random() * ARC_COLORS.length)],
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return {
    line: new THREE.Line(geometry, material),
    birth: performance.now(),
    lifespanMs: 5000 + Math.random() * 6000,
  };
}

function regenerateArc(arc) {
  const p1 = randomPointOnSphere(SPHERE_RADIUS);
  const p2 = randomPointOnSphere(SPHERE_RADIUS);
  const bulge = 0.3 + Math.random() * 0.9;
  arc.line.geometry.dispose();
  arc.line.geometry = new THREE.BufferGeometry().setFromPoints(buildArcPoints(p1, p2, bulge));
  arc.line.material.color.setHex(ARC_COLORS[Math.floor(Math.random() * ARC_COLORS.length)]);
  arc.birth = performance.now();
  arc.lifespanMs = 5000 + Math.random() * 6000;
}

function arcOpacity(age) {
  if (age < 0.15) return age / 0.15;
  if (age > 0.75) return Math.max(0, 1 - (age - 0.75) / 0.25);
  return 1;
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export default function MegaTreeGlobe() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!supportsWebGL()) return undefined;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 7);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(SPHERE_RADIUS * 0.97, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0x08160f, transparent: true, opacity: 0.65 })
    );
    group.add(core);

    const wireframe = new THREE.Mesh(
      new THREE.SphereGeometry(SPHERE_RADIUS, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x2ecc71, wireframe: true, transparent: true, opacity: 0.1 })
    );
    group.add(wireframe);

    const leafGeometry = new THREE.IcosahedronGeometry(0.02, 0);
    const phases = new Float32Array(LEAF_COUNT);
    for (let i = 0; i < LEAF_COUNT; i++) phases[i] = Math.random() * Math.PI * 2;
    leafGeometry.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

    const leafMaterial = new THREE.ShaderMaterial({
      vertexShader: LEAF_VERTEX_SHADER,
      fragmentShader: LEAF_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(0xb8860b) },
        uColorB: { value: new THREE.Color(0xffe9a8) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, LEAF_COUNT);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < LEAF_COUNT; i++) {
      const pos = randomPointOnSphere(SPHERE_RADIUS + Math.random() * 0.08);
      dummy.position.copy(pos);
      dummy.lookAt(0, 0, 0);
      const scale = 0.6 + Math.random() * 0.9;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    group.add(leaves);

    const arcs = Array.from({ length: ARC_COUNT }, makeArc);
    const arcGroup = new THREE.Group();
    arcs.forEach((arc) => arcGroup.add(arc.line));
    group.add(arcGroup);

    const clock = new THREE.Clock();
    let frameId;

    function animate() {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      leafMaterial.uniforms.uTime.value = elapsed;
      group.rotation.y += 0.0009;
      group.rotation.x = Math.sin(elapsed * 0.05) * 0.08;

      const now = performance.now();
      for (const arc of arcs) {
        const age = (now - arc.birth) / arc.lifespanMs;
        if (age >= 1) {
          regenerateArc(arc);
          arc.line.material.opacity = 0;
        } else {
          arc.line.material.opacity = arcOpacity(age) * 0.55;
        }
      }

      renderer.render(scene, camera);
    }
    animate();

    function handleResize() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      container.removeChild(renderer.domElement);
      leafGeometry.dispose();
      leafMaterial.dispose();
      core.geometry.dispose();
      core.material.dispose();
      wireframe.geometry.dispose();
      wireframe.material.dispose();
      arcs.forEach((arc) => {
        arc.line.geometry.dispose();
        arc.line.material.dispose();
      });
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="mega-tree-globe" aria-hidden="true" />;
}
