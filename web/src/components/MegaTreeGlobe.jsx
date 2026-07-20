import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Landing hero: the "topological map of humanity" — a glowing neural mesh wrapping
// a blue-marble Earth. Nodes (cities + population points) are linked by arcing
// cyan/purple/gold connections with live data pulses flowing along them, plus a
// DNA double-helix accent orbiting the planet. Drag to spin. Pure display art.
const SPHERE_RADIUS = 2.4;
const EARTH_TEX = 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg';

const CITIES = [
  { name: 'New York', lat: 40.7, lng: -74 },
  { name: 'London', lat: 51.5, lng: -0.1 },
  { name: 'Lagos', lat: 6.5, lng: 3.4 },
  { name: 'Athens', lat: 38, lng: 23.7 },
  { name: 'São Paulo', lat: -23.5, lng: -46.6 },
  { name: 'Tokyo', lat: 35.7, lng: 139.7 },
  { name: 'Mumbai', lat: 19.1, lng: 72.9 },
  { name: 'Toronto', lat: 43.7, lng: -79.4 },
];

const PALETTE = [
  { hex: 0x22d3ee, rgb: '34,211,238' }, // cyan
  { hex: 0xa855f7, rgb: '168,85,247' }, // purple
  { hex: 0xffb703, rgb: '255,183,3' }, // gold
];

function latLngToVec3(lat, lng, r) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

function fibSphere(n) {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = golden * i;
    pts.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
  }
  return pts;
}

// Great-circle arc between two unit vectors, bulging out above the surface.
function arcPath(a, b, segs) {
  const pts = [];
  const bulge = 0.12 + a.distanceTo(b) * 0.42;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3().copy(a).lerp(b, t).normalize();
    const r = SPHERE_RADIUS + Math.sin(t * Math.PI) * bulge;
    pts.push(p.multiplyScalar(r));
  }
  return pts;
}

function samplePath(path, f) {
  const n = path.length - 1;
  const x = Math.min(n - 1e-6, Math.max(0, f * n));
  const i = Math.floor(x);
  return path[i].clone().lerp(path[i + 1], x - i);
}

function makeGlowTexture(rgb) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},0.95)`);
  g.addColorStop(0.35, `rgba(${rgb},0.4)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeLabelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 24px -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = 'rgba(224,244,255,0.92)';
  ctx.strokeStyle = 'rgba(4,10,20,0.85)';
  ctx.lineWidth = 5;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(text, 128, 32);
  ctx.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(0.7, 0.175, 1);
  return sprite;
}

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

const ATMO_VERT = `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ATMO_FRAG = `
  varying vec3 vNormal;
  void main() {
    float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.3);
    gl_FragColor = vec4(0.28, 0.72, 1.0, 1.0) * intensity;
  }
