import { useEffect, useRef } from 'react';

export interface WorldNodeSpec {
  id: string;
  layerId: string;
  lat: number; // degrees
  lon: number; // degrees
  color: string;
  pillLabel: string;
  clusterHint?: string;
}

export interface WorldArcSpec {
  from: string;
  to: string;
  speed: number;
  phase: number;
  color: string;
}

const WORLD_NODES: WorldNodeSpec[] = [
  {
    id: 'n-obs',
    layerId: 'telemetry',
    lat: 34,
    lon: -42,
    color: '#2DD4BF',
    pillLabel: 'Signal · CPU, Mem, Net, Disk',
    clusterHint: 'Observability · 4 streams',
  },
  {
    id: 'n-logs',
    layerId: 'logs',
    lat: -10,
    lon: -76,
    color: '#FB7185',
    pillLabel: 'Log · HTTP 403 objects.create',
  },
  {
    id: 'n-svc',
    layerId: 'services',
    lat: -16,
    lon: 18,
    color: '#818CF8',
    pillLabel: 'Service · shipment-events-api',
    clusterHint: 'Services · 12 total',
  },
  {
    id: 'n-infra',
    layerId: 'infra',
    lat: -36,
    lon: -14,
    color: '#38BDF8',
    pillLabel: 'Node · gke-prod-a-node-02',
    clusterHint: 'Infrastructure · 6 nodes',
  },
  {
    id: 'n-inc',
    layerId: 'incidents',
    lat: 42,
    lon: 28,
    color: '#FBBF24',
    pillLabel: 'Case · INC-1042 (Critical)',
    clusterHint: 'Incidents · 6 cases',
  },
  {
    id: 'n-alert',
    layerId: 'incidents',
    lat: 8,
    lon: 82,
    color: '#FB923C',
    pillLabel: 'Alert · ALT-9081 High',
  },
  {
    id: 'n-rpt',
    layerId: 'reports',
    lat: -34,
    lon: 74,
    color: '#C084FC',
    pillLabel: 'Report · RPT-2026-104',
  },
  {
    id: 'n-db',
    layerId: 'services',
    lat: 16,
    lon: 148,
    color: '#38BDF8',
    pillLabel: 'DB · tracking-db-primary',
  },
];

const WORLD_ARCS: WorldArcSpec[] = [
  { from: 'n-obs', to: 'n-logs', speed: 0.24, phase: 0.0, color: '#2DD4BF' },
  { from: 'n-logs', to: 'n-infra', speed: 0.21, phase: 0.32, color: '#FB7185' },
  { from: 'n-infra', to: 'n-inc', speed: 0.19, phase: 0.55, color: '#FBBF24' },
  { from: 'n-inc', to: 'n-alert', speed: 0.26, phase: 0.18, color: '#FBBF24' },
  { from: 'n-alert', to: 'n-rpt', speed: 0.22, phase: 0.72, color: '#C084FC' },
  { from: 'n-svc', to: 'n-infra', speed: 0.25, phase: 0.41, color: '#818CF8' },
  { from: 'n-svc', to: 'n-inc', speed: 0.18, phase: 0.85, color: '#818CF8' },
  { from: 'n-obs', to: 'n-inc', speed: 0.17, phase: 0.11, color: '#2DD4BF' },
  { from: 'n-db', to: 'n-svc', speed: 0.2, phase: 0.63, color: '#38BDF8' },
  { from: 'n-db', to: 'n-alert', speed: 0.23, phase: 0.29, color: '#38BDF8' },
  { from: 'n-logs', to: 'n-rpt', speed: 0.16, phase: 0.9, color: '#FB7185' },
];

const LAYER_COLORS: Record<string, string> = {
  telemetry: '#2DD4BF',
  logs: '#FB7185',
  services: '#818CF8',
  infra: '#38BDF8',
  incidents: '#FBBF24',
  reports: '#C084FC',
};

const LAYER_KEYS = Object.keys(LAYER_COLORS);

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Particle {
  v: Vec3;
  color: string;
  layerId: string;
  size: number;
  alpha: number;
  radiusScale: number;
}

