import React, { useMemo, useState } from 'react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

interface CalendarViewProps {
  entries: ActivityEntry[];
  goals: Goal[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onMonthChange?: (month: string, year: string) => void;
  disableActiveHighlight?: boolean;
  theme?: 'auto' | 'dark' | 'light';
}

interface DaySummary {
  points: number;
  count: number;
  debit: number;
  credit: number;
  currency: string;
  entries: ActivityEntry[];
  achievedGoals: Goal[];
}

const CalendarView: React.FC<CalendarViewProps> = ({
  entries,
  goals,
  selectedDate,
  onSelectDate,
  onMonthChange,
  disableActiveHighlight = false,
  theme = 'auto',
}) => {
  const isDarkTheme = theme === 'dark';
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (selectedDate) return new Date(selectedDate);
    return new Date();
  });
  const [hoveredDay, setHoveredDay] = useState<{
    x: number;
    y: number;
    dateStr: string;
    label: string;
    summary: DaySummary;
  } | null>(null);

  // Sync internal month when selectedDate prop changes from outside (e.g. from StatsView selectors)
  React.useEffect(() => {
    if (selectedDate) {
      const d = new Date(selectedDate);
      if (d.getMonth() !== currentMonth.getMonth() || d.getFullYear() !== currentMonth.getFullYear()) {
        setCurrentMonth(d);
      }
    }
  }, [selectedDate]);

  const month = currentMonth.getMonth();
  const year = currentMonth.getFullYear();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();

  const summaryByDate = useMemo(() => {
    const map: Record<string, DaySummary> = {};
    entries.forEach(entry => {
      const entryDate = entry.fromDate || entry.toDate;
      if (!entryDate) return;
      if (!map[entryDate]) {
        map[entryDate] = { points: 0, count: 0, debit: 0, credit: 0, currency: '', entries: [], achievedGoals: [] };
      }
      map[entryDate].points += entry.points || 0;
      map[entryDate].count += 1;
      map[entryDate].debit += entry.debit || 0;
      map[entryDate].credit += entry.credit || 0;
      map[entryDate].entries.push(entry);
    });
    goals.forEach(g => {
      if (!g.achievedAt) return;
      if (!map[g.achievedAt]) {
        map[g.achievedAt] = { points: 0, count: 0, debit: 0, credit: 0, currency: '', entries: [], achievedGoals: [] };
      }
      map[g.achievedAt].achievedGoals.push(g);
    });
    Object.values(map).forEach(s => {
      if (s.entries.length > 0) {
        s.currency = getCurrencySymbol(getAggregateCurrencyDisplay(s.entries));
      }
    });
    return map;
  }, [entries, goals]);

  const handlePrev = () => {
    const newDate = new Date(year, month - 1, 1);
    setCurrentMonth(newDate);
    onMonthChange?.(String(newDate.getMonth() + 1).padStart(2, '0'), newDate.getFullYear().toString());
  };

  const handleNext = () => {
    const newDate = new Date(year, month + 1, 1);
    setCurrentMonth(newDate);
    onMonthChange?.(String(newDate.getMonth() + 1).padStart(2, '0'), newDate.getFullYear().toString());
  };

  return (
    <div
      className={`rounded-2xl shadow-sm p-6 ${
        isDarkTheme
          ? 'bg-slate-800/80 border border-slate-700/80 text-white'
          : 'bg-white dark:bg-slate-800/80 border border-gray-100 dark:border-slate-700'
      }`}
    >
      <div className="flex items-center justify-between mb-6">
        <Calendar className="text-blue-500" size={30} />
        <h3 className={`text-lg font-bold ${isDarkTheme ? 'text-white' : 'text-gray-800 dark:text-white'}`}>
          {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </h3>
        <div className={`flex gap-2 ${isDarkTheme ? 'text-white' : 'dark:text-white text-black'}`}>
          <button
            onClick={handlePrev}
            className={`p-2 rounded-lg ${isDarkTheme ? 'hover:bg-slate-700' : 'hover:bg-gray-100 dark:hover:bg-slate-700'}`}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={handleNext}
            className={`p-2 rounded-lg ${isDarkTheme ? 'hover:bg-slate-700' : 'hover:bg-gray-100 dark:hover:bg-slate-700'}`}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
          <div
            key={d}
            className={`text-center text-[10px] font-bold uppercase py-2 ${
              isDarkTheme ? 'text-slate-400' : 'text-gray-400'
            }`}
          >
            {d}
          </div>
        ))}
        {Array.from({ length: firstDayOfMonth }).map((_, i) => (
          <div key={`e-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const summary: DaySummary = summaryByDate[dateStr] || {
            points: 0,
            count: 0,
            debit: 0,
            credit: 0,
            currency: '',
            entries: [],
            achievedGoals: [],
          };
          const points = summary.points;
          const isActive = !disableActiveHighlight && selectedDate === dateStr;
          const hasAchievedGoal = summary.achievedGoals.length > 0;
          const monthShort = currentMonth.toLocaleString('en-GB', { month: 'short' });
          const weekdayShort = new Date(year, month, day).toLocaleString('en-GB', { weekday: 'short' });
          const label = `${String(day).padStart(2, '0')} ${monthShort} ${year} (${weekdayShort})`;

          const goalsTooltipStr = summary.achievedGoals
            .map(g => `${g.name} (+${g.points} pts)`)
            .join(' || ');
          const entriesTooltipStr = summary.entries
            .slice(0, 4)
            .map(e => `${e.code}: ${e.name} (${(e.points || 0) >= 0 ? `+${e.points || 0}` : e.points})`)
            .join(' || ');

          // Determine badge color for the point values
          let badgeClass = '';
          if (isActive || hasAchievedGoal) {
            badgeClass = 'bg-white/20 text-white';
          } else if (points < 0) {
            badgeClass = isDarkTheme
              ? 'bg-red-900/50 text-red-300'
              : 'bg-red-100 text-red-600 dark:bg-red-900/40 dark:text-red-300';
          } else {
            badgeClass = isDarkTheme
              ? 'bg-blue-900/50 text-blue-300'
              : 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300';
          }

          return (
            <button
              key={day}
              data-date={dateStr}
              data-cal-tooltip="true"
              data-day-label={label}
              data-points={points}
              data-logs-count={summary.count}
              data-debit={summary.debit}
              data-credit={summary.credit}
              data-currency={summary.currency}
              data-goals-tooltip={goalsTooltipStr}
              data-entries-tooltip={entriesTooltipStr}
              data-more-entries={summary.entries.length > 4 ? summary.entries.length - 4 : 0}
              onClick={() => onSelectDate(dateStr)}
              onMouseEnter={e => setHoveredDay({ x: e.clientX, y: e.clientY, dateStr, label, summary })}
              onMouseMove={e => setHoveredDay({ x: e.clientX, y: e.clientY, dateStr, label, summary })}
              onMouseLeave={() => setHoveredDay(null)}
              className={`relative min-h-[50px] rounded-xl flex flex-col items-center justify-center transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg'
                  : hasAchievedGoal
                    ? 'bg-emerald-500/50 text-white hover:bg-emerald-500/70'
                    : isDarkTheme
                      ? 'hover:bg-slate-700/60 text-slate-200'
                      : 'hover:bg-gray-50 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              <span className="text-sm font-bold">{day}</span>
              {points !== 0 && (
                <span className={`text-[9px] font-black mt-1 px-1 rounded ${badgeClass}`}>
                  {points > 0 ? `+${points}` : points}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {hoveredDay && (
        <div
          className={`fixed z-[99999] pointer-events-none bg-slate-950/95 text-white border rounded-xl shadow-2xl px-3 py-2 min-w-[200px] max-w-[275px] backdrop-blur-md no-print ${
            hoveredDay.summary.achievedGoals.length > 0 ? 'border-emerald-500/50' : 'border-slate-700/80'
          }`}
          style={{
            left: Math.min(
              hoveredDay.x + 14,
              (typeof window !== 'undefined' ? window.innerWidth : 1000) - 285
            ),
            top: Math.max(
              Math.min(hoveredDay.y - 14, (typeof window !== 'undefined' ? window.innerHeight : 800) - 180),
              12
            ),
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-800">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider ${
                hoveredDay.summary.achievedGoals.length > 0 ? 'text-emerald-400' : 'text-sky-400'
              }`}
            >
              {hoveredDay.label}
            </span>
            <span
              className={`text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                hoveredDay.summary.points > 0
                  ? 'text-emerald-400'
                  : hoveredDay.summary.points < 0
                    ? 'text-rose-400'
                    : 'text-slate-400'
              }`}
            >
              {hoveredDay.summary.points > 0 ? `+${hoveredDay.summary.points}` : hoveredDay.summary.points} pts
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-[9px] text-slate-300 font-semibold mb-1">
            <span>
              {hoveredDay.summary.count} Log{hoveredDay.summary.count !== 1 ? 's' : ''}
            </span>
            {(hoveredDay.summary.credit > 0 || hoveredDay.summary.debit > 0) && (
              <span className="flex items-center gap-1.5 font-mono tabular-nums">
                {hoveredDay.summary.credit > 0 && (
                  <span className="text-emerald-400">
                    +{hoveredDay.summary.credit}
                    {hoveredDay.summary.currency}
                  </span>
                )}
                {hoveredDay.summary.debit > 0 && (
                  <span className="text-rose-400">
                    -{hoveredDay.summary.debit}
                    {hoveredDay.summary.currency}
                  </span>
                )}
              </span>
            )}
          </div>

          {hoveredDay.summary.achievedGoals.length > 0 && (
            <div className="space-y-0.5 mb-1 pt-1 border-t border-slate-800/80">
              {hoveredDay.summary.achievedGoals.map((g, idx) => (
                <div key={g.id || idx} className="flex items-start justify-between gap-2 text-[10px] leading-snug">
                  <span className="text-slate-100 font-semibold">
                    <span className="text-emerald-400 mr-1">★</span>
                    {g.name}
                  </span>
                  <span className="text-emerald-400 font-mono font-bold shrink-0">+{g.points}</span>
                </div>
              ))}
            </div>
          )}

          {hoveredDay.summary.entries.length > 0 ? (
            <div className="space-y-0.5 pt-1 border-t border-slate-800/80">
              {hoveredDay.summary.entries.slice(0, 4).map((entry, idx) => (
                <div key={entry.id || idx} className="flex items-center justify-between gap-2 text-[9px]">
                  <span className="truncate text-slate-200">
                    <span className="text-sky-400 font-mono font-bold mr-1">{entry.code}</span>
                    {entry.name}
                  </span>
                  <span
                    className={`font-mono font-bold shrink-0 ${
                      (entry.points || 0) < 0 ? 'text-rose-400' : 'text-slate-300'
                    }`}
                  >
                    {(entry.points || 0) >= 0 ? `+${entry.points || 0}` : entry.points}
                  </span>
                </div>
              ))}
              {hoveredDay.summary.entries.length > 4 && (
                <div className="text-[8px] text-slate-400 font-semibold pt-0.5">
                  +{hoveredDay.summary.entries.length - 4} more activit
                  {hoveredDay.summary.entries.length - 4 === 1 ? 'y' : 'ies'}
                </div>
              )}
            </div>
          ) : hoveredDay.summary.achievedGoals.length === 0 ? (
            <div className="text-[9px] text-slate-400 italic">No activities logged</div>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default CalendarView;