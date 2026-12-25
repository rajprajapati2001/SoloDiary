import React, { useMemo, useRef, useLayoutEffect, useState } from 'react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';

export interface HeatMapDay {
  dateStr: string;
  isCurrentYear: boolean;
  count: number;
  points: number;
  debit: number;
  credit: number;
  currency: string;
  dayOfWeek: number;
  dayOfMonth: number;
  month: number;
  hasGoal?: boolean;
  goalCount?: number;
  goalNames?: string[];
  goalDetails?: { name: string; points: number }[];
}

interface HeatMapProps {
  year?: number;
  entries?: ActivityEntry[];
  goals?: Goal[];
  customData?: { date: string; count?: number; points: number }[];
  onDayClick?: (dateStr: string, points: number, count: number) => void;
  themeColor?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'purple' | 'blue';
  maxMonth?: number; // 0-indexed (0 is Jan, 11 is Dec)
  isScrollable?: boolean;
}

const themeColors = {
  indigo: {
    full: 'bg-indigo-600 dark:bg-indigo-500 shadow-[0_0_4px_rgba(99,102,241,0.4)]',
    high: 'bg-indigo-500/75 dark:bg-indigo-500/80',
    med: 'bg-indigo-500/45 dark:bg-indigo-500/50',
    low: 'bg-indigo-500/20 dark:bg-indigo-200/20',
    activeBorder: 'border-[0.5px] border-indigo-500/10',
    text: 'text-indigo-600 dark:text-indigo-400',
  },
  emerald: {
    full: 'bg-emerald-600 dark:bg-emerald-400 shadow-[0_0_4px_rgba(16,185,129,0.4)]',
    high: 'bg-emerald-500/75 dark:bg-emerald-500/80',
    med: 'bg-emerald-500/45 dark:bg-emerald-500/50',
    low: 'bg-emerald-500/20 dark:bg-emerald-200/20',
    activeBorder: 'border-[0.5px] border-emerald-500/10',
    text: 'text-emerald-650 dark:text-emerald-400',
  },
  amber: {
    full: 'bg-amber-500 dark:bg-amber-450 shadow-[0_0_4px_rgba(245,158,11,0.4)]',
    high: 'bg-amber-450/75 dark:bg-amber-450/80',
    med: 'bg-amber-500/45 dark:bg-amber-500/50',
    low: 'bg-amber-500/20 dark:bg-amber-200/20',
    activeBorder: 'border-[0.5px] border-amber-500/10',
    text: 'text-amber-600 dark:text-amber-400',
  },
  rose: {
    full: 'bg-rose-600 dark:bg-rose-500 shadow-[0_0_4px_rgba(244,63,94,0.4)]',
    high: 'bg-rose-500/75 dark:bg-rose-500/80',
    med: 'bg-rose-500/45 dark:bg-rose-500/50',
    low: 'bg-rose-500/20 dark:bg-rose-200/20',
    activeBorder: 'border-[0.5px] border-rose-500/10',
    text: 'text-rose-600 dark:text-rose-400',
  },
  purple: {
    full: 'bg-purple-600 dark:bg-purple-500 shadow-[0_0_4px_rgba(168,85,247,0.4)]',
    high: 'bg-purple-500/75 dark:bg-purple-500/80',
    med: 'bg-purple-500/45 dark:bg-purple-500/50',
    low: 'bg-purple-500/20 dark:bg-purple-200/20',
    activeBorder: 'border-[0.5px] border-purple-500/10',
    text: 'text-purple-600 dark:text-purple-400',
  },
  blue: {
    full: 'bg-blue-600 dark:bg-blue-500 shadow-[0_0_4px_rgba(59,130,246,0.4)]',
    high: 'bg-blue-500/75 dark:bg-blue-500/80',
    med: 'bg-blue-500/45 dark:bg-blue-500/50',
    low: 'bg-blue-500/20 dark:bg-blue-200/20',
    activeBorder: 'border-[0.5px] border-blue-500/10',
    text: 'text-blue-600 dark:text-blue-400',
  },
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HeatMap: React.FC<HeatMapProps> = ({
  year,
  entries = [],
  goals = [],
  customData,
  onDayClick,
  themeColor = 'indigo',
  maxMonth,
  isScrollable = false,
}) => {
  const selectedYear = year || new Date().getFullYear();
  const colors = themeColors[themeColor] || themeColors.indigo;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const todayCellRef = useRef<HTMLDivElement>(null);
  const hasScrolledYearRef = useRef<number | null>(null);

  const [hoveredTip, setHoveredTip] = useState<{
    x: number;
    y: number;
    day: HeatMapDay;
    label: string;
  } | null>(null);

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  // Compile yearGrid dynamically (always returns full 53 weeks)
  const yearGrid = useMemo(() => {
    const contributionsMap: Record<
      string,
      {
        count: number;
        points: number;
        debit: number;
        credit: number;
        dayEntries: ActivityEntry[];
        hasGoal: boolean;
        goalCount: number;
        goalNames: string[];
        goalDetails: { name: string; points: number }[];
      }
    > = {};

    const ensure = (dateKey: string) => {
      if (!contributionsMap[dateKey]) {
        contributionsMap[dateKey] = {
          count: 0,
          points: 0,
          debit: 0,
          credit: 0,
          dayEntries: [],
          hasGoal: false,
          goalCount: 0,
          goalNames: [],
          goalDetails: [],
        };
      }
      return contributionsMap[dateKey];
    };

    if (customData) {
      customData.forEach(item => {
        if (item && item.date) {
          const slot = ensure(item.date);
          slot.count = item.count !== undefined ? item.count : 1;
          slot.points = item.points || 0;
        }
      });
    } else {
      entries.forEach(e => {
        const eDate = e.fromDate || e.toDate;
        if (e && eDate && typeof eDate === 'string') {
          const parts = eDate.split('-');
          if (parts.length === 3 && Number(parts[0]) === selectedYear) {
            const slot = ensure(eDate);
            slot.count += 1;
            slot.points += e.points || 0;
            slot.debit += e.debit || 0;
            slot.credit += e.credit || 0;
            slot.dayEntries.push(e);
          }
        }
      });
    }

    if (goals) {
      goals.forEach(g => {
        if (g && g.achievedAt && typeof g.achievedAt === 'string') {
          const parts = g.achievedAt.split('-');
          if (parts.length === 3 && Number(parts[0]) === selectedYear) {
            const slot = ensure(g.achievedAt);
            slot.hasGoal = true;
            slot.goalCount += 1;
            slot.goalNames.push(g.name || 'Goal Achieved');
            slot.goalDetails.push({ name: g.name || 'Goal Achieved', points: g.points || 0 });
          }
        }
      });
    }

    const grid: HeatMapDay[][] = [];
    const firstJan = new Date(selectedYear, 0, 1);
    const dayOfWeek = firstJan.getDay();
    const startOfGrid = new Date(firstJan);
    startOfGrid.setDate(firstJan.getDate() - dayOfWeek);
    const runner = new Date(startOfGrid);

    for (let w = 0; w < 53; w++) {
      const weekDays: HeatMapDay[] = [];
      for (let d = 0; d < 7; d++) {
        const yStr = runner.getFullYear();
        const mStr = String(runner.getMonth() + 1).padStart(2, '0');
        const dStr = String(runner.getDate()).padStart(2, '0');
        const dateStr = `${yStr}-${mStr}-${dStr}`;

        const isCurrentYear = runner.getFullYear() === selectedYear;
        const dayInfo = contributionsMap[dateStr];
        const currency =
          dayInfo && dayInfo.dayEntries.length > 0
            ? getCurrencySymbol(getAggregateCurrencyDisplay(dayInfo.dayEntries))
            : '';

        weekDays.push({
          dateStr,
          isCurrentYear,
          count: dayInfo ? dayInfo.count : 0,
          points: dayInfo ? dayInfo.points : 0,
          debit: dayInfo ? dayInfo.debit : 0,
          credit: dayInfo ? dayInfo.credit : 0,
          currency,
          hasGoal: dayInfo ? !!dayInfo.hasGoal : false,
          goalCount: dayInfo ? dayInfo.goalCount : 0,
          goalNames: dayInfo ? dayInfo.goalNames : [],
          goalDetails: dayInfo ? dayInfo.goalDetails : [],
          dayOfWeek: d,
          dayOfMonth: runner.getDate(),
          month: runner.getMonth(),
        });
        runner.setDate(runner.getDate() + 1);
      }
      grid.push(weekDays);
    }
    return grid;
  }, [entries, customData, goals, selectedYear]);

  // Immediately bring current date cell into view (no animation) when scrollable
  useLayoutEffect(() => {
    if (!isScrollable) return;
    if (selectedYear !== new Date().getFullYear()) {
      hasScrolledYearRef.current = null;
      return;
    }
    if (hasScrolledYearRef.current === selectedYear) return;

    const scrollToTodayInstant = () => {
      const container = scrollContainerRef.current;
      const cell = todayCellRef.current;
      if (!container || !cell || container.clientWidth === 0) return false;

      const containerRect = container.getBoundingClientRect();
      const cellRect = cell.getBoundingClientRect();
      const cellOffsetLeft = cellRect.left - containerRect.left + container.scrollLeft;
      const targetScrollLeft = cellOffsetLeft - container.clientWidth / 2 + cellRect.width / 2;

      container.scrollLeft = Math.max(0, targetScrollLeft);
      hasScrolledYearRef.current = selectedYear;
      return true;
    };

    if (!scrollToTodayInstant()) {
      const rafId = window.requestAnimationFrame(() => {
        scrollToTodayInstant();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [isScrollable, selectedYear, yearGrid]);

  const formatDayLabel = (day: HeatMapDay) => {
    const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day.dayOfWeek] || '';
    return `${String(day.dayOfMonth).padStart(2, '0')} ${MONTH_NAMES[day.month]} ${selectedYear} (${weekday})`;
  };

  const renderFloatingTooltip = () => {
    if (!hoveredTip) return null;
    const { x, y, day, label } = hoveredTip;
    const hasGoals = !!day.hasGoal && (day.goalDetails?.length || 0) > 0;
    return (
      <div
        className={`fixed z-[99999] pointer-events-none bg-slate-950/95 text-white border rounded-xl shadow-2xl px-3 py-2 min-w-[195px] max-w-[270px] backdrop-blur-md no-print ${
          hasGoals ? 'border-emerald-500/50' : 'border-slate-700/80'
        }`}
        style={{
          left: Math.min(x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 280),
          top: Math.max(Math.min(y - 14, (typeof window !== 'undefined' ? window.innerHeight : 800) - 160), 12),
        }}
      >
        <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-800">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              hasGoals ? 'text-emerald-400' : 'text-sky-400'
            }`}
          >
            {label}
          </span>
          <span
            className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
              day.points > 0 ? 'text-emerald-400' : day.points < 0 ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {day.points > 0 ? `+${day.points}` : day.points} pts
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[9px] font-semibold text-slate-300">
          <span>
            {day.count > 0 ? `${day.count} Log${day.count !== 1 ? 's' : ''}` : 'No logs recorded'}
          </span>
          {(day.credit > 0 || day.debit > 0) && (
            <span className="flex items-center gap-1.5 font-mono tabular-nums">
              {day.credit > 0 && (
                <span className="text-emerald-400">
                  +{day.credit}
                  {day.currency}
                </span>
              )}
              {day.debit > 0 && (
                <span className="text-rose-400">
                  -{day.debit}
                  {day.currency}
                </span>
              )}
            </span>
          )}
        </div>

        {hasGoals && day.goalDetails && (
          <div className="space-y-0.5 mt-1.5 pt-1 border-t border-slate-800/80">
            {day.goalDetails.map((g, idx) => (
              <div key={idx} className="flex items-start justify-between gap-2 text-[10px] leading-snug">
                <span className="text-slate-100 font-semibold">
                  <span className="text-emerald-400 mr-1">★</span>
                  {g.name}
                </span>
                <span className="text-emerald-400 font-mono font-bold shrink-0">+{g.points}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderCell = (day: HeatMapDay, dIdx: number, fixedSize: boolean) => {
    const isFutureMonth = maxMonth !== undefined && day.month > maxMonth;
    const isClickable = day.isCurrentYear && !isFutureMonth;

    let shadeClass = fixedSize ? 'bg-gray-200/60 dark:bg-slate-800/80' : 'bg-gray-200/60';
    let activeBorder = fixedSize
      ? 'border-[0.5px] border-gray-150/40 dark:border-slate-800/40'
      : 'border-[0.5px] border-gray-150/40';

    if (day.isCurrentYear && !isFutureMonth && (day.count > 0 || day.hasGoal)) {
      const activeTheme = day.hasGoal ? themeColors.emerald : colors;
      if (day.points >= 100) {
        shadeClass = activeTheme.full;
      } else if (day.points >= 60) {
        shadeClass = activeTheme.high;
      } else if (day.points >= 30) {
        shadeClass = activeTheme.med;
      } else {
        shadeClass = activeTheme.low;
      }
      activeBorder = activeTheme.activeBorder;
    } else if (!day.isCurrentYear) {
      shadeClass = 'bg-transparent opacity-0 pointer-events-none';
      activeBorder = 'border-transparent';
    }

    const label = formatDayLabel(day);
    const goalsTooltipStr =
      day.goalDetails && day.goalDetails.length > 0
        ? day.goalDetails.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
        : '';

    const isTodayCell = day.dateStr === todayStr && day.isCurrentYear;

    return (
      <div
        key={dIdx}
        ref={fixedSize && isTodayCell ? todayCellRef : undefined}
        data-heatmap-tooltip={isClickable ? 'true' : undefined}
        data-date={isClickable ? day.dateStr : undefined}
        data-day-label={isClickable ? label : undefined}
        data-points={isClickable ? day.points : undefined}
        data-logs-count={isClickable ? day.count : undefined}
        data-debit={isClickable ? day.debit : undefined}
        data-credit={isClickable ? day.credit : undefined}
        data-currency={isClickable ? day.currency : undefined}
        data-goals-tooltip={isClickable ? goalsTooltipStr : undefined}
        onClick={() => {
          if (isClickable && onDayClick) {
            onDayClick(day.dateStr, day.points, day.count);
          }
        }}
        onMouseEnter={
          isClickable ? e => setHoveredTip({ x: e.clientX, y: e.clientY, day, label }) : undefined
        }
        onMouseMove={
          isClickable ? e => setHoveredTip({ x: e.clientX, y: e.clientY, day, label }) : undefined
        }
        onMouseLeave={isClickable ? () => setHoveredTip(null) : undefined}
        className={`${
          fixedSize ? 'w-[12px] h-[12px]' : 'w-full aspect-square'
        } shrink-0 rounded-[2px] transition-all duration-150 relative ${shadeClass} ${activeBorder} ${
          isClickable ? 'cursor-pointer hover:scale-125 hover:z-20 hover:ring-1 hover:ring-slate-900/40 shadow-sm' : ''
        }`}
      />
    );
  };

  if (!isScrollable) {
    return (
      <div
        onTouchStartCapture={e => e.stopPropagation()}
        onTouchEndCapture={e => e.stopPropagation()}
        onMouseLeave={() => setHoveredTip(null)}
        className="relative pt-1 w-full"
      >
        <div className="w-full select-none space-y-1">
          {/* Month Labels row */}
          <div className="flex gap-[2px] h-4 w-full pl-8">
            {yearGrid.map((week, wIdx) => {
              const firstDayInYear = week.find(d => d.isCurrentYear) || week[0];
              const m = firstDayInYear.month;
              const prevWeek = yearGrid[wIdx - 1];
              const prevMonth = prevWeek ? (prevWeek.find(d => d.isCurrentYear)?.month ?? -1) : -1;
              const isFirstWeekOfThisMonth = wIdx === 0 || prevMonth !== m;

              return (
                <div key={wIdx} className="flex-1 min-w-0 relative">
                  {isFirstWeekOfThisMonth && (
                    <span
                      className={`absolute left-0 text-[8px] font-black ${colors.text} uppercase tracking-wider whitespace-nowrap`}
                    >
                      {MONTH_NAMES[m]}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Matrix Row with integrated weekday labels for perfect align-stretch */}
          <div className="flex items-stretch gap-1 w-full">
            <div className="w-7 pr-1 flex flex-col justify-between text-[8px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none shrink-0 select-none py-[2px]">
              <span className="flex items-center justify-end">Sun</span>
              <span className="flex items-center justify-end">Mon</span>
              <span className="flex items-center justify-end">Tue</span>
              <span className="flex items-center justify-end">Wed</span>
              <span className="flex items-center justify-end">Thu</span>
              <span className="flex items-center justify-end">Fri</span>
              <span className="flex items-center justify-end">Sat</span>
            </div>

            <div className="flex gap-[2px] flex-1">
              {yearGrid.map((week, wIdx) => (
                <div key={wIdx} className="flex-1 min-w-0 flex flex-col gap-[2px]">
                  {week.map((day, dIdx) => renderCell(day, dIdx, false))}
                </div>
              ))}
            </div>
          </div>
        </div>
        {renderFloatingTooltip()}
      </div>
    );
  }

  return (
    <div
      onTouchStartCapture={e => e.stopPropagation()}
      onTouchEndCapture={e => e.stopPropagation()}
      onMouseLeave={() => setHoveredTip(null)}
      className="relative pt-1 w-full"
    >
      <div className="flex items-start gap-1 w-full">
        <div className="flex flex-col gap-[2px] pr-2 text-[8px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none shrink-0 select-none pt-4">
          <span className="h-[12px] flex items-center justify-end">Sun</span>
          <span className="h-[12px] flex items-center justify-end">Mon</span>
          <span className="h-[12px] flex items-center justify-end">Tue</span>
          <span className="h-[12px] flex items-center justify-end">Wed</span>
          <span className="h-[12px] flex items-center justify-end">Thu</span>
          <span className="h-[12px] flex items-center justify-end">Fri</span>
          <span className="h-[12px] flex items-center justify-end">Sat</span>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-x-auto pb-1.5 [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:bg-gray-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-track]:bg-transparent no-scrollbar"
        >
          <div className="w-max min-w-max space-y-1 select-none">
            <div className="flex gap-[2px] h-4">
              {yearGrid.map((week, wIdx) => {
                const firstDayInYear = week.find(d => d.isCurrentYear) || week[0];
                const m = firstDayInYear.month;
                const prevWeek = yearGrid[wIdx - 1];
                const prevMonth = prevWeek ? (prevWeek.find(d => d.isCurrentYear)?.month ?? -1) : -1;
                const isFirstWeekOfThisMonth = wIdx === 0 || prevMonth !== m;

                return (
                  <div key={wIdx} className="w-[12px] relative shrink-0">
                    {isFirstWeekOfThisMonth && (
                      <span
                        className={`absolute left-0 text-[8px] font-black ${colors.text} uppercase tracking-wider whitespace-nowrap`}
                      >
                        {MONTH_NAMES[m]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-[2px]">
              {yearGrid.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[2px] w-[12px] shrink-0">
                  {week.map((day, dIdx) => renderCell(day, dIdx, true))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {renderFloatingTooltip()}
    </div>
  );
};

export default HeatMap;