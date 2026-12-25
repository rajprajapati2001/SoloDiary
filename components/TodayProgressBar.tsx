import React, { useMemo } from 'react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol } from '../constants';
import { Paperclip, Star } from 'lucide-react';
import { motion } from 'motion/react';

interface TodayProgressBarProps {
  entries: ActivityEntry[];
  selectedDate: string;
  goals?: Goal[];
  onActivityClick?: (entryId: string) => void;
  variant?: 'default' | 'stats';
}

// Helper to convert HH:MM string to total minutes
export const parseTimeToMinutes = (timeStr: string | null): number => {
  if (!timeStr) return 0;

  const clean = timeStr.trim().toUpperCase();

  // Try 12-hour AM/PM format matching
  const match12 = clean.match(/^(\d+):(\d+)\s*(AM|PM)$/);
  if (match12) {
    let hours = parseInt(match12[1], 10) || 0;
    const minutes = parseInt(match12[2], 10) || 0;
    const isPm = match12[3] === 'PM';
    if (hours === 12) {
      hours = isPm ? 12 : 0;
    } else if (isPm) {
      hours += 12;
    }
    return hours * 60 + minutes;
  }

  // Try 24-hour HH:MM format
  const parts = clean.split(':');
  if (parts.length >= 2) {
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours * 60 + minutes;
  }

  return 0;
};

// Map code to beautiful, vibrant, deterministic custom colors
export const getActivityColor = (code: string): string => {
  const predefined: Record<string, string> = {
    S: '#1e40af',
    BF: '#f472b6',
    M: '#65a30d',
    L: '#06b6d4',
    D: '#ea580c',
    R: '#10b981',
    W: '#cb9801',
    E: '#8b5cf6',
    Y: '#6366f1',
    SP: '#bd0d5c',
    Cr: '#22c55e',
    Db: '#ef4444',
    F: '#2dd4bf',
    T: '#a855f7',
    MH: '#f97316',
    J: '#fbbf24',
    ST: '#dc2626',
    FT: '#f43f5e',
    SMKV: '#fbbf24',
    GP: '#ec4899',
  };

  const upper = code.toUpperCase();
  if (predefined[upper]) return predefined[upper];
  if (predefined[code]) return predefined[code];

  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = code.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 85%, 55%)`;
};

const formatMinutesToTime = (totalMin: number): string => {
  const hours = Math.floor(totalMin / 60) % 24;
  const minutes = totalMin % 60;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  const displayMinutes = String(minutes).padStart(2, '0');
  return `${displayHours}:${displayMinutes} ${ampm}`;
};

const formatDuration = (mins: number, isLongEvent: boolean): string => {
  if (!isLongEvent || mins <= 0) {
    return '0 min';
  }

  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;

  if (hours > 0) {
    return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
  }
  return `${remainingMins}m`;
};

const formatAttachmentLabel = (url: string): string => {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname !== '/' ? parsed.pathname.slice(0, 22) : ''}`;
  } catch {
    return url.slice(0, 32);
  }
};