`;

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

    // Earth — moody blue marble so the neon network pops.
    const earthMat = new THREE.MeshBasicMaterial({ color: 0x22406a });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(SPHERE_RADIUS, 64, 48), earthMat);
    group.add(earth);
    new THREE.TextureLoader().setCrossOrigin('anonymous').load(
      EARTH_TEX,
      (tex) => {
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        earthMat.map = tex;
        earthMat.color.set(0x9fb2ce); // dim slightly
        earthMat.needsUpdate = true;
      },
      undefined,
      () => {}
    );

    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(SPHERE_RADIUS * 1.07, 48, 32),
      new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT,
        fragmentShader: ATMO_FRAG,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      })
    );
    group.add(atmo);

    // ---- Neural mesh: nodes + arcing links + flowing pulses ----
    const unit = fibSphere(66);
    CITIES.forEach((c) => unit.push(latLngToVec3(c.lat, c.lng, 1).normalize()));

    // Nodes as glowing points, tinted cyan/white with occasional purple.
    const nodePositions = [];
    const nodeColors = [];
    const cCyan = new THREE.Color(0x9becff);
    const cPurple = new THREE.Color(0xc9a6ff);
    const cWhite = new THREE.Color(0xffffff);
    unit.forEach((u, i) => {
      const p = u.clone().multiplyScalar(SPHERE_RADIUS + 0.02);
      nodePositions.push(p.x, p.y, p.z);
      const col = i % 7 === 0 ? cPurple : i % 3 === 0 ? cWhite : cCyan;
      nodeColors.push(col.r, col.g, col.b);
    });
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(nodePositions, 3));
    nodeGeo.setAttribute('color', new THREE.Float32BufferAttribute(nodeColors, 3));
    group.add(
      new THREE.Points(
        nodeGeo,
        new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      )
    );

    // Connections: each node to a few nearest, plus long-range global links.
    const conns = [];
    for (let i = 0; i < unit.length; i++) {
      const near = unit
        .map((u, j) => ({ j, d: unit[i].distanceTo(u) }))
        .filter((o) => o.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);
      for (const { j } of near) if (j > i) conns.push([i, j]);
    }
    for (let k = 0; k < 26; k++) {
      const i = Math.floor(Math.random() * unit.length);
      const j = Math.floor(Math.random() * unit.length);
      if (i !== j) conns.push([i, j]);
    }

    const colorBuffers = PALETTE.map(() => []);
    const pulsePaths = [];
    conns.forEach(([i, j], idx) => {
      const ci = idx % 5 === 0 ? 2 : idx % 3 === 0 ? 1 : 0; // mostly cyan, some purple/gold
      const path = arcPath(unit[i], unit[j], 30);
      for (let s = 0; s < path.length - 1; s++) {
        const a = path[s];
        const b = path[s + 1];
        colorBuffers[ci].push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
      if (idx % 4 === 0 && pulsePaths.length < 30) pulsePaths.push(path);
    });
    PALETTE.forEach((col, ci) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(colorBuffers[ci], 3));
      group.add(
        new THREE.LineSegments(
          geo,
          new THREE.LineBasicMaterial({ color: col.hex, transparent: true, opacity: ci === 0 ? 0.42 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
        )
      );
    });

    // Flowing data pulses along a subset of links.
    const pulseData = pulsePaths.map((path) => ({ path, t: Math.random(), speed: 0.0025 + Math.random() * 0.004 }));
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(pulseData.length * 3), 3));
    const pulses = new THREE.Points(
      pulseGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    group.add(pulses);

    // Glowing "neuron" hubs at some nodes.
    const glowCyan = makeGlowTexture('120,230,255');
    const glowPurple = makeGlowTexture('190,140,255');
    for (let i = 0; i < unit.length; i += 6) {
      const mat = new THREE.SpriteMaterial({ map: i % 12 === 0 ? glowPurple : glowCyan, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const s = new THREE.Sprite(mat);
      s.position.copy(unit[i].clone().multiplyScalar(SPHERE_RADIUS + 0.02));
      s.scale.setScalar(0.28);
      group.add(s);
    }

    // City markers + labels.
    for (const city of CITIES) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      dot.position.copy(latLngToVec3(city.lat, city.lng, SPHERE_RADIUS + 0.02));
      group.add(dot);
      const label = makeLabelSprite(city.name);
      label.position.copy(latLngToVec3(city.lat + 3.5, city.lng, SPHERE_RADIUS + 0.15));
      group.add(label);
    }

    // DNA double-helix accent orbiting the planet.
    const helixGroup = new THREE.Group();
    const helixR = SPHERE_RADIUS * 1.28;
    const strand = (phase, color) => {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * helixR, Math.sin(a * 6 + phase) * 0.22, Math.sin(a) * helixR));
      }
      return new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
      );
    };
    helixGroup.add(strand(0, 0x22d3ee));
    helixGroup.add(strand(Math.PI, 0xa855f7));
    helixGroup.rotation.z = 0.5;
    group.add(helixGroup);

    // ---- Drag to spin ----
    const canvasEl = renderer.domElement;
    const AUTO_ROTATE = 0.0008;
    const DRAG_K = 0.005;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let velY = 0;
    let velX = 0;
    const onDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      velX = 0;
      velY = 0;
      canvasEl.setPointerCapture?.(e.pointerId);
      canvasEl.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      group.rotation.y += dx * DRAG_K;
      group.rotation.x += dy * DRAG_K;
      velY = dx * DRAG_K;
      velX = dy * DRAG_K;
    };
    const onUp = () => {
      dragging = false;
      canvasEl.style.cursor = 'grab';
    };
    canvasEl.style.cursor = 'grab';
    canvasEl.addEventListener('pointerdown', onDown);
    canvasEl.addEventListener('pointermove', onMove);
    canvasEl.addEventListener('pointerup', onUp);
    canvasEl.addEventListener('pointercancel', onUp);

    group.rotation.y = -0.5;
    const pulseAttr = pulseGeo.getAttribute('position');
    let frameId;
    function animate() {
      frameId = requestAnimationFrame(animate);
      // advance data pulses
      for (let p = 0; p < pulseData.length; p++) {
        const pd = pulseData[p];
        pd.t += pd.speed;
        if (pd.t > 1) pd.t -= 1;
        const pos = samplePath(pd.path, pd.t);
        pulseAttr.setXYZ(p, pos.x, pos.y, pos.z);
      }
      pulseAttr.needsUpdate = true;
      helixGroup.rotation.y += 0.002;

      if (!dragging) {
        group.rotation.y += AUTO_ROTATE + velY;
        group.rotation.x += velX;
        velY *= 0.93;
        velX *= 0.93;
        group.rotation.x += -group.rotation.x * 0.02;
      }
      group.rotation.x = Math.max(-0.7, Math.min(0.7, group.rotation.x));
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
      canvasEl.removeEventListener('pointerdown', onDown);
      canvasEl.removeEventListener('pointermove', onMove);
      canvasEl.removeEventListener('pointerup', onUp);
      canvasEl.removeEventListener('pointercancel', onUp);
      container.removeChild(renderer.domElement);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="mega-tree-globe" title="Drag to rotate" />;
}
