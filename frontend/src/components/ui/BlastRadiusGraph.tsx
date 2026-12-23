import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GitCommitHorizontal,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Target,
} from 'lucide-react';
import type {
  BlastEdgeKind,
  BlastNodeStatus,
  BlastRadiusEdge,
  BlastRadiusNode,
  ServiceType,
} from '../../types/falcon';
import { cn } from '../../utils/format';

export type GraphLayoutMode = 'radial' | 'hierarchical';

const VIEW_W = 1040;
const VIEW_H = 600;
const CENTER_X = VIEW_W / 2;
const CENTER_Y = VIEW_H / 2 + 8;

const NODE_W = 194;
const NODE_H = 58;

export const STATUS_COLORS: Record<
  BlastNodeStatus,
  { stroke: string; badgeBg: string; badgeText: string; label: string }
> = {
  Unavailable: {
    stroke: '#EF4444',
    badgeBg: 'rgba(239, 68, 68, 0.16)',
    badgeText: '#FCA5A5',
    label: 'Unavailable',
  },
  Degraded: {
    stroke: '#F97316',
    badgeBg: 'rgba(249, 115, 22, 0.16)',
    badgeText: '#FDBA74',
    label: 'Degraded',
  },
  Healthy: {
    stroke: '#10B981',
    badgeBg: 'rgba(16, 185, 129, 0.16)',
    badgeText: '#6EE7B7',
    label: 'Healthy',
  },
  Infrastructure: {
    stroke: '#FBC3A2',
    badgeBg: 'rgba(251, 195, 162, 0.18)',
    badgeText: '#FEECC2',
    label: 'Infrastructure',
  },
  Uncertain: {
    stroke: '#EAB308',
    badgeBg: 'rgba(234, 179, 8, 0.18)',
    badgeText: '#FDE047',
    label: 'Uncertain / Potential',
  },
};

function computeBasePositions(
  nodes: BlastRadiusNode[],
  layout: GraphLayoutMode,
): Record<string, { x: number; y: number }> {
  const pos: Record<string, { x: number; y: number }> = {};

  if (layout === 'hierarchical') {
    const columns: Array<{ ring: 0 | 1 | 2 | 3; x: number }> = [
      { ring: 0, x: 138 },
      { ring: 1, x: 392 },
      { ring: 2, x: 648 },
      { ring: 3, x: 902 },
    ];
    for (const col of columns) {
      const group = nodes.filter((n) => n.ring === col.ring);
      const count = group.length;
      const topPad = 112;
      const botPad = 92;
      const usableH = VIEW_H - topPad - botPad;
      group.forEach((node, idx) => {
        const y =
          count === 1
            ? CENTER_Y
            : topPad + (idx / (count - 1)) * usableH;
        pos[node.id] = { x: col.x, y };
      });
    }
    return pos;
  }

  // Radial concentric ring layout — Ring 1 on diagonals, Ring 2 on cardinals, Outer on clean corners!
  const ringRadii: Record<0 | 1 | 2 | 3, { rx: number; ry: number; startAngle: number }> = {
    0: { rx: 0, ry: 0, startAngle: 0 },
    1: { rx: 230, ry: 130, startAngle: -Math.PI / 2 },
    2: { rx: 382, ry: 214, startAngle: -Math.PI * 0.72 },
    3: { rx: 410, ry: 248, startAngle: Math.PI * 0.15 },
  };

  for (const ring of [0, 1, 2, 3] as const) {
    const group = nodes.filter((n) => n.ring === ring);
    if (ring === 0) {
      group.forEach((node, idx) => {
        pos[node.id] = { x: CENTER_X, y: CENTER_Y + idx * 74 };
      });
      continue;
    }
    const cfg = ringRadii[ring];
    const count = group.length;
    if (ring === 1) {
      // 4 diagonal quadrants (-45°, 45°, 135°, 225°)
      const diagAngles =
        count === 4
          ? [-Math.PI * 0.25, Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75]
          : group.map((_, idx) => cfg.startAngle + (idx * Math.PI * 2) / count + Math.PI / 4);
      group.forEach((node, idx) => {
        const angle = diagAngles[idx];
        pos[node.id] = {
          x: CENTER_X + Math.cos(angle) * cfg.rx,
          y: CENTER_Y + Math.sin(angle) * cfg.ry,
        };
      });
    } else if (ring === 2) {
      // Strictly staggered on cardinals (Left 180°, Bottom 90°, Right 0°) — zero collision with diagonals!
      const cardinalAngles =
        count === 3
          ? [Math.PI, Math.PI * 0.5, 0]
          : count === 2
          ? [Math.PI, 0]
          : group.map((_, i) => cfg.startAngle + (i * Math.PI * 2) / Math.max(1, count));
      group.forEach((node, idx) => {
        const angle = cardinalAngles[idx];
        pos[node.id] = {
          x: CENTER_X + Math.cos(angle) * cfg.rx,
          y: CENTER_Y + Math.sin(angle) * cfg.ry,
        };
      });
    } else {
      // Outer Healthy / Context nodes placed cleanly at Top (90° up) & outer lower corners!
      const outerPositions = [
        { x: CENTER_X - 285, y: 74 },
        { x: CENTER_X + 285, y: 74 },
        { x: CENTER_X, y: 66 },
        { x: CENTER_X - 310, y: VIEW_H - 66 },
        { x: CENTER_X + 310, y: VIEW_H - 66 },
        { x: 118, y: CENTER_Y },
      ];
      group.forEach((node, idx) => {
        const fallbackAngle = cfg.startAngle + (idx * Math.PI * 2) / Math.max(1, count);
        pos[node.id] = outerPositions[idx] ?? {
          x: CENTER_X + Math.cos(fallbackAngle) * cfg.rx,
          y: CENTER_Y + Math.sin(fallbackAngle) * cfg.ry,
        };
      });
    }
  }

  return pos;
}

