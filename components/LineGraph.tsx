import React, { useEffect, useRef, useState } from 'react';
import { Goal } from '../types';

interface LineGraphProps {
  data: {
    day: number;
    points: number;
    fullDate?: string;
    achievedGoals?: Goal[];
  }[];
  monthName: string;
  showGoalNames?: boolean;
  variant?: 'dashboard' | 'stats';
  onPointClick?: (fullDate: string) => void;
}

interface HoveredPointTooltip {
  x: number;
  y: number;
  day: number;
  points: number;
  fullDate?: string;
  achievedGoals: Goal[];
}

const LineGraph: React.FC<LineGraphProps> = ({
  data,
  monthName,
  showGoalNames = true,
  variant = 'stats',
  onPointClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef<string>('');
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredPointTooltip | null>(null);

  useEffect(() => {
    if (containerRef.current && data.length > 0 && hasScrolledRef.current !== monthName) {
      const today = new Date();
      const isCurrentMonth = today.toLocaleString('default', { month: 'long' }) === monthName;

      if (isCurrentMonth) {
        const todayDay = today.getDate();
        const todayIndex = data.findIndex(d => d.day === todayDay);

        if (todayIndex !== -1) {
          const svgWidth = 800;
          const padding = 40;
          const x = padding + (todayIndex * (svgWidth - padding * 2)) / (data.length - 1);

          const container = containerRef.current;
          const scrollWidth = container.scrollWidth;
          const clientWidth = container.clientWidth;

          const scrollX = (x / svgWidth) * scrollWidth;
          container.scrollTo({
            left: scrollX - clientWidth / 2,
            behavior: 'smooth',
          });
          hasScrolledRef.current = monthName;
        }
      }
    }
  }, [data, monthName]);

  if (data.length === 0) return <div className="p-10 text-center text-gray-400">No range data available.</div>;

  const maxPoints = Math.max(...data.map(d => d.points), 100);
  const width = 800;
  const height = 240;
  const padding = 40;

  const points = data
    .map((d, i) => {
      const x = padding + (i * (width - padding * 2)) / (data.length - 1);
      const y = height - padding - (d.points * (height - padding * 2)) / maxPoints;
      return `${x},${y}`;
    })
    .join(' ');

  const today = new Date();
  const isCurrentMonth = today.toLocaleString('default', { month: 'long' }) === monthName;
  const todayIndex = isCurrentMonth ? data.findIndex(d => d.day === today.getDate()) : -1;

  return (
    <div
      ref={containerRef}
      onTouchStart={() => {
        document.body.dataset.disableSwipeNav = 'true';
      }}
      onTouchEnd={() => {
        delete document.body.dataset.disableSwipeNav;
      }}
      onTouchCancel={() => {
        delete document.body.dataset.disableSwipeNav;
      }}
      onMouseLeave={() => setHoveredTooltip(null)}
      className="linegraph-container relative w-full overflow-x-auto overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] no-scrollbar"
    >
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[600px]">
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>

        <line
          x1={padding}
          y1={height - padding}
          x2={width - padding}
          y2={height - padding}
          stroke="#e2e8f0"
          strokeWidth="1"
        />

        <path
          d={`M ${padding},${height - padding} L ${points} L ${width - padding},${height - padding} Z`}
          fill="url(#gradient)"
          opacity="0.1"
        />

        <polyline
          fill="none"
          stroke="#3b82f6"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />

        {data.map((d, i) => {
          const x = padding + (i * (width - padding * 2)) / (data.length - 1);
          const y = height - padding - (d.points * (height - padding * 2)) / maxPoints;
          const achievedGoals = d.achievedGoals || [];
          const hasGoals = achievedGoals.length > 0;
          const goalsTooltipText = hasGoals
            ? achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
            : '';

          return (
            <g
              key={i}
              className="group cursor-pointer"
              data-fulldate={d.fullDate || ''}
              data-points={d.points}
              data-day-label={`${String(d.day).padStart(2, '0')} ${monthName}`}
              data-goals-tooltip={goalsTooltipText}
              onClick={() => {
                if (d.fullDate && onPointClick) onPointClick(d.fullDate);
              }}
              onMouseEnter={e => {
                if (!hasGoals) return;
                setHoveredTooltip({
                  x: e.clientX,
                  y: e.clientY,
                  day: d.day,
                  points: d.points,
                  fullDate: d.fullDate,
                  achievedGoals,
                });
              }}
              onMouseMove={e => {
                if (!hasGoals) return;
                setHoveredTooltip(prev =>
                  prev
                    ? { ...prev, x: e.clientX, y: e.clientY }
                    : {
                        x: e.clientX,
                        y: e.clientY,
                        day: d.day,
                        points: d.points,
                        fullDate: d.fullDate,
                        achievedGoals,
                      }
                );
              }}
              onMouseLeave={() => {
                if (hasGoals) setHoveredTooltip(null);
              }}
            >
              {/* Invisible hit target for effortless cursor hovering */}
              <circle cx={x} cy={y} r="12" fill="transparent" />

              <circle cx={x} cy={y} r="4" fill={hasGoals ? '#10b981' : '#3b82f6'} />

              {/* Today's radio-wave ripple animation */}
              {i === todayIndex && variant !== 'stats' && (
                <g>
                  <circle cx={x} cy={y} r={6} stroke="#3b82f6" className="svg-ripple delay-2" />
                  <circle cx={x} cy={y} r={6} stroke="#3b82f6" className="svg-ripple delay-1" />
                  <circle cx={x} cy={y} r={6} stroke="#3b82f6" className="svg-ripple" />
                  <circle cx={x} cy={y} r={4} fill="#3b82f6" className="svg-dot-pulse" />
                </g>
              )}

              {/* Point Value */}
              {(d.points > 0 || i % Math.ceil(data.length / 10) === 0) && (
                <text x={x} y={y - 10} textAnchor="middle" fontSize="9" className="fill-blue-600 dark:fill-blue-400 font-bold">
                  {d.points}
                </text>
              )}

              {hasGoals && (
                <g>
                  <circle cx={x} cy={y} r="8" fill="none" stroke="#10b981" strokeWidth="1" strokeDasharray="2 1" />

                  <text x={x} y={y - 20} textAnchor="middle" className="fill-emerald-500 text-[14px] font-black">
                    ★
                  </text>

                  {showGoalNames && (
                    <text
                      x={x}
                      y={y - 33 - (achievedGoals.length - 1) * 11}
                      textAnchor="middle"
                      style={{
                        paintOrder: 'stroke',
                        strokeLinejoin: 'round',
                        stroke: variant === 'dashboard' ? 'none' : 'white',
                        strokeWidth: variant === 'dashboard' ? '0px' : '3px',
                      }}
                      className="goal-label fill-emerald-600 dark:fill-emerald-500 text-[10px] font-extrabold tracking-tight"
                    >
                      {achievedGoals
                        .slice()
                        .reverse()
                        .map((g, index) => (
                          <tspan key={g.id || index} x={x} dy={index === 0 ? 0 : '11px'}>
                            {g.name}
                          </tspan>
                        ))}
                    </text>
                  )}
                  <title>Goals: {achievedGoals.map(g => `${g.name} (+${g.points})`).reverse().join(', ')}</title>
                </g>
              )}

              {(i % Math.ceil(data.length / 10) === 0 || i === data.length - 1) && (
                <text x={x} y={height - 15} textAnchor="middle" fontSize="10" className="fill-gray-500 font-mono font-bold">
                  {d.day}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredTooltip && hoveredTooltip.achievedGoals.length > 0 && (
        <div
          className="fixed z-[99999] pointer-events-none bg-slate-950/95 text-white border border-emerald-500/40 rounded-xl shadow-2xl px-3 py-2 min-w-[190px] max-w-[270px] backdrop-blur-md no-print"
          style={{
            left: Math.min(hoveredTooltip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 280),
            top: Math.max(hoveredTooltip.y - 14, 12),
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              {String(hoveredTooltip.day).padStart(2, '0')} {monthName}
            </span>
            <span className="text-[10px] font-mono font-bold text-slate-300 tabular-nums">
              {hoveredTooltip.points} pts
            </span>
          </div>
          <div className="space-y-1">
            {hoveredTooltip.achievedGoals.map((g, idx) => (
              <div key={g.id || idx} className="flex items-start justify-between gap-2 text-[10px] leading-snug">
                <span className="text-slate-100 font-semibold">
                  <span className="text-emerald-400 mr-1">★</span>
                  {g.name}
                </span>
                <span className="text-emerald-400 font-mono font-bold shrink-0">+{g.points}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default LineGraph;