export const TodayProgressBar: React.FC<TodayProgressBarProps> = ({
  entries,
  selectedDate,
  goals = [],
  onActivityClick,
  variant = 'default',
}) => {
  const goalKeySet = useMemo(() => {
    const set = new Set<string>();
    goals.forEach(g => {
      if (g.code && g.achievedAt) {
        set.add(`${g.code.toUpperCase()}_${g.achievedAt}`);
      }
    });
    return set;
  }, [goals]);

  const timelineBlocks = useMemo(() => {
    const dayEntries = entries.filter(e => (e.fromDate || e.toDate) === selectedDate);

    return dayEntries
      .map(entry => {
        const startMin = parseTimeToMinutes(entry.fromTime || entry.toTime);
        let endMin = entry.isLongEvent && entry.toTime ? parseTimeToMinutes(entry.toTime) : startMin;

        if (endMin < startMin) {
          endMin = 1440;
        }

        const duration = entry.isLongEvent && entry.toTime ? endMin - startMin : 0;
        const leftPercent = (startMin / 1440) * 100;
        const widthPercent =
          entry.isLongEvent && entry.toTime ? Math.max(((endMin - startMin) / 1440) * 100, 1.2) : 1.5;

        const color = getActivityColor(entry.code);
        const entryDate = entry.fromDate || entry.toDate || selectedDate;
        const isGoal = goalKeySet.has(`${(entry.code || '').toUpperCase()}_${entryDate}`);

        return {
          entry,
          startMin,
          endMin,
          duration,
          leftPercent,
          widthPercent,
          color,
          isGoal,
        };
      })
      .sort((a, b) => a.startMin - b.startMin);
  }, [entries, selectedDate, goalKeySet]);

  const timelineContent = (
    <div className="relative">
      {/* 24-Hour Timeline Bar */}
      <div
        className={`relative w-full h-16 bg-slate-100 rounded-xl overflow-visible border border-gray-200/50 shadow-inner flex items-center ${
          variant !== 'stats' ? 'dark:bg-slate-900 dark:border-slate-700/60' : ''
        }`}
      >
        {timelineBlocks.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-400 dark:text-slate-500 font-medium italic">
            No entries logged for this day
          </div>
        ) : (
          timelineBlocks.map(({ entry, leftPercent, widthPercent, color, duration, startMin, endMin, isGoal }, idx) => {
            const codeLetters = entry.code.split('');
            const showText = widthPercent >= 1.0;

            const isAtLeftEdge = leftPercent < 1.5;
            const isAtRightEdge = leftPercent + widthPercent > 98.5;
            const roundedClass = `${isAtLeftEdge ? 'rounded-l-xl' : ''} ${isAtRightEdge ? 'rounded-r-xl' : ''}`;

            // Smart horizontal tooltip anchor to prevent clipping at timeline edges
            const tipPositionClass =
              leftPercent < 16
                ? 'left-0 origin-bottom-left'
                : leftPercent > 80
                  ? 'right-0 origin-bottom-right'
                  : 'left-1/2 -translate-x-1/2 origin-bottom';

            const hasDesc = !!(entry.description && entry.description.trim().length > 0);
            const hasCash = (entry.debit || 0) > 0 || (entry.credit || 0) > 0;
            const hasAttachment = !!entry.attachment;
            const currency = getCurrencySymbol(entry.moneyCode);
            const pts = Number(entry.points) || 0;

            const sharedProps = {
              onClick: () => onActivityClick?.(entry.id),
              'data-activity-id': entry.id,
              className: `absolute top-0 bottom-0 flex flex-col items-center justify-center text-white cursor-pointer select-none transition-colors duration-200 border-r border-black/10 break-all leading-none overflow-visible group hover:!z-[60] focus:outline-none ${roundedClass}`,
              style: {
                left: `${leftPercent}%`,
                width: `${widthPercent}%`,
                backgroundColor: color,
                zIndex: entry.isLongEvent ? 10 : 20,
              },
            };

            const innerContent = (
              <>
                {/* Vertical Code Stacking */}
                {showText && (
                  <div className="flex flex-col items-center justify-center leading-[1.1] text-[7px] uppercase text-white h-full pointer-events-none select-none filter drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
                    {codeLetters.map((char, cIdx) => (
                      <span key={cIdx}>{char}</span>
                    ))}
                  </div>
                )}

                {/* Pure CSS Detailed Hover Tooltip (works natively in exported static HTML!) */}
                <div
                  className={`absolute bottom-full mb-2 opacity-0 pointer-events-none transition-all duration-150 bg-slate-950/95 text-white px-3 py-2.5 rounded-xl shadow-2xl border backdrop-blur-md flex flex-col gap-1.5 text-left font-sans z-[999] scale-95 group-hover:opacity-100 group-hover:scale-100 no-print ${tipPositionClass} ${
                    isGoal ? 'border-emerald-500/50' : 'border-slate-700/80'
                  }`}
                  style={{ minWidth: '220px', maxWidth: '290px' }}
                >
                  {/* Header: Code + Name + Points */}
                  <div className="flex items-start justify-between gap-2 pb-1 border-b border-slate-800">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black uppercase text-white shrink-0 shadow-sm"
                        style={{ backgroundColor: isGoal ? '#10b981' : color }}
                      >
                        {entry.code}
                      </span>
                      <span className="text-[11px] font-bold text-slate-100 leading-tight break-words whitespace-normal">
                        {entry.name}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                        pts > 0 ? 'text-emerald-400' : pts < 0 ? 'text-rose-400' : 'text-slate-400'
                      }`}
                    >
                      {pts > 0 ? `+${pts}` : pts} pts
                    </span>
                  </div>

                  {/* Time & Duration + Goal Badge */}
                  <div className="flex items-center justify-between gap-2 text-[9.5px]">
                    <span className="text-slate-300 font-mono font-semibold whitespace-nowrap">
                      {formatMinutesToTime(startMin)}
                      {entry.isLongEvent && entry.toTime ? ` – ${formatMinutesToTime(endMin)}` : ''}
                      {duration > 0 ? ` (${formatDuration(duration, true)})` : ''}
                    </span>
                    {isGoal && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[8px] font-black uppercase shrink-0">
                        <Star size={8} fill="currentColor" />
                        Goal
                      </span>
                    )}
                  </div>

                  {/* Cash Flow */}
                  {hasCash && (
                    <div className="flex items-center gap-2 text-[9.5px] font-mono font-bold">
                      {(entry.credit || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                          +{entry.credit}
                          {currency}
                        </span>
                      )}
                      {(entry.debit || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400">
                          -{entry.debit}
                          {currency}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Description */}
                  {hasDesc && (
                    <p className="text-[9.5px] text-slate-300 leading-snug border-l-2 border-slate-700 pl-2 whitespace-normal break-words line-clamp-3 m-0">
                      {entry.description}
                    </p>
                  )}

                  {/* Attachment indicator */}
                  {hasAttachment && (
                    <div className="flex items-center gap-1 text-[8.5px] text-sky-400 font-mono truncate pt-0.5 border-t border-slate-800/70">
                      <Paperclip size={9} className="shrink-0" />
                      <span className="truncate">{formatAttachmentLabel(entry.attachment!)}</span>
                    </div>
                  )}
                </div>
              </>
            );

            if (variant === 'stats') {
              return (
                <button key={entry.id || idx} type="button" {...sharedProps}>
                  {innerContent}
                </button>
              );
            }

            return (
              <motion.button
                key={entry.id || idx}
                type="button"
                whileHover={{ scaleY: 1.05, brightness: 1.15 }}
                {...sharedProps}
              >
                {innerContent}
              </motion.button>
            );
          })
        )}
      </div>

      {/* Time Indicators */}
      <div className="flex justify-between mt-2.5 px-1 text-[10px] font-mono font-medium text-gray-400 dark:text-slate-500">
        <span>12 AM</span>
        <span className="hidden sm:inline">3 AM</span>
        <span>6 AM</span>
        <span className="hidden sm:inline">9 AM</span>
        <span>12 PM</span>
        <span className="hidden sm:inline">3 PM</span>
        <span>6 PM</span>
        <span className="hidden sm:inline">9 PM</span>
        <span>12 AM</span>
      </div>
    </div>
  );

  if (variant === 'stats') {
    return <div>{timelineContent}</div>;
  }

  return (
    <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      {timelineContent}
    </motion.div>
  );
};
