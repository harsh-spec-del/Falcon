import { useEffect, useRef } from 'react';

export type MorphMode = 'world' | 'stack' | 'health' | 'signals';

export interface UnifiedLayerSpec {
  id: string;
  label: string;
  countLabel: string;
  neonColor: string;
  nodeLabel: string;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ParticleState {
  idx: number;
  layerSlot: number; // 0..5
  sphereDir: Vec3;   // unit vector for World globe
  diamondUV: { u: number; v: number }; // inside |u|+|v|<=0.92
  streamT: number;   // 0..1 position along Signals wave curve
  streamJitterY: number;
  streamSpeed: number;
  size: number;
  alpha: number;
  radiusScale: number;
  // Interpolated current screen position for buttery morphs
  cx: number;
  cy: number;
  cz: number;
  // Current color cache
  color: string;
}

interface NodeState {
  slot: number; // 0..5
  lat: number;
  lon: number;
  sphereDir: Vec3;
  stackXOffset: number; // -1..1 inside diamond
  stackYOffset: number;
  streamT: number;
  cx: number;
  cy: number;
  cz: number;
}

const NODE_LAYOUTS: Array<{
  lat: number;
  lon: number;
  sx: number;
  sy: number;
  streamT: number;
}> = [
  { lat: 36, lon: -38, sx: 0.16, sy: -0.05, streamT: 0.16 },
  { lat: -10, lon: -74, sx: -0.22, sy: 0.04, streamT: 0.30 },
  { lat: -14, lon: 22, sx: 0.42, sy: -0.02, streamT: 0.45 },
  { lat: -36, lon: -12, sx: -0.36, sy: 0.05, streamT: 0.59 },
  { lat: 40, lon: 34, sx: 0.22, sy: -0.04, streamT: 0.74 },
  { lat: -30, lon: 80, sx: 0.02, sy: 0.03, streamT: 0.87 },
];

const WORLD_ARCS: Array<[number, number, number, number]> = [
  [0, 1, 0.25, 0.0],
  [1, 3, 0.22, 0.32],
  [3, 4, 0.2, 0.55],
  [4, 2, 0.26, 0.18],
  [2, 5, 0.23, 0.72],
  [0, 4, 0.18, 0.12],
  [1, 5, 0.17, 0.86],
  [3, 2, 0.24, 0.41],
];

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
  return {
    x: (a.x * Math.sin((1 - t) * omega) + b.x * Math.sin(t * omega)) / sinO,
    y: (a.y * Math.sin((1 - t) * omega) + b.y * Math.sin(t * omega)) / sinO,
    z: (a.z * Math.sin((1 - t) * omega) + b.z * Math.sin(t * omega)) / sinO,
  };
}

function rotatePoint(v: Vec3, rotY: number, tiltX: number): Vec3 {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = v.x * cosY + v.z * sinY;
  const z1 = -v.x * sinY + v.z * cosY;
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  return {
    x: x1,
    y: v.y * cosX - z1 * sinX,
    z: v.y * sinX + z1 * cosX,
  };
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function streamY(slot: number, t: number, width: number, height: number): { x: number; y: number } {
  const padL = Math.max(152, width * 0.24);
  const padR = 26;
  const usableW = Math.max(220, width - padL - padR);
  const x = padL + t * usableW;

  const topY = 66;
  const botY = height - 66;
  const baseRowY = topY + (slot / 5) * (botY - topY);

  // Graceful BigPanda Memory-inspired cascading S-curve
  const wave =
    Math.sin(t * Math.PI * 2 + slot * 0.65) * 18 +
    Math.cos(t * Math.PI - slot * 0.35) * 10;
  // Subtle funnel convergence toward the right ("NOW")
  const centerBias = (height * 0.5 - baseRowY) * (t * t * 0.26);
  return { x, y: baseRowY + wave + centerBias };
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  dotColor: string,
  highlighted: boolean,
  alpha: number,
  rightBadge?: string,
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.font = `${highlighted ? '700' : '600'} 10.2px Inter, -apple-system, sans-serif`;
  const textW = ctx.measureText(label).width;
  let badgeW = 0;
  if (rightBadge) {
    ctx.font = '700 8.8px JetBrains Mono, monospace';
    badgeW = ctx.measureText(rightBadge).width + 10;
  }
  const padL = 20;
  const padR = 11;
  const w = textW + badgeW + padL + padR;
  const h = 23;
  const r = h / 2;

  ctx.shadowColor = highlighted ? dotColor : 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = highlighted ? 14 : 6;
  ctx.shadowOffsetY = highlighted ? 0 : 1.5;

  ctx.beginPath();
  ctx.roundRect(x, y - h / 2, w, h, r);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = highlighted ? 2.2 : 1.45;
  ctx.strokeStyle = dotColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + 10.5, y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = dotColor;
  ctx.fill();

  ctx.font = `${highlighted ? '700' : '600'} 10.2px Inter, -apple-system, sans-serif`;
  ctx.fillStyle = '#1E0C18';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padL, y + 0.5);

  if (rightBadge) {
    ctx.font = '700 8.8px JetBrains Mono, monospace';
    ctx.fillStyle = '#694957';
    ctx.textAlign = 'right';
    ctx.fillText(rightBadge, x + w - 9, y + 0.5);
  }
  ctx.restore();
}