function getEdgeStyle(kind: BlastEdgeKind, isHighlighted: boolean) {
  if (kind === 'observed_impact') {
    return {
      stroke: isHighlighted ? '#FB923C' : '#F97316',
      width: isHighlighted ? 2.6 : 1.9,
      dash: undefined,
      marker: 'url(#arrow-impact)',
    };
  }
  if (kind === 'suspected_propagation') {
    return {
      stroke: isHighlighted ? '#FDE047' : '#EAB308',
      width: isHighlighted ? 2.3 : 1.7,
      dash: '6 5',
      marker: 'url(#arrow-suspected)',
    };
  }
  return {
    stroke: isHighlighted ? '#FBC3A2' : '#9B7B88',
    width: isHighlighted ? 2.1 : 1.25,
    dash: undefined,
    marker: isHighlighted ? 'url(#arrow-dep-hi)' : 'url(#arrow-dep)',
  };
}

function sampleQuad(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  t: number,
) {
  const mt = 1 - t;
  return {
    x: mt * mt * x1 + 2 * mt * t * cx + t * t * x2,
    y: mt * mt * y1 + 2 * mt * t * cy + t * t * y2,
  };
}

function hitsObstacle(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  obstacles: Array<{ x: number; y: number }>,
): boolean {
  const padX = NODE_W / 2 + 14;
  const padY = NODE_H / 2 + 12;
  for (const t of [0.18, 0.34, 0.5, 0.66, 0.82]) {
    const pt = sampleQuad(x1, y1, cx, cy, x2, y2, t);
    for (const obs of obstacles) {
      if (Math.abs(pt.x - obs.x) < padX && Math.abs(pt.y - obs.y) < padY) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Computes a gently curved quadratic SVG path connecting edge borders cleanly,
 * automatically bowing around intervening nodes so labels/arrows never cross a card.
 */
function buildEdgePath(
  src: { x: number; y: number },
  tgt: { x: number; y: number },
  curveSign = 1,
  obstacles: Array<{ x: number; y: number }> = [],
): { d: string; mx: number; my: number } {
  const dx = tgt.x - src.x;
  const dy = tgt.y - src.y;
  const dist = Math.hypot(dx, dy) || 1;

  // Trim endpoints toward node box perimeter so arrowheads stay crisp & visible
  const srcPad = Math.min(dist * 0.42, (Math.abs(dx) / dist) * (NODE_W / 2 + 4) + (Math.abs(dy) / dist) * (NODE_H / 2 + 4));
  const tgtPad = Math.min(dist * 0.42, (Math.abs(dx) / dist) * (NODE_W / 2 + 8) + (Math.abs(dy) / dist) * (NODE_H / 2 + 8));

  const x1 = src.x + (dx / dist) * srcPad;
  const y1 = src.y + (dy / dist) * srcPad;
  const x2 = tgt.x - (dx / dist) * tgtPad;
  const y2 = tgt.y - (dy / dist) * tgtPad;

  const mx0 = (x1 + x2) / 2;
  const my0 = (y1 + y2) / 2;
  const nx = -dy / dist;
  const ny = dx / dist;

  let chosenCurve = Math.min(28, dist * 0.08) * curveSign;
  let cx = mx0 + nx * chosenCurve;
  let cy = my0 + ny * chosenCurve;

  if (obstacles.length > 0 && hitsObstacle(x1, y1, cx, cy, x2, y2, obstacles)) {
    const mags = [72, 118, 168, 215];
    const signs = [curveSign, -curveSign];
    let found = false;
    for (const mag of mags) {
      for (const s of signs) {
        const tryCx = mx0 + nx * mag * s;
        const tryCy = my0 + ny * mag * s;
        if (!hitsObstacle(x1, y1, tryCx, tryCy, x2, y2, obstacles)) {
          cx = tryCx;
          cy = tryCy;
          found = true;
          break;
        }
      }
      if (found) break;
    }
  }

  return {
    d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    mx: (x1 + 2 * cx + x2) / 4,
    my: (y1 + 2 * cy + y2) / 4,
  };
}

function NodeTypeIcon({ type, color }: { type: ServiceType; color: string }) {
  return (
    <g
      transform="translate(-81, -9)"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {type === 'Application' && (
        <>
          <polygon points="9,2 16,6 9,10 2,6" />
          <polyline points="2,10 9,14 16,10" />
          <polyline points="2,14 9,18 16,14" />
        </>
      )}
      {type === 'Database' && (
        <>
          <ellipse cx="9" cy="4.5" rx="6.5" ry="2.6" />
          <path d="M2.5 4.5v5c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-5" />
          <path d="M2.5 9.5v5c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-5" />
        </>
      )}
      {type === 'Pipeline' && (
        <>
          <circle cx="4" cy="4.5" r="2.2" />
          <circle cx="14" cy="4.5" r="2.2" />
          <circle cx="9" cy="14" r="2.2" />
          <path d="M6.2 4.5h5.6" />
          <path d="M13 6.5l-2.8 5.6" />
          <path d="M5 6.5l2.8 5.6" />
        </>
      )}
      {type === 'Infrastructure' && (
        <>
          <rect x="2.5" y="2.5" width="13" height="5.5" rx="1.4" />
          <rect x="2.5" y="10.5" width="13" height="5.5" rx="1.4" />
          <circle cx="5.5" cy="5.2" r="0.7" fill={color} stroke="none" />
          <circle cx="5.5" cy="13.2" r="0.7" fill={color} stroke="none" />
        </>
      )}
    </g>
  );
}

export function BlastRadiusGraph({
  incidentKey,
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  onResetFilters,
}: {
  incidentKey: string;
  nodes: BlastRadiusNode[];
  edges: BlastRadiusEdge[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onResetFilters?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [layout, setLayout] = useState<GraphLayoutMode>('radial');
  const [customPositions, setCustomPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const { zoom, panX, panY } = view;

  const [hovered, setHovered] = useState<{
    node: BlastRadiusNode;
    x: number;
    y: number;
  } | null>(null);

  const dragRef = useRef<
    | {
        kind: 'pan';
        startClientX: number;
        startClientY: number;
        startPanX: number;
        startPanY: number;
      }
    | {
        kind: 'node';
        nodeId: string;
        startClientX: number;
        startClientY: number;
        startX: number;
        startY: number;
        moved: boolean;
      }
    | null
  >(null);

  // Reset custom dragged positions when incident or layout changes
  useEffect(() => {
    setCustomPositions({});
    setView({ zoom: 1, panX: 0, panY: 0 });
    setHovered(null);
  }, [incidentKey, layout]);

  const basePositions = useMemo(
    () => computeBasePositions(nodes, layout),
    [nodes, layout],
  );

  const nodePositions = useMemo(() => {
    const merged: Record<string, { x: number; y: number }> = {};
    for (const n of nodes) {
      merged[n.id] = customPositions[n.id] ?? basePositions[n.id] ?? { x: CENTER_X, y: CENTER_Y };
    }
    return merged;
  }, [nodes, basePositions, customPositions]);

  // Direct neighbor lookup for highlighting & dimming
  const activeNeighborIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    set.add(selectedNodeId);
    for (const e of edges) {
      if (e.source === selectedNodeId) set.add(e.target);
      if (e.target === selectedNodeId) set.add(e.source);
    }
    return set;
  }, [selectedNodeId, edges]);

  const visibleIdSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleIdSet.has(e.source) && visibleIdSet.has(e.target)),
    [edges, visibleIdSet],
  );

  const handleResetView = useCallback(() => {
    setCustomPositions({});
    setView({ zoom: 1, panX: 0, panY: 0 });
  }, []);

  const handleFitToScreen = useCallback(() => {
    if (nodes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      const p = nodePositions[n.id];
      if (!p) continue;
      minX = Math.min(minX, p.x - NODE_W / 2 - 28);
      maxX = Math.max(maxX, p.x + NODE_W / 2 + 28);
      minY = Math.min(minY, p.y - NODE_H / 2 - 28);
      maxY = Math.max(maxY, p.y + NODE_H / 2 + 28);
    }
    if (!Number.isFinite(minX)) return;
    const bw = Math.max(100, maxX - minX);
    const bh = Math.max(100, maxY - minY);
    const nextZoom = Math.max(0.6, Math.min(1.25, Math.min(VIEW_W / bw, VIEW_H / bh)));
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setView({
      zoom: Number(nextZoom.toFixed(2)),
      panX: CENTER_X - midX * nextZoom,
      panY: CENTER_Y - midY * nextZoom,
    });
  }, [nodes, nodePositions]);

  // Single atomic updater — completely eliminates React 18 StrictMode double-pan drift!
  const applyZoomAt = useCallback((factor: number, anchorX = CENTER_X, anchorY = CENTER_Y) => {
    setView((prev) => {
      const nextZoom = Math.max(0.6, Math.min(1.85, Number((prev.zoom * factor).toFixed(3))));
      if (nextZoom === prev.zoom) return prev;
      const ratio = nextZoom / prev.zoom;
      const rawX = anchorX - (anchorX - prev.panX) * ratio;
      const rawY = anchorY - (anchorY - prev.panY) * ratio;
      const maxPanX = VIEW_W * 0.65 * nextZoom;
      const maxPanY = VIEW_H * 0.65 * nextZoom;
      return {
        zoom: nextZoom,
        panX: Math.max(-maxPanX, Math.min(maxPanX, rawX)),
        panY: Math.max(-maxPanY, Math.min(maxPanY, rawY)),
      };
    });
  }, []);

  const zoomBy = (factor: number) => applyZoomAt(factor, CENTER_X, CENTER_Y);

  // Attach native non-passive wheel listener so the page NEVER scrolls while zooming inside the map
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      // Map cursor position into SVG viewBox coordinates
      const anchorX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
      const anchorY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
      // Normalize trackpad & mouse-wheel deltas smoothly (gentle, controlled steps!)
      const delta = Math.max(-80, Math.min(80, e.deltaY));
      const factor = Math.max(0.92, Math.min(1.08, Math.exp(-delta * 0.0014)));
      applyZoomAt(factor, anchorX, anchorY);
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, [applyZoomAt, nodes.length]);

  const clientToWorldScale = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 1;
    return VIEW_W / rect.width / zoom;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      kind: 'pan',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: BlastRadiusNode) => {
    e.stopPropagation();
    setHovered(null);
    const p = nodePositions[node.id] ?? { x: CENTER_X, y: CENTER_Y };
    dragRef.current = {
      kind: 'node',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: p.x,
      startY: p.y,
      moved: false,
    };
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dxPx = e.clientX - d.startClientX;
    const dyPx = e.clientY - d.startClientY;

    if (d.kind === 'pan') {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const svgScaleX = VIEW_W / rect.width;
      const svgScaleY = VIEW_H / rect.height;
      setView((prev) => {
        const maxPanX = VIEW_W * 0.65 * prev.zoom;
        const maxPanY = VIEW_H * 0.65 * prev.zoom;
        return {
          ...prev,
          panX: Math.max(-maxPanX, Math.min(maxPanX, d.startPanX + dxPx * svgScaleX)),
          panY: Math.max(-maxPanY, Math.min(maxPanY, d.startPanY + dyPx * svgScaleY)),
        };
      });
    } else if (d.kind === 'node') {
      if (!d.moved && Math.hypot(dxPx, dyPx) > 4) {
        d.moved = true;
      }
      if (d.moved) {
        const s = clientToWorldScale();
        setCustomPositions((prev) => ({
          ...prev,
          [d.nodeId]: {
            x: d.startX + dxPx * s,
            y: d.startY + dyPx * s,
          },
        }));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'node' && !d.moved) {
      onSelectNode(d.nodeId);
    }
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
  };

  const updateTooltip = (e: React.MouseEvent, node: BlastRadiusNode) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHovered({
      node,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden rounded-2xl border border-[#6E3450]/45 bg-[#1B0C16] shadow-[0_18px_46px_-22px_rgba(44,20,33,0.65)]"
    >
      {/* Top Graph Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#FBC3A2]/14 bg-[#22101B]/95 px-4 py-2.5">
        {/* Layout Switcher */}
        <div className="inline-flex items-center gap-1 rounded-xl border border-[#FBC3A2]/18 bg-white/[0.04] p-0.5">
          <button
            type="button"
            onClick={() => setLayout('radial')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              layout === 'radial'
                ? 'bg-[#A84A71] text-white shadow-xs'
                : 'text-[#DFC3CE] hover:text-white',
            )}
          >
            <Target className="h-3.5 w-3.5" />
            Radial
          </button>
          <button
            type="button"
            onClick={() => setLayout('hierarchical')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer',
              layout === 'hierarchical'
                ? 'bg-[#A84A71] text-white shadow-xs'
                : 'text-[#DFC3CE] hover:text-white',
            )}
          >
            <GitCommitHorizontal className="h-3.5 w-3.5" />
            Hierarchical
          </button>
        </div>

        {/* Zoom / Fit / Reset Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-[#FBC3A2]/18 bg-white/[0.04]">
            <button
              type="button"
              onClick={() => zoomBy(0.88)}
              className="p-1.5 text-[#DFC3CE] hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom out"
              title="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono-tabular min-w-[44px] border-x border-[#FBC3A2]/14 px-2 text-center text-[11px] font-semibold text-[#FFF6F0]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(1.14)}
              className="p-1.5 text-[#DFC3CE] hover:text-white transition-colors cursor-pointer"
              aria-label="Zoom in"
              title="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleFitToScreen}
            className="inline-flex items-center gap-1 rounded-lg border border-[#FBC3A2]/18 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-[#FFF6F0] hover:border-[#FBC3A2]/55 hover:text-white transition-colors cursor-pointer"
            title="Fit visible nodes to screen"
          >
            <Maximize2 className="h-3 w-3" />
            Fit to Screen
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1 rounded-lg border border-[#FBC3A2]/18 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-[#FFF6F0] hover:border-[#FBC3A2]/55 hover:text-white transition-colors cursor-pointer"
            title="Reset zoom, pan, and dragged nodes"
          >
            <RotateCcw className="h-3 w-3" />
            Reset View
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      {nodes.length === 0 ? (
        <div className="flex h-[440px] flex-col items-center justify-center px-6 text-center">
          <p className="font-display text-base font-bold text-[#FFF6F0]">
            No services match your active filters
          </p>
          <p className="mt-1.5 max-w-sm text-xs text-[#C2A2AF]">
            Adjust the service category or health status filters to display nodes on the blast radius map.
          </p>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 rounded-lg bg-[#A84A71] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C385B] transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="block w-full aspect-[1040/600] min-h-[420px] select-none cursor-grab active:cursor-grabbing touch-none overscroll-contain"
          style={{
            background:
              'radial-gradient(62% 66% at 50% 48%, #471F36 0%, #2A1221 58%, #180A13 100%)',
          }}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onMouseLeave={() => setHovered(null)}
          role="img"
          aria-label="Interactive Blast Radius dependency graph"
        >
          <defs>
            {/* Subtle warm cream dotted grid matching our Berry-Plum palette */}
            <pattern id="br-dot-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <circle cx="1.2" cy="1.2" r="0.9" fill="rgba(251,195,162,0.14)" />
            </pattern>

            {/* Arrowheads for the 3 distinct edge semantics */}
            <marker id="arrow-dep" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#9B7B88" />
            </marker>
            <marker id="arrow-dep-hi" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#FBC3A2" />
            </marker>
            <marker id="arrow-impact" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#F97316" />
            </marker>
            <marker id="arrow-suspected" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#EAB308" />
            </marker>

            <filter id="br-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Background dotted grid */}
          <rect width={VIEW_W} height={VIEW_H} fill="url(#br-dot-grid)" />

          {/* Pan + Zoom world group */}
          <g transform={`translate(${panX}, ${panY}) scale(${zoom})`}>
            {/* Layout Guide Rings / Swimlanes */}
            {layout === 'radial' ? (
              <g pointerEvents="none">
                {[
                  { rx: 410, ry: 248, label: 'OUTER · HEALTHY / CONTEXT', color: 'rgba(16,185,129,0.22)' },
                  { rx: 382, ry: 214, label: 'RING 2 · INDIRECT IMPACT', color: 'rgba(234,179,8,0.22)' },
                  { rx: 230, ry: 130, label: 'RING 1 · DIRECT IMPACT', color: 'rgba(249,115,22,0.28)' },
                ].map((ring) => (
                  <g key={ring.label}>
                    <ellipse
                      cx={CENTER_X}
                      cy={CENTER_Y}
                      rx={ring.rx}
                      ry={ring.ry}
                      fill="none"
                      stroke={ring.color}
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                    <text
                      x={CENTER_X}
                      y={CENTER_Y - ring.ry - 6}
                      textAnchor="middle"
                      fill="rgba(254,236,194,0.58)"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      letterSpacing="0.12em"
                    >
                      {ring.label}
                    </text>
                  </g>
                ))}
              </g>
            ) : (
              <g pointerEvents="none">
                {[
                  { x: 138, label: 'TIER 0 · ORIGIN' },
                  { x: 392, label: 'TIER 1 · DIRECT' },
                  { x: 648, label: 'TIER 2 · INDIRECT' },
                  { x: 902, label: 'TIER 3 · HEALTHY / CONTEXT' },
                ].map((col) => (
                  <g key={col.label}>
                    <rect
                      x={col.x - 102}
                      y={56}
                      width="204"
                      height={VIEW_H - 96}
                      rx="14"
                      fill="rgba(254,236,194,0.025)"
                      stroke="rgba(251,195,162,0.16)"
                      strokeDasharray="4 6"
                    />
                    <text
                      x={col.x}
                      y={42}
                      textAnchor="middle"
                      fill="rgba(254,236,194,0.68)"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                      letterSpacing="0.11em"
                    >
                      {col.label}
                    </text>
                  </g>
                ))}
              </g>
            )}

            {/* Edges */}
            <g>
              {visibleEdges.map((edge, idx) => {
                const src = nodePositions[edge.source];
                const tgt = nodePositions[edge.target];
                if (!src || !tgt) return null;

                const isConnected =
                  !selectedNodeId ||
                  edge.source === selectedNodeId ||
                  edge.target === selectedNodeId;
                const style = getEdgeStyle(edge.kind, Boolean(selectedNodeId && isConnected));
                const curveSign = idx % 2 === 0 ? 1 : -1;
                const obstacles = nodes
                  .filter((n) => n.id !== edge.source && n.id !== edge.target)
                  .map((n) => nodePositions[n.id])
                  .filter(Boolean);
                const { d, mx, my } = buildEdgePath(src, tgt, curveSign, obstacles);

                return (
                  <g
                    key={edge.id}
                    style={{
                      opacity: selectedNodeId ? (isConnected ? 1 : 0.12) : 0.88,
                      transition: 'opacity 220ms ease',
                    }}
                  >
                    <path
                      id={`edge-path-${edge.id}`}
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={style.width}
                      strokeDasharray={style.dash}
                      markerEnd={style.marker}
                    />

                    {/* Subtle traveling signal pulse ONLY on observed impact edges */}
                    {edge.kind === 'observed_impact' && (
                      <circle r="2.8" fill="#FDBA74" opacity={isConnected ? 0.95 : 0.2}>
                        <animateMotion
                          dur={`${2.6 + (idx % 3) * 0.55}s`}
                          repeatCount="indefinite"
                          path={d}
                        />
                      </circle>
                    )}

                    {/* Edge label shown cleanly when edge is highlighted */}
                    {selectedNodeId && isConnected && (
                      <g transform={`translate(${mx}, ${my})`} pointerEvents="none">
                        <rect
                          x="-48"
                          y="-9"
                          width="96"
                          height="18"
                          rx="9"
                          fill="#22101B"
                          stroke={style.stroke}
                          strokeOpacity="0.7"
                          strokeWidth="0.9"
                        />
                        <text
                          textAnchor="middle"
                          y="3"
                          fill="#FFF6F0"
                          fontSize="8.3"
                          fontWeight="600"
                          fontFamily="Inter, sans-serif"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Nodes */}
            <g>
              {nodes.map((node) => {
                const pos = nodePositions[node.id];
                if (!pos) return null;
                const colors = STATUS_COLORS[node.status];
                const isSelected = selectedNodeId === node.id;
                const isNeighbor = activeNeighborIds.has(node.id);
                const dimmed = Boolean(selectedNodeId && !isNeighbor);
                const isOrigin = node.ring === 0;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    onMouseEnter={(e) => updateTooltip(e, node)}
                    onMouseMove={(e) => updateTooltip(e, node)}
                    onMouseLeave={() => setHovered(null)}
                    className="cursor-pointer"
                    style={{
                      opacity: dimmed ? 0.22 : 1,
                      transition: 'opacity 220ms ease',
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.name} (${node.type}), status ${node.status}, impact ${node.impact}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNode(node.id);
                      }
                    }}
                  >
                    {/* Restrained outer halo for origin or selected node */}
                    {(isOrigin || isSelected) && (
                      <rect
                        x={-NODE_W / 2 - 5}
                        y={-NODE_H / 2 - 5}
                        width={NODE_W + 10}
                        height={NODE_H + 10}
                        rx="16"
                        fill="none"
                        stroke={colors.stroke}
                        strokeOpacity={isSelected ? 0.8 : 0.45}
                        strokeWidth={isSelected ? 1.8 : 1.2}
                        filter="url(#br-soft-glow)"
                      />
                    )}

                    {/* Main Node Surface — cohesive Berry-Plum tone */}
                    <rect
                      x={-NODE_W / 2}
                      y={-NODE_H / 2}
                      width={NODE_W}
                      height={NODE_H}
                      rx="12"
                      fill={isSelected ? '#36192B' : '#24111D'}
                      stroke={colors.stroke}
                      strokeWidth={isSelected ? 2.2 : isOrigin ? 2.0 : 1.35}
                    />

                    {/* Subtle left accent bar */}
                    <rect
                      x={-NODE_W / 2}
                      y={-NODE_H / 2 + 8}
                      width="3.5"
                      height={NODE_H - 16}
                      rx="1.75"
                      fill={colors.stroke}
                    />

                    {/* Icon well */}
                    <rect
                      x={-87}
                      y={-15}
                      width="30"
                      height="30"
                      rx="8"
                      fill={colors.badgeBg}
                    />
                    <NodeTypeIcon type={node.type} color={colors.stroke} />

                    {/* Status dot top right */}
                    <circle cx={NODE_W / 2 - 11} cy={-NODE_H / 2 + 12} r="3.4" fill={colors.stroke} />

                    {/* Origin crown label */}
                    {isOrigin && (
                      <g transform={`translate(${-NODE_W / 2 + 8}, ${-NODE_H / 2 - 10})`}>
                        <rect
                          width="54"
                          height="16"
                          rx="8"
                          fill="#EF4444"
                        />
                        <text
                          x="27"
                          y="10.8"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="7.8"
                          fontWeight="800"
                          fontFamily="JetBrains Mono, monospace"
                          letterSpacing="0.06em"
                        >
                          ORIGIN
                        </text>
                      </g>
                    )}

                    {/* Service Name (full untruncated width) */}
                    <text
                      x={-50}
                      y={-3}
                      fill="#F8FAFC"
                      fontSize="10.8"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      {node.name.length > 24 ? `${node.name.slice(0, 23)}…` : node.name}
                    </text>

                    {/* Service Type + Impact micro label */}
                    <text
                      x={-50}
                      y={12}
                      fill={colors.badgeText}
                      fontSize="8.6"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.type.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
      )}

      {/* Floating Hover Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-30 w-56 rounded-xl border border-[#FBC3A2]/25 bg-[#22101B]/96 p-3 text-left text-[#FFF6F0] shadow-2xl backdrop-blur-md"
          style={{
            left: Math.min(
              Math.max(12, hovered.x + 14),
              (containerRef.current?.clientWidth ?? 600) - 240,
            ),
            top: Math.max(54, hovered.y - 16),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-bold text-[#FFF6F0]">{hovered.node.name}</span>
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: STATUS_COLORS[hovered.node.status].stroke }}
            />
          </div>
          <div className="mt-1.5 space-y-1 text-[11px] text-[#DFC3CE]">
            <p>
              Type: <strong className="text-[#FFF6F0]">{hovered.node.type}</strong>
            </p>
            <p>
              Health:{' '}
              <strong style={{ color: STATUS_COLORS[hovered.node.status].badgeText }}>
                {hovered.node.status}
              </strong>
            </p>
            <p>
              Impact: <strong className="text-[#FFF6F0]">{hovered.node.impact}</strong>
            </p>
            <p className="pt-1 text-[10px] text-[#C2A2AF]">
              Click to inspect · Drag to reposition
            </p>
          </div>
        </div>
      )}

      {/* Bottom Legend Bar (Node Statuses + Edge Types) */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-[#FBC3A2]/14 bg-[#22101B]/95 px-4 py-2.5 text-[10.5px] text-[#DFC3CE]">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
          {(Object.keys(STATUS_COLORS) as BlastNodeStatus[]).map((st) => (
            <span key={st} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: STATUS_COLORS[st].stroke }}
              />
              {STATUS_COLORS[st].label}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="22" y2="4" stroke="#9B7B88" strokeWidth="1.6" />
            </svg>
            Confirmed dependency
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true">
              <line x1="0" y1="4" x2="22" y2="4" stroke="#F97316" strokeWidth="2.2" />
            </svg>
            Observed impact
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true">
              <line
                x1="0"
                y1="4"
                x2="22"
                y2="4"
                stroke="#EAB308"
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
            </svg>
            Suspected propagation
          </span>
        </div>
      </div>
    </div>
  );
}