function latLonToVec3(latDeg: number, lonDeg: number): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: -Math.sin(lat),
    z: Math.cos(lat) * Math.cos(lon),
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  if (omega < 0.001) return a;
  const sinO = Math.sin(omega);
  const s1 = Math.sin((1 - t) * omega) / sinO;
  const s2 = Math.sin(t * omega) / sinO;
  return {
    x: a.x * s1 + b.x * s2,
    y: a.y * s1 + b.y * s2,
    z: a.z * s1 + b.z * s2,
  };
}

function rotatePoint(v: Vec3, rotY: number, tiltX: number): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = v.x * cosY + v.z * sinY;
  const z1 = -v.x * sinY + v.z * cosY;
  const y1 = v.y;

  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2 };
}

// Deterministic seeded generator so the globe looks rich & cohesive on every load
function createParticlesAndEdges(): {
  particles: Particle[];
  edges: Array<[number, number]>;
} {
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const particles: Particle[] = [];
  const total = 380;

  // Cluster particles around anchor nodes + evenly across sphere bands
  for (let i = 0; i < total; i++) {
    let v: Vec3;
    let layerId: string;
    let radiusScale = 1.0;

    if (i < 220) {
      // Soft halo around one of the anchor nodes
      const anchor = WORLD_NODES[i % WORLD_NODES.length];
      const base = latLonToVec3(anchor.lat, anchor.lon);
      const jitter = 0.42;
      v = normalize({
        x: base.x + (rand() - 0.5) * jitter * 2,
        y: base.y + (rand() - 0.5) * jitter * 2,
        z: base.z + (rand() - 0.5) * jitter * 2,
      });
      layerId = anchor.layerId;
      radiusScale = 0.98 + rand() * 0.06;
    } else {
      // Fibonacci sphere distribution for balanced starry globe shell
      const k = i - 220;
      const n = total - 220;
      const y = 1 - (k / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = k * 2.399963229728653;
      v = { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };
      layerId = LAYER_KEYS[k % LAYER_KEYS.length];
      radiusScale = 0.95 + rand() * 0.08;
    }

    particles.push({
      v,
      color: LAYER_COLORS[layerId] ?? '#94A3B8',
      layerId,
      size: 0.9 + rand() * (i < 160 ? 2.1 : 1.3),
      alpha: 0.35 + rand() * 0.55,
      radiusScale,
    });
  }

  // Subtle constellation filaments between nearby particles
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 200; i++) {
    let links = 0;
    for (let j = i + 1; j < 220 && links < 2; j++) {
      if (particles[i].layerId !== particles[j].layerId) continue;
      const dx = particles[i].v.x - particles[j].v.x;
      const dy = particles[i].v.y - particles[j].v.y;
      const dz = particles[i].v.z - particles[j].v.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.06 && dist < 0.28) {
        edges.push([i, j]);
        links++;
      }
    }
  }

  return { particles, edges };
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  dotColor: string,
  isHighlighted: boolean,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `${isHighlighted ? '600' : '500'} 10.5px Inter, -apple-system, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const padLeft = 20;
  const padRight = 10;
  const w = textWidth + padLeft + padRight;
  const h = 23;
  const r = h / 2;
  const py = y - h / 2;

  ctx.beginPath();
  ctx.roundRect(x, py, w, h, r);
  ctx.fillStyle = isHighlighted ? 'rgba(20, 29, 64, 0.94)' : 'rgba(10, 15, 36, 0.84)';
  ctx.fill();
  ctx.lineWidth = isHighlighted ? 1.3 : 0.9;
  ctx.strokeStyle = isHighlighted ? dotColor : 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();

  // Status dot
  ctx.beginPath();
  ctx.arc(x + 10.5, y, 3, 0, Math.PI * 2);
  ctx.fillStyle = dotColor;
  ctx.fill();

  // Label text
  ctx.fillStyle = isHighlighted ? '#FFFFFF' : '#E2E8F0';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padLeft, y + 0.5);
  ctx.restore();
}

export function WorldGlobeCanvas({
  activeLayerId,
  onSelectLayer,
}: {
  activeLayerId: string;
  onSelectLayer: (layerId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeLayerRef = useRef(activeLayerId);
  const rotRef = useRef({ y: 0.35, x: 0.22, dragging: false, lastX: 0, lastY: 0, velY: 0.14 });
  const nodeHitRef = useRef<Array<{ layerId: string; x: number; y: number }>>([]);

  useEffect(() => {
    activeLayerRef.current = activeLayerId;
  }, [activeLayerId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { particles, edges } = createParticlesAndEdges();
    const anchorVecs = WORLD_NODES.map((n) => ({
      ...n,
      v: latLonToVec3(n.lat, n.lon),
    }));
    const anchorMap = new Map(anchorVecs.map((a) => [a.id, a]));

    let width = container.clientWidth || 640;
    let height = 408;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = container.clientWidth || 640;
      height = 408;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // Smooth continuous rotation (pause while user drags)
      const rot = rotRef.current;
      if (!rot.dragging) {
        rot.y += dt * rot.velY;
        // Gently ease spin velocity back to serene patrol speed
        rot.velY += (0.14 - rot.velY) * Math.min(1, dt * 1.4);
        // Gentle tilt breathing
        rot.x += (0.2 + Math.sin(elapsed * 0.25) * 0.06 - rot.x) * Math.min(1, dt * 1.2);
      }

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2 + 4;
      const R = Math.min(width * 0.34, height * 0.425, 174);
      const selectedLayer = activeLayerRef.current;

      // 1. Subtle deep indigo atmospheric aura & translucent globe shell
      const halo = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.38);
      halo.addColorStop(0, 'rgba(99, 102, 241, 0.14)');
      halo.addColorStop(0.55, 'rgba(0, 56, 255, 0.07)');
      halo.addColorStop(1, 'rgba(10, 15, 36, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.38, 0, Math.PI * 2);
      ctx.fill();

      const sphereFill = ctx.createRadialGradient(
        cx - R * 0.3,
        cy - R * 0.32,
        R * 0.12,
        cx,
        cy,
        R,
      );
      sphereFill.addColorStop(0, 'rgba(49, 46, 129, 0.22)');
      sphereFill.addColorStop(0.65, 'rgba(15, 23, 54, 0.38)');
      sphereFill.addColorStop(1, 'rgba(99, 102, 241, 0.18)');
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = sphereFill;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.stroke();

      // Subtle tilted latitude/longitude wireframe rings for instant 3D globe readability
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 0.8;
      for (const latDeg of [-45, 0, 45]) {
        ctx.beginPath();
        for (let lon = 0; lon <= 360; lon += 6) {
          const p = rotatePoint(latLonToVec3(latDeg, lon), rot.y, rot.x);
          const sx = cx + p.x * R;
          const sy = cy + p.y * R;
          if (lon === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      for (const lonDeg of [0, 60, 120]) {
        ctx.beginPath();
        for (let lat = 0; lat <= 360; lat += 6) {
          const rad = (lat * Math.PI) / 180;
          const lonRad = (lonDeg * Math.PI) / 180;
          const v = {
            x: Math.cos(rad) * Math.sin(lonRad),
            y: Math.sin(rad),
            z: Math.cos(rad) * Math.cos(lonRad),
          };
          const p = rotatePoint(v, rot.y, rot.x);
          const sx = cx + p.x * R;
          const sy = cy + p.y * R;
          if (lat === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Project all particles
      const proj = particles.map((p) => {
        const rp = rotatePoint(p.v, rot.y, rot.x);
        const rad = R * p.radiusScale;
        const depth = (rp.z + 1) / 2; // 0 back .. 1 front
        return {
          x: cx + rp.x * rad,
          y: cy + rp.y * rad,
          z: rp.z,
          depth,
          p,
        };
      });

      // 2. Subtle constellation filament lines
      ctx.lineWidth = 0.65;
      for (const [i, j] of edges) {
        const a = proj[i];
        const b = proj[j];
        const avgDepth = (a.depth + b.depth) / 2;
        if (avgDepth < 0.25) continue;
        const matches = !selectedLayer || a.p.layerId === selectedLayer;
        ctx.strokeStyle = a.p.color;
        ctx.globalAlpha = matches ? avgDepth * 0.22 : avgDepth * 0.06;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 3. Depth-sorted ambient particles (back first, front on top)
      const order = proj.map((item, idx) => ({ item, idx })).sort((a, b) => a.item.z - b.item.z);
      for (const { item } of order) {
        const matches = !selectedLayer || item.p.layerId === selectedLayer;
        const baseAlpha = (0.14 + item.depth * 0.78) * item.p.alpha;
        ctx.globalAlpha = matches ? baseAlpha : baseAlpha * 0.28;
        ctx.fillStyle = item.p.color;
        const radius = Math.max(0.6, item.p.size * (0.62 + item.depth * 0.56));
        ctx.beginPath();
        ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 4. Curved 3D Great-Circle Arcs + Animated Moving Signal Pulses
      const arcSamples = 28;
      for (const arc of WORLD_ARCS) {
        const a = anchorMap.get(arc.from);
        const b = anchorMap.get(arc.to);
        if (!a || !b) continue;

        const involvesSelected =
          !selectedLayer ||
          a.layerId === selectedLayer ||
          b.layerId === selectedLayer;

        const pts: Array<{ x: number; y: number; z: number }> = [];
        for (let s = 0; s <= arcSamples; s++) {
          const t = s / arcSamples;
          const v = slerp(a.v, b.v, t);
          const lift = 1 + Math.sin(t * Math.PI) * 0.14;
          const rp = rotatePoint(v, rot.y, rot.x);
          pts.push({
            x: cx + rp.x * R * lift,
            y: cy + rp.y * R * lift,
            z: rp.z,
          });
        }

        const avgZ = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
        const vis = Math.max(0.14, (avgZ + 1.1) / 2.1);

        // Outer soft glow line
        ctx.save();
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = involvesSelected ? arc.color : '#94A3B8';
        ctx.globalAlpha = (involvesSelected ? 0.34 : 0.1) * vis;
        ctx.lineWidth = involvesSelected ? 4.2 : 1.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Crisp inner core line (BigPanda luminous white-tinted trace)
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = involvesSelected ? '#F1F5F9' : '#94A3B8';
        ctx.globalAlpha = (involvesSelected ? 0.8 : 0.2) * vis;
        ctx.lineWidth = involvesSelected ? 1.5 : 0.8;
        ctx.stroke();

        // Animated traveling packet/pulse comet moving from point A → point B
        if (vis > 0.22) {
          const headT = (elapsed * arc.speed + arc.phase) % 1;
          const tailLen = 0.22;
          const tailT = Math.max(0, headT - tailLen);
          const steps = 10;

          ctx.beginPath();
          for (let k = 0; k <= steps; k++) {
            const tt = tailT + ((headT - tailT) * k) / steps;
            const v = slerp(a.v, b.v, tt);
            const lift = 1 + Math.sin(tt * Math.PI) * 0.14;
            const rp = rotatePoint(v, rot.y, rot.x);
            const sx = cx + rp.x * R * lift;
            const sy = cy + rp.y * R * lift;
            if (k === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = (involvesSelected ? 0.95 : 0.45) * vis;
          ctx.lineWidth = involvesSelected ? 2.6 : 1.5;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Glowing head spark
          const hv = slerp(a.v, b.v, headT);
          const hLift = 1 + Math.sin(headT * Math.PI) * 0.14;
          const hrp = rotatePoint(hv, rot.y, rot.x);
          const hx = cx + hrp.x * R * hLift;
          const hy = cy + hrp.y * R * hLift;

          const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 10);
          glow.addColorStop(0, '#FFFFFF');
          glow.addColorStop(0.35, arc.color);
          glow.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = (involvesSelected ? 0.95 : 0.5) * vis;
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(hx, hy, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(hx, hy, involvesSelected ? 2.6 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Anchor Nodes + Crisp Floating Pills (sorted back → front)
      const projectedNodes = anchorVecs
        .map((n) => {
          const rp = rotatePoint(n.v, rot.y, rot.x);
          return {
            ...n,
            x: cx + rp.x * R,
            y: cy + rp.y * R,
            z: rp.z,
          };
        })
        .sort((a, b) => a.z - b.z);

      nodeHitRef.current = projectedNodes
        .filter((n) => n.z > -0.2)
        .map((n) => ({ layerId: n.layerId, x: n.x, y: n.y }));

      for (const n of projectedNodes) {
        const isFront = n.z > -0.15;
        const isHighlighted = selectedLayer === n.layerId;
        const vis = isFront ? 0.68 + ((n.z + 0.15) / 1.15) * 0.32 : 0.24;

        // Pulsing outer ring for active/front anchor nodes
        if (isFront) {
          const rawPulse = (elapsed * 0.8 + Math.abs(n.lat) * 0.1) % 1;
          const pulse = rawPulse < 0 ? rawPulse + 1 : rawPulse;
          ctx.save();
          ctx.beginPath();
          ctx.arc(n.x, n.y, Math.max(1, 7 + pulse * (isHighlighted ? 12 : 7)), 0, Math.PI * 2);
          ctx.strokeStyle = n.color;
          ctx.globalAlpha = (1 - pulse) * (isHighlighted ? 0.65 : 0.28);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        }

        // Crisp ringed circle node
        ctx.save();
        ctx.globalAlpha = vis;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isHighlighted ? 8.5 : 6.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(10, 15, 36, 0.9)';
        ctx.fill();
        ctx.lineWidth = isHighlighted ? 1.8 : 1.3;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(n.x, n.y, isHighlighted ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();
        ctx.restore();

        // Floating pill label (keep clean & uncluttered — show for frontmost nodes)
        if (n.z > 0.18 || (isHighlighted && n.z > -0.25)) {
          const pillAlpha = Math.min(1, isHighlighted ? 0.98 : (n.z - 0.08) * 1.45);
          ctx.font = '500 10.5px Inter, -apple-system, sans-serif';
          const estW = ctx.measureText(n.pillLabel).width + 32;
          let pillX = n.x + 14;
          if (pillX + estW > width - 8) {
            pillX = Math.max(8, n.x - estW - 14);
          }
          const pillY = Math.max(18, Math.min(height - 18, n.y));
          drawRoundedPill(ctx, pillX, pillY, n.pillLabel, n.color, isHighlighted, pillAlpha);
        }
      }

      // 6. Subtle static corner hint
      ctx.save();
      ctx.font = '500 9.5px JetBrains Mono, monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('DRAG GLOBE TO ROTATE · LIVE SIGNAL FLOW', cx, height - 12);
      ctx.restore();

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    rot.dragging = true;
    rot.lastX = e.clientX;
    rot.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    if (!rot.dragging) return;
    const dx = e.clientX - rot.lastX;
    const dy = e.clientY - rot.lastY;
    rot.lastX = e.clientX;
    rot.lastY = e.clientY;
    rot.y += dx * 0.008;
    rot.x = Math.max(-0.65, Math.min(0.65, rot.x + dy * 0.005));
    rot.velY = dx * 0.04;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    if (rot.dragging) {
      rot.dragging = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: { layerId: string; dist: number } | null = null;
    for (const h of nodeHitRef.current) {
      const dist = Math.hypot(h.x - mx, h.y - my);
      if (dist < 24 && (!best || dist < best.dist)) {
        best = { layerId: h.layerId, dist };
      }
    }
    if (best) onSelectLayer(best.layerId);
  };

  return (
    <div ref={containerRef} className="relative mt-2 w-full h-[408px]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleClick}
        className="block h-[408px] w-full cursor-grab active:cursor-grabbing touch-none"
        aria-label="Animated 3D World globe connecting observability, logs, services, infrastructure, incidents, and reports"
      />
    </div>
  );
}
