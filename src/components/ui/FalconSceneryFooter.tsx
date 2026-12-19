import { useEffect, useRef, useState } from 'react';

/**
 * BigPanda Playground-inspired interactive bottom scenery featuring a stylized FALCON
 * soaring across a calm ice-blue alpine mountain landscape.
 * Lightweight SVG + requestAnimationFrame (zero WebGL bloat, crisp at every DPI).
 */
export function FalconSceneryFooter() {
  const [boostCount, setBoostCount] = useState(0);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const falconGroupRef = useRef<SVGGElement | null>(null);
  const trailRef = useRef<SVGPathElement | null>(null);
  const shadowRef = useRef<SVGEllipseElement | null>(null);
  const boostUntilRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    let rafId = 0;
    let t = 0;
    let last = performance.now();
    const trail: Array<{ x: number; y: number }> = [];

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const boosting = now < boostUntilRef.current;
      t += dt * (boosting ? 1.55 : 0.62);

      // Graceful figure-8 / sweeping patrol arc across the alpine sky
      const baseX = 720 + Math.sin(t * 0.72) * 430;
      const baseY = 128 + Math.sin(t * 1.44) * 38 + Math.cos(t * 0.5) * 14;

      // Subtle curiosity tilt toward cursor when hovered
      const p = pointerRef.current;
      const x = p ? baseX + (p.x - baseX) * 0.16 : baseX;
      const y = p ? Math.min(205, Math.max(54, baseY + (p.y - baseY) * 0.14)) : baseY;

      // Velocity tangent for natural banking angle
      const vx = Math.cos(t * 0.72) * 430 * 0.72;
      const vy = Math.cos(t * 1.44) * 38 * 1.44;
      const bank = Math.max(-18, Math.min(18, vy * 0.16));
      const facing = vx >= 0 ? 1 : -1;

      if (falconGroupRef.current) {
        falconGroupRef.current.setAttribute(
          'transform',
          `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${bank.toFixed(1)}) scale(${(facing * (boosting ? 1.12 : 1)).toFixed(2)}, ${(boosting ? 1.12 : 1).toFixed(2)})`,
        );
      }

      if (shadowRef.current) {
        const heightFactor = Math.max(0.55, 1.25 - y / 260);
        shadowRef.current.setAttribute('cx', x.toFixed(1));
        shadowRef.current.setAttribute('rx', (24 * heightFactor).toFixed(1));
        shadowRef.current.setAttribute('opacity', (0.14 * heightFactor).toFixed(2));
      }

      // Smooth cobalt wind trail behind the soaring falcon
      trail.push({ x, y });
      if (trail.length > 26) trail.shift();
      if (trailRef.current && trail.length > 2) {
        const d = trail
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ');
        trailRef.current.setAttribute('d', d);
        trailRef.current.setAttribute('stroke-opacity', boosting ? '0.45' : '0.22');
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSoarBoost = () => {
    boostUntilRef.current = performance.now() + 2600;
    setBoostCount((c) => c + 1);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1440;
    const y = ((e.clientY - rect.top) / rect.height) * 320;
    setPointer({ x, y });
  };

  const motes = [
    { left: '8%', size: 4, dur: '11s', delay: '0s' },
    { left: '16%', size: 3, dur: '14s', delay: '-4s' },
    { left: '24%', size: 5, dur: '12s', delay: '-2s' },
    { left: '33%', size: 3, dur: '15s', delay: '-8s' },
    { left: '42%', size: 4, dur: '13s', delay: '-5s' },
    { left: '51%', size: 3, dur: '16s', delay: '-1s' },
    { left: '61%', size: 5, dur: '11.5s', delay: '-6s' },
    { left: '70%', size: 3, dur: '14.5s', delay: '-9s' },
    { left: '79%', size: 4, dur: '12.5s', delay: '-3s' },
    { left: '88%', size: 3, dur: '15.5s', delay: '-7s' },
    { left: '94%', size: 4, dur: '13.5s', delay: '-10s' },
  ];

  return (
    <section
      className="falcon-scenery no-print relative mt-10 w-full overflow-hidden border-t border-[#F2DFD5] select-none"
      style={{
        background:
          'linear-gradient(180deg, #FEECC2 0%, #FDF1E8 58%, #FFFFFF 100%)',
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPointer(null)}
      onClick={handleSoarBoost}
      role="region"
      aria-label="Falcon scenic footer playground"
    >
      {/* Gentle drifting sky motes / light snow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {motes.map((m, i) => (
          <span
            key={i}
            className="sky-mote absolute top-0 rounded-full bg-white"
            style={{
              left: m.left,
              width: m.size,
              height: m.size,
              animationDuration: m.dur,
              animationDelay: m.delay,
              boxShadow: '0 0 6px rgba(255,255,255,0.8)',
            }}
          />
        ))}
      </div>

      {/* Interactive Scenery SVG */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[240px] w-full sm:h-[290px] cursor-pointer"
      >
        <defs>
          <linearGradient id="skySun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#F2DFD5" stopOpacity="0.15" />
          </linearGradient>
          <linearGradient id="mtnFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBC3A2" />
            <stop offset="100%" stopColor="#FEECC2" />
          </linearGradient>
          <linearGradient id="mtnMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EE999E" />
            <stop offset="100%" stopColor="#F2DFD5" />
          </linearGradient>
          <linearGradient id="lakeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F2DFD5" />
            <stop offset="50%" stopColor="#FEECC2" />
            <stop offset="100%" stopColor="#F2DFD5" />
          </linearGradient>
          <linearGradient id="trailGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#A84A71" stopOpacity="0" />
            <stop offset="100%" stopColor="#A84A71" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Soft glowing sun */}
        <circle cx="1090" cy="78" r="56" fill="url(#skySun)" />
        <circle cx="1090" cy="78" r="32" fill="#FFFFFF" fillOpacity="0.9" />

        {/* Drifting low-poly clouds */}
        <g className="cloud-slow" opacity="0.88">
          <g transform="translate(120, 56)">
            <rect x="0" y="12" width="96" height="18" rx="9" fill="#FFFFFF" />
            <circle cx="28" cy="14" r="16" fill="#FFFFFF" />
            <circle cx="56" cy="10" r="20" fill="#FFFFFF" />
          </g>
        </g>
        <g className="cloud-med" opacity="0.72">
          <g transform="translate(460, 38)">
            <rect x="0" y="10" width="76" height="14" rx="7" fill="#FFFFFF" />
            <circle cx="24" cy="12" r="12" fill="#FFFFFF" />
            <circle cx="48" cy="9" r="15" fill="#FFFFFF" />
          </g>
        </g>

        {/* Far Mountain Silhouettes */}
        <polygon points="0,255 170,138 330,225 495,126 680,235 880,145 1080,232 1260,122 1440,218 1440,320 0,320" fill="url(#mtnFar)" />
        {/* Crisp snow caps */}
        <polygon points="495,126 530,152 508,149 495,160 480,149 462,155" fill="#FFFFFF" fillOpacity="0.9" />
        <polygon points="1260,122 1296,150 1272,146 1260,158 1244,146 1226,152" fill="#FFFFFF" fillOpacity="0.9" />
        <polygon points="170,138 198,160 176,156 164,164 146,158" fill="#FFFFFF" fillOpacity="0.82" />

        {/* Mid-ground Rolling Hills */}
        <path
          d="M0,248 Q220,192 480,242 T980,234 T1440,240 L1440,320 L0,320 Z"
          fill="url(#mtnMid)"
          opacity="0.75"
        />

        {/* Foreground Bright Snow / Alpine Meadow */}
        <path
          d="M0,270 Q310,238 640,264 T1220,254 L1440,268 L1440,320 L0,320 Z"
          fill="#FFFFFF"
        />

        {/* Calm Reflective Alpine Pond */}
        <ellipse cx="1010" cy="285" rx="145" ry="18" fill="url(#lakeGrad)" />
        <line x1="935" y1="281" x2="995" y2="281" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        <line x1="1030" y1="288" x2="1085" y2="288" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />

        {/* Watchtower / Lookout Station (echoing BigPanda's Ranger Station) */}
        <g transform="translate(215, 200)">
          {/* Flagpole with electric cobalt flag */}
          <line x1="98" y1="62" x2="98" y2="-18" stroke="#334155" strokeWidth="2.5" />
          <polygon points="98,-18 134,-8 98,2" fill="#A84A71" />
          {/* Pulse beacon at pole tip */}
          <circle cx="98" cy="-18" r="3" fill="#EE999E" />
          <circle cx="98" cy="-18" r="3" fill="none" stroke="#A84A71" strokeWidth="1.5" className="beacon-ring" />

          {/* Cabin base */}
          <rect x="6" y="34" width="76" height="32" rx="2" fill="#FFFFFF" stroke="#E6C7BA" strokeWidth="1.2" />
          <polygon points="-2,36 44,6 90,36" fill="#2C1421" />
          <rect x="18" y="44" width="16" height="12" rx="2" fill="#F2DFD5" />
          <rect x="50" y="44" width="14" height="22" rx="1.5" fill="#1E293B" />
          <rect x="58" y="54" width="2" height="2" rx="1" fill="#FBBF24" />

          {/* Tiny crisp status signboard */}
          <g transform="translate(114, 34)">
            <line x1="12" y1="18" x2="12" y2="34" stroke="#334155" strokeWidth="2" />
            <line x1="68" y1="18" x2="68" y2="34" stroke="#334155" strokeWidth="2" />
            <rect x="0" y="0" width="80" height="24" rx="4" fill="#FFFFFF" stroke="#E6C7BA" strokeWidth="1.2" />
            <text x="10" y="10" fill="#64748B" fontSize="6" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              FALCON WATCH
            </text>
            <text x="10" y="18.5" fill="#2C1421" fontSize="7.8" fontWeight="700" fontFamily="Inter, sans-serif">
              Read-only
            </text>
            <circle cx="67" cy="15.5" r="2.6" fill="#10B981" />
          </g>
        </g>

        {/* Minimalist Stylized Pine Trees */}
        {[
          { x: 96, y: 248, s: 1.0, c: '#7C9E9A' },
          { x: 132, y: 256, s: 0.72, c: '#94B3AE' },
          { x: 170, y: 262, s: 0.62, c: '#6E918D' },
          { x: 472, y: 256, s: 0.66, c: '#94B3AE' },
          { x: 760, y: 258, s: 0.68, c: '#8BAEA9' },
          { x: 1210, y: 248, s: 0.92, c: '#7C9E9A' },
          { x: 1265, y: 254, s: 1.08, c: '#688A86' },
          { x: 1332, y: 258, s: 0.78, c: '#8BAEA9' },
        ].map((tr, i) => (
          <g key={i} transform={`translate(${tr.x}, ${tr.y}) scale(${tr.s})`}>
            <rect x="-2.5" y="12" width="5" height="10" fill="#475569" rx="1" />
            <polygon points="0,-24 -16,2 16,2" fill={tr.c} />
            <polygon points="0,-10 -20,16 20,16" fill={tr.c} opacity="0.92" />
            {/* Tiny snow cap */}
            <polygon points="0,-24 -6,-14 0,-16 6,-14" fill="#FFFFFF" opacity="0.9" />
          </g>
        ))}

        {/* Distant soaring birds for atmospheric depth */}
        <path d="M845,86 Q852,79 860,86 Q868,79 875,86" fill="none" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
        <path d="M888,104 Q893,99 899,104 Q905,99 910,104" fill="none" stroke="#64748B" strokeWidth="1.2" strokeLinecap="round" opacity="0.35" />

        {/* Dynamic ground shadow tracking the Falcon */}
        <ellipse ref={shadowRef} cx="720" cy="272" rx="22" ry="4.5" fill="#2C1421" opacity="0.12" />

        {/* Cobalt flight trail path */}
        <path
          ref={trailRef}
          fill="none"
          stroke="url(#trailGrad)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="4 6"
          strokeOpacity="0.24"
        />

        {/* THE SOARING FALCON (Stylized Geometric Midnight-Navy + Electric Cobalt Accents) */}
        <g ref={falconGroupRef} transform="translate(720, 128)">
          {/* Far/Back Wing */}
          <g className="falcon-wing-l">
            <path
              d="M-4,-2 L-38,-22 L-22,-4 L-8,3 Z"
              fill="#8C385B"
            />
            <path
              d="M-38,-22 L-28,-12 L-22,-15 Z"
              fill="#A84A71"
            />
          </g>

          {/* Tail feathers */}
          <path d="M-14,3 L-34,9 L-28,2 L-34,-2 L-14,-2 Z" fill="#2C1421" />
          <path d="M-14,3 L-28,8 L-24,4 Z" fill="#EE999E" opacity="0.7" />

          {/* Streamlined Body */}
          <path
            d="M-16,1 Q0,-7 18,-3 Q24,-1 27,2 Q20,6 4,7 Q-8,7 -16,1 Z"
            fill="#2C1421"
          />
          {/* Crisp belly highlight */}
          <path
            d="M-10,3 Q4,7 19,3 Q8,5 -10,3 Z"
            fill="#FBC3A2"
          />
          {/* Sharp Falcon Beak */}
          <path d="M25,-1 L34,2 L25,4 Z" fill="#F59E0B" />
          {/* Eye gleam */}
          <circle cx="20" cy="0" r="1.4" fill="#EE999E" />

          {/* Near/Front Wing */}
          <g className="falcon-wing-r">
            <path
              d="M-2,0 L-16,-30 L6,-12 L10,1 Z"
              fill="#A84A71"
            />
            <path
              d="M-16,-30 L-12,-21 L-2,-17 Z"
              fill="#EE999E"
            />
            <path
              d="M-4,-2 L-10,-16 L5,-9 Z"
              fill="#2C1421"
              opacity="0.35"
            />
          </g>
        </g>
      </svg>

      {/* BigPanda-style wide-tracked mono caption */}
      <div className="falcon-scenery-caption bg-white/80 px-4 pb-4 pt-2 text-center">
        <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.2em] text-[#64748B]">
          Falcon Playground · Read-only telemetry across every layer · Click sky to soar
          {boostCount > 0 && (
            <span className="ml-2 text-[#A84A71]">· Boost ×{boostCount}</span>
          )}
        </p>
      </div>
    </section>
  );
}