export function UnifiedLayersCanvas({
  mode,
  layers,
  activeLayerId,
  onSelectLayer,
}: {
  mode: MorphMode;
  layers: UnifiedLayerSpec[];
  activeLayerId: string;
  onSelectLayer: (layerId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const modeRef = useRef<MorphMode>(mode);
  const layersRef = useRef<UnifiedLayerSpec[]>(layers);
  const activeIdRef = useRef<string>(activeLayerId);

  // Per-mode smooth blend weights (0..1) so wireframes, arcs, diamonds, & streams cross-fade during particle flight!
  const blendRef = useRef({
    world: mode === 'world' ? 1 : 0,
    stack: mode === 'stack' || mode === 'health' ? 1 : 0,
    signals: mode === 'signals' ? 1 : 0,
    lastSwitchAt: performance.now(),
    ripplePhase: 0,
  });

  const rotRef = useRef({ y: 0.35, x: 0.22, dragging: false, lastX: 0, lastY: 0, velY: 0.14 });
  const hitsRef = useRef<Array<{ layerId: string; x: number; y: number }>>([]);
  const hitGeometryRef = useRef<{
    width: number;
    height: number;
    pills: Array<{ layerId: string; x: number; y: number; w: number; h: number }>;
    diamonds: Array<{ layerId: string; cx: number; cy: number; rx: number; ry: number }>;
  }>({ width: 640, height: 412, pills: [], diamonds: [] });
  const lastHoverIdRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = modeRef.current;
    modeRef.current = mode;
    if (prev !== mode) {
      blendRef.current.lastSwitchAt = performance.now();
      blendRef.current.ripplePhase = 1.0; // triggers crisp shockwave ripple when switching Strata ↔ Health!
    }
  }, [mode]);

  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  useEffect(() => {
    activeIdRef.current = activeLayerId;
  }, [activeLayerId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Seed deterministic particles & constellation edges once
    let seed = 42197;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const particles: ParticleState[] = [];
    const total = 390;
    for (let i = 0; i < total; i++) {
      const slot = i % 6;
      const anchor = NODE_LAYOUTS[slot];
      const base = latLonToVec3(anchor.lat, anchor.lon);
      let sphereDir: Vec3;
      let radiusScale = 1.0;

      if (i < 240) {
        const j = 0.44;
        sphereDir = normalize({
          x: base.x + (rand() - 0.5) * j * 2,
          y: base.y + (rand() - 0.5) * j * 2,
          z: base.z + (rand() - 0.5) * j * 2,
        });
        radiusScale = 0.98 + rand() * 0.05;
      } else {
        const k = i - 240;
        const n = total - 240;
        const y = 1 - (k / (n - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = k * 2.399963229728653;
        sphereDir = { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };
        radiusScale = 0.96 + rand() * 0.06;
      }

      let u = rand() * 2 - 1;
      let v = rand() * 2 - 1;
      if (Math.abs(u) + Math.abs(v) > 0.92) {
        u *= 0.52;
        v *= 0.52;
      }

      particles.push({
        idx: i,
        layerSlot: slot,
        sphereDir,
        diamondUV: { u, v },
        streamT: rand(),
        streamJitterY: (rand() - 0.5) * 14,
        streamSpeed: 0.045 + rand() * 0.06,
        size: 1.15 + rand() * (i < 200 ? 1.9 : 1.3),
        alpha: 0.58 + rand() * 0.42,
        radiusScale,
        cx: 320,
        cy: 204,
        cz: 0,
        color: layersRef.current[slot]?.neonColor ?? '#FFE8C2',
      });
    }

    // Subtle constellation edges inside same cluster for World mode
    const edges: Array<[number, number]> = [];
    for (let i = 0; i < 200; i++) {
      let links = 0;
      for (let j = i + 1; j < 240 && links < 2; j++) {
        if (particles[i].layerSlot !== particles[j].layerSlot) continue;
        const d = Math.hypot(
          particles[i].sphereDir.x - particles[j].sphereDir.x,
          particles[i].sphereDir.y - particles[j].sphereDir.y,
          particles[i].sphereDir.z - particles[j].sphereDir.z,
        );
        if (d > 0.06 && d < 0.28) {
          edges.push([i, j]);
          links++;
        }
      }
    }

    const stars = Array.from({ length: 42 }, (_, i) => ({
      rx: rand(),
      ry: rand(),
      size: 0.7 + rand() * 1.4,
      speed: 0.8 + rand() * 1.8,
      phase: rand() * Math.PI * 2,
      color: ['#FFFFFF', '#2FFFD5', '#FFE8C2', '#FF9E64', '#E599FF'][i % 5],
    }));

    const nodes: NodeState[] = NODE_LAYOUTS.map((l, slot) => ({
      slot,
      lat: l.lat,
      lon: l.lon,
      sphereDir: latLonToVec3(l.lat, l.lon),
      stackXOffset: l.sx,
      stackYOffset: l.sy,
      streamT: l.streamT,
      cx: 320,
      cy: 80 + slot * 50,
      cz: 0.4,
    }));

    let width = container.clientWidth || 640;
    let height = 412;
    let initialized = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = container.clientWidth || 640;
      height = 412;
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
    let lastNow = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const curMode = modeRef.current;
      const curLayers = layersRef.current;
      const activeId = activeIdRef.current;
      const blend = blendRef.current;
      const framePills: Array<{ layerId: string; x: number; y: number; w: number; h: number }> = [];
      const frameDiamonds: Array<{ layerId: string; cx: number; cy: number; rx: number; ry: number }> = [];

      // Smooth blend weights for seamless cross-fades between geometries
      const targetWorld = curMode === 'world' ? 1 : 0;
      const targetStack = curMode === 'stack' || curMode === 'health' ? 1 : 0;
      const targetSignals = curMode === 'signals' ? 1 : 0;
      const bRate = Math.min(1, dt * 6.5);
      blend.world += (targetWorld - blend.world) * bRate;
      blend.stack += (targetStack - blend.stack) * bRate;
      blend.signals += (targetSignals - blend.signals) * bRate;
      blend.ripplePhase = Math.max(0, blend.ripplePhase - dt * 1.6);

      // Rotate globe softly
      const rot = rotRef.current;
      if (!rot.dragging) {
        rot.y += dt * rot.velY;
        rot.velY += (0.14 - rot.velY) * Math.min(1, dt * 1.4);
        rot.x += (0.2 + Math.sin(elapsed * 0.25) * 0.055 - rot.x) * Math.min(1, dt * 1.2);
      }

      ctx.clearRect(0, 0, width, height);

      // Shared geometry centers
      const globeCx = width / 2;
      const globeCy = height / 2 + 2;
      const R = Math.min(width * 0.34, height * 0.42, 170);

      const stackCx = Math.max(295, Math.min(width * 0.49, 340));
      const stackRx = Math.min(144, width * 0.23);
      const stackRy = 49;
      const stackTopY = 78;
      const stackStep = 50;

      // 0. Subtle twinkling ambient stars (present gently across all modes!)
      for (const st of stars) {
        const twinkle = 0.16 + 0.48 * (0.5 + 0.5 * Math.sin(elapsed * st.speed + st.phase));
        ctx.save();
        ctx.globalAlpha = twinkle * (0.45 + 0.55 * blend.world);
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(st.rx * width, st.ry * height, st.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 1. WORLD shell / orbital ellipse (cross-fades seamlessly)
      if (blend.world > 0.02) {
        ctx.save();
        ctx.globalAlpha = blend.world;

        const halo = ctx.createRadialGradient(globeCx, globeCy, R * 0.62, globeCx, globeCy, R * 1.42);
        halo.addColorStop(0, 'rgba(255, 232, 194, 0.2)');
        halo.addColorStop(0.5, 'rgba(229, 153, 255, 0.14)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(globeCx, globeCy, R * 1.42, 0, Math.PI * 2);
        ctx.fill();

        // Dashed orbital ellipse
        ctx.save();
        ctx.translate(globeCx, globeCy);
        ctx.rotate(-0.24);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.18, R * 0.34, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 232, 194, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.restore();

        // Jewel sphere fill
        const sphereFill = ctx.createRadialGradient(
          globeCx - R * 0.3,
          globeCy - R * 0.32,
          R * 0.1,
          globeCx,
          globeCy,
          R,
        );
        sphereFill.addColorStop(0, 'rgba(255, 248, 232, 0.24)');
        sphereFill.addColorStop(0.45, 'rgba(82, 36, 63, 0.3)');
        sphereFill.addColorStop(0.84, 'rgba(255, 158, 100, 0.15)');
        sphereFill.addColorStop(1, 'rgba(229, 153, 255, 0.28)');
        ctx.beginPath();
        ctx.arc(globeCx, globeCy, R, 0, Math.PI * 2);
        ctx.fillStyle = sphereFill;
        ctx.fill();

        const rimGrad = ctx.createLinearGradient(globeCx - R, globeCy - R, globeCx + R, globeCy + R);
        rimGrad.addColorStop(0, '#2FFFD5');
        rimGrad.addColorStop(0.5, '#FFE8C2');
        rimGrad.addColorStop(1, '#E599FF');
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = rimGrad;
        ctx.globalAlpha = blend.world * 0.72;
        ctx.stroke();

        // Subtle lat/lon wireframes
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = blend.world * 0.9;
        for (const latDeg of [-45, 0, 45]) {
          ctx.beginPath();
          for (let lon = 0; lon <= 360; lon += 8) {
            const p = rotatePoint(latLonToVec3(latDeg, lon), rot.y, rot.x);
            if (lon === 0) ctx.moveTo(globeCx + p.x * R, globeCy + p.y * R);
            else ctx.lineTo(globeCx + p.x * R, globeCy + p.y * R);
          }
          ctx.stroke();
        }
        for (const lonDeg of [0, 60, 120]) {
          ctx.beginPath();
          for (let lat = 0; lat <= 360; lat += 8) {
            const rad = (lat * Math.PI) / 180;
            const lonRad = (lonDeg * Math.PI) / 180;
            const v = { x: Math.cos(rad) * Math.sin(lonRad), y: Math.sin(rad), z: Math.cos(rad) * Math.cos(lonRad) };
            const p = rotatePoint(v, rot.y, rot.x);
            if (lat === 0) ctx.moveTo(globeCx + p.x * R, globeCy + p.y * R);
            else ctx.lineTo(globeCx + p.x * R, globeCy + p.y * R);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. STRATA / HEALTH isometric glowing diamond slabs (cross-fade smoothly!)
      if (blend.stack > 0.02) {
        const rippleScale = 1 + Math.sin(blend.ripplePhase * Math.PI) * 0.03;
        for (let rev = 5; rev >= 0; rev--) {
          const layer = curLayers[rev];
          if (!layer) continue;
          const isActive = activeId === layer.id;
          const cy = stackTopY + rev * stackStep + (1 - blend.stack) * 14;
          const rx = stackRx * (0.88 + blend.stack * 0.12) * rippleScale;
          const ry = stackRy * (0.7 + blend.stack * 0.3);

          ctx.save();
          ctx.globalAlpha = blend.stack * (isActive ? 1 : 0.9);
          ctx.shadowColor = layer.neonColor;
          ctx.shadowBlur = isActive ? 16 : 7;

          ctx.beginPath();
          ctx.moveTo(stackCx, cy - ry);
          ctx.lineTo(stackCx + rx, cy);
          ctx.lineTo(stackCx, cy + ry);
          ctx.lineTo(stackCx - rx, cy);
          ctx.closePath();

          ctx.fillStyle = layer.neonColor;
          ctx.globalAlpha = blend.stack * (isActive ? 0.25 : 0.12);
          ctx.fill();

          frameDiamonds.push({ layerId: layer.id, cx: stackCx, cy, rx, ry });

          ctx.globalAlpha = blend.stack * (isActive ? 1 : 0.88);
          ctx.lineWidth = isActive ? 2.4 : 1.55;
          ctx.strokeStyle = layer.neonColor;
          ctx.stroke();

          // Inner lattice grid
          ctx.shadowBlur = 0;
          ctx.lineWidth = 0.9;
          ctx.globalAlpha = blend.stack * (isActive ? 0.46 : 0.2);
          ctx.beginPath();
          ctx.moveTo(stackCx - rx * 0.5, cy - ry * 0.5);
          ctx.lineTo(stackCx + rx * 0.5, cy + ry * 0.5);
          ctx.moveTo(stackCx + rx * 0.5, cy - ry * 0.5);
          ctx.lineTo(stackCx - rx * 0.5, cy + ry * 0.5);
          ctx.stroke();

          // Left dashed connector line
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = isActive ? 1.5 : 1;
          ctx.globalAlpha = blend.stack * (isActive ? 0.95 : 0.48);
          ctx.beginPath();
          ctx.moveTo(156, cy);
          ctx.lineTo(stackCx - rx + 2, cy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. SIGNALS sweeping timeline streams (BigPanda Memory-style!)
      if (blend.signals > 0.02) {
        const padL = Math.max(152, width * 0.24);
        const padR = 26;
        const axisY = height - 36;

        ctx.save();
        // Timeline axis ticks
        ctx.globalAlpha = blend.signals * 0.85;
        ctx.strokeStyle = 'rgba(255, 232, 194, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, axisY);
        ctx.lineTo(width - padR, axisY);
        ctx.stroke();

        const labels = ['T-24h', 'T-18h', 'T-12h', 'T-6h', 'T-1h', 'NOW'];
        ctx.font = '600 9.5px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        labels.forEach((lbl, idx) => {
          const tx = padL + (idx / (labels.length - 1)) * (width - padL - padR);
          ctx.fillStyle = idx === labels.length - 1 ? '#FFE8C2' : 'rgba(255, 245, 235, 0.62)';
          ctx.fillText(lbl, tx, axisY + 15);
          ctx.beginPath();
          ctx.moveTo(tx, axisY - 3);
          ctx.lineTo(tx, axisY + 3);
          ctx.stroke();
        });

        // 6 glowing wave ribbons
        for (let slot = 0; slot < 6; slot++) {
          const layer = curLayers[slot];
          if (!layer) continue;
          const isActive = activeId === layer.id;

          ctx.beginPath();
          for (let s = 0; s <= 40; s++) {
            const pt = streamY(slot, s / 40, width, height);
            if (s === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.strokeStyle = layer.neonColor;
          ctx.lineWidth = isActive ? 2.4 : 1.3;
          ctx.globalAlpha = blend.signals * (isActive ? 0.92 : 0.42);
          ctx.shadowColor = layer.neonColor;
          ctx.shadowBlur = isActive ? 10 : 0;
          ctx.stroke();

          // Soft ambient ribbon track
          ctx.shadowBlur = 0;
          ctx.lineWidth = isActive ? 8 : 5;
          ctx.globalAlpha = blend.signals * (isActive ? 0.14 : 0.05);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. UPDATE & MORPH ALL ~390 PARTICLES SMOOTHLY (the star of the video!)
      const pLerp = initialized ? Math.min(1, dt * 6.2) : 1;
      for (const p of particles) {
        const layer = curLayers[p.layerSlot];
        p.color = layer?.neonColor ?? '#FFE8C2';

        let tx = globeCx;
        let ty = globeCy;
        let tz = 0;

        if (curMode === 'world') {
          const rp = rotatePoint(p.sphereDir, rot.y, rot.x);
          const rad = R * p.radiusScale;
          tx = globeCx + rp.x * rad;
          ty = globeCy + rp.y * rad;
          tz = rp.z;
        } else if (curMode === 'stack' || curMode === 'health') {
          const cy = stackTopY + p.layerSlot * stackStep;
          const breathe = Math.sin(elapsed * 1.6 + p.idx * 0.25) * 1.2;
          const ripple = Math.sin(blend.ripplePhase * Math.PI * 1.5 - p.layerSlot * 0.5) * 10 * blend.ripplePhase;
          tx = stackCx + p.diamondUV.u * stackRx + ripple;
          ty = cy + p.diamondUV.v * stackRy + breathe;
          tz = 0.5 + (0.5 - p.diamondUV.v) * 0.4;
        } else {
          // Continuously flowing along the curved Signals stream!
          p.streamT = (p.streamT + dt * p.streamSpeed) % 1;
          const pt = streamY(p.layerSlot, p.streamT, width, height);
          tx = pt.x;
          ty = pt.y + p.streamJitterY * 0.55;
          tz = 0.45 + Math.sin(p.streamT * Math.PI) * 0.45;
        }

        // Smooth organic morph flight
        const easeFactor = curMode === 'signals' && blend.signals > 0.92 ? 0.55 : pLerp;
        p.cx += (tx - p.cx) * easeFactor;
        p.cy += (ty - p.cy) * easeFactor;
        p.cz += (tz - p.cz) * easeFactor;
      }

      // Draw World constellation filaments while World blend > 0.05
      if (blend.world > 0.05) {
        ctx.save();
        ctx.lineWidth = 0.8;
        for (const [i, j] of edges) {
          const a = particles[i];
          const b = particles[j];
          const depth = ((a.cz + b.cz) * 0.5 + 1) / 2;
          if (depth < 0.24) continue;
          const matches = !activeId || curLayers[a.layerSlot]?.id === activeId;
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = blend.world * (matches ? depth * 0.4 : depth * 0.12);
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.lineTo(b.cx, b.cy);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw depth-sorted morphed particles
      const sorted = [...particles].sort((a, b) => a.cz - b.cz);
      for (const p of sorted) {
        const layer = curLayers[p.layerSlot];
        const matches = !activeId || layer?.id === activeId;
        const depth = clamp01((p.cz + 1) / 2);
        const alpha = (0.28 + depth * 0.72) * p.alpha * (matches ? 1 : 0.42);
        const rad = Math.max(0.85, p.size * (0.64 + depth * 0.55));
        ctx.globalAlpha = clamp01(alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 5. UPDATE & MORPH THE 6 ANCHOR NODES + CONNECTING TRACES
      const nLerp = initialized ? Math.min(1, dt * 6.8) : 1;
      for (const n of nodes) {
        let tx = globeCx;
        let ty = globeCy;
        let tz = 0.5;
        if (curMode === 'world') {
          const rp = rotatePoint(n.sphereDir, rot.y, rot.x);
          tx = globeCx + rp.x * R;
          ty = globeCy + rp.y * R;
          tz = rp.z;
        } else if (curMode === 'stack' || curMode === 'health') {
          tx = stackCx + n.stackXOffset * stackRx;
          ty = stackTopY + n.slot * stackStep + n.stackYOffset * stackRy;
          tz = 0.85;
        } else {
          const pt = streamY(n.slot, n.streamT, width, height);
          tx = pt.x;
          ty = pt.y;
          tz = 0.9;
        }
        n.cx += (tx - n.cx) * nLerp;
        n.cy += (ty - n.cy) * nLerp;
        n.cz += (tz - n.cz) * nLerp;
      }
      initialized = true;

      // World great-circle glowing arcs + moving comet pulses
      if (blend.world > 0.05) {
        for (const [fi, ti, spd, phase] of WORLD_ARCS) {
          const a = nodes[fi];
          const b = nodes[ti];
          const arcColor = curLayers[fi]?.neonColor ?? '#FFE8C2';
          const matches =
            !activeId || curLayers[fi]?.id === activeId || curLayers[ti]?.id === activeId;

          const pts: Array<{ x: number; y: number; z: number }> = [];
          for (let s = 0; s <= 28; s++) {
            const t = s / 28;
            const v = slerp(a.sphereDir, b.sphereDir, t);
            const lift = 1 + Math.sin(t * Math.PI) * 0.14;
            const rp = rotatePoint(v, rot.y, rot.x);
            pts.push({
              x: globeCx + rp.x * R * lift,
              y: globeCy + rp.y * R * lift,
              z: rp.z,
            });
          }
          const avgZ = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
          const vis = Math.max(0.24, (avgZ + 1.15) / 2.15) * blend.world;

          ctx.save();
          ctx.beginPath();
          pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.strokeStyle = arcColor;
          ctx.globalAlpha = (matches ? 0.42 : 0.15) * vis;
          ctx.lineWidth = matches ? 5.5 : 2.4;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.globalAlpha = (matches ? 0.94 : 0.36) * vis;
          ctx.lineWidth = matches ? 1.9 : 1.0;
          ctx.stroke();

          // Traveling white-hot comet pulse
          if (vis > 0.18) {
            const headT = (elapsed * spd + phase) % 1;
            const tailT = Math.max(0, headT - 0.28);
            ctx.beginPath();
            for (let k = 0; k <= 10; k++) {
              const tt = tailT + ((headT - tailT) * k) / 10;
              const v = slerp(a.sphereDir, b.sphereDir, tt);
              const lift = 1 + Math.sin(tt * Math.PI) * 0.14;
              const rp = rotatePoint(v, rot.y, rot.x);
              const sx = globeCx + rp.x * R * lift;
              const sy = globeCy + rp.y * R * lift;
              if (k === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            }
            ctx.strokeStyle = '#FFFFFF';
            ctx.globalAlpha = vis * (matches ? 1 : 0.55);
            ctx.lineWidth = matches ? 3.1 : 1.9;
            ctx.stroke();

            const hv = slerp(a.sphereDir, b.sphereDir, headT);
            const hrp = rotatePoint(hv, rot.y, rot.x);
            const hLift = 1 + Math.sin(headT * Math.PI) * 0.14;
            const hx = globeCx + hrp.x * R * hLift;
            const hy = globeCy + hrp.y * R * hLift;

            const glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 12);
            glow.addColorStop(0, '#FFFFFF');
            glow.addColorStop(0.35, arcColor);
            glow.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = glow;
            ctx.globalAlpha = vis;
            ctx.beginPath();
            ctx.arc(hx, hy, 12, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(hx, hy, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Unified white glowing zig-zag trace path linking the 6 morphed anchor nodes in Strata / Health / Signals!
      const nonWorld = 1 - blend.world;
      if (nonWorld > 0.04) {
        const switchProg = easeOutCubic(clamp01((now - blend.lastSwitchAt) / 680));
        ctx.save();
        ctx.beginPath();
        nodes.forEach((n, idx) => (idx === 0 ? ctx.moveTo(n.cx, n.cy) : ctx.lineTo(n.cx, n.cy)));
        ctx.strokeStyle = '#FFFFFF';
        ctx.globalAlpha = nonWorld * (0.28 + switchProg * 0.18);
        ctx.lineWidth = 5.2;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.globalAlpha = nonWorld * 0.96;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Continuous traveling light pulse zipping top node → bottom node!
        const travel = (elapsed * 0.48) % 1;
        const segTotal = nodes.length - 1;
        const scaled = travel * segTotal;
        const si = Math.min(segTotal - 1, Math.floor(scaled));
        const st = scaled - si;
        const px = nodes[si].cx + (nodes[si + 1].cx - nodes[si].cx) * st;
        const py = nodes[si].cy + (nodes[si + 1].cy - nodes[si].cy) * st;
        const pglow = ctx.createRadialGradient(px, py, 0, px, py, 13);
        pglow.addColorStop(0, '#FFFFFF');
        pglow.addColorStop(0.45, curLayers[si]?.neonColor ?? '#FFE8C2');
        pglow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = pglow;
        ctx.globalAlpha = nonWorld;
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 6. Left-column layer pills (fade smoothly in Strata, Health, Signals)
      if (nonWorld > 0.05) {
        for (let slot = 0; slot < 6; slot++) {
          const layer = curLayers[slot];
          if (!layer) continue;
          const isActive = activeId === layer.id;
          const py =
            curMode === 'signals'
              ? streamY(slot, 0, width, height).y
              : stackTopY + slot * stackStep;
          const badge = layer.countLabel.split(' ')[0];
          drawPill(ctx, 14, py, layer.label, layer.neonColor, isActive, nonWorld, badge);
          ctx.font = `${isActive ? '700' : '600'} 10.2px Inter, -apple-system, sans-serif`;
          const badgeW = ctx.measureText(badge).width + 10;
          const pillW = ctx.measureText(layer.label).width + badgeW + 31;
          framePills.push({ layerId: layer.id, x: 14, y: py - 12, w: pillW, h: 24 });
        }
      }

      // 7. Draw anchor nodes + right floating pills (depth-sorted)
      const sortedNodes = [...nodes].sort((a, b) => a.cz - b.cz);
      hitsRef.current = sortedNodes
        .filter((n) => curMode !== 'world' || n.cz > -0.2)
        .map((n) => ({ layerId: curLayers[n.slot]?.id ?? '', x: n.cx, y: n.cy }));

      for (const n of sortedNodes) {
        const layer = curLayers[n.slot];
        if (!layer) continue;
        const isActive = activeId === layer.id;
        const isFront = curMode !== 'world' || n.cz > -0.15;
        const vis = isFront ? 0.84 + clamp01((n.cz + 0.15) / 1.15) * 0.16 : 0.34;

        // Pulsing halo ring
        if (isFront) {
          const rawP = (((elapsed * 0.82 + n.slot * 0.19) % 1) + 1) % 1;
          ctx.save();
          ctx.beginPath();
          ctx.arc(n.cx, n.cy, Math.max(1, 7 + rawP * (isActive ? 14 : 9)), 0, Math.PI * 2);
          ctx.strokeStyle = layer.neonColor;
          ctx.globalAlpha = (1 - rawP) * (isActive ? 0.9 : 0.46);
          ctx.lineWidth = 1.7;
          ctx.stroke();
          ctx.restore();
        }

        // Core glowing node
        ctx.save();
        ctx.globalAlpha = vis;
        ctx.shadowColor = layer.neonColor;
        ctx.shadowBlur = isActive ? 16 : 9;
        ctx.beginPath();
        ctx.arc(n.cx, n.cy, isActive ? 8.8 : 6.4, 0, Math.PI * 2);
        ctx.fillStyle = layer.neonColor;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(n.cx, n.cy, isActive ? 3.8 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();

        // Floating pill label
        const showPill =
          curMode === 'world'
            ? n.cz > 0.16 || (isActive && n.cz > -0.22)
            : isActive || n.slot === 0 || n.slot === 4;

        if (showPill) {
          const pillAlpha = curMode === 'world' ? (isActive ? 1 : clamp01((n.cz - 0.05) * 1.6)) : 1;
          ctx.font = '600 10.2px Inter, -apple-system, sans-serif';
          const estW = ctx.measureText(layer.nodeLabel).width + 36;
          let pillX = n.cx + 14;
          if (curMode === 'stack' || curMode === 'health') {
            pillX = Math.max(n.cx + 16, stackCx + stackRx * 0.62);
          }
          if (pillX + estW > width - 8) {
            pillX = Math.max(8, n.cx - estW - 14);
          }
          const pillY = Math.max(22, Math.min(height - 28, n.cy));
          drawPill(ctx, pillX, pillY, layer.nodeLabel, layer.neonColor, isActive, pillAlpha);
          framePills.push({ layerId: layer.id, x: pillX, y: pillY - 12, w: estW, h: 24 });
        }
      }

      hitGeometryRef.current = {
        width,
        height,
        pills: framePills,
        diamonds: frameDiamonds,
      };

      // Subtle footer hint in World mode
      if (blend.world > 0.15) {
        ctx.save();
        ctx.globalAlpha = blend.world * 0.78;
        ctx.font = '600 9.5px JetBrains Mono, monospace';
        ctx.fillStyle = '#FFF5EB';
        ctx.textAlign = 'center';
        ctx.fillText('DRAG GLOBE TO ROTATE · CLICK TABS TO MORPH', globeCx, height - 10);
        ctx.restore();
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const hitTestLayer = (mx: number, my: number): string | null => {
    const geom = hitGeometryRef.current;

    // 1. Check floating & left-column pills (topmost first)
    for (let i = geom.pills.length - 1; i >= 0; i--) {
      const p = geom.pills[i];
      if (mx >= p.x && mx <= p.x + p.w && my >= p.y && my <= p.y + p.h) {
        return p.layerId;
      }
    }

    // 2. Check anchor nodes across all modes
    let bestNode: { layerId: string; dist: number } | null = null;
    for (const h of hitsRef.current) {
      const dist = Math.hypot(h.x - mx, h.y - my);
      if (dist < 28 && (!bestNode || dist < bestNode.dist)) {
        bestNode = { layerId: h.layerId, dist };
      }
    }
    if (bestNode && bestNode.layerId) return bestNode.layerId;

    const curMode = modeRef.current;

    // 3. Check full isometric diamond planes in Strata / Health
    if (curMode === 'stack' || curMode === 'health') {
      let bestDiamond: { layerId: string; score: number } | null = null;
      for (const d of geom.diamonds) {
        const norm = Math.abs(mx - d.cx) / Math.max(1, d.rx) + Math.abs(my - d.cy) / Math.max(1, d.ry);
        if (norm <= 1.06) {
          // Prefer the diamond whose vertical center is closest to the cursor
          const score = Math.abs(my - d.cy) / Math.max(1, d.ry);
          if (!bestDiamond || score < bestDiamond.score) {
            bestDiamond = { layerId: d.layerId, score };
          }
        }
      }
      if (bestDiamond && bestDiamond.layerId) return bestDiamond.layerId;
    }

    // 4. Check curved timeline ribbons in Signals
    if (curMode === 'signals') {
      const padL = Math.max(152, geom.width * 0.24);
      const padR = 26;
      const usableW = Math.max(220, geom.width - padL - padR);
      if (mx >= padL - 12 && mx <= geom.width - padR + 12) {
        const t = clamp01((mx - padL) / usableW);
        let bestStream: { layerId: string; dist: number } | null = null;
        for (let slot = 0; slot < 6; slot++) {
          const layer = layersRef.current[slot];
          if (!layer) continue;
          const pt = streamY(slot, t, geom.width, geom.height);
          const dist = Math.abs(my - pt.y);
          if (dist <= 24 && (!bestStream || dist < bestStream.dist)) {
            bestStream = { layerId: layer.id, dist };
          }
        }
        if (bestStream && bestStream.layerId) return bestStream.layerId;
      }
    }

    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (modeRef.current !== 'world') return;
    const rot = rotRef.current;
    rot.dragging = true;
    rot.lastX = e.clientX;
    rot.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rot = rotRef.current;
    if (rot.dragging) {
      const dx = e.clientX - rot.lastX;
      const dy = e.clientY - rot.lastY;
      rot.lastX = e.clientX;
      rot.lastY = e.clientY;
      rot.y += dx * 0.008;
      rot.x = Math.max(-0.65, Math.min(0.65, rot.x + dy * 0.005));
      rot.velY = dx * 0.04;
      return;
    }

    // Highlight layer immediately on hover (diamonds, pills, ribbons, and nodes)
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hitId = hitTestLayer(mx, my);

    if (hitId) {
      e.currentTarget.style.cursor = 'pointer';
      if (hitId !== activeIdRef.current && hitId !== lastHoverIdRef.current) {
        lastHoverIdRef.current = hitId;
        activeIdRef.current = hitId;
        onSelectLayer(hitId);
      }
    } else {
      lastHoverIdRef.current = null;
      e.currentTarget.style.cursor = modeRef.current === 'world' ? 'grab' : 'default';
    }
  };

  const handlePointerLeave = () => {
    lastHoverIdRef.current = null;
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
    const hitId = hitTestLayer(mx, my);
    if (hitId) {
      activeIdRef.current = hitId;
      onSelectLayer(hitId);
    }
  };

  return (
    <div ref={containerRef} className="relative mt-2 w-full h-[412px]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={handleClick}
        className={`block h-[412px] w-full touch-none ${
          mode === 'world' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
        }`}
        aria-label="Morphing interactive telemetry visualization switching smoothly between World globe, Strata stack, Health layers, and Signals streams"
      />
    </div>
  );
}
