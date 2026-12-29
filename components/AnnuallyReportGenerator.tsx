import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';
import {
  Printer,
  FileChartColumn,
  TrendingUp,
  Award,
  ImageDown,
  Banknote,
  FileCode2,
  BadgeCheck,
  EyeOff,
  NotebookText,
  ChartLine,
  Landmark,
  CheckCircle2,
  Zap,
  Target,
  ClipboardList,
  Star,
  Clock,
  X,
  Eye,
  Grid3x3,
  Search,
  ChartNetwork,
  ArrowUpDown,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  FileX,
  Globe,
  CalendarRange,
  Flame,
  Trophy,
  BarChart3,
  Loader2,
  FileJson as FileBraces,
  CalendarCheck,
  CalendarDays,
  Activity,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import HeatMap from './HeatMap';
import BGSDReport from '../assets/SoloDiaryReport-25kb.jpg';
import solodiarySvgRaw from '../assets/solodiary_icon_256x256.svg?raw';
// html2canvas and jsPDF are loaded dynamically when needed
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';
import { TodayProgressBar } from './TodayProgressBar';

const cleanSolodiarySvg = solodiarySvgRaw
  .replace(/<\?xml.*?\?>\s*/i, '')
  .replace(/width="256"\s+height="256"/, 'width="100%" height="100%"')
  .trim();
const solodiarySvgDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(cleanSolodiarySvg)}`;

const MONTHS = [
  { v: '01', l: 'January', s: 'JAN' },
  { v: '02', l: 'February', s: 'FEB' },
  { v: '03', l: 'March', s: 'MAR' },
  { v: '04', l: 'April', s: 'APR' },
  { v: '05', l: 'May', s: 'MAY' },
  { v: '06', l: 'June', s: 'JUN' },
  { v: '07', l: 'July', s: 'JUL' },
  { v: '08', l: 'August', s: 'AUG' },
  { v: '09', l: 'September', s: 'SEP' },
  { v: '10', l: 'October', s: 'OCT' },
  { v: '11', l: 'November', s: 'NOV' },
  { v: '12', l: 'December', s: 'DEC' },
];

const getUserInitials = (name: string): string => {
  if (!name || !name.trim()) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const getAvatarColor = (name: string): string => {
  const colors = [
    '#2563eb',
    '#7c3aed',
    '#059669',
    '#d97706',
    '#dc2626',
    '#4f46e5',
    '#0284c7',
    '#db2777',
    '#0d9488',
    '#475569',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  return colors[Math.abs(hash) % colors.length];
};

const getSortableTime = (entry: ActivityEntry): string => {
  const raw = (entry.fromTime || entry.toTime || '').trim();
  if (!raw) return '00:00:00';
  const match24 = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (match24) {
    const h = match24[1].padStart(2, '0');
    const m = match24[2].padStart(2, '0');
    const s = (match24[3] || '00').padStart(2, '0');
    return `${h}:${m}:${s}`;
  }
  return raw;
};

const computeSpaceRank = (points: number, totalYearDays: number): string => {
  const totalYearPointsMax = totalYearDays * 100;
  const pct = totalYearPointsMax > 0 ? (points / totalYearPointsMax) * 100 : 0;

  if (pct >= 0.0 && pct < 0.5) return 'Zero-G Cadence';
  if (pct >= 0.5 && pct < 1.0) return 'Terrestrial Tether';
  if (pct >= 1.0 && pct < 1.5) return 'Grounded Observer';
  if (pct >= 1.5 && pct < 2.0) return 'Gravity Bound';
  if (pct >= 2.0 && pct < 2.5) return 'Atmos Apprentice';
  if (pct >= 2.5 && pct < 3.0) return 'Launchpad Larva';
  if (pct >= 3.0 && pct < 3.5) return 'Stratosphere Scanner';
  if (pct >= 3.5 && pct < 4.0) return 'Sub-Orbital Spotter';
  if (pct >= 4.0 && pct < 4.5) return 'Orbit Initiate';
  if (pct >= 4.5 && pct < 5.0) return 'Perigee Plebeian';
  if (pct >= 5.0 && pct < 5.5) return 'Horizon Chaser';
  if (pct >= 5.5 && pct < 6.0) return 'Velocity Vestige';

  const spaceRanks = [
    'Zero-G Cadence', 'Terrestrial Tether', 'Grounded Observer', 'Gravity Bound', 'Atmos Apprentice',
    'Launchpad Larva', 'Stratosphere Scanner', 'Sub-Orbital Spotter', 'Orbit Initiate', 'Perigee Plebeian',
    'Horizon Chaser', 'Velocity Vestige', 'Vacuum Venture', 'Cosmic Cadet', 'Nebula Neophyte',
    'Apogee Aspirant', 'Solar Scouter', 'Flare Finder', 'Zenith Zealot', 'Eclipse Escort',
    'Orbit Operator', 'Interstellar Intern', 'Meteor Midshipman', 'Comet Courier', 'Nova Novice',
    'Pulsar Pacer', 'Astral Apprentice', 'Asteroid Auditor', 'Rocket Rigging', 'Void Venture',
    'Cluster Curator', 'Elite Chronicler', 'Cosmos Cataloger', 'Nebula Notary', 'Stellar Scribe',
    'Orbit Overseer', 'Galaxy Archivist', 'System Surveyor', 'Vector Validator', 'Sector Supervisor',
    'Eclipse Evaluator', 'Celestial Curator', 'Flare Forecaster', 'Constellation Registrar', 'Parallax Paladin',
    'Zenith Warden', 'Void Visualizer', 'Cosmos Cartographer', 'Nebula Navigator', 'Quasar Quorum',
    'Continuum Keeper', 'Astral Analyst', 'Gravity Governor', 'Solar Sentinel', 'Void Vignette',
    'Star System Sentry', 'Deep Space Dean', 'Meridian Marshal', 'Cluster Commander', 'Orbit Officer',
    'Horizon Herald', 'Eclipse Enforcer', 'Nova Superintendent', 'Vector Vanguard', 'Epoch Examiner',
    'Zenith Zenithith', 'Master Navigator', 'Celestial Helmsman', 'Starpath Skipper', 'Cosmic Commodore',
    'Void Voyager', 'Nebula Skipper', 'Solar Skipper', 'Continuum Pilot', 'Deep Space Director',
    'Stellar Steersman', 'Galaxy Guide', 'Vector Voyager', 'Orbit Orchestrator', 'Meridian Master',
    'Zenith Pathfinder', 'Eclipse Explorer', 'Cosmos Captain', 'Sector Skipper', 'Flare Fleetmaster',
    'Cluster Captain', 'Void Viceroy', 'Starpath Sovereign', 'Galaxy Governor', 'Celestial Commander',
    'Nebula Noble', 'Continuum Commander', 'Deep Space Dictator', 'Solar Sovereign', 'Cosmic Chancellor',
    'Horizon High-Admiral', 'Legendary Voyager', 'Void Visionary', 'Starpath Sage', 'Celestial Paragon',
    'Galaxy Guardian', 'Cosmos Champion', 'Nebula Nexus', 'Continuum Catalyst', 'Deep Space Deity',
    'Zenith Zeal',
  ];

  if (pct === 100.0) return 'Astral Vanguard';
  if (pct > 100.0) return 'Sovereign of Space-Time';

  const index = Math.floor(pct);
  return spaceRanks[index] || 'Zero-G Cadence';
};

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });
};

const downloadFallback = (canvas: HTMLCanvasElement, fileName: string) => {
  try {
    const image = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = image;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('Fallback download failed', error);
  }
};

const htmlDownloadFallback = (content: string, fileName: string) => {
  const blob = new Blob([content], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export interface AnnuallyReportGeneratorProps {
  userName: string;
  entries: ActivityEntry[];
  goals: Goal[];
  isDesktop: boolean;
  onDesktopChange: (isDesktop: boolean) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  isPreviewOpen?: boolean;
  onPreviewToggle?: () => void;
  isActiveReport?: boolean;
  onActivateReport?: () => void;
  hideControls?: boolean;
}

const AnnuallyReportGenerator: React.FC<AnnuallyReportGeneratorProps> = ({
  userName,
  entries,
  goals,
  isDesktop,
  onDesktopChange,
  onFullscreenChange,
  isPreviewOpen = false,
  onPreviewToggle,
  isActiveReport = true,
  onActivateReport,
  hideControls = false,
}) => {
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [projectionMonth, setProjectionMonth] = useState<string>('ALL');
  const [focusedMonth, setFocusedMonth] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cashFilter, setCashFilter] = useState<'all' | 'transactions' | 'debit' | 'credit'>('all');
  const [descFilter, setDescFilter] = useState<'all' | 'with-desc' | 'no-desc'>('all');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showTodayProgressBar, setShowTodayProgressBar] = useState<boolean>(true);
  const [highlightedCode, setHighlightedCode] = useState<string | null>(null);
  const [financeHighlight, setFinanceHighlight] = useState<'net' | 'debit' | 'credit' | 'goals' | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [isClosingDesktop, setIsClosingDesktop] = useState(false);
  const [tempExportMount, setTempExportMount] = useState(false);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'html' | 'png' | null>(null);
  const [isLitePreview, setIsLitePreview] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem('solodiary_annual_lite_preview') === 'true';
    } catch {
      return false;
    }
  });
  const [forceOriginalForExport, setForceOriginalForExport] = useState<boolean>(false);
  const [liteShowAllLogs, setLiteShowAllLogs] = useState<boolean>(false);
  const [hoverTooltip, setHoverTooltip] = useState<{
    x: number;
    y: number;
    title: string;
    points: number;
    goals: Goal[];
  } | null>(null);
  const [monthTileTooltip, setMonthTileTooltip] = useState<{
    x: number;
    y: number;
    title: string;
    points: number;
    activeDays: number;
    count: number;
    debit: number;
    credit: number;
    currency: string;
    goals: Goal[];
  } | null>(null);

  const reportWrapperRef = useRef<HTMLDivElement>(null);
  const printableReportRef = useRef<HTMLDivElement>(null);
  const isReportMounted = isDesktop || isPreviewOpen || tempExportMount;
  const renderOriginal = !isLitePreview || forceOriginalForExport;

  useEffect(() => {
    try {
      window.localStorage.setItem('solodiary_annual_lite_preview', isLitePreview ? 'true' : 'false');
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [isLitePreview]);

  useEffect(() => {
    setLiteShowAllLogs(false);
  }, [selectedYear, isLitePreview]);

  const currentYearNum = new Date().getFullYear();

  const yearsWithData = useMemo(() => {
    const set = new Set<number>();
    const addYear = (val?: string | number) => {
      if (val === undefined || val === null) return;
      const y = typeof val === 'number' ? val : parseInt(String(val).split('-')[0], 10);
      if (!Number.isNaN(y) && y >= 1970 && y <= 2999) {
        set.add(y);
      }
    };
    entries.forEach(e => {
      addYear(e.fromDate);
      addYear(e.toDate);
    });
    goals.forEach(g => {
      addYear(g.deadlineYear);
      addYear(g.achievedAt);
    });
    return set;
  }, [entries, goals]);

  const yearsList = useMemo(() => {
    const set = new Set<number>(yearsWithData);
    const startYear = 2025;
    const endYear = currentYearNum + 5;
    for (let y = startYear; y <= endYear; y++) {
      set.add(y);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [yearsWithData, currentYearNum]);

  const monthsWithDataInSelectedYear = useMemo(() => {
    const set = new Set<string>();
    entries.forEach(e => {
      const fParts = (e.fromDate || '').split('-');
      if (fParts[0] === selectedYear && fParts[1]) set.add(fParts[1].padStart(2, '0'));
      const tParts = (e.toDate || '').split('-');
      if (tParts[0] === selectedYear && tParts[1]) set.add(tParts[1].padStart(2, '0'));
    });
    goals.forEach(g => {
      if (String(g.deadlineYear) === selectedYear && g.deadlineMonth) {
        const mObj = MONTHS.find(m => m.l.toLowerCase() === g.deadlineMonth.toLowerCase());
        if (mObj) set.add(mObj.v);
      }
      if (g.achievedAt) {
        const aParts = g.achievedAt.split('-');
        if (aParts[0] === selectedYear && aParts[1]) set.add(aParts[1].padStart(2, '0'));
      }
    });
    return set;
  }, [entries, goals, selectedYear]);

  const yearNum = parseInt(selectedYear, 10) || currentYearNum;
  const isLeapYear = (yearNum % 4 === 0 && yearNum % 100 !== 0) || yearNum % 400 === 0;
  const totalYearDays = isLeapYear ? 366 : 365;
  const annualTargetBase = totalYearDays * 100;

  const formatDateDDMMYYYY = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('default', { month: 'short' }).toUpperCase();
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  };

  // All entries for the selected year sorted ascending chronologically
  const currentYearEntries = useMemo(() => {
    return entries
      .filter(e => {
        const parts = (e.fromDate || e.toDate || '').split('-');
        return parts[0] === selectedYear;
      })
      .sort(
        (a, b) =>
          (a.fromDate || a.toDate || '').localeCompare(b.fromDate || b.toDate || '') ||
          getSortableTime(a).localeCompare(getSortableTime(b))
      );
  }, [entries, selectedYear]);

  // Goals tied to the selected year (by deadlineYear or achievedAt year)
  const annualGoals = useMemo(() => {
    return goals.filter(g => {
      const matchesDeadline = g.deadlineYear?.toString() === selectedYear;
      const matchesAchieved = !!g.achievedAt && g.achievedAt.startsWith(`${selectedYear}-`);
      return matchesDeadline || matchesAchieved;
    });
  }, [goals, selectedYear]);

  const achievedAnnualGoals = useMemo(() => {
    return annualGoals.filter(g => !!g.achievedAt && g.achievedAt.startsWith(`${selectedYear}-`));
  }, [annualGoals, selectedYear]);

  // Daily aggregates for streaks & best day
  const { activeDaysCount, longestStreak, bestDay } = useMemo(() => {
    const dayMap: Record<string, { points: number; count: number }> = {};
    currentYearEntries.forEach(e => {
      const dStr = e.fromDate || e.toDate;
      if (!dStr) return;
      if (!dayMap[dStr]) dayMap[dStr] = { points: 0, count: 0 };
      dayMap[dStr].points += e.points || 0;
      dayMap[dStr].count += 1;
    });

    const activeKeys = Object.keys(dayMap);
    let maxStreak = 0;
    let runningStreak = 0;
    const runner = new Date(yearNum, 0, 1);
    const endOfYear = new Date(yearNum, 11, 31);

    while (runner <= endOfYear) {
      const y = runner.getFullYear();
      const m = String(runner.getMonth() + 1).padStart(2, '0');
      const d = String(runner.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      if (dayMap[key]) {
        runningStreak += 1;
        if (runningStreak > maxStreak) maxStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
      runner.setDate(runner.getDate() + 1);
    }

    let topDate = '';
    let topPts = -Infinity;
    activeKeys.forEach(k => {
      if (dayMap[k].points > topPts) {
        topPts = dayMap[k].points;
        topDate = k;
      }
    });

    return {
      activeDaysCount: activeKeys.length,
      longestStreak: maxStreak,
      bestDay: topDate
        ? {
            dateStr: topDate,
            formatted: formatDateDDMMYYYY(topDate),
            points: topPts,
            count: dayMap[topDate].count,
          }
        : null,
    };
  }, [currentYearEntries, yearNum]);

  // 12-Month Breakdown
  const monthlyBreakdown = useMemo(() => {
    const daysInMonths = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return MONTHS.map((m, idx) => {
      const daysCount = daysInMonths[idx];
      const targetPts = daysCount * 100;
      const monthEntries = currentYearEntries.filter(e => {
        const parts = (e.fromDate || e.toDate || '').split('-');
        return parts[1] === m.v;
      });
      const pts = monthEntries.reduce((s, e) => s + (e.points || 0), 0);
      const debit = monthEntries.reduce((s, e) => s + (e.debit || 0), 0);
      const credit = monthEntries.reduce((s, e) => s + (e.credit || 0), 0);
      const uniqueDates = new Set(monthEntries.map(e => e.fromDate || e.toDate).filter(Boolean));
      const monthGoalsAchieved = achievedAnnualGoals.filter(g => g.achievedAt?.startsWith(`${selectedYear}-${m.v}`));

      return {
        monthNum: m.v,
        fullName: m.l,
        shortName: m.s,
        fullMonthKey: `${selectedYear}-${m.v}`,
        daysCount,
        targetPts,
        entries: monthEntries,
        count: monthEntries.length,
        points: pts,
        debit,
        credit,
        net: credit - debit,
        activeDays: uniqueDates.size,
        pct: targetPts > 0 ? (pts / targetPts) * 100 : 0,
        achievedGoals: monthGoalsAchieved,
      };
    });
  }, [currentYearEntries, achievedAnnualGoals, selectedYear, isLeapYear]);

  // Daily breakdown map for each month (used when selecting a single month in Annual Variance Projection)
  const allMonthsDailyData = useMemo(() => {
    const weekdayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const map: Record<string, Array<{
      dayNum: number;
      fullDate: string;
      monthShort: string;
      weekdayShort: string;
      points: number;
      count: number;
      debit: number;
      credit: number;
      net: number;
      curr: string;
      achievedGoals: Array<{ id: string; name: string; points: number }>;
    }>> = {};

    monthlyBreakdown.forEach((m, monthIdx) => {
      const days: typeof map[string] = [];
      for (let d = 1; d <= m.daysCount; d++) {
        const dayStr = String(d).padStart(2, '0');
        const fullDate = `${selectedYear}-${m.monthNum}-${dayStr}`;
        const dateObj = new Date(yearNum, monthIdx, d);
        const dayEntries = m.entries.filter(e => (e.fromDate || e.toDate) === fullDate);
        const pts = dayEntries.reduce((s, e) => s + (e.points || 0), 0);
        const debit = dayEntries.reduce((s, e) => s + (e.debit || 0), 0);
        const credit = dayEntries.reduce((s, e) => s + (e.credit || 0), 0);
        const curr = getCurrencySymbol(getAggregateCurrencyDisplay(dayEntries));
        const dayGoals = achievedAnnualGoals
          .filter(g => g.achievedAt === fullDate)
          .map(g => ({ id: g.id, name: g.name, points: g.points || 0 }));

        days.push({
          dayNum: d,
          fullDate,
          monthShort: m.shortName,
          weekdayShort: weekdayNames[dateObj.getDay()],
          points: pts,
          count: dayEntries.length,
          debit,
          credit,
          net: credit - debit,
          curr,
          achievedGoals: dayGoals,
        });
      }
      map[m.monthNum] = days;
    });
    return map;
  }, [monthlyBreakdown, achievedAnnualGoals, selectedYear, yearNum]);

  const userYearPoints = useMemo(() => {
    return currentYearEntries.reduce((s, e) => s + (e.points || 0), 0);
  }, [currentYearEntries]);

  const yearProgressPct = useMemo(() => {
    if (annualTargetBase === 0) return 0;
    return (userYearPoints / annualTargetBase) * 100;
  }, [userYearPoints, annualTargetBase]);

  const consistencyPct = totalYearDays > 0 ? (activeDaysCount / totalYearDays) * 100 : 0;
  const activeMonthsCount = monthlyBreakdown.filter(m => m.count > 0).length;

  const peakMonth = useMemo(() => {
    return monthlyBreakdown.reduce((best, cur) => (cur.points > best.points ? cur : best), monthlyBreakdown[0]);
  }, [monthlyBreakdown]);

  const avgPointsPerActiveDay = activeDaysCount > 0 ? Math.round(userYearPoints / activeDaysCount) : 0;

  const rankSpaceName = useMemo(() => computeSpaceRank(userYearPoints, totalYearDays), [userYearPoints, totalYearDays]);

  const annualGrade = useMemo(() => {
    const pct = annualTargetBase > 0 ? (userYearPoints / annualTargetBase) * 100 : 0;
    if (pct >= 85) return 'S';
    if (pct >= 60) return 'A';
    if (pct >= 35) return 'B';
    if (pct >= 15) return 'C';
    return 'D';
  }, [userYearPoints, annualTargetBase]);

  const totalDebitAmt = useMemo(() => currentYearEntries.reduce((s, e) => s + (e.debit || 0), 0), [currentYearEntries]);
  const totalCreditAmt = useMemo(() => currentYearEntries.reduce((s, e) => s + (e.credit || 0), 0), [currentYearEntries]);
  const netAmount = totalCreditAmt - totalDebitAmt;
  const isNegative = netAmount < 0;

  const activitySummary = useMemo(() => {
    const summaryMap: Record<string, { name: string; count: number; totalPoints: number; days: Set<string> }> = {};
    currentYearEntries.forEach(e => {
      if (!summaryMap[e.code]) {
        summaryMap[e.code] = { name: e.name, count: 0, totalPoints: 0, days: new Set() };
      }
      summaryMap[e.code].count += 1;
      summaryMap[e.code].totalPoints += e.points || 0;
      const d = e.fromDate || e.toDate;
      if (d) summaryMap[e.code].days.add(d);
    });
    return Object.entries(summaryMap)
      .map(([code, data]) => ({
        code,
        name: data.name,
        count: data.count,
        totalPoints: data.totalPoints,
        activeDays: data.days.size,
        sharePct: userYearPoints > 0 ? (data.totalPoints / userYearPoints) * 100 : 0,
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [currentYearEntries, userYearPoints]);

  const groupedLogsByDate = useMemo(() => {
    const groups: Record<string, ActivityEntry[]> = {};
    currentYearEntries.forEach(e => {
      const eDate = e.fromDate || e.toDate;
      if (!groups[eDate]) groups[eDate] = [];
      groups[eDate].push(e);
    });
    return groups;
  }, [currentYearEntries]);

  const goalKeysSet = useMemo(() => {
    const set = new Set<string>();
    goals.forEach(g => {
      if (g.code && g.achievedAt) {
        set.add(`${g.code.toUpperCase()}_${g.achievedAt}`);
      }
    });
    return set;
  }, [goals]);

  const isGoalEntry = useCallback(
    (entry: ActivityEntry) => {
      const entryDate = entry.fromDate || entry.toDate;
      return !!entry.code && !!entryDate && goalKeysSet.has(`${entry.code.toUpperCase()}_${entryDate}`);
    },
    [goalKeysSet]
  );

  const handleCashFilterCycle = () => {
    setCashFilter(prev =>
      prev === 'all' ? 'transactions' : prev === 'transactions' ? 'debit' : prev === 'debit' ? 'credit' : 'all'
    );
  };

  const handleDescFilterCycle = () => {
    setDescFilter(prev => (prev === 'all' ? 'with-desc' : prev === 'with-desc' ? 'no-desc' : 'all'));
  };

  const filteredGroupedLogsByDate = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const result: Record<string, ActivityEntry[]> = {};

    Object.keys(groupedLogsByDate).forEach(dateStr => {
      if (monthFilter !== 'ALL') {
        const parts = dateStr.split('-');
        if (parts[1] !== monthFilter) return;
      }

      const dateObj = new Date(dateStr);
      const dateGB = dateObj
        .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        .toLowerCase();
      const dateWeekday = dateObj.toLocaleDateString('en-GB', { weekday: 'long' }).toLowerCase();
      const dateWeekdayShort = dateObj.toLocaleDateString('en-GB', { weekday: 'short' }).toLowerCase();
      const dateMonthLong = dateObj.toLocaleDateString('en-GB', { month: 'long' }).toLowerCase();
      const isDateMatch =
        !!q &&
        (dateStr.toLowerCase().includes(q) ||
          dateGB.includes(q) ||
          dateWeekday.includes(q) ||
          dateWeekdayShort.includes(q) ||
          dateMonthLong.includes(q));

      const matched = groupedLogsByDate[dateStr].filter(e => {
        const searchPass =
          !q ||
          isDateMatch ||
          e.description?.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.code?.toLowerCase().includes(q) ||
          (e.fromTime && e.fromTime.toLowerCase().includes(q)) ||
          (e.toTime && e.toTime.toLowerCase().includes(q));
        if (!searchPass) return false;

        const debitVal = e.debit || 0;
        const creditVal = e.credit || 0;
        if (cashFilter === 'transactions' && debitVal <= 0 && creditVal <= 0) return false;
        if (cashFilter === 'debit' && debitVal <= 0) return false;
        if (cashFilter === 'credit' && creditVal <= 0) return false;

        const hasDescVal = !!(e.description && e.description.trim().length > 0);
        if (descFilter === 'with-desc' && !hasDescVal) return false;
        if (descFilter === 'no-desc' && hasDescVal) return false;

        return true;
      });
      if (matched.length > 0) result[dateStr] = matched;
    });
    return result;
  }, [groupedLogsByDate, searchQuery, monthFilter, cashFilter, descFilter]);

  const sortedDateKeys = useMemo(() => {
    return Object.keys(filteredGroupedLogsByDate).sort((a, b) =>
      sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );
  }, [filteredGroupedLogsByDate, sortOrder]);

  const visibleLogsCount = useMemo(() => {
    return sortedDateKeys.reduce((acc, k) => acc + (filteredGroupedLogsByDate[k]?.length || 0), 0);
  }, [sortedDateKeys, filteredGroupedLogsByDate]);

  const hasAttachmentsInReport = useMemo(() => currentYearEntries.some(e => !!e.attachment), [currentYearEntries]);
  const hasTransactionsInReport = useMemo(
    () => currentYearEntries.some(e => (e.debit || 0) > 0 || (e.credit || 0) > 0),
    [currentYearEntries]
  );

  const debitCodes = useMemo(() => {
    const codes = new Set<string>();
    currentYearEntries.forEach(e => {
      if ((e.debit || 0) > 0) codes.add(e.code);
    });
    return codes;
  }, [currentYearEntries]);

  const creditCodes = useMemo(() => {
    const codes = new Set<string>();
    currentYearEntries.forEach(e => {
      if ((e.credit || 0) > 0) codes.add(e.code);
    });
    return codes;
  }, [currentYearEntries]);

  const goalCodes = useMemo(() => new Set(annualGoals.map(g => g.code)), [annualGoals]);

  const isEntryFinanceHighlighted = (entry: ActivityEntry) => {
    if (!financeHighlight) return false;
    switch (financeHighlight) {
      case 'net':
        return (entry.debit || 0) > 0 || (entry.credit || 0) > 0;
      case 'debit':
        return (entry.debit || 0) > 0;
      case 'credit':
        return (entry.credit || 0) > 0;
      case 'goals':
        return goalCodes.has(entry.code);
      default:
        return false;
    }
  };

  const isCodeFinanceHighlighted = (code: string) => {
    if (!financeHighlight) return false;
    switch (financeHighlight) {
      case 'net':
        return debitCodes.has(code) || creditCodes.has(code);
      case 'debit':
        return debitCodes.has(code);
      case 'credit':
        return creditCodes.has(code);
      case 'goals':
        return goalCodes.has(code);
      default:
        return false;
    }
  };

  const isGoalFinanceHighlighted = (goal: Goal) => {
    if (!financeHighlight) return false;
    switch (financeHighlight) {
      case 'net':
        return debitCodes.has(goal.code) || creditCodes.has(goal.code);
      case 'debit':
        return debitCodes.has(goal.code);
      case 'credit':
        return creditCodes.has(goal.code);
      case 'goals':
        return true;
      default:
        return false;
    }
  };

  const handleFinanceToggle = (mode: 'net' | 'debit' | 'credit' | 'goals') => {
    const newMode = financeHighlight === mode ? null : mode;
    setFinanceHighlight(newMode);
    setHighlightedCode(null);
    if (newMode) {
      setTimeout(() => {
        const el = document.getElementById('annual-strategic-objectives');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const scrollToMonthInLedger = (monthNum: string) => {
    const isDeselecting = focusedMonth === monthNum;
    setFocusedMonth(isDeselecting ? null : monthNum);
    if (isDeselecting) return;
    if (monthFilter !== 'ALL' && monthFilter !== monthNum) {
      setMonthFilter('ALL');
    }
    setTimeout(() => {
      const target = document.querySelector(`tr[id^="annual-ledger-date-${selectedYear}-${monthNum}-"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        (target as HTMLElement).style.backgroundColor = '#eff6ff';
        setTimeout(() => {
          (target as HTMLElement).style.backgroundColor = '';
        }, 2000);
      }
    }, 60);
  };

  const scrollToDateInLedger = (dateStr: string) => {
    const monthPart = dateStr.split('-')[1];
    if (monthFilter !== 'ALL' && monthFilter !== monthPart) {
      setMonthFilter('ALL');
    }
    setTimeout(() => {
      const target = document.getElementById(`annual-ledger-date-${dateStr}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.style.backgroundColor = '#eff6ff';
        setTimeout(() => {
          target.style.backgroundColor = '';
        }, 2000);
      }
    }, 50);
  };

  const ensureAnnualReportVisible = async () => {
    const needsTempMount = !isDesktop && !isPreviewOpen;
    const needsForceOriginal = isLitePreview;
    if (needsTempMount) {
      setTempExportMount(true);
    }
    if (needsForceOriginal) {
      setForceOriginalForExport(true);
    }
    if (needsTempMount || needsForceOriginal) {
      await new Promise(resolve => setTimeout(resolve, 180));
    }
    return { didTempMount: needsTempMount, didForceOriginal: needsForceOriginal };
  };

  const handleCardPreviewClick = () => {
    onActivateReport?.();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onDesktopChange(true);
    } else {
      onPreviewToggle?.();
    }
  };

  const handlePrintReport = async () => {
    if (exportBusy) return;
    setExportBusy('pdf');
    let didTempMount = false;
    let didForceOriginal = false;
    try {
      ({ didTempMount, didForceOriginal } = await ensureAnnualReportVisible());
      const cleanName = userName.replace(/[^a-z0-9]/gi, '_');
      const fileName = `SoloDiary-Annual-${cleanName}-${selectedYear}`;

      if (Capacitor.isNativePlatform()) {
        try {
          const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
            import('html2canvas'),
            import('jspdf'),
          ]);

          const element = document.getElementById('annual-printable-report');
          if (!element) {
            alert('Annual report element not found');
            return;
          }

          const canvas = await html2canvas(element, {
            scale: 2,
            logging: false,
            useCORS: true,
            allowTaint: false,
            backgroundColor: '#ffffff',
            windowWidth: element.scrollWidth,
            windowHeight: element.scrollHeight,
          });

          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pageHeight = pdf.internal.pageSize.getHeight();
          const imgHeight = (canvas.height * pdfWidth) / canvas.width;
          const imgData = canvas.toDataURL('image/JPEG', 0.94);

          let heightLeft = imgHeight;
          let position = 0;

          pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
          heightLeft -= pageHeight;

          while (heightLeft > 2) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, position, pdfWidth, imgHeight);
            heightLeft -= pageHeight;
          }

          const pdfBlob = pdf.output('blob');
          const base64Data = await blobToBase64(pdfBlob);

          const savedFile = await Filesystem.writeFile({
            path: `${fileName}.pdf`,
            data: base64Data,
            directory: Directory.Documents,
          });

          await FileOpener.openFile({
            path: savedFile.uri,
            mimeType: 'application/pdf',
          });
        } catch (error) {
          console.error('Android Annual PDF generation failed:', error);
          alert('Annual PDF generation failed. Please try again.');
        }
        return;
      }

      try {
        const originalTitle = document.title;
        document.title = fileName;
        if (didTempMount || didForceOriginal) {
          await new Promise<void>(resolve => {
            let settled = false;
            const cleanup = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            window.addEventListener('afterprint', cleanup, { once: true });
            window.print();
            setTimeout(cleanup, 2500);
          });
        } else {
          window.print();
        }
        setTimeout(() => {
          document.title = originalTitle;
        }, 1000);
      } catch (error) {
        console.error('Print failed:', error);
        window.print();
      }
    } finally {
      if (didForceOriginal) setForceOriginalForExport(false);
      if (didTempMount) setTempExportMount(false);
      setExportBusy(null);
    }
  };

  const handleImageReport = async () => {
    if (exportBusy) return;
    setExportBusy('png');
    let didTempMount = false;
    let didForceOriginal = false;
    try {
      ({ didTempMount, didForceOriginal } = await ensureAnnualReportVisible());
      const element = document.getElementById('annual-printable-report');
      if (!element) {
        alert('Annual report element not found');
        return;
      }

      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(element, {
        useCORS: true,
        logging: false,
        scale: 3,
        backgroundColor: '#ffffff',
      });

      const fileName = `SoloDiary-Annual-${userName || 'User'}-${selectedYear}.png`;

      if (Capacitor.isNativePlatform()) {
        try {
          const pngDataUrl = canvas.toDataURL('image/png', 1.0);
          const savedFile = await Filesystem.writeFile({
            path: fileName,
            data: pngDataUrl,
            directory: Directory.Documents,
          });

          await Share.share({
            title: 'SoloDiary Annual Report',
            text: `SoloDiary Annual Report - FY ${selectedYear}`,
            url: savedFile.uri,
            dialogTitle: 'Share or Save Annual Report',
          });
        } catch (nativeErr: any) {
          if (nativeErr?.message !== 'Share canceled') {
            try {
              const pngDataUrl = canvas.toDataURL('image/png', 1.0);
              const savedFile = await Filesystem.writeFile({
                path: fileName,
                data: pngDataUrl,
                directory: Directory.Documents,
              });
              await FileOpener.openFile({
                path: savedFile.uri,
                mimeType: 'image/png',
              });
            } catch (fallbackErr) {
              console.error('Android Annual PNG fallback failed:', fallbackErr);
              alert('Could not save annual image report.');
            }
          }
        }
        return;
      }

      await new Promise<void>(resolve => {
        canvas.toBlob(
          async blob => {
            try {
              if (!blob) return;
              const file = new File([blob], fileName, { type: 'image/png' });
              if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                  await navigator.share({
                    files: [file],
                    title: 'SoloDiary Annual Report',
                    text: `Annual Report for FY ${selectedYear}`,
                  });
                } catch (shareError: any) {
                  if (shareError.name !== 'AbortError') {
                    downloadFallback(canvas, fileName);
                  }
                }
              } else {
                downloadFallback(canvas, fileName);
              }
            } finally {
              resolve();
            }
          },
          'image/png',
          1.0
        );
      });
    } catch (err) {
      console.error('Annual screenshot generation failed:', err);
      alert('Failed to generate annual image. Please try again.');
    } finally {
      if (didForceOriginal) setForceOriginalForExport(false);
      if (didTempMount) setTempExportMount(false);
      setExportBusy(null);
    }
  };

  const handleWebReport = async () => {
    if (exportBusy) return;
    setExportBusy('html');
    let didTempMount = false;
    let didForceOriginal = false;
    const previousSearch = searchQuery;
    const previousMonthFilter = monthFilter;
    const previousProjectionMonth = projectionMonth;
    try {
      ({ didTempMount, didForceOriginal } = await ensureAnnualReportVisible());

      if (previousSearch || previousMonthFilter !== 'ALL' || previousProjectionMonth !== 'ALL') {
        setSearchQuery('');
        setMonthFilter('ALL');
        setProjectionMonth('ALL');
        await new Promise(resolve => setTimeout(resolve, 90));
      }

      const element = document.getElementById('annual-printable-report');
      if (!element) {
        if (previousSearch) setSearchQuery(previousSearch);
        if (previousMonthFilter !== 'ALL') setMonthFilter(previousMonthFilter);
        if (previousProjectionMonth !== 'ALL') setProjectionMonth(previousProjectionMonth);
        return;
      }

    const searchInputEl = element.querySelector('#annual-search-description-input') as HTMLInputElement | null;
    if (searchInputEl) {
      searchInputEl.setAttribute('value', '');
      searchInputEl.value = '';
    }

    const monthFilterEl = element.querySelector('#annual-month-filter-select') as HTMLSelectElement | null;
    if (monthFilterEl) {
      monthFilterEl.value = 'ALL';
      Array.from(monthFilterEl.options).forEach(opt => {
        if (opt.value === 'ALL') opt.setAttribute('selected', '');
        else opt.removeAttribute('selected');
      });
    }

    const projMonthEl = element.querySelector('#annual-projection-month-select') as HTMLSelectElement | null;
    if (projMonthEl) {
      projMonthEl.value = 'ALL';
      Array.from(projMonthEl.options).forEach(opt => {
        if (opt.value === 'ALL') opt.setAttribute('selected', '');
        else opt.removeAttribute('selected');
      });
    }

    const sortBtnEl = element.querySelector('#annual-toggle-sort-order-btn') as HTMLButtonElement | null;
    if (sortBtnEl) {
      sortBtnEl.setAttribute('data-sort-order', sortOrder);
    }
    const cashFilterBtnEl = element.querySelector('#annual-toggle-cash-filter-btn') as HTMLButtonElement | null;
    if (cashFilterBtnEl) {
      cashFilterBtnEl.setAttribute('data-cash-filter', cashFilter);
    }
    const descFilterBtnEl = element.querySelector('#annual-toggle-desc-filter-btn') as HTMLButtonElement | null;
    if (descFilterBtnEl) {
      descFilterBtnEl.setAttribute('data-desc-filter', descFilter);
    }

    const progressBtnEl = element.querySelector('#annual-toggle-progress-bar-btn') as HTMLButtonElement | null;
    if (progressBtnEl) {
      progressBtnEl.setAttribute('data-progress-enabled', showTodayProgressBar ? 'true' : 'false');
    }

    const styles = Array.from(document.styleSheets)
      .map(styleSheet => {
        try {
          return Array.from(styleSheet.cssRules)
            .map(rule => rule.cssText)
            .join('');
        } catch (_e) {
          return '';
        }
      })
      .join('');

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link rel="icon" type="image/svg+xml" href="${solodiarySvgDataUrl}">
      <title>SoloDiary Annual Report • ${selectedYear}</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
        ${styles}
        body { background-color: #f3f4f6; }
        /* Offline-safe dark style enforcement for Annual 12-Month Matrix */
        [class*="bg-slate-800"] {
          background-color: #1e293b !important;
          color: #ffffff !important;
          border-color: #334155 !important;
        }
        [class*="bg-slate-800"] .annual-month-tile {
          background-color: rgba(15, 23, 42, 0.72) !important;
          border-color: rgba(71, 85, 105, 0.6) !important;
          color: #f8fafc !important;
        }
        [class*="bg-slate-800"] .annual-month-tile.active-month {
          border-color: #60a5fa !important;
          background-color: rgba(37, 99, 235, 0.35) !important;
        }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .annual-matrix-card { transition: all 0.2s ease; cursor: pointer; }
        .annual-matrix-card.active:not([data-has-goal="true"]) {
          border: 2px solid #2563eb !important;
          background: #eff6ff !important;
          transform: translateY(-2px);
        }
        .annual-matrix-card.active[data-has-goal="true"] {
          border: 2px solid #10b981 !important;
          background: #d1fae5 !important;
          transform: translateY(-2px);
        }
        .annual-log-row { border-bottom: 1px solid #f1f5f9; transition: all 0.3s ease; border-left: 4px solid transparent; }
        .annual-log-row.highlighted { background: #fffbeb !important; border-left-color: #f59e0b !important; }
        .annual-goal-row { cursor: pointer; transition: all 0.2s ease; }
        .annual-goal-row:hover { background: #f8fafc; }
        .annual-goal-row.active { border: 2px solid #f59e0b !important; background: #fffbeb !important; transform: translateY(-2px); }
        [data-annual-finance-toggle] { cursor: pointer; transition: all 0.3s ease; }
        [data-annual-finance-toggle]:hover { transform: scale(1.02); }
        [data-annual-finance-toggle].finance-active { outline: 3px solid #f59e0b !important; outline-offset: -3px; background: #fffbeb !important; }
        .annual-goal-labels-hidden .annual-goal-label { display: none !important; }
        [data-annual-toggle-labels] { cursor: pointer; }

        #annual-toggle-sort-order-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 24px;
          padding: 0;
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
          border: 1px solid #2563eb;
          background-color: #2563eb;
          color: #ffffff;
        }
        #annual-toggle-sort-order-btn:hover {
          background-color: #1d4ed8;
          border-color: #1d4ed8;
          color: #ffffff;
        }
        #annual-toggle-sort-order-btn[data-sort-order="desc"] {
          background-color: #1e3a8a !important;
          color: #ffffff !important;
          border-color: #1e3a8a !important;
          box-shadow: 0 0 0 2px #93c5fd !important;
        }

        .today-progress-row td {
          padding-top: 8px;
          padding-bottom: 8px;
          transition: padding 0.3s ease-in-out;
        }
        .today-progress-row.progress-hidden td {
          padding-top: 0 !important;
          padding-bottom: 0 !important;
          border-top: none !important;
          border-bottom: none !important;
        }
        .today-progress-wrapper {
          max-height: 250px;
          opacity: 1;
          transform: translateY(0);
          transition: max-height 0.35s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease-in-out, transform 0.3s ease-in-out;
          overflow: visible;
        }
        #annual-printable-report,
        #annual-printable-report * {
          content-visibility: visible !important;
        }
        .today-progress-row.progress-hidden .today-progress-wrapper {
          max-height: 0 !important;
          opacity: 0 !important;
          transform: translateY(-8px) !important;
          pointer-events: none !important;
          overflow: hidden !important;
        }
        .qr-hover-link {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          border-radius: 0 !important;
        }
        .qr-hover-link svg,
        .qr-frame {
          border-radius: 0 !important;
        }
        .qr-hover-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(2, 6, 23, 0.72);
          color: #38bdf8;
          opacity: 0;
          transition: opacity 0.15s ease;
          pointer-events: none;
          border-radius: 0 !important;
        }
        .qr-hover-link:hover .qr-hover-overlay {
          opacity: 1 !important;
        }
        /* Animated Annual Variance Projection Month Switching */
        @keyframes annualCurveDraw {
          from { stroke-dashoffset: 2400; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes annualAreaFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes annualPointPop {
          from { opacity: 0; transform: translateY(6px) scale(0.75); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes annualRowFade {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .annual-curve-draw {
          stroke-dasharray: 2400;
          stroke-dashoffset: 0;
          animation: annualCurveDraw 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .annual-area-fade {
          animation: annualAreaFade 0.55s ease-out forwards;
        }
        .annual-point-pop {
          transform-box: fill-box;
          transform-origin: center;
          animation: annualPointPop 0.42s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .annual-table-animate tbody tr {
          animation: annualRowFade 0.32s ease-out backwards;
        }
        .annual-goal-labels-hidden .annual-goal-label {
          display: none !important;
        }
        @media print {
          .annual-curve-draw,
          .annual-area-fade,
          .annual-point-pop,
          .annual-table-animate tbody tr {
            animation: none !important;
            stroke-dashoffset: 0 !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }
        #annual-toggle-progress-bar-btn[data-progress-enabled="true"] { background-color: #0f172a !important; color: #ffffff !important; border-color: #0f172a !important; }
        #annual-toggle-progress-bar-btn[data-progress-enabled="false"] { background-color: #f8f9fa !important; color: #64748b !important; border-color: #cbd5e1 !important; box-shadow: none !important; }
        #annual-toggle-cash-filter-btn[data-cash-filter="all"] { background-color: #f97316 !important; color: #ffffff !important; border-color: #f97316 !important; }
        #annual-toggle-cash-filter-btn[data-cash-filter="transactions"] { background-color: #ea580c !important; color: #ffffff !important; border-color: #c2410c !important; box-shadow: 0 0 0 2px #fdba74 !important; }
        #annual-toggle-cash-filter-btn[data-cash-filter="debit"] { background-color: #ef4444 !important; color: #ffffff !important; border-color: #dc2626 !important; box-shadow: 0 0 0 2px #fca5a5 !important; }
        #annual-toggle-cash-filter-btn[data-cash-filter="credit"] { background-color: #10b981 !important; color: #ffffff !important; border-color: #059669 !important; box-shadow: 0 0 0 2px #6ee7b7 !important; }
        #annual-toggle-desc-filter-btn[data-desc-filter="all"] { background-color: #db2777 !important; color: #ffffff !important; border-color: #db2777 !important; }
        #annual-toggle-desc-filter-btn[data-desc-filter="with-desc"] { background-color: #be185d !important; color: #ffffff !important; border-color: #9d174d !important; box-shadow: 0 0 0 2px #f9a8d4 !important; }
        #annual-toggle-desc-filter-btn[data-desc-filter="no-desc"] { background-color: #be123c !important; color: #ffffff !important; border-color: #9f1239 !important; box-shadow: 0 0 0 2px #fda4af !important; }
      </style>
    </head>
    <body>
      ${element.outerHTML}
      <script>
        // Goal Labels Toggle on Annual Trajectory Chart
        document.addEventListener('click', function(e) {
          var toggleBtn = e.target.closest('[data-annual-toggle-labels]');
          if (toggleBtn) {
            var container = toggleBtn.closest('.print-section');
            if (!container) return;
            var chartBox = container.querySelector('.annual-linegraph-container');
            if (!chartBox) return;
            chartBox.classList.toggle('annual-goal-labels-hidden');
            var isHidden = chartBox.classList.contains('annual-goal-labels-hidden');
            toggleBtn.title = isHidden ? 'Show Labels' : 'Hide Labels';
            toggleBtn.innerHTML = isHidden
              ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" x2="22" y1="2" y2="22"></line></svg>'
              : '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
          }
        });

        // Month tile, Month row, Graph point & HeatMap click navigation
        document.addEventListener('click', function(e) {
          var monthJump = e.target.closest('[data-annual-month-jump]');
          if (monthJump) {
            var mNum = monthJump.getAttribute('data-annual-month-jump');
            if (mNum) {
              var tile = document.querySelector('.annual-month-tile[data-annual-month-jump="' + mNum + '"]');
              var wasActive = tile && tile.classList.contains('active-month');
              document.querySelectorAll('.annual-month-tile').forEach(function(t) { t.classList.remove('active-month'); });
              if (wasActive) return;
              if (tile) tile.classList.add('active-month');

              var monthSelect = document.getElementById('annual-month-filter-select');
              if (monthSelect && monthSelect.value !== 'ALL' && monthSelect.value !== mNum) {
                monthSelect.value = 'ALL';
                monthSelect.dispatchEvent(new Event('change'));
              }

              var firstDateInMonth = document.querySelector('tr[id^="annual-ledger-date-${selectedYear}-' + mNum + '-"]');
              if (firstDateInMonth) {
                firstDateInMonth.scrollIntoView({ behavior: 'smooth', block: 'start' });
                firstDateInMonth.style.backgroundColor = '#eff6ff';
                setTimeout(function() { firstDateInMonth.style.backgroundColor = ''; }, 2000);
              }
            }
            return;
          }

          var dateJump = e.target.closest('[data-annual-date], [data-heatmap-tooltip][data-date]');
          if (dateJump) {
            var dStr = dateJump.getAttribute('data-annual-date') || dateJump.getAttribute('data-date');
            if (dStr) {
              var monthPart = dStr.split('-')[1] || '';
              var monthSel = document.getElementById('annual-month-filter-select');
              if (monthSel && monthSel.value !== 'ALL' && monthPart && monthSel.value !== monthPart) {
                monthSel.value = 'ALL';
                monthSel.dispatchEvent(new Event('change'));
              }
              var target = document.getElementById('annual-ledger-date-' + dStr);
              if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.style.backgroundColor = '#eff6ff';
                setTimeout(function() { target.style.backgroundColor = ''; }, 2000);
              }
            }
          }
        });

        // Matrix Card & Goal Row click delegation
        document.addEventListener('click', function(e) {
          var card = e.target.closest('.annual-matrix-card');
          if (card) {
            var code = card.getAttribute('data-code');
            if (code) window.toggleAnnualHighlight(code);
            return;
          }
          var goalRow = e.target.closest('.annual-goal-row');
          if (goalRow) {
            var code = goalRow.getAttribute('data-code');
            if (code) window.toggleAnnualHighlight(code);
          }
        });

        // TodayProgressBar click delegation
        document.addEventListener('click', function(e) {
          var block = e.target.closest('[data-activity-id]');
          if (block) {
            var entryId = block.getAttribute('data-activity-id');
            var target = document.getElementById('annual-activity-' + entryId);
            if (target) {
              target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              target.style.backgroundColor = '#eff6ff';
              setTimeout(function() { target.style.backgroundColor = ''; }, 2000);
            }
          }
        });

        window.toggleAnnualHighlight = function(code) {
          var cards = document.querySelectorAll('.annual-matrix-card');
          var rows = document.querySelectorAll('.annual-log-row');
          var goalRows = document.querySelectorAll('.annual-goal-row');
          var selectedCard = document.querySelector('.annual-matrix-card[data-code="' + code + '"]');
          var selectedGoal = document.querySelector('.annual-goal-row[data-code="' + code + '"]');

          var isAlreadyActive = (selectedCard && selectedCard.classList.contains('active')) ||
                                (selectedGoal && selectedGoal.classList.contains('active'));

          cards.forEach(function(c) { c.classList.remove('active'); });
          rows.forEach(function(r) { r.classList.remove('highlighted'); });
          goalRows.forEach(function(r) { r.classList.remove('active'); });
          document.querySelectorAll('[data-annual-finance-toggle]').forEach(function(el) { el.classList.remove('finance-active'); });

          if (!isAlreadyActive) {
            document.querySelectorAll('.annual-matrix-card[data-code="' + code + '"]').forEach(function(c) { c.classList.add('active'); });
            document.querySelectorAll('.annual-log-row[data-code="' + code + '"]').forEach(function(r) { r.classList.add('highlighted'); });
            document.querySelectorAll('.annual-goal-row[data-code="' + code + '"]').forEach(function(r) { r.classList.add('active'); });

            var firstMatch = document.querySelector('.annual-log-row[data-code="' + code + '"]');
            if (firstMatch) {
              firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        };

        // Finance toggle delegation
        document.addEventListener('click', function(e) {
          var finCard = e.target.closest('[data-annual-finance-toggle]');
          if (finCard) {
            var mode = finCard.getAttribute('data-annual-finance-toggle');
            if (mode) window.toggleAnnualFinanceHighlight(mode);
          }
        });

        window.toggleAnnualFinanceHighlight = function(mode) {
          var allFinCards = document.querySelectorAll('[data-annual-finance-toggle]');
          var rows = document.querySelectorAll('.annual-log-row');
          var cards = document.querySelectorAll('.annual-matrix-card');
          var goalRows = document.querySelectorAll('.annual-goal-row');
          var clickedCard = document.querySelector('[data-annual-finance-toggle="' + mode + '"]');
          var isActive = clickedCard && clickedCard.classList.contains('finance-active');

          allFinCards.forEach(function(el) { el.classList.remove('finance-active'); });
          rows.forEach(function(r) { r.classList.remove('highlighted'); });
          cards.forEach(function(c) { c.classList.remove('active'); });
          goalRows.forEach(function(r) { r.classList.remove('active'); });

          if (!isActive) {
            if (clickedCard) clickedCard.classList.add('finance-active');
            var highlightedCodes = new Set();

            if (mode === 'goals') {
              goalRows.forEach(function(r) {
                r.classList.add('active');
                var code = r.getAttribute('data-code');
                if (code) highlightedCodes.add(code);
              });
              rows.forEach(function(r) {
                if (highlightedCodes.has(r.getAttribute('data-code'))) r.classList.add('highlighted');
              });
            } else {
              rows.forEach(function(r) {
                var debit = parseFloat(r.getAttribute('data-debit') || '0');
                var credit = parseFloat(r.getAttribute('data-credit') || '0');
                var match = false;
                if (mode === 'net') match = debit > 0 || credit > 0;
                else if (mode === 'debit') match = debit > 0;
                else if (mode === 'credit') match = credit > 0;
                if (match) {
                  r.classList.add('highlighted');
                  highlightedCodes.add(r.getAttribute('data-code'));
                }
              });
              goalRows.forEach(function(r) {
                if (highlightedCodes.has(r.getAttribute('data-code'))) r.classList.add('active');
              });
            }

            cards.forEach(function(c) {
              if (highlightedCodes.has(c.getAttribute('data-code'))) c.classList.add('active');
            });

            var obj = document.getElementById('annual-strategic-objectives');
            if (obj) obj.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };

        // --- Search Description, Month Filter, Date/Time Sort & Today Progress Bar ---
        (function() {
          var searchInput = document.getElementById('annual-search-description-input');
          var monthSelect = document.getElementById('annual-month-filter-select');
          var progressBtn = document.getElementById('annual-toggle-progress-bar-btn');
          var sortBtn = document.getElementById('annual-toggle-sort-order-btn');
          var cashBtn = document.getElementById('annual-toggle-cash-filter-btn');
          var descBtn = document.getElementById('annual-toggle-desc-filter-btn');
          var ledgerTbody = document.getElementById('annual-chronological-ledger-tbody');
          var countLabel = document.getElementById('annual-ledger-visible-count');
          var isProgressEnabledState = progressBtn ? (progressBtn.getAttribute('data-progress-enabled') !== 'false') : true;
          var currentSortOrder = sortBtn ? (sortBtn.getAttribute('data-sort-order') || 'asc') : 'asc';
          var currentCashFilter = cashBtn ? (cashBtn.getAttribute('data-cash-filter') || 'all') : 'all';
          var currentDescFilter = descBtn ? (descBtn.getAttribute('data-desc-filter') || 'all') : 'all';

          var CASH_ICONS = {
            all: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>',
            transactions: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>',
            debit: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 7 10 10"/><path d="M17 7v10H7"/></svg>',
            credit: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>'
          };
          var DESC_ICONS = {
            all: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
            'with-desc': '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
            'no-desc': '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m14.5 12.5-5 5"/><path d="m9.5 12.5 5 5"/></svg>'
          };

          function syncFilterButtonsUI() {
            if (progressBtn) {
              progressBtn.setAttribute('data-progress-enabled', isProgressEnabledState ? 'true' : 'false');
              progressBtn.setAttribute('aria-pressed', isProgressEnabledState ? 'true' : 'false');
              progressBtn.title = isProgressEnabledState ? "Today's Progress Bar: On" : "Today's Progress Bar: Off";
              if (isProgressEnabledState) {
                progressBtn.classList.remove('bg-[#f8f9fa]', 'text-slate-500', 'border-[#cbd5e1]', 'hover:border-slate-500');
                progressBtn.classList.add('bg-slate-900', 'text-white', 'border-slate-900', 'shadow-sm');
              } else {
                progressBtn.classList.remove('bg-slate-900', 'text-white', 'border-slate-900', 'shadow-sm');
                progressBtn.classList.add('bg-[#f8f9fa]', 'text-slate-500', 'border-[#cbd5e1]', 'hover:border-slate-500');
              }
            }
            if (cashBtn) {
              cashBtn.setAttribute('data-cash-filter', currentCashFilter);
              cashBtn.title = currentCashFilter === 'all' ? 'Cash Filter: All Logs' : currentCashFilter === 'transactions' ? 'Cash Filter: Cash Only' : currentCashFilter === 'debit' ? 'Cash Filter: Debits Only' : 'Cash Filter: Credits Only';
              cashBtn.innerHTML = CASH_ICONS[currentCashFilter] || CASH_ICONS.all;
            }
            if (descBtn) {
              descBtn.setAttribute('data-desc-filter', currentDescFilter);
              descBtn.title = currentDescFilter === 'all' ? 'Description Filter: All Content' : currentDescFilter === 'with-desc' ? 'Description Filter: With Description' : 'Description Filter: No Description';
              descBtn.innerHTML = DESC_ICONS[currentDescFilter] || DESC_ICONS.all;
            }
          }

          function updateLedgerVisibility() {
            var query = searchInput ? searchInput.value.toLowerCase().trim() : '';
            var selectedMonthVal = monthSelect ? monthSelect.value : 'ALL';
            var isProgressEnabled = isProgressEnabledState;
            var hasActiveFacet = currentCashFilter !== 'all' || currentDescFilter !== 'all';
            var visibleRowsTotal = 0;

            var headers = document.querySelectorAll('tr[id^="annual-ledger-date-"]');
            headers.forEach(function(header) {
              var dateAttr = (header.getAttribute('data-date') || '');
              var monthPart = dateAttr.split('-')[1] || '';
              var monthPass = (selectedMonthVal === 'ALL') || (monthPart === selectedMonthVal);

              var headerText = header.textContent.toLowerCase();
              var headerId = header.id.toLowerCase();
              var isDateMatch = (query !== '') && (
                headerText.indexOf(query) !== -1 ||
                dateAttr.toLowerCase().indexOf(query) !== -1 ||
                headerId.indexOf(query) !== -1
              );

              var next = header.nextElementSibling;
              var hasVisibleLogs = false;
              var dateProgressRow = null;

              while (next && (!next.id || !next.id.startsWith('annual-ledger-date-'))) {
                if (next.classList.contains('today-progress-row')) {
                  dateProgressRow = next;
                } else if (next.classList.contains('annual-log-row')) {
                  var rowText = next.textContent.toLowerCase();
                  var rowCode = (next.getAttribute('data-code') || '').toLowerCase();
                  var rowDebit = parseFloat(next.getAttribute('data-debit') || '0');
                  var rowCredit = parseFloat(next.getAttribute('data-credit') || '0');
                  var rowHasDesc = next.getAttribute('data-has-desc') === 'true';

                  var searchMatch = (query === '') || isDateMatch || (rowText.indexOf(query) !== -1) || (rowCode.indexOf(query) !== -1);
                  var cashMatch = currentCashFilter === 'all' ||
                    (currentCashFilter === 'transactions' && (rowDebit > 0 || rowCredit > 0)) ||
                    (currentCashFilter === 'debit' && rowDebit > 0) ||
                    (currentCashFilter === 'credit' && rowCredit > 0);
                  var descMatch = currentDescFilter === 'all' ||
                    (currentDescFilter === 'with-desc' && rowHasDesc) ||
                    (currentDescFilter === 'no-desc' && !rowHasDesc);

                  var isRowMatch = monthPass && searchMatch && cashMatch && descMatch;
                  next.style.display = isRowMatch ? '' : 'none';
                  if (isRowMatch) {
                    hasVisibleLogs = true;
                    visibleRowsTotal += 1;
                  }
                }
                next = next.nextElementSibling;
              }

              var isDateVisible = monthPass && ((!hasActiveFacet && query === '') || hasVisibleLogs || (!hasActiveFacet && isDateMatch));
              header.style.display = isDateVisible ? '' : 'none';

              if (dateProgressRow) {
                if (isDateVisible) {
                  dateProgressRow.style.display = '';
                  if (isProgressEnabled) {
                    dateProgressRow.classList.remove('progress-hidden');
                  } else {
                    dateProgressRow.classList.add('progress-hidden');
                  }
                } else {
                  dateProgressRow.style.display = 'none';
                  dateProgressRow.classList.add('progress-hidden');
                }
              }
            });

            if (countLabel) {
              countLabel.textContent = '(' + visibleRowsTotal + ' LOGS)';
            }
          }

          function applyChronologicalSort(order) {
            if (!ledgerTbody) return;
            var headers = ledgerTbody.querySelectorAll('tr[id^="annual-ledger-date-"]');
            if (!headers.length) return;

            var groups = [];
            headers.forEach(function(header) {
              var dateVal = header.getAttribute('data-date') || '';
              var progressRow = null;
              var logRows = [];
              var next = header.nextElementSibling;

              while (next && (!next.id || !next.id.startsWith('annual-ledger-date-'))) {
                if (next.classList.contains('today-progress-row')) {
                  progressRow = next;
                } else if (next.classList.contains('annual-log-row')) {
                  logRows.push(next);
                }
                next = next.nextElementSibling;
              }

              logRows.sort(function(ra, rb) {
                var ta = ra.getAttribute('data-time') || '00:00:00';
                var tb = rb.getAttribute('data-time') || '00:00:00';
                var cmp = ta.localeCompare(tb);
                if (cmp !== 0) {
                  return order === 'asc' ? cmp : -cmp;
                }
                var ia = parseInt(ra.getAttribute('data-order-index') || '0', 10);
                var ib = parseInt(rb.getAttribute('data-order-index') || '0', 10);
                return order === 'asc' ? ia - ib : ib - ia;
              });

              groups.push({
                date: dateVal,
                header: header,
                progressRow: progressRow,
                logRows: logRows
              });
            });

            groups.sort(function(ga, gb) {
              return order === 'asc' ? ga.date.localeCompare(gb.date) : gb.date.localeCompare(ga.date);
            });

            var frag = document.createDocumentFragment();
            groups.forEach(function(g) {
              frag.appendChild(g.header);
              if (g.progressRow) frag.appendChild(g.progressRow);
              g.logRows.forEach(function(r) {
                frag.appendChild(r);
              });
            });
            ledgerTbody.appendChild(frag);

            if (sortBtn) {
              sortBtn.setAttribute('data-sort-order', order);
              sortBtn.title = order === 'asc'
                ? 'Sorted Jan → Dec (Ascending) • Click to Reverse'
                : 'Sorted Dec → Jan (Descending) • Click to Reverse';
              if (order === 'desc') {
                sortBtn.classList.remove('bg-blue-600', 'border-blue-600', 'hover:bg-blue-700');
                sortBtn.classList.add('bg-blue-900', 'border-blue-900', 'ring-2', 'ring-blue-300');
              } else {
                sortBtn.classList.remove('bg-blue-900', 'border-blue-900', 'ring-2', 'ring-blue-300');
                sortBtn.classList.add('bg-blue-600', 'border-blue-600', 'hover:bg-blue-700');
              }
            }

            updateLedgerVisibility();
          }

          if (searchInput) {
            searchInput.addEventListener('input', updateLedgerVisibility);
          }

          if (monthSelect) {
            monthSelect.addEventListener('change', updateLedgerVisibility);
          }

          if (progressBtn) {
            progressBtn.addEventListener('click', function() {
              isProgressEnabledState = !isProgressEnabledState;
              syncFilterButtonsUI();
              updateLedgerVisibility();
            });
          }

          if (sortBtn) {
            sortBtn.addEventListener('click', function() {
              currentSortOrder = currentSortOrder === 'asc' ? 'desc' : 'asc';
              applyChronologicalSort(currentSortOrder);
            });
          }

          if (cashBtn) {
            cashBtn.addEventListener('click', function() {
              currentCashFilter = currentCashFilter === 'all' ? 'transactions' : currentCashFilter === 'transactions' ? 'debit' : currentCashFilter === 'debit' ? 'credit' : 'all';
              syncFilterButtonsUI();
              updateLedgerVisibility();
            });
          }

          if (descBtn) {
            descBtn.addEventListener('click', function() {
              currentDescFilter = currentDescFilter === 'all' ? 'with-desc' : currentDescFilter === 'with-desc' ? 'no-desc' : 'all';
              syncFilterButtonsUI();
              updateLedgerVisibility();
            });
          }

          syncFilterButtonsUI();
          updateLedgerVisibility();
        })();

        // Cursor Hover Goals Tooltip for Annual Variance Points & Breakdown Table Rows
        (function() {
          var tipEl = document.createElement('div');
          tipEl.id = 'sd-annual-goals-tooltip';
          tipEl.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;display:none;background:rgba(2,6,23,0.95);color:#fff;border:1px solid rgba(16,185,129,0.45);border-radius:10px;padding:8px 12px;font-size:10px;box-shadow:0 16px 32px rgba(0,0,0,0.35);max-width:260px;';
          document.body.appendChild(tipEl);

          document.addEventListener('mouseover', function(e) {
            var target = e.target.closest('[data-goals-tooltip]');
            if (!target) return;
            var raw = target.getAttribute('data-goals-tooltip');
            if (!raw) return;
            var title = target.getAttribute('data-day-label') || 'Goals';
            var pts = target.getAttribute('data-points');
            var items = raw.split(' || ').filter(Boolean);
            if (!items.length) return;
            tipEl.innerHTML =
              '<div style="display:flex;justify-content:space-between;gap:8px;padding-bottom:4px;margin-bottom:4px;border-bottom:1px solid #1e293b;">' +
              '<span style="color:#34d399;font-weight:700;text-transform:uppercase;">' + title + '</span>' +
              (pts ? '<span style="color:#cbd5e1;font-weight:700;">' + pts + ' pts</span>' : '') +
              '</div>' +
              items.map(function(txt) {
                return '<div style="margin:2px 0;font-weight:600;color:#f8fafc;"><span style="color:#34d399;margin-right:4px;">★</span>' + txt + '</div>';
              }).join('');
            tipEl.style.display = 'block';
          });

          document.addEventListener('mousemove', function(e) {
            if (tipEl.style.display !== 'block') return;
            tipEl.style.left = Math.min(e.clientX + 14, window.innerWidth - 270) + 'px';
            tipEl.style.top = Math.max(e.clientY - 14, 12) + 'px';
          });

          document.addEventListener('mouseout', function(e) {
            var target = e.target.closest('[data-goals-tooltip]');
            if (target && (!e.relatedTarget || !target.contains(e.relatedTarget))) {
              tipEl.style.display = 'none';
            }
          });
        })();

        // Rich Cursor Hover Tooltip for HeatMap & Calendar cells in exported HTML
        (function() {
          var richTip = document.createElement('div');
          richTip.id = 'sd-annual-rich-tooltip';
          richTip.style.cssText = 'position:fixed;z-index:100000;pointer-events:none;display:none;background:rgba(2,6,23,0.95);color:#fff;border:1px solid rgba(71,85,105,0.8);border-radius:12px;padding:8px 12px;font-size:10px;font-family:ui-sans-serif,system-ui,sans-serif;box-shadow:0 18px 36px rgba(0,0,0,0.4);min-width:195px;max-width:275px;';
          document.body.appendChild(richTip);

          function buildHtml(el) {
            var label = el.getAttribute('data-day-label') || el.getAttribute('data-date') || '';
            var pts = parseFloat(el.getAttribute('data-points') || '0');
            var count = parseInt(el.getAttribute('data-logs-count') || '0', 10);
            var activeDaysAttr = el.getAttribute('data-active-days');
            var debit = parseFloat(el.getAttribute('data-debit') || '0');
            var credit = parseFloat(el.getAttribute('data-credit') || '0');
            var curr = el.getAttribute('data-currency') || '';
            var goalsRaw = el.getAttribute('data-goals-tooltip') || '';
            var goalsArr = goalsRaw ? goalsRaw.split(' || ').filter(Boolean) : [];

            richTip.style.borderColor = goalsArr.length > 0 ? 'rgba(16,185,129,0.5)' : 'rgba(71,85,105,0.8)';
            var ptsColor = pts > 0 ? '#34d399' : pts < 0 ? '#fb7185' : '#94a3b8';
            var html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:4px;margin-bottom:4px;border-bottom:1px solid #1e293b;">' +
              '<span style="color:' + (goalsArr.length > 0 ? '#34d399' : '#38bdf8') + ';font-weight:700;text-transform:uppercase;">' + label + '</span>' +
              '<span style="color:' + ptsColor + ';font-weight:700;font-family:monospace;">' + (pts > 0 ? '+' + pts : pts) + ' pts</span>' +
              '</div>';
            var countLabelText = count > 0 ? count + ' Log' + (count !== 1 ? 's' : '') : 'No logs recorded';
            if (activeDaysAttr !== null) {
              var aDays = parseInt(activeDaysAttr || '0', 10);
              countLabelText = aDays + 'd · ' + (count > 0 ? count + ' Log' + (count !== 1 ? 's' : '') : 'No logs');
            }
            html += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:9px;color:#cbd5e1;font-weight:600;">' +
              '<span>' + countLabelText + '</span>' +
              ((credit > 0 || debit > 0) ? '<span style="font-family:monospace;">' + (credit > 0 ? '<span style="color:#34d399;margin-right:4px;">+' + credit + curr + '</span>' : '') + (debit > 0 ? '<span style="color:#fb7185;">-' + debit + curr + '</span>' : '') + '</span>' : '') +
              '</div>';
            if (goalsArr.length > 0) {
              html += '<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(30,41,59,0.85);">' +
                goalsArr.map(function(g) { return '<div style="font-weight:600;color:#f8fafc;margin:2px 0;"><span style="color:#34d399;margin-right:4px;">★</span>' + g + '</div>'; }).join('') +
                '</div>';
            }
            return html;
          }

          document.addEventListener('mouseover', function(e) {
            var el = e.target.closest('[data-cal-tooltip], [data-heatmap-tooltip]');
            if (!el) return;
            richTip.innerHTML = buildHtml(el);
            richTip.style.display = 'block';
          });
          document.addEventListener('mousemove', function(e) {
            if (richTip.style.display !== 'block') return;
            richTip.style.left = Math.min(e.clientX + 14, window.innerWidth - 285) + 'px';
            richTip.style.top = Math.max(Math.min(e.clientY - 14, window.innerHeight - 170), 12) + 'px';
          });
          document.addEventListener('mouseout', function(e) {
            var el = e.target.closest('[data-cal-tooltip], [data-heatmap-tooltip]');
            if (el && (!e.relatedTarget || !el.contains(e.relatedTarget))) {
              richTip.style.display = 'none';
            }
          });
        })();

        // Interactive Month Switcher for Annual Variance Projection Graph & Bottom Table (with animation)
        (function() {
          var data = ${JSON.stringify({
            year: selectedYear,
            svgWidth: 800,
            svgHeight: 230,
            svgPadX: 44,
            svgPadTop: 44,
            svgPadBottom: 34,
            months: monthlyBreakdown.map(m => ({
              monthNum: m.monthNum,
              fullName: m.fullName,
              shortName: m.shortName,
              daysCount: m.daysCount,
              activeDays: m.activeDays,
              count: m.count,
              points: m.points,
              pct: Number(m.pct.toFixed(1)),
              debit: m.debit,
              credit: m.credit,
              net: m.net,
              curr: getCurrencySymbol(getAggregateCurrencyDisplay(m.entries)),
              achievedGoals: m.achievedGoals.map(g => ({ id: g.id, name: g.name, points: g.points || 0 })),
            })),
            dailyByMonth: allMonthsDailyData,
          }).replace(/</g, '\\u003c')};

          var sel = document.getElementById('annual-projection-month-select');
          var svgEl = document.getElementById('annual-projection-svg');
          var subtitleEl = document.getElementById('annual-projection-subtitle');
          var badgeEl = document.getElementById('annual-projection-target-badge');
          var tableWrap = document.getElementById('annual-projection-table-wrapper');
          var headingTitle = document.getElementById('annual-projection-heading-text');
          if (!sel || !svgEl || !tableWrap) return;

          function esc(str) {
            return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
          }

          function fmtPts(n) {
            return Number(n || 0).toLocaleString();
          }

          function renderProjection(val) {
            var W = data.svgWidth, H = data.svgHeight, px = data.svgPadX, pt = data.svgPadTop, pb = data.svgPadBottom;
            var plotH = H - pt - pb;
            var chartBox = svgEl.closest('.annual-linegraph-container');
            var labelsHidden = chartBox && chartBox.classList.contains('annual-goal-labels-hidden');

            var svgInner = '<defs><linearGradient id="annualLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">' +
              '<stop offset="0%" stop-color="#4f46e5" stop-opacity="0.24" />' +
              '<stop offset="100%" stop-color="#4f46e5" stop-opacity="0.01" />' +
              '</linearGradient></defs>';

            svgInner += '<line x1="' + px + '" y1="' + (H - pb) + '" x2="' + (W - px) + '" y2="' + (H - pb) + '" stroke="#cbd5e1" stroke-width="1" />';

            if (val === 'ALL') {
              if (headingTitle) headingTitle.textContent = 'Annual Variance Projection (Jan – Dec ' + data.year + ')';
              if (subtitleEl) subtitleEl.textContent = '12-Month Yield Curve (' + data.year + ')';
              if (badgeEl) badgeEl.textContent = 'Monthly Target ~3,000 Pts';

              var maxP = 3100;
              data.months.forEach(function(m) { if (m.points > maxP) maxP = m.points; });
              var baseY = H - pb - (3000 * plotH) / maxP;
              svgInner += '<line x1="' + px + '" y1="' + baseY + '" x2="' + (W - px) + '" y2="' + baseY + '" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 4" opacity="0.55" />';

              var pts = data.months.map(function(m, i) {
                return {
                  m: m,
                  x: px + (i * (W - px * 2)) / 11,
                  y: H - pb - (m.points * plotH) / maxP,
                };
              });
              var poly = pts.map(function(p) { return p.x + ',' + p.y; }).join(' ');
              svgInner += '<path class="annual-area-fade" d="M ' + px + ',' + (H - pb) + ' L ' + poly + ' L ' + (W - px) + ',' + (H - pb) + ' Z" fill="url(#annualLineGrad)" />';
              svgInner += '<polyline class="annual-curve-draw" fill="none" stroke="#4f46e5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="' + poly + '" />';

              pts.forEach(function(p, idx) {
                var m = p.m;
                var hasG = m.achievedGoals && m.achievedGoals.length > 0;
                var gStr = hasG ? m.achievedGoals.map(function(g) { return esc(g.name) + ' (+' + g.points + ' pts)'; }).join(' || ') : '';
                svgInner += '<g class="cursor-pointer group annual-point-pop" style="animation-delay:' + (idx * 25) + 'ms" data-annual-month-jump="' + m.monthNum + '" data-day-label="' + esc(m.fullName + ' ' + data.year) + '" data-points="' + m.points + '" data-goals-tooltip="' + gStr + '">';
                svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="13" fill="transparent" />';
                svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.5" fill="' + (hasG ? '#10b981' : '#4f46e5') + '" />';
                svgInner += '<text x="' + p.x + '" y="' + (p.y - 10) + '" text-anchor="middle" font-size="9" class="fill-indigo-700 font-bold" style="fill:#4338ca;font-weight:700">' + m.points + '</text>';
                if (hasG) {
                  svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="8" fill="none" stroke="#10b981" stroke-width="1.2" stroke-dasharray="2 1" />';
                  svgInner += '<text x="' + p.x + '" y="' + (p.y - 20) + '" text-anchor="middle" style="fill:#10b981;font-size:13px;font-weight:900">★</text>';
                  var sliceG = m.achievedGoals.slice(0, 2);
                  var startY = p.y - 32 - (sliceG.length - 1) * 10;
                  svgInner += '<text x="' + p.x + '" y="' + startY + '" text-anchor="middle" class="annual-goal-label" style="paint-order:stroke;stroke-linejoin:round;stroke:#fff;stroke-width:3px;fill:#059669;font-size:8.5px;font-weight:800;' + (labelsHidden ? 'display:none;' : '') + '">';
                  sliceG.forEach(function(g, gi) {
                    var gName = g.name.length > 14 ? g.name.slice(0, 12) + '…' : g.name;
                    svgInner += '<tspan x="' + p.x + '" dy="' + (gi === 0 ? 0 : '10px') + '">' + esc(gName) + '</tspan>';
                  });
                  svgInner += '</text>';
                }
                svgInner += '<text x="' + p.x + '" y="' + (H - 13) + '" text-anchor="middle" font-size="9.5" style="fill:#64748b;font-family:monospace;font-weight:700">' + m.shortName + '</text>';
                svgInner += '</g>';
              });

              var tableHtml = '<table class="w-full text-left border-collapse annual-table-animate">' +
                '<thead class="table-header-group"><tr class="bg-slate-900 text-white">' +
                '<th class="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">Month</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Active</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Logs</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Yield Pts</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Efficiency</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Goals</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Debit</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Credit</th>' +
                '<th class="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Net Flow</th>' +
                '</tr></thead><tbody class="divide-y divide-slate-100 text-[8.5px] tabular-nums">';

              data.months.forEach(function(m, idx) {
                var hasG = m.achievedGoals && m.achievedGoals.length > 0;
                var gStr = hasG ? m.achievedGoals.map(function(g) { return esc(g.name) + ' (+' + g.points + ' pts)'; }).join(' || ') : '';
                var effCls = m.pct >= 80 ? 'text-emerald-600' : m.pct >= 40 ? 'text-blue-600' : 'text-slate-500';
                var netCls = m.net < 0 ? 'text-red-600' : m.net > 0 ? 'text-emerald-600' : 'text-slate-400';
                tableHtml += '<tr style="animation-delay:' + (idx * 22) + 'ms" data-annual-month-jump="' + m.monthNum + '" data-day-label="' + esc(m.fullName + ' ' + data.year) + '" data-points="' + m.points + '" data-goals-tooltip="' + gStr + '" class="cursor-pointer transition-colors hover:bg-indigo-50/50">' +
                  '<td class="px-2.5 py-1 font-bold text-slate-900">' + esc(m.fullName) + '</td>' +
                  '<td class="px-2 py-1 text-center text-slate-600">' + m.activeDays + '/' + m.daysCount + '</td>' +
                  '<td class="px-2 py-1 text-center text-slate-700 font-medium">' + m.count + '</td>' +
                  '<td class="px-2 py-1 text-right font-bold text-slate-950">' + fmtPts(m.points) + '</td>' +
                  '<td class="px-2 py-1 text-center"><span class="font-semibold ' + effCls + '">' + m.pct.toFixed(1) + '%</span></td>' +
                  '<td class="px-2 py-1 text-center font-semibold text-emerald-600">' + (hasG ? m.achievedGoals.length + ' ★' : '—') + '</td>' +
                  '<td class="px-2 py-1 text-right text-red-600">' + (m.debit > 0 ? '-' + m.curr + fmtPts(m.debit) : '—') + '</td>' +
                  '<td class="px-2 py-1 text-right text-emerald-600">' + (m.credit > 0 ? '+' + m.curr + fmtPts(m.credit) : '—') + '</td>' +
                  '<td class="px-2.5 py-1 text-right font-bold ' + netCls + '">' + ((m.debit > 0 || m.credit > 0) ? (m.net < 0 ? '-' : '+') + m.curr + fmtPts(Math.abs(m.net)) : '—') + '</td>' +
                  '</tr>';
              });
              tableHtml += '</tbody></table>';
              tableWrap.innerHTML = tableHtml;
            } else {
              var monthObj = data.months.find(function(m) { return m.monthNum === val; });
              var days = data.dailyByMonth[val] || [];
              if (!monthObj || !days.length) return;

              if (headingTitle) headingTitle.textContent = 'Variance Projection (' + monthObj.fullName + ' ' + data.year + ')';
              if (subtitleEl) subtitleEl.textContent = monthObj.fullName + ' ' + data.year + ' Daily Yield Curve (' + days.length + ' Days)';
              if (badgeEl) badgeEl.textContent = 'Daily Target ~100 Pts';

              var maxP = 150;
              days.forEach(function(d) { if (d.points > maxP) maxP = d.points; });
              var baseY = H - pb - (100 * plotH) / maxP;
              svgInner += '<line x1="' + px + '" y1="' + baseY + '" x2="' + (W - px) + '" y2="' + baseY + '" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 4" opacity="0.55" />';

              var denom = Math.max(days.length - 1, 1);
              var dPts = days.map(function(d, i) {
                return {
                  d: d,
                  x: px + (i * (W - px * 2)) / denom,
                  y: H - pb - (d.points * plotH) / maxP,
                };
              });
              var dPoly = dPts.map(function(p) { return p.x + ',' + p.y; }).join(' ');
              svgInner += '<path class="annual-area-fade" d="M ' + px + ',' + (H - pb) + ' L ' + dPoly + ' L ' + (W - px) + ',' + (H - pb) + ' Z" fill="url(#annualLineGrad)" />';
              svgInner += '<polyline class="annual-curve-draw" fill="none" stroke="#4f46e5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="' + dPoly + '" />';

              dPts.forEach(function(p, idx) {
                var d = p.d;
                var hasG = d.achievedGoals && d.achievedGoals.length > 0;
                var gStr = hasG ? d.achievedGoals.map(function(g) { return esc(g.name) + ' (+' + g.points + ' pts)'; }).join(' || ') : '';
                var dayLabel = String(d.dayNum).padStart(2, '0') + ' ' + d.monthShort + ' (' + d.weekdayShort + ')';
                svgInner += '<g class="cursor-pointer group annual-point-pop" style="animation-delay:' + (idx * 12) + 'ms" data-annual-date="' + d.fullDate + '" data-day-label="' + esc(dayLabel) + '" data-points="' + d.points + '" data-goals-tooltip="' + gStr + '">';
                svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="10" fill="transparent" />';
                svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (hasG ? '4.5' : (d.count > 0 ? '3.4' : '2.2')) + '" fill="' + (hasG ? '#10b981' : (d.count > 0 ? '#4f46e5' : '#cbd5e1')) + '" />';
                if (d.points > 0 || hasG) {
                  svgInner += '<text x="' + p.x + '" y="' + (p.y - 8) + '" text-anchor="middle" font-size="7.5" style="fill:#4338ca;font-weight:700">' + d.points + '</text>';
                }
                if (hasG) {
                  svgInner += '<circle cx="' + p.x + '" cy="' + p.y + '" r="7.5" fill="none" stroke="#10b981" stroke-width="1.2" stroke-dasharray="2 1" />';
                  svgInner += '<text x="' + p.x + '" y="' + (p.y - 17) + '" text-anchor="middle" style="fill:#10b981;font-size:11px;font-weight:900">★</text>';
                  var sliceG = d.achievedGoals.slice(0, 2);
                  var startY = p.y - 28 - (sliceG.length - 1) * 9;
                  svgInner += '<text x="' + p.x + '" y="' + startY + '" text-anchor="middle" class="annual-goal-label" style="paint-order:stroke;stroke-linejoin:round;stroke:#fff;stroke-width:3px;fill:#059669;font-size:7.5px;font-weight:800;' + (labelsHidden ? 'display:none;' : '') + '">';
                  sliceG.forEach(function(g, gi) {
                    var gName = g.name.length > 13 ? g.name.slice(0, 11) + '…' : g.name;
                    svgInner += '<tspan x="' + p.x + '" dy="' + (gi === 0 ? 0 : '9px') + '">' + esc(gName) + '</tspan>';
                  });
                  svgInner += '</text>';
                }
                svgInner += '<text x="' + p.x + '" y="' + (H - 13) + '" text-anchor="middle" font-size="8" style="fill:#64748b;font-family:monospace;font-weight:700">' + d.dayNum + '</text>';
                svgInner += '</g>';
              });

              var dTable = '<table class="w-full text-left border-collapse annual-table-animate">' +
                '<thead class="table-header-group"><tr class="bg-slate-900 text-white">' +
                '<th class="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">Date</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Day</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Logs</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Yield Pts</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Target %</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Goals</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Debit</th>' +
                '<th class="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Credit</th>' +
                '<th class="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Net Flow</th>' +
                '</tr></thead><tbody class="divide-y divide-slate-100 text-[8.5px] tabular-nums">';

              days.forEach(function(d, idx) {
                var hasG = d.achievedGoals && d.achievedGoals.length > 0;
                var gStr = hasG ? d.achievedGoals.map(function(g) { return esc(g.name) + ' (+' + g.points + ' pts)'; }).join(' || ') : '';
                var pct = d.points;
                var effCls = pct >= 100 ? 'text-emerald-600' : pct >= 50 ? 'text-blue-600' : d.count > 0 ? 'text-slate-600' : 'text-slate-300';
                var netCls = d.net < 0 ? 'text-red-600' : d.net > 0 ? 'text-emerald-600' : 'text-slate-400';
                var dayLabel = String(d.dayNum).padStart(2, '0') + ' ' + d.monthShort + ' (' + d.weekdayShort + ')';
                dTable += '<tr style="animation-delay:' + (idx * 10) + 'ms" data-annual-date="' + d.fullDate + '" data-day-label="' + esc(dayLabel) + '" data-points="' + d.points + '" data-goals-tooltip="' + gStr + '" class="cursor-pointer transition-colors hover:bg-indigo-50/50 ' + (d.count === 0 ? 'opacity-60' : '') + '">' +
                  '<td class="px-2.5 py-1 font-bold text-slate-900">' + String(d.dayNum).padStart(2, '0') + ' ' + d.monthShort + '</td>' +
                  '<td class="px-2 py-1 text-center text-slate-500 font-mono">' + d.weekdayShort + '</td>' +
                  '<td class="px-2 py-1 text-center text-slate-700 font-medium">' + (d.count > 0 ? d.count : '—') + '</td>' +
                  '<td class="px-2 py-1 text-right font-bold ' + (d.points > 0 ? 'text-slate-950' : d.points < 0 ? 'text-red-600' : 'text-slate-400') + '">' + fmtPts(d.points) + '</td>' +
                  '<td class="px-2 py-1 text-center"><span class="font-semibold ' + effCls + '">' + pct + '%</span></td>' +
                  '<td class="px-2 py-1 text-center font-semibold text-emerald-600">' + (hasG ? d.achievedGoals.length + ' ★' : '—') + '</td>' +
                  '<td class="px-2 py-1 text-right text-red-600">' + (d.debit > 0 ? '-' + d.curr + fmtPts(d.debit) : '—') + '</td>' +
                  '<td class="px-2 py-1 text-right text-emerald-600">' + (d.credit > 0 ? '+' + d.curr + fmtPts(d.credit) : '—') + '</td>' +
                  '<td class="px-2.5 py-1 text-right font-bold ' + netCls + '">' + ((d.debit > 0 || d.credit > 0) ? (d.net < 0 ? '-' : '+') + d.curr + fmtPts(Math.abs(d.net)) : '—') + '</td>' +
                  '</tr>';
              });

              var mNetCls = monthObj.net < 0 ? 'text-rose-300' : monthObj.net > 0 ? 'text-emerald-300' : 'text-slate-300';
              dTable += '</tbody><tfoot><tr class="bg-slate-900 text-white text-[8.5px] font-bold tabular-nums">' +
                '<td class="px-2.5 py-1.5 uppercase tracking-wider" colspan="2">' + esc(monthObj.fullName) + ' Total (' + monthObj.activeDays + '/' + monthObj.daysCount + ' Active)</td>' +
                '<td class="px-2 py-1.5 text-center">' + monthObj.count + '</td>' +
                '<td class="px-2 py-1.5 text-right">' + fmtPts(monthObj.points) + '</td>' +
                '<td class="px-2 py-1.5 text-center">' + monthObj.pct.toFixed(1) + '%</td>' +
                '<td class="px-2 py-1.5 text-center text-emerald-300">' + (monthObj.achievedGoals.length > 0 ? monthObj.achievedGoals.length + ' ★' : '—') + '</td>' +
                '<td class="px-2 py-1.5 text-right text-rose-300">' + (monthObj.debit > 0 ? '-' + monthObj.curr + fmtPts(monthObj.debit) : '—') + '</td>' +
                '<td class="px-2 py-1.5 text-right text-emerald-300">' + (monthObj.credit > 0 ? '+' + monthObj.curr + fmtPts(monthObj.credit) : '—') + '</td>' +
                '<td class="px-2.5 py-1.5 text-right ' + mNetCls + '">' + ((monthObj.debit > 0 || monthObj.credit > 0) ? (monthObj.net < 0 ? '-' : '+') + monthObj.curr + fmtPts(Math.abs(monthObj.net)) : '—') + '</td>' +
                '</tr></tfoot></table>';
              tableWrap.innerHTML = dTable;
            }

            // Re-trigger SVG draw animation cleanly by forcing a fresh clone/reflow
            svgEl.innerHTML = svgInner;
            svgEl.classList.remove('annual-proj-reanim');
            void svgEl.getBoundingClientRect();
            svgEl.classList.add('annual-proj-reanim');
          }

          sel.addEventListener('change', function() {
            renderProjection(sel.value);
          });
        })();
      </script>
    </body>
    </html>
  `;

    if (previousSearch) setSearchQuery(previousSearch);
    if (previousMonthFilter !== 'ALL') setMonthFilter(previousMonthFilter);
    if (previousProjectionMonth !== 'ALL') setProjectionMonth(previousProjectionMonth);

    const fileName = `SoloDiary-Annual-${userName || 'User'}-${selectedYear}.html`;

    try {
      if (Capacitor.isNativePlatform()) {
        try {
          const blob = new Blob([htmlContent], { type: 'text/html' });
          const base64Data = await blobToBase64(blob);

          const savedFile = await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Documents,
          });

          await Share.share({
            title: 'SoloDiary Annual HTML Report',
            text: `SoloDiary Annual Report - FY ${selectedYear}`,
            url: savedFile.uri,
            dialogTitle: 'Share or Save Annual Report',
          });
        } catch (nativeErr: any) {
          if (nativeErr?.message !== 'Share canceled') {
            try {
              const blob = new Blob([htmlContent], { type: 'text/html' });
              const base64Data = await blobToBase64(blob);
              const savedFile = await Filesystem.writeFile({
                path: fileName,
                data: base64Data,
                directory: Directory.Documents,
              });
              await FileOpener.openFile({
                path: savedFile.uri,
                mimeType: 'text/html',
              });
            } catch (fallbackErr) {
              console.error('Android Annual HTML fallback failed:', fallbackErr);
              alert('Could not save annual HTML report.');
            }
          }
        }
        return;
      }

      htmlDownloadFallback(htmlContent, fileName);
    } catch (err) {
      console.error('Annual HTML Export failed:', err);
      htmlDownloadFallback(htmlContent, fileName);
    }
    } finally {
      if (didForceOriginal) setForceOriginalForExport(false);
      if (didTempMount) setTempExportMount(false);
      setExportBusy(null);
    }
  };

  const closeDesktop = useCallback(() => {
    setIsClosingDesktop(true);
    setTimeout(() => {
      onDesktopChange(false);
      setIsClosingDesktop(false);
    }, 300);
  }, [onDesktopChange]);

  useEffect(() => {
    onFullscreenChange?.(isDesktop);
    if (isDesktop) {
      document.body.style.overflow = 'hidden';
      document.body.dataset.disableSwipeNav = 'true';
    } else if (!document.getElementById('report-wrapper')?.classList.contains('desktop-view-active')) {
      document.body.style.overflow = '';
      delete document.body.dataset.disableSwipeNav;
    }
    return () => {
      if (isDesktop) {
        onFullscreenChange?.(false);
        document.body.style.overflow = '';
        delete document.body.dataset.disableSwipeNav;
      }
    };
  }, [isDesktop, onFullscreenChange]);

  // Pinch-to-zoom for Android APK desktop view
  useEffect(() => {
    if (!isDesktop) return;
    const container = reportWrapperRef.current;
    if (!container) return;
    const report = printableReportRef.current;
    if (!report) return;

    let currentScale = window.innerWidth / 1024;
    report.style.transform = `scale(${currentScale})`;
    let startDist = 0;
    let startScale = currentScale;

    const getDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        startDist = getDistance(e.touches[0], e.touches[1]);
        startScale = currentScale;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dist = getDistance(e.touches[0], e.touches[1]);
        const ratio = dist / startDist;
        currentScale = Math.min(Math.max(startScale * ratio, 0.15), 1.5);
        report.style.transform = `scale(${currentScale})`;
      }
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
    };
  }, [isDesktop, renderOriginal]);

  // Annual SVG Chart geometry (12 months)
  const chartMaxPoints = useMemo(() => {
    return Math.max(...monthlyBreakdown.map(m => m.points), 3100);
  }, [monthlyBreakdown]);

  const svgWidth = 800;
  const svgHeight = 230;
  const svgPadX = 44;
  const svgPadTop = 44;
  const svgPadBottom = 34;
  const plotHeight = svgHeight - svgPadTop - svgPadBottom;

  const monthlySvgPoints = useMemo(() => {
    return monthlyBreakdown.map((m, idx) => {
      const x = svgPadX + (idx * (svgWidth - svgPadX * 2)) / 11;
      const y = svgHeight - svgPadBottom - (m.points * plotHeight) / chartMaxPoints;
      return { ...m, x, y };
    });
  }, [monthlyBreakdown, chartMaxPoints, plotHeight]);

  const polylineStr = useMemo(() => {
    return monthlySvgPoints.map(p => `${p.x},${p.y}`).join(' ');
  }, [monthlySvgPoints]);

  const baselineY = svgHeight - svgPadBottom - (3000 * plotHeight) / chartMaxPoints;

  // Selected month daily geometry (when projectionMonth !== 'ALL')
  const selectedProjectionMonthMeta = useMemo(() => {
    if (projectionMonth === 'ALL') return null;
    return monthlyBreakdown.find(m => m.monthNum === projectionMonth) || null;
  }, [projectionMonth, monthlyBreakdown]);

  const selectedMonthDailyPoints = useMemo(() => {
    if (projectionMonth === 'ALL') return [];
    const days = allMonthsDailyData[projectionMonth] || [];
    if (!days.length) return [];
    const maxPts = Math.max(...days.map(d => d.points), 150);
    const denom = Math.max(days.length - 1, 1);
    return days.map((d, idx) => ({
      ...d,
      x: svgPadX + (idx * (svgWidth - svgPadX * 2)) / denom,
      y: svgHeight - svgPadBottom - (d.points * plotHeight) / maxPts,
      maxPts,
    }));
  }, [projectionMonth, allMonthsDailyData, plotHeight]);

  const selectedMonthPolylineStr = useMemo(() => {
    return selectedMonthDailyPoints.map(p => `${p.x},${p.y}`).join(' ');
  }, [selectedMonthDailyPoints]);

  const selectedMonthBaselineY = useMemo(() => {
    const maxPts = selectedMonthDailyPoints[0]?.maxPts || 150;
    return svgHeight - svgPadBottom - (100 * plotHeight) / maxPts;
  }, [selectedMonthDailyPoints, plotHeight]);

  return (
    <>
      {!isDesktop && !hideControls && (
        <div
          onClick={handleCardPreviewClick}
          role="button"
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleCardPreviewClick();
            }
          }}
          className={`group relative col-span-1 order-4 w-full rounded-2xl overflow-hidden cursor-pointer select-none transition-all duration-200 active:scale-[0.985] border shadow-lg no-print flex flex-col justify-between p-2.5 sm:p-4 min-h-[210px] sm:min-h-[250px] ${
            isPreviewOpen && isActiveReport
              ? 'border-indigo-500 ring-2 ring-indigo-500/35'
              : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400/70'
          }`}
        >
          {/* Backdrop Image */}
          <img
            src={BGSDReport}
            alt="Annual Report Background"
            className="absolute inset-0 w-full h-full object-cover blur-[4px] scale-105 block pointer-events-none hue-rotate-30"
          />

          {/* Contrast Scrim */}
          <div className="absolute inset-0 bg-indigo-950/55 dark:bg-slate-950/65 backdrop-blur-[1px] pointer-events-none" />

          {/* Shimmer sweep */}
          <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_2.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

          {/* Subtle Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden">
            <span className="text-[48px] sm:text-[78px] font-black text-white/10 tracking-[-0.04em] rotate-[-18deg] leading-none">
              ANNUAL
            </span>
          </div>

          {/* Top Row: Identity + FY Year Picker right on the image */}
          <div className="relative z-10 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <div className="p-1.5 sm:p-2 bg-indigo-600 rounded-xl text-white shadow-md shrink-0">
                  <CalendarRange size={16} className="sm:w-5 sm:h-5" strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-base font-black uppercase tracking-tight text-white leading-tight truncate">
                    Annual Report
                  </h2>
                  <p className="text-[8px] sm:text-[10px] font-semibold text-indigo-200/90 uppercase tracking-wider truncate">
                    FY PDF · HTML · PNG
                  </p>
                </div>
              </div>

              {isPreviewOpen && isActiveReport && (
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-indigo-500 text-white shrink-0">
                  Open
                </span>
              )}
            </div>

            {/* FY Selection Picker integrated directly on card */}
            <div
              onClick={e => e.stopPropagation()}
              className="flex items-center justify-between gap-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-2 sm:px-2.5 py-1 rounded-xl border border-white/40 dark:border-slate-700 shadow-sm"
            >
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 shrink-0">
                Annual Year
              </span>

              <select
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                aria-label="Select Annual Report Year"
                className="bg-transparent text-slate-800 dark:text-slate-100 font-bold outline-none text-[10px] sm:text-xs cursor-pointer text-right shrink-0"
              >
                {yearsList.map(y => (
                  <option key={y} value={y.toString()} className="dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    {y}{yearsWithData.has(y) ? ' •' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Center Interactive Preview Prompt */}
          <div className="relative z-10 flex flex-col items-center justify-center py-2.5 sm:py-3 text-center">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-xl shadow-indigo-600/30 group-hover:scale-105 transition-transform mb-1.5">
              {isPreviewOpen && isActiveReport ? (
                <EyeOff size={20} className="text-white sm:w-6 sm:h-6" />
              ) : (
                <FileChartColumn size={20} className="text-white sm:w-6 sm:h-6" />
              )}
            </div>
            <p className="text-[11px] sm:text-sm font-black text-white uppercase tracking-tight leading-tight">
              {isPreviewOpen && isActiveReport ? 'Hide Preview' : 'Preview Report'}
            </p>
            <p className="text-[8px] sm:text-[10px] text-indigo-100 font-bold uppercase tracking-widest mt-0.5">
              {selectedYear} · Tap to View
            </p>
            <div
              onClick={e => e.stopPropagation()}
              onKeyDown={e => e.stopPropagation()}
              className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-950/55 border border-white/20 backdrop-blur-sm"
            >
              <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-slate-100 whitespace-nowrap">
                Lite Preview
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isLitePreview}
                aria-label="Toggle Lite Annual Preview"
                onClick={e => {
                  e.stopPropagation();
                  setIsLitePreview(prev => !prev);
                }}
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  isLitePreview ? 'bg-emerald-500' : 'bg-slate-500/70'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                    isLitePreview ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span
                className={`text-[7px] sm:text-[8px] font-black uppercase tracking-wider ${
                  isLitePreview ? 'text-emerald-300' : 'text-slate-300'
                }`}
              >
                {isLitePreview ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>

          {/* Bottom Export Buttons directly on card */}
<div
  onClick={e => e.stopPropagation()}
  className="relative z-10 grid grid-cols-3 gap-1 sm:gap-2"
>
  <button
    type="button"
    disabled={!!exportBusy}
    onClick={handlePrintReport}
    className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 bg-blue-600 hover:bg-blue-700 text-white py-1.5 sm:py-2 px-1.5 rounded-xl font-bold shadow-md transition-all active:scale-95 text-[9px] sm:text-[10px] uppercase tracking-tight disabled:opacity-60"
  >
    {exportBusy === 'pdf' ? <Loader2 size={12} className="animate-spin" /> : <Printer size={12} className="sm:w-3.5 sm:h-3.5" />}
    <span>PDF</span>
  </button>

  <button
    type="button"
    disabled={!!exportBusy}
    onClick={handleWebReport}
    className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 sm:py-2 px-1.5 rounded-xl font-bold shadow-md transition-all active:scale-95 text-[9px] sm:text-[10px] uppercase tracking-tight disabled:opacity-60"
  >
    {exportBusy === 'html' ? <Loader2 size={12} className="animate-spin" /> : <FileCode2 size={12} className="sm:w-3.5 sm:h-3.5" />}
    <span>HTML</span>
  </button>

  <button
    type="button"
    disabled={!!exportBusy}
    onClick={handleImageReport}
    className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 bg-pink-600 hover:bg-pink-700 text-white py-1.5 sm:py-2 px-1.5 rounded-xl font-bold shadow-md transition-all active:scale-95 text-[9px] sm:text-[10px] uppercase tracking-tight disabled:opacity-60"
  >
    {exportBusy === 'png' ? <Loader2 size={12} className="animate-spin" /> : <ImageDown size={12} className="sm:w-3.5 sm:h-3.5" />}
    <span>PNG</span>
  </button>
</div>
        </div>
      )}

      {isReportMounted && (
        <div
          ref={reportWrapperRef}
          id="annual-report-wrapper"
          className={
            isDesktop
              ? `desktop-view-active${isClosingDesktop ? ' desktop-view-closing' : ''}`
              : isPreviewOpen
                ? 'col-span-2 order-5 w-full max-w-[850px] mx-auto block'
                : 'fixed -left-[12000px] top-0 w-[210mm] pointer-events-none z-[-1]'
          }
        >
          {isPreviewOpen && !isDesktop && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 mb-3 shadow-sm no-print">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarRange size={16} className="text-indigo-600 shrink-0" />
                <span className="text-xs font-black uppercase tracking-tight text-slate-800 dark:text-white truncate">
                  Annual Report Preview · {selectedYear}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    Lite Preview
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isLitePreview}
                    aria-label="Toggle Lite Annual Preview"
                    onClick={() => setIsLitePreview(prev => !prev)}
                    className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                      isLitePreview ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                        isLitePreview ? 'translate-x-3.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <span
                    className={`text-[9px] font-black uppercase ${
                      isLitePreview ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isLitePreview ? 'ON' : 'OFF'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onPreviewToggle?.()}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold uppercase tracking-wider transition-colors"
                >
                  <X size={13} />
                  <span>Close Preview</span>
                </button>
              </div>
            </div>
          )}
          {renderOriginal ? (
          <>
          {/* PRINTABLE ANNUAL TRANSCRIPT AREA */}
          <div
            ref={printableReportRef}
            id="annual-printable-report"
            className="antialiased font-medium bg-white p-10 print:p-6 text-slate-900 min-h-[297mm] w-[210mm] flex flex-col mx-auto shadow-lg border border-slate-100 overflow-hidden"
          >
            {/* 1. Document Header (Familiar Identity Lockup) */}
            <div className="flex justify-between items-start border-b-[3px] border-slate-950 pb-4 print:pb-3 mb-6 print:mb-4 print-section">
              <div className="flex items-center gap-2.5 p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                <div className="w-12 h-12 bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 100 100"
                    width="100%"
                    height="100%"
                    className="w-full h-full object-cover"
                  >
                    <rect width="100" height="100" fill={getAvatarColor(userName)} />
                    <text
                      x="50%"
                      y="50%"
                      fontFamily="ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
                      fontSize="44"
                      fontWeight="500"
                      fill="#ffffff"
                      textAnchor="middle"
                      dominantBaseline="central"
                      letterSpacing="1"
                    >
                      {getUserInitials(userName)}
                    </text>
                  </svg>
                </div>

                <div className="text-left space-y-0.5">
                  <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-slate-900">
                    PRINCIPAL: {userName.toUpperCase()}
                  </p>
                  <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-emerald-600">
                    ANNUAL: {selectedYear} (JAN – DEC)
                  </p>
                  <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-indigo-600">
                    STATUS: {rankSpaceName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-right">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tighter leading-none mb-0.5">SOLODIARY</h1>
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                    <span className="text-blue-500">Think.</span>{' '}
                    <span className="text-green-500">Write.</span>{' '}
                    <span className="text-pink-500">Grow.</span>
                  </p>
                  <p className="text-[7px] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                    Annual Chronicle • Year {selectedYear}
                  </p>
                </div>
                <div
                  className="w-[55px] h-[55px] bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover"
                  dangerouslySetInnerHTML={{ __html: cleanSolodiarySvg }}
                />
              </div>
            </div>

            {/* 2. Annual Executive Overview Module */}
            <div className="mb-7 print:mb-4 print-section">
              <div className="flex justify-between items-end mb-4">
                <div className="space-y-0.5">
                  <p className="text-base font-semibold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                   Annual ({selectedYear}) Overview
                    <TrendingUp size={16} className="text-indigo-600" />
                  </p>
                  <h3 className="text-4xl font-semibold text-slate-900 leading-none tracking-tighter tabular-nums">
                    {userYearPoints.toLocaleString()} /{' '}
                    <span className="font-black text-slate-300">{annualTargetBase.toLocaleString()}</span>
                  </h3>
                  <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-[0.1em]">
                    Annual Points Earned <span className="text-black font-black">vs</span> {totalYearDays}-Day Baseline
                  </p>
                </div>

                <div className="flex gap-2">
                  <div className="shadow-sm bg-slate-950 text-white px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[92px]">
                    <span className="text-2xl font-semibold leading-none tabular-nums">
                      {yearProgressPct.toFixed(1)}%
                    </span>
                    <span className="text-[8px] uppercase font-semibold opacity-60 mt-1 tracking-widest">
                      Efficiency
                    </span>
                  </div>
                  <div className="shadow-sm border-[2px] border-slate-950 text-slate-950 px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[92px]">
                    <span className="text-2xl font-semibold leading-none tabular-nums">
                      {activeDaysCount}/{totalYearDays}
                    </span>
                    <span className="text-[8px] uppercase font-semibold opacity-50 mt-1 tracking-widest">
                      Active Days
                    </span>
                  </div>
                  <div className="shadow-sm border-[2px] border-indigo-600 text-indigo-700 bg-indigo-50/40 px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[78px]">
                    <span className="text-2xl font-semibold leading-none">{annualGrade}</span>
                    <span className="text-[8px] uppercase font-semibold opacity-70 mt-1 tracking-widest">
                      Grade
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-full h-5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-0.5 shadow-sm mb-3">
                <div
                  className="h-full bg-gradient-to-r from-slate-950 via-indigo-700 to-blue-600 rounded-full transition-all duration-1000"
                  style={{ width: `${Math.min(yearProgressPct, 100)}%` }}
                />
              </div>

              {/* Quick 4-Card Annual Highlights Strip */}
              <div className="grid grid-cols-4 gap-2.5">
                <div className="relative overflow-hidden p-2.5 rounded-xl border border-pink-200/80 bg-gradient-to-br from-white via-white to-pink-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                  <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-pink-500 pointer-events-none">
                    <FileBraces size={42} strokeWidth={1.75} />
                  </div>
                  <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                    <FileBraces size={14} className="text-pink-500 shrink-0" /> Total Year Logs
                  </p>
                  <p className="relative z-10 text-sx font-black text-slate-950 tabular-nums mt-1 leading-none">
                    {currentYearEntries.length.toLocaleString()}{' '}
                    <span className="text-[9px] font-semibold text-pink-600">({activeMonthsCount}/12 mo)</span>
                  </p>
                </div>

                <div className="relative overflow-hidden p-2.5 rounded-xl border border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                  <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-amber-500 pointer-events-none">
                    <Flame size={42} strokeWidth={1.75} />
                  </div>
                  <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                    <Flame size={14} className="text-amber-500 shrink-0" /> Longest Streak
                  </p>
                  <p className="relative z-10 text-sx font-black text-slate-950 tabular-nums mt-1 leading-none">
                    {longestStreak} Days{' '}
                    <span className="text-[9px] font-semibold text-amber-600">({consistencyPct.toFixed(0)}%)</span>
                  </p>
                </div>

                <div className="relative overflow-hidden p-2.5 rounded-xl border border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                  <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-indigo-500 pointer-events-none">
                    <Trophy size={42} strokeWidth={1.75} />
                  </div>
                  <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                    <Trophy size={14} className="text-indigo-500 shrink-0" /> Peak Month
                  </p>
                  <p className="relative z-10 text-sx font-black text-slate-950 tabular-nums mt-1 leading-none truncate">
                    {peakMonth && peakMonth.points > 0 ? (
                      <>
                        {peakMonth.shortName}{' '}
                        <span className="text-[9px] font-semibold text-indigo-600">
                          ({peakMonth.points.toLocaleString()})
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </p>
                </div>

                <div className="relative overflow-hidden p-2.5 rounded-xl border border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                  <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-emerald-500 pointer-events-none">
                    <CalendarCheck size={42} strokeWidth={1.75} />
                  </div>
                  <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                    <CalendarCheck size={14} className="text-emerald-600 shrink-0" /> Active Day Avg
                  </p>
                  <p className="relative z-10 text-sx font-black text-slate-950 tabular-nums mt-1 leading-none">
                    {avgPointsPerActiveDay} PTS{' '}
                    <span className="text-[9px] font-semibold text-emerald-600">/ day</span>
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Annual Data Matrix Module (12-Month Dark Matrix + Financial & Yield Cards) */}
            <div className="grid grid-cols-2 lg:grid-cols-2 gap-6 print:gap-4 mb-8 print:mb-4 items-stretch print-section">
              {/* Left: Dark 12-Month Command Matrix (mirrors Monthly CalendarView card aesthetic) */}
              <div
                className="bg-slate-800/95 rounded-2xl border border-slate-700/80 p-4 flex flex-col justify-between shadow-lg"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                <div className="flex items-center justify-between mb-3">
                  <CalendarDays size={28} className="text-indigo-500" />
                  <div className="text-center">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                      {selectedYear} Month Matrix
                    </h4>
                    <p className="text-[8px] text-slate-400 uppercase tracking-widest">
                      Tap month to jump to diary log
                    </p>
                  </div>
                  <div className="text-[9px] text-center font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 tabular-nums">
                    <p>{activeMonthsCount} / 12</p> 
                    <span>Active</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 flex-1">
                  {monthlyBreakdown.map(m => {
                    const isMonthFocused = focusedMonth === m.monthNum;
                    const isPeak = peakMonth && peakMonth.points > 0 && peakMonth.monthNum === m.monthNum;
                    const monthCurr = getCurrencySymbol(getAggregateCurrencyDisplay(m.entries));
                    const goalsTooltipStr = m.achievedGoals.map(g => `${g.name} (+${g.points})`).join(' || ');
                    return (
                      <button
                        key={m.monthNum}
                        type="button"
                        data-annual-month-jump={m.monthNum}
                        data-cal-tooltip="true"
                        data-day-label={`${m.fullName} ${selectedYear}`}
                        data-points={m.points}
                        data-active-days={m.activeDays}
                        data-logs-count={m.count}
                        data-debit={m.debit}
                        data-credit={m.credit}
                        data-currency={monthCurr}
                        data-goals-tooltip={goalsTooltipStr}
                        onClick={() => scrollToMonthInLedger(m.monthNum)}
                        onMouseEnter={e =>
                          setMonthTileTooltip({
                            x: e.clientX,
                            y: e.clientY,
                            title: `${m.fullName} ${selectedYear}`,
                            points: m.points,
                            activeDays: m.activeDays,
                            count: m.count,
                            debit: m.debit,
                            credit: m.credit,
                            currency: monthCurr,
                            goals: m.achievedGoals,
                          })
                        }
                        onMouseMove={e =>
                          setMonthTileTooltip(prev => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null))
                        }
                        onMouseLeave={() => setMonthTileTooltip(null)}
                        className={`annual-month-tile text-left p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                          isMonthFocused
                            ? 'active-month bg-blue-600/35 border-blue-400 ring-1 ring-blue-300'
                            : m.count > 0
                              ? 'bg-slate-900/75 border-slate-700/70 hover:border-blue-400/70'
                              : 'bg-slate-900/35 border-slate-700/30 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-black tracking-wider text-white">{m.shortName}</span>
                          <div className="flex items-center gap-0.5">
                            {isPeak && <Trophy size={8} className="text-amber-400" />}
                            {m.achievedGoals.length > 0 && (
                              <Star size={8} className="text-emerald-400 fill-emerald-400" />
                            )}
                          </div>
                        </div>

                        <div className="my-1">
                          <p className="text-[11px] font-bold text-white tabular-nums leading-tight">
                            {m.points.toLocaleString()}
                            <span className="text-[7px] text-slate-400 font-normal ml-0.5">pts</span>
                          </p>
                          <p className="text-[7px] text-slate-400 tabular-nums">
                            {m.activeDays}d · {m.count} logs
                          </p>
                        </div>

                        <div className="w-full h-1 bg-slate-700/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              m.pct >= 80
                                ? 'bg-emerald-400'
                                : m.pct >= 40
                                  ? 'bg-blue-400'
                                  : m.points > 0
                                    ? 'bg-indigo-400'
                                    : 'bg-slate-600'
                            }`}
                            style={{ width: `${Math.min(m.pct, 100)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Annual Yield, Peak Day, Goals & Finance Stack */}
              <div className="space-y-3 flex flex-col justify-between h-full">
                <div className="p-4 border-[2px] border-slate-950 rounded-xl bg-white flex flex-col justify-center relative overflow-hidden shadow-lg">
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900">
                    <Zap size={40} />
                  </div>
                  <p className="text-[9px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest">
                    Year Net Yield ({selectedYear})
                  </p>
                  <p className="text-3xl font-bold text-slate-950 tracking-tighter tabular-nums">
                    {userYearPoints.toLocaleString()} PTS
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Best Single Day Card */}
                  <div
                    onClick={() => bestDay && scrollToDateInLedger(bestDay.dateStr)}
                    data-annual-date={bestDay?.dateStr || ''}
                    className={`p-3.5 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden shadow-lg ${
                      bestDay ? 'cursor-pointer hover:scale-[1.02] transition-transform' : ''
                    }`}
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                      <Award size={36} />
                    </div>
                    <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                      <Award size={10} className="text-blue-500 inline mr-1" /> Peak Day
                    </p>
                    <p className="text-base font-bold text-slate-950 relative z-10 tabular-nums leading-tight">
                      {bestDay ? `${bestDay.points} PTS` : '—'}
                    </p>
                    <p className="text-[7px] font-semibold text-slate-400 uppercase relative z-10">
                      {bestDay ? bestDay.formatted : 'No logs'}
                    </p>
                  </div>

                  {/* Annual Goals Card */}
                  <div
                    data-annual-finance-toggle="goals"
                    onClick={() => handleFinanceToggle('goals')}
                    className={`p-3.5 rounded-xl flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden shadow-lg ${
                      financeHighlight === 'goals'
                        ? 'bg-purple-100 border-2 border-purple-400 ring-2 ring-purple-200'
                        : 'bg-white border-[2px] border-slate-950'
                    }`}
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                      <Target size={36} />
                    </div>
                    <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                      <Target size={10} className="text-purple-500 inline mr-1" /> Year Goals
                    </p>
                    <p className="text-base font-bold text-slate-950 relative z-10 tabular-nums leading-tight">
                      {achievedAnnualGoals.length} / {annualGoals.length}
                    </p>
                    <p className="text-[7px] font-semibold text-purple-600 uppercase relative z-10">
                      {annualGoals.length > 0
                        ? `${Math.round((achievedAnnualGoals.length / annualGoals.length) * 100)}% Achieved`
                        : 'No goals'}
                    </p>
                  </div>
                </div>

                {/* Annual Finance Net + Debit/Credit */}
                <div className="space-y-2.5">
                  <div
                    data-annual-finance-toggle="net"
                    onClick={() => handleFinanceToggle('net')}
                    className={`p-4 border-[2px] rounded-xl flex flex-col justify-center relative overflow-hidden shadow-lg transition-all duration-300 cursor-pointer hover:scale-[1.02] active:scale-95 ${
                      financeHighlight === 'net'
                        ? 'border-amber-500 ring-2 ring-amber-200 bg-amber-50'
                        : isNegative
                          ? 'border-red-500 bg-white'
                          : 'border-emerald-500 bg-white'
                    }`}
                  >
                    <div
                      className={`absolute top-0 right-0 p-2 opacity-10 ${
                        isNegative ? 'text-red-900' : 'text-emerald-900'
                      }`}
                    >
                      <Landmark size={38} />
                    </div>
                    <p
                      className={`text-[9px] font-semibold uppercase mb-0.5 tracking-widest ${
                        isNegative ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      Annual Net Cashflow
                    </p>
                    <p
                      className={`text-2xl [overflow-wrap:anywhere] font-bold tracking-tighter tabular-nums ${
                        isNegative ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {isNegative ? '- ' : '+ '}
                      {getCurrencySymbol(getAggregateCurrencyDisplay(currentYearEntries))}{' '}
                      {Math.abs(netAmount).toLocaleString()}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div
                      data-annual-finance-toggle="debit"
                      onClick={() => handleFinanceToggle('debit')}
                      className={`shadow-lg p-3.5 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden ${
                        financeHighlight === 'debit'
                          ? 'bg-red-100 border-2 border-red-400 ring-2 ring-red-200'
                          : 'bg-red-50/50 border border-red-100'
                      }`}
                    >
                      <div className="absolute top-0 right-0 p-2 opacity-10 text-red-900 pointer-events-none">
                        <Banknote size={36} />
                      </div>
                      <p className="text-[8px] font-semibold uppercase text-red-500 mb-0.5 tracking-widest relative z-10">
                        <Banknote size={10} className="inline mr-1" /> Annual Debit
                      </p>
                      <p className="text-base font-semibold text-red-600 relative z-10 tabular-nums">
                        {getCurrencySymbol(getAggregateCurrencyDisplay(currentYearEntries))}{' '}
                        {totalDebitAmt.toLocaleString()}
                      </p>
                    </div>

                    <div
                      data-annual-finance-toggle="credit"
                      onClick={() => handleFinanceToggle('credit')}
                      className={`shadow-lg p-3.5 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden ${
                        financeHighlight === 'credit'
                          ? 'bg-emerald-100 border-2 border-emerald-400 ring-2 ring-emerald-200'
                          : 'bg-emerald-50/50 border border-emerald-100'
                      }`}
                    >
                      <div className="absolute top-0 right-0 p-2 opacity-10 text-emerald-900 pointer-events-none">
                        <Banknote size={36} />
                      </div>
                      <p className="text-[8px] font-semibold uppercase text-emerald-600 mb-0.5 tracking-widest relative z-10">
                        <Banknote size={10} className="inline mr-1" /> Annual Credit
                      </p>
                      <p className="text-base font-semibold text-emerald-600 relative z-10 tabular-nums">
                        {getCurrencySymbol(getAggregateCurrencyDisplay(currentYearEntries))}{' '}
                        {totalCreditAmt.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4A. Annual Variance Projection Curve (stays neatly with Page 1 without blank gap) */}
            <div className="mb-5 print:mb-4 print-section">
              <div className="flex items-center justify-between gap-2 mb-3 print:mb-2">
                <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 print-heading-sticky m-0">
                  <ChartLine size={16} strokeWidth={3} className="text-purple-600 shrink-0" />
                  <span id="annual-projection-heading-text">
                    {projectionMonth === 'ALL'
                      ? `Annual Variance Projection (Jan – Dec ${selectedYear})`
                      : `Variance Projection (${selectedProjectionMonthMeta?.fullName || ''} ${selectedYear})`}
                  </span>
                </h3>

                <select
                  id="annual-projection-month-select"
                  value={projectionMonth}
                  onChange={e => setProjectionMonth(e.target.value)}
                  className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg border border-slate-300 bg-white text-slate-800 shadow-sm outline-none focus:border-indigo-500 cursor-pointer transition-colors"
                  title="Filter projection graph & table by month"
                >
                  <option value="ALL">All Months</option>
                  {MONTHS.map(m => (
                    <option key={m.v} value={m.v}>
                      {m.l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border border-slate-100 py-2.5 rounded-xl shadow-md bg-slate-50/50 relative">
                <div className="flex items-center justify-between px-4 mb-2">
                  <ChartNetwork size={16} className="text-purple-400" />
                  <span
                    id="annual-projection-subtitle"
                    className="flex-1 text-[8px] pl-1 font-bold uppercase tracking-[0.3em] text-slate-400"
                  >
                    {projectionMonth === 'ALL'
                      ? `12-Month Yield Curve (${selectedYear})`
                      : `${selectedProjectionMonthMeta?.fullName || ''} ${selectedYear} Daily Yield Curve (${selectedMonthDailyPoints.length} Days)`}
                  </span>
                  <div
                    id="annual-projection-target-badge"
                    className="text-[7px] text-slate-100 uppercase tracking-widest bg-slate-600/70 px-2 py-0.5 rounded-full mr-2"
                  >
                    {projectionMonth === 'ALL' ? 'Monthly Target ~3,000 Pts' : 'Daily Target ~100 Pts'}
                  </div>
                  <button
                    type="button"
                    onClick={e => {
                      e.preventDefault();
                      setShowLabels(!showLabels);
                    }}
                    data-annual-toggle-labels
                    className="w-8 flex justify-end text-slate-400 hover:text-blue-500 transition-colors"
                    title={showLabels ? 'Hide Labels' : 'Show Labels'}
                  >
                    {showLabels ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </div>

                {/* Animated LineGraph SVG (12-Month or Selected Month Daily) */}
                <div className={`annual-linegraph-container w-full px-2 ${showLabels ? '' : 'annual-goal-labels-hidden'}`}>
                  <svg
                    id="annual-projection-svg"
                    key={`proj-svg-${selectedYear}-${projectionMonth}`}
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className="w-full h-auto"
                  >
                    <defs>
                      <linearGradient id="annualLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {/* Reference horizontal gridline */}
                    <line
                      x1={svgPadX}
                      y1={svgHeight - svgPadBottom}
                      x2={svgWidth - svgPadX}
                      y2={svgHeight - svgPadBottom}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />

                    {projectionMonth === 'ALL' ? (
                      <>
                        <line
                          x1={svgPadX}
                          y1={baselineY}
                          x2={svgWidth - svgPadX}
                          y2={baselineY}
                          stroke="#94a3b8"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity="0.55"
                        />

                        {/* Area fill */}
                        <path
                          className="annual-area-fade"
                          d={`M ${svgPadX},${svgHeight - svgPadBottom} L ${polylineStr} L ${svgWidth - svgPadX},${svgHeight - svgPadBottom} Z`}
                          fill="url(#annualLineGrad)"
                        />

                        {/* Curve */}
                        <polyline
                          className="annual-curve-draw"
                          fill="none"
                          stroke="#4f46e5"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polylineStr}
                        />

                        {/* Month Points */}
                        {monthlySvgPoints.map((p, idx) => {
                          const hasGoals = p.achievedGoals.length > 0;
                          const goalsTooltipStr = hasGoals
                            ? p.achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
                            : '';
                          return (
                            <g
                              key={p.monthNum}
                              data-annual-month-jump={p.monthNum}
                              data-day-label={`${p.fullName} ${selectedYear}`}
                              data-points={p.points}
                              data-goals-tooltip={goalsTooltipStr}
                              onClick={() => scrollToMonthInLedger(p.monthNum)}
                              onMouseEnter={e => {
                                if (!hasGoals) return;
                                setHoverTooltip({
                                  x: e.clientX,
                                  y: e.clientY,
                                  title: `${p.fullName} ${selectedYear}`,
                                  points: p.points,
                                  goals: p.achievedGoals,
                                });
                              }}
                              onMouseMove={e => {
                                if (!hasGoals) return;
                                setHoverTooltip(prev =>
                                  prev
                                    ? { ...prev, x: e.clientX, y: e.clientY }
                                    : {
                                        x: e.clientX,
                                        y: e.clientY,
                                        title: `${p.fullName} ${selectedYear}`,
                                        points: p.points,
                                        goals: p.achievedGoals,
                                      }
                                );
                              }}
                              onMouseLeave={() => {
                                if (hasGoals) setHoverTooltip(null);
                              }}
                              style={{ animationDelay: `${idx * 25}ms` }}
                              className="cursor-pointer group annual-point-pop"
                            >
                              <circle cx={p.x} cy={p.y} r="13" fill="transparent" />
                              <circle cx={p.x} cy={p.y} r="4.5" fill={hasGoals ? '#10b981' : '#4f46e5'} />
                              <text
                                x={p.x}
                                y={p.y - 10}
                                textAnchor="middle"
                                fontSize="9"
                                className="fill-indigo-700 font-bold"
                              >
                                {p.points}
                              </text>

                              {hasGoals && (
                                <g>
                                  <circle
                                    cx={p.x}
                                    cy={p.y}
                                    r="8"
                                    fill="none"
                                    stroke="#10b981"
                                    strokeWidth="1.2"
                                    strokeDasharray="2 1"
                                  />
                                  <text x={p.x} y={p.y - 20} textAnchor="middle" className="fill-emerald-500 text-[13px] font-black">
                                    ★
                                  </text>
                                  {showLabels && (
                                    <text
                                      x={p.x}
                                      y={p.y - 32 - (Math.min(p.achievedGoals.length, 2) - 1) * 10}
                                      textAnchor="middle"
                                      style={{ paintOrder: 'stroke', strokeLinejoin: 'round', stroke: 'white', strokeWidth: '3px' }}
                                      className="annual-goal-label fill-emerald-600 text-[8.5px] font-extrabold"
                                    >
                                      {p.achievedGoals.slice(0, 2).map((g, gi) => (
                                        <tspan key={g.id || gi} x={p.x} dy={gi === 0 ? 0 : '10px'}>
                                          {g.name.length > 14 ? `${g.name.slice(0, 12)}…` : g.name}
                                        </tspan>
                                      ))}
                                    </text>
                                  )}
                                </g>
                              )}

                              <text
                                x={p.x}
                                y={svgHeight - 13}
                                textAnchor="middle"
                                fontSize="9.5"
                                className="fill-slate-500 font-mono font-bold"
                              >
                                {p.shortName}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    ) : (
                      <>
                        <line
                          x1={svgPadX}
                          y1={selectedMonthBaselineY}
                          x2={svgWidth - svgPadX}
                          y2={selectedMonthBaselineY}
                          stroke="#94a3b8"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                          opacity="0.55"
                        />

                        {/* Area fill */}
                        <path
                          className="annual-area-fade"
                          d={`M ${svgPadX},${svgHeight - svgPadBottom} L ${selectedMonthPolylineStr} L ${svgWidth - svgPadX},${svgHeight - svgPadBottom} Z`}
                          fill="url(#annualLineGrad)"
                        />

                        {/* Daily Curve */}
                        <polyline
                          className="annual-curve-draw"
                          fill="none"
                          stroke="#4f46e5"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={selectedMonthPolylineStr}
                        />

                        {/* Daily Points */}
                        {selectedMonthDailyPoints.map((d, idx) => {
                          const hasGoals = d.achievedGoals.length > 0;
                          const goalsTooltipStr = hasGoals
                            ? d.achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
                            : '';
                          const dayLabel = `${String(d.dayNum).padStart(2, '0')} ${d.monthShort} (${d.weekdayShort})`;
                          return (
                            <g
                              key={d.fullDate}
                              data-annual-date={d.fullDate}
                              data-day-label={dayLabel}
                              data-points={d.points}
                              data-goals-tooltip={goalsTooltipStr}
                              onClick={() => scrollToDateInLedger(d.fullDate)}
                              onMouseEnter={e => {
                                if (!hasGoals) return;
                                setHoverTooltip({
                                  x: e.clientX,
                                  y: e.clientY,
                                  title: dayLabel,
                                  points: d.points,
                                  goals: d.achievedGoals.map(g => ({
                                    id: g.id,
                                    name: g.name,
                                    points: g.points,
                                    code: '',
                                    deadlineMonth: projectionMonth,
                                    deadlineYear: yearNum,
                                  })),
                                });
                              }}
                              onMouseMove={e => {
                                if (!hasGoals) return;
                                setHoverTooltip(prev => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
                              }}
                              onMouseLeave={() => {
                                if (hasGoals) setHoverTooltip(null);
                              }}
                              style={{ animationDelay: `${idx * 12}ms` }}
                              className="cursor-pointer group annual-point-pop"
                            >
                              <circle cx={d.x} cy={d.y} r="10" fill="transparent" />
                              <circle
                                cx={d.x}
                                cy={d.y}
                                r={hasGoals ? '4.5' : d.count > 0 ? '3.4' : '2.2'}
                                fill={hasGoals ? '#10b981' : d.count > 0 ? '#4f46e5' : '#cbd5e1'}
                              />
                              {(d.points > 0 || hasGoals) && (
                                <text
                                  x={d.x}
                                  y={d.y - 8}
                                  textAnchor="middle"
                                  fontSize="7.5"
                                  className="fill-indigo-700 font-bold"
                                >
                                  {d.points}
                                </text>
                              )}

                              {hasGoals && (
                                <g>
                                  <circle
                                    cx={d.x}
                                    cy={d.y}
                                    r="7.5"
                                    fill="none"
                                    stroke="#10b981"
                                    strokeWidth="1.2"
                                    strokeDasharray="2 1"
                                  />
                                  <text x={d.x} y={d.y - 17} textAnchor="middle" className="fill-emerald-500 text-[11px] font-black">
                                    ★
                                  </text>
                                  {showLabels && (
                                    <text
                                      x={d.x}
                                      y={d.y - 28 - (Math.min(d.achievedGoals.length, 2) - 1) * 9}
                                      textAnchor="middle"
                                      style={{ paintOrder: 'stroke', strokeLinejoin: 'round', stroke: 'white', strokeWidth: '3px' }}
                                      className="annual-goal-label fill-emerald-600 text-[7.5px] font-extrabold"
                                    >
                                      {d.achievedGoals.slice(0, 2).map((g, gi) => (
                                        <tspan key={g.id || gi} x={d.x} dy={gi === 0 ? 0 : '9px'}>
                                          {g.name.length > 13 ? `${g.name.slice(0, 11)}…` : g.name}
                                        </tspan>
                                      ))}
                                    </text>
                                  )}
                                </g>
                              )}

                              <text
                                x={d.x}
                                y={svgHeight - 13}
                                textAnchor="middle"
                                fontSize="8"
                                className="fill-slate-500 font-mono font-bold"
                              >
                                {d.dayNum}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    )}
                  </svg>
                </div>
              </div>
            </div>

            {/* 4B. Dynamic Breakdown Table (12-Month Breakdown for ALL, or Selected Month Daily Graph Data) */}
            <div className="mb-7 print:mb-4">
              <div
                id="annual-projection-table-wrapper"
                className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm"
              >
                {projectionMonth === 'ALL' ? (
                  <table key={`proj-tbl-all-${selectedYear}`} className="w-full text-left border-collapse annual-table-animate">
                    <thead className="table-header-group">
                      <tr className="bg-slate-900 text-white">
                        <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">
                          Month
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Active
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Logs
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Yield Pts
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Efficiency
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Goals
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Debit
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Credit
                        </th>
                        <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Net Flow
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[8.5px] tabular-nums">
                      {monthlyBreakdown.map((m, idx) => {
                        const curr = getCurrencySymbol(getAggregateCurrencyDisplay(m.entries));
                        const hasGoals = m.achievedGoals.length > 0;
                        const goalsTooltipStr = hasGoals
                          ? m.achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
                          : '';
                        return (
                          <tr
                            key={m.monthNum}
                            style={{ animationDelay: `${idx * 22}ms` }}
                            data-annual-month-jump={m.monthNum}
                            data-day-label={`${m.fullName} ${selectedYear}`}
                            data-points={m.points}
                            data-goals-tooltip={goalsTooltipStr}
                            onClick={() => scrollToMonthInLedger(m.monthNum)}
                            onMouseEnter={e => {
                              if (!hasGoals) return;
                              setHoverTooltip({
                                x: e.clientX,
                                y: e.clientY,
                                title: `${m.fullName} ${selectedYear}`,
                                points: m.points,
                                goals: m.achievedGoals,
                              });
                            }}
                            onMouseMove={e => {
                              if (!hasGoals) return;
                              setHoverTooltip(prev =>
                                prev
                                  ? { ...prev, x: e.clientX, y: e.clientY }
                                  : {
                                      x: e.clientX,
                                      y: e.clientY,
                                      title: `${m.fullName} ${selectedYear}`,
                                      points: m.points,
                                      goals: m.achievedGoals,
                                    }
                              );
                            }}
                            onMouseLeave={() => {
                              if (hasGoals) setHoverTooltip(null);
                            }}
                            className={`cursor-pointer transition-colors hover:bg-indigo-50/50 ${
                              focusedMonth === m.monthNum ? 'bg-blue-50' : ''
                            }`}
                          >
                            <td className="px-2.5 py-1 font-bold text-slate-900">
                              {m.fullName}
                            </td>
                            <td className="px-2 py-1 text-center text-slate-600">
                              {m.activeDays}/{m.daysCount}
                            </td>
                            <td className="px-2 py-1 text-center text-slate-700 font-medium">{m.count}</td>
                            <td className="px-2 py-1 text-right font-bold text-slate-950">
                              {m.points.toLocaleString()}
                            </td>
                            <td className="px-2 py-1 text-center">
                              <span
                                className={`font-semibold ${
                                  m.pct >= 80
                                    ? 'text-emerald-600'
                                    : m.pct >= 40
                                      ? 'text-blue-600'
                                      : 'text-slate-500'
                                }`}
                              >
                                {m.pct.toFixed(1)}%
                              </span>
                            </td>
                            <td
                              className="px-2 py-1 text-center font-semibold text-emerald-600"
                              title={hasGoals ? `Goals: ${m.achievedGoals.map(g => `${g.name} (+${g.points})`).join(', ')}` : undefined}
                            >
                              {hasGoals ? `${m.achievedGoals.length} ★` : '—'}
                            </td>
                            <td className="px-2 py-1 text-right text-red-600">
                              {m.debit > 0 ? `-${curr}${m.debit.toLocaleString()}` : '—'}
                            </td>
                            <td className="px-2 py-1 text-right text-emerald-600">
                              {m.credit > 0 ? `+${curr}${m.credit.toLocaleString()}` : '—'}
                            </td>
                            <td
                              className={`px-2.5 py-1 text-right font-bold ${
                                m.net < 0 ? 'text-red-600' : m.net > 0 ? 'text-emerald-600' : 'text-slate-400'
                              }`}
                            >
                              {m.debit > 0 || m.credit > 0
                                ? `${m.net < 0 ? '-' : '+'}${curr}${Math.abs(m.net).toLocaleString()}`
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <table key={`proj-tbl-${selectedYear}-${projectionMonth}`} className="w-full text-left border-collapse annual-table-animate">
                    <thead className="table-header-group">
                      <tr className="bg-slate-900 text-white">
                        <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">
                          Date
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Day
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Logs
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Yield Pts
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Target %
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                          Goals
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Debit
                        </th>
                        <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Credit
                        </th>
                        <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Net Flow
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-[8.5px] tabular-nums">
                      {selectedMonthDailyPoints.map((d, idx) => {
                        const hasGoals = d.achievedGoals.length > 0;
                        const goalsTooltipStr = hasGoals
                          ? d.achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
                          : '';
                        const dayLabel = `${String(d.dayNum).padStart(2, '0')} ${d.monthShort} (${d.weekdayShort})`;
                        return (
                          <tr
                            key={d.fullDate}
                            style={{ animationDelay: `${idx * 10}ms` }}
                            data-annual-date={d.fullDate}
                            data-day-label={dayLabel}
                            data-points={d.points}
                            data-goals-tooltip={goalsTooltipStr}
                            onClick={() => scrollToDateInLedger(d.fullDate)}
                            onMouseEnter={e => {
                              if (!hasGoals) return;
                              setHoverTooltip({
                                x: e.clientX,
                                y: e.clientY,
                                title: dayLabel,
                                points: d.points,
                                goals: d.achievedGoals.map(g => ({
                                  id: g.id,
                                  name: g.name,
                                  points: g.points,
                                  code: '',
                                  deadlineMonth: projectionMonth,
                                  deadlineYear: yearNum,
                                })),
                              });
                            }}
                            onMouseMove={e => {
                              if (!hasGoals) return;
                              setHoverTooltip(prev => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));
                            }}
                            onMouseLeave={() => {
                              if (hasGoals) setHoverTooltip(null);
                            }}
                            className={`cursor-pointer transition-colors hover:bg-indigo-50/50 ${
                              d.count === 0 ? 'opacity-60' : ''
                            }`}
                          >
                            <td className="px-2.5 py-1 font-bold text-slate-900">
                              {String(d.dayNum).padStart(2, '0')} {d.monthShort}
                            </td>
                            <td className="px-2 py-1 text-center text-slate-500 font-mono">
                              {d.weekdayShort}
                            </td>
                            <td className="px-2 py-1 text-center text-slate-700 font-medium">
                              {d.count > 0 ? d.count : '—'}
                            </td>
                            <td
                              className={`px-2 py-1 text-right font-bold ${
                                d.points > 0 ? 'text-slate-950' : d.points < 0 ? 'text-red-600' : 'text-slate-400'
                              }`}
                            >
                              {d.points.toLocaleString()}
                            </td>
                            <td className="px-2 py-1 text-center">
                              <span
                                className={`font-semibold ${
                                  d.points >= 100
                                    ? 'text-emerald-600'
                                    : d.points >= 50
                                      ? 'text-blue-600'
                                      : d.count > 0
                                        ? 'text-slate-600'
                                        : 'text-slate-300'
                                }`}
                              >
                                {d.points}%
                              </span>
                            </td>
                            <td className="px-2 py-1 text-center font-semibold text-emerald-600">
                              {hasGoals ? `${d.achievedGoals.length} ★` : '—'}
                            </td>
                            <td className="px-2 py-1 text-right text-red-600">
                              {d.debit > 0 ? `-${d.curr}${d.debit.toLocaleString()}` : '—'}
                            </td>
                            <td className="px-2 py-1 text-right text-emerald-600">
                              {d.credit > 0 ? `+${d.curr}${d.credit.toLocaleString()}` : '—'}
                            </td>
                            <td
                              className={`px-2.5 py-1 text-right font-bold ${
                                d.net < 0 ? 'text-red-600' : d.net > 0 ? 'text-emerald-600' : 'text-slate-400'
                              }`}
                            >
                              {d.debit > 0 || d.credit > 0
                                ? `${d.net < 0 ? '-' : '+'}${d.curr}${Math.abs(d.net).toLocaleString()}`
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {selectedProjectionMonthMeta && (() => {
                      const mCurr = getCurrencySymbol(getAggregateCurrencyDisplay(selectedProjectionMonthMeta.entries));
                      return (
                        <tfoot>
                          <tr className="bg-slate-900 text-white text-[8.5px] font-bold tabular-nums">
                            <td className="px-2.5 py-1.5 uppercase tracking-wider" colSpan={2}>
                              {selectedProjectionMonthMeta.fullName} Total ({selectedProjectionMonthMeta.activeDays}/
                              {selectedProjectionMonthMeta.daysCount} Active)
                            </td>
                            <td className="px-2 py-1.5 text-center">{selectedProjectionMonthMeta.count}</td>
                            <td className="px-2 py-1.5 text-right">
                              {selectedProjectionMonthMeta.points.toLocaleString()}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              {selectedProjectionMonthMeta.pct.toFixed(1)}%
                            </td>
                            <td className="px-2 py-1.5 text-center text-emerald-300">
                              {selectedProjectionMonthMeta.achievedGoals.length > 0
                                ? `${selectedProjectionMonthMeta.achievedGoals.length} ★`
                                : '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right text-rose-300">
                              {selectedProjectionMonthMeta.debit > 0
                                ? `-${mCurr}${selectedProjectionMonthMeta.debit.toLocaleString()}`
                                : '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right text-emerald-300">
                              {selectedProjectionMonthMeta.credit > 0
                                ? `+${mCurr}${selectedProjectionMonthMeta.credit.toLocaleString()}`
                                : '—'}
                            </td>
                            <td
                              className={`px-2.5 py-1.5 text-right ${
                                selectedProjectionMonthMeta.net < 0
                                  ? 'text-rose-300'
                                  : selectedProjectionMonthMeta.net > 0
                                    ? 'text-emerald-300'
                                    : 'text-slate-300'
                              }`}
                            >
                              {selectedProjectionMonthMeta.debit > 0 || selectedProjectionMonthMeta.credit > 0
                                ? `${selectedProjectionMonthMeta.net < 0 ? '-' : '+'}${mCurr}${Math.abs(selectedProjectionMonthMeta.net).toLocaleString()}`
                                : '—'}
                            </td>
                          </tr>
                        </tfoot>
                      );
                    })()}
                  </table>
                )}
              </div>
            </div>

            {/* 5. Full-Year Progression Frequency Index (HeatMap) */}
            <div className="mb-7 print:mb-4 print-section w-full">
              <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                <ClipboardList size={16} className="text-indigo-600" />
                Progression Frequency Index ({selectedYear})
              </h3>

              <div className="border border-slate-100 p-2.5 rounded-xl bg-slate-100/50 shadow-[0px_0px_12px_1px_rgba(0,_0,_0,_0.1)] w-full">
                <div className="grid grid-cols-3 items-center w-full text-[9px] font-medium select-none whitespace-nowrap">
                  <div className="flex items-center gap-1 justify-start">
                    <Grid3x3 size={16} className="text-indigo-400 font-bold" />
                    <span className="text-gray-500 font-bold">Full-Year Journey Heatmap</span>
                  </div>

                  <div className="text-center font-bold text-indigo-500 tracking-wider">{`( ${selectedYear} )`}</div>

                  <div className="text-right tabular-nums text-slate-600">
                    <span className="text-indigo-500 font-bold">{String(activeDaysCount).padStart(3, '0')}</span>
                    <span className="font-bold"> / {totalYearDays}</span> Days Active
                  </div>
                </div>

                <HeatMap
                  year={yearNum}
                  entries={entries}
                  goals={goals}
                  themeColor="indigo"
                  maxMonth={11}
                  onDayClick={dateStr => scrollToDateInLedger(dateStr)}
                />

                <div className="mt-1 pt-1 border-t border-slate-100 grid grid-cols-3 items-center w-full text-[9px] text-gray-500 font-medium select-none whitespace-nowrap">
                  <div className="flex items-center gap-1 justify-start font-bold">
                    <span className="text-gray-400">Less Active </span>
                    <div className="w-3 h-3 rounded-[2px] bg-gray-200/60 border border-gray-300/10 shrink-0"></div>
                    <div className="w-3 h-3 rounded-[2px] bg-indigo-500/20 shrink-0"></div>
                    <div className="w-3 h-3 rounded-[2px] bg-indigo-500/45 shrink-0"></div>
                    <div className="w-3 h-3 rounded-[2px] bg-indigo-500/75 shrink-0"></div>
                    <div className="w-3 h-3 rounded-[2px] bg-indigo-600 shrink-0"></div>
                    <span className="text-gray-400"> More Active</span>
                  </div>

                  <div className="text-center tracking-wider">
                    <span>Classification: </span>
                    <span className="text-indigo-600 font-bold">{rankSpaceName}</span>
                  </div>

                  <div className="text-right tabular-nums text-slate-500">
                    <div className="inline-block bg-indigo-100/60 rounded-full p-0.5 px-3">
                      <span className="text-indigo-600 font-bold">{annualGrade}</span>
                      <span> : Grade</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 6. Annual Strategic Objectives (Matrix Cards Grid — card-level break-inside avoid for gap-free flow) */}
            <div className="mb-7 print:mb-4">
              <h3
                id="annual-strategic-objectives"
                className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 print:mb-2 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 print-heading-sticky"
              >
                <Target size={16} className="text-green-600" />
                Annual Strategic Objectives ({selectedYear})
                <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                  ({annualGoals.filter(g => !!g.achievedAt).length}/{annualGoals.length} ACHIEVED)
                </span>
              </h3>
              <div className="grid grid-cols-4 gap-2.5">
                {[...annualGoals]
                  .sort((a, b) => {
                    const aAch = !!a.achievedAt;
                    const bAch = !!b.achievedAt;
                    if (aAch && !bAch) return -1;
                    if (!aAch && bAch) return 1;
                    if (aAch && bAch) {
                      const cmp = String(a.achievedAt).localeCompare(String(b.achievedAt));
                      if (cmp !== 0) return cmp;
                    }
                    return (a.name || '').localeCompare(b.name || '');
                  })
                  .map(g => {
                    const isAchieved = !!g.achievedAt;
                    const isActive = highlightedCode === g.code || isGoalFinanceHighlighted(g);
                    return (
                      <div
                        key={g.id}
                        data-code={g.code}
                        onClick={() => {
                          setHighlightedCode(highlightedCode === g.code ? null : g.code);
                          setFinanceHighlight(null);
                          setTimeout(() => {
                            const row = document.querySelector(`tr.annual-log-row[data-code="${g.code}"]`);
                            if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }, 50);
                        }}
                        className={`annual-goal-row relative p-2.5 border rounded-xl flex flex-col justify-between min-h-[84px] shadow-sm transition-all cursor-pointer break-inside-avoid ${
                          isActive
                            ? 'ring-2 ring-amber-400 border-amber-400 bg-amber-50'
                            : isAchieved
                              ? 'border-emerald-300/90 bg-gradient-to-br from-emerald-50/60 to-white hover:border-emerald-500'
                              : 'border-slate-200 bg-white hover:border-rose-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span
                            className={`text-[7px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                              isActive
                                ? 'bg-amber-500 text-white border-amber-600'
                                : isAchieved
                                  ? 'text-emerald-700 bg-emerald-100/70 border-emerald-200'
                                  : 'text-rose-600 bg-rose-50 border-rose-200'
                            }`}
                          >
                            {g.code}
                          </span>
                          <span className="text-[10px] font-black text-slate-950 tabular-nums">+{g.points}</span>
                        </div>

                        <div className="mb-1.5">
                          <p className="text-[10px] font-bold text-slate-950 leading-snug line-clamp-2 uppercase tracking-tight">
                            {g.name}
                          </p>
                          <p className="text-[7px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">
                            Target: {g.deadlineMonth} {g.deadlineYear}
                          </p>
                        </div>

                        <div className="pt-1.5 mt-auto border-t border-slate-100 flex items-center justify-between gap-1">
                          <span
                            className={`text-[7px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                              isAchieved ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {isAchieved ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                            {isAchieved ? formatDateDDMMYYYY(g.achievedAt) : 'PENDING'}
                          </span>
                          {isAchieved && <Star size={10} className="text-emerald-500 fill-emerald-500 shrink-0" />}
                        </div>
                      </div>
                    );
                  })}

                {annualGoals.length === 0 && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                    No annual objectives recorded for {selectedYear}.
                  </div>
                )}
              </div>
            </div>

            {/* 7. Annual Participation Matrix */}
            <div className="mb-7 print:mb-4">
              <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 print:mb-2 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 print-heading-sticky">
                <BarChart3 size={16} className="text-blue-600" />
                Annual Participation Matrix 
                <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                ({activitySummary.length} Categories)
                </span>
              </h3>
              <div className="grid grid-cols-5 md:grid-cols-5 gap-2">
                {activitySummary.map(item => {
                  const isActive = highlightedCode === item.code || isCodeFinanceHighlighted(item.code);
                  const hasGoal = goals && goals.some(g => g.code === item.code);

                  return (
                    <div
                      key={item.code}
                      data-code={item.code}
                      data-has-goal={hasGoal ? 'true' : 'false'}
                      onClick={() => {
                        setHighlightedCode(highlightedCode === item.code ? null : item.code);
                        setFinanceHighlight(null);
                      }}
                      className={`annual-matrix-card relative p-2 border rounded-lg flex flex-col justify-between min-h-[64px] shadow-md transition-all cursor-pointer break-inside-avoid ${
                        isActive
                          ? hasGoal
                            ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50'
                            : 'border-blue-600 ring-2 ring-blue-100 bg-blue-50'
                          : hasGoal
                            ? 'border-emerald-300 bg-white hover:border-emerald-500'
                            : 'border-slate-100 bg-white hover:border-blue-200'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-0.5">
                        <span
                          className={`text-[7px] font-bold uppercase px-1 py-0.25 rounded border transition-colors ${
                            isActive
                              ? hasGoal
                                ? 'bg-emerald-500 text-white border-emerald-600'
                                : 'bg-blue-600 text-white border-blue-700'
                              : hasGoal
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
                                : 'text-blue-600 bg-blue-50 border-blue-100'
                          }`}
                        >
                          {item.code}
                        </span>
                        <span className="text-[10px] font-black text-slate-950 tabular-nums">
                          +{item.totalPoints.toLocaleString()}
                        </span>
                      </div>

                      <div className="pr-4">
                        <p className="text-[9px] font-medium text-slate-950 uppercase truncate mb-0.25">{item.name}</p>
                        <p className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest tabular-nums">
                          Logs: {item.count} · {item.sharePct.toFixed(0)}%
                        </p>
                      </div>

                      {hasGoal && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '4px',
                            right: '4px',
                            zIndex: 10,
                            pointerEvents: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#10b981',
                          }}
                        >
                          <Star size={10} color="#10b981" fill="#10b981" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {activitySummary.length === 0 && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                    No participation records for {selectedYear}.
                  </div>
                )}
              </div>
            </div>

            {/* 8. Annual Chronological Log Diary */}
            <div className="mb-6 print:mb-4">
              <div className="flex items-center justify-between mb-3 print:mb-2 gap-2 print-heading-sticky">
                <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 whitespace-nowrap">
                  <NotebookText size={16} className="text-pink-600" />
                  Annual Log Diary
                  <span id="annual-ledger-visible-count" className="text-[9px] font-semibold text-slate-400 tracking-wider">
                    ({visibleLogsCount} LOGS)
                  </span>
                </h3>

                {/* Right side controls: Month Filter | Search | ArrowUpDown Filter | TodayProgressBar Toggle */}
                <div className="flex items-center gap-2">
                  <select
                    id="annual-month-filter-select"
                    value={monthFilter}
                    onChange={e => setMonthFilter(e.target.value)}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: '#f8f9fa',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: '#334155',
                      outline: 'none',
                    }}
                  >
                    <option value="ALL">All Months</option>
                    {MONTHS.map(m => (
                      <option key={m.v} value={m.v}>
                        {m.s}{monthsWithDataInSelectedYear.has(m.v) ? ' •' : ''}
                      </option>
                    ))}
                  </select>

                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    <Search
                      size={14}
                      className="text-pink-400"
                      style={{
                        position: 'absolute',
                        left: '8px',
                        top: '50%',
                        transform: 'translateY(-40%)',
                        pointerEvents: 'none',
                      }}
                    />
                    <input
                      id="annual-search-description-input"
                      type="text"
                      placeholder="Search Year Logs..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      style={{
                        padding: '4px 10px 4px 26px',
                        backgroundColor: '#f8f9fa',
                        border: '1px solid #cbd5e1',
                        borderRadius: '12px',
                        fontSize: '10px',
                        fontWeight: 500,
                        width: '185px',
                        outline: 'none',
                        transition: 'box-shadow 0.2s ease',
                      }}
                      onFocus={e => {
                        e.target.style.boxShadow = '0 0 0 2px #ff6ad553';
                      }}
                      onBlur={e => {
                        e.target.style.boxShadow = '';
                      }}
                    />
                  </div>

                  <button
                    id="annual-toggle-progress-bar-btn"
                    type="button"
                    data-progress-enabled={showTodayProgressBar ? 'true' : 'false'}
                    aria-pressed={showTodayProgressBar}
                    onClick={() => setShowTodayProgressBar(prev => !prev)}
                    title={showTodayProgressBar ? "Today's Progress Bar: On" : "Today's Progress Bar: Off"}
                    className={`inline-flex items-center justify-center w-7 h-6 rounded-[12px] border transition-all cursor-pointer select-none ${
                      showTodayProgressBar
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-[#f8f9fa] text-slate-500 border-[#cbd5e1] hover:border-slate-500'
                    }`}
                  >
                    <Activity size={12} className="shrink-0" />
                  </button>

                  <button
                    id="annual-toggle-sort-order-btn"
                    type="button"
                    data-sort-order={sortOrder}
                    onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
                    title={
                      sortOrder === 'asc'
                        ? 'Sorted Jan → Dec (Ascending) • Click to Reverse'
                        : 'Sorted Dec → Jan (Descending) • Click to Reverse'
                    }
                    className={`inline-flex items-center justify-center w-7 h-6 rounded-[12px] border text-white transition-all cursor-pointer select-none shadow-sm ${
                      sortOrder === 'desc'
                        ? 'bg-blue-900 border-blue-900 ring-2 ring-blue-300'
                        : 'bg-blue-600 border-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    <ArrowUpDown size={12} className="shrink-0" />
                  </button>

                  <button
                    id="annual-toggle-cash-filter-btn"
                    type="button"
                    data-cash-filter={cashFilter}
                    onClick={handleCashFilterCycle}
                    title={
                      cashFilter === 'all'
                        ? 'Cash Filter: All Logs'
                        : cashFilter === 'transactions'
                          ? 'Cash Filter: Cash Only'
                          : cashFilter === 'debit'
                            ? 'Cash Filter: Debits Only'
                            : 'Cash Filter: Credits Only'
                    }
                    className={`inline-flex items-center justify-center w-7 h-6 rounded-[12px] border text-white transition-all cursor-pointer select-none shadow-sm ${
                      cashFilter === 'transactions'
                        ? 'bg-orange-600 border-orange-700 ring-2 ring-orange-300'
                        : cashFilter === 'debit'
                          ? 'bg-red-500 border-red-600 ring-2 ring-red-200'
                          : cashFilter === 'credit'
                            ? 'bg-emerald-500 border-emerald-600 ring-2 ring-emerald-200'
                            : 'bg-orange-500 border-orange-500 hover:bg-orange-600'
                    }`}
                  >
                    {cashFilter === 'all' && <Banknote size={12} className="shrink-0" />}
                    {cashFilter === 'transactions' && <Banknote size={12} className="shrink-0" />}
                    {cashFilter === 'debit' && <ArrowDownRight size={12} className="shrink-0" />}
                    {cashFilter === 'credit' && <ArrowUpRight size={12} className="shrink-0" />}
                  </button>

                  <button
                    id="annual-toggle-desc-filter-btn"
                    type="button"
                    data-desc-filter={descFilter}
                    onClick={handleDescFilterCycle}
                    title={
                      descFilter === 'all'
                        ? 'Description Filter: All Content'
                        : descFilter === 'with-desc'
                          ? 'Description Filter: With Description'
                          : 'Description Filter: No Description'
                    }
                    className={`inline-flex items-center justify-center w-7 h-6 rounded-[12px] border text-white transition-all cursor-pointer select-none shadow-sm ${
                      descFilter === 'with-desc'
                        ? 'bg-pink-700 border-pink-800 ring-2 ring-pink-300'
                        : descFilter === 'no-desc'
                          ? 'bg-rose-700 border-rose-800 ring-2 ring-rose-300'
                          : 'bg-pink-600 border-pink-600 hover:bg-pink-700'
                    }`}
                  >
                    {descFilter === 'no-desc' ? (
                      <FileX size={12} className="shrink-0" />
                    ) : (
                      <FileText size={12} className="shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm">
                <table className="w-full text-left border-collapse table-fixed">
                  <colgroup>
                    <col className="w-24" />
                    <col className="w-12" />
                    <col />
                    {hasAttachmentsInReport && <col className="w-16" />}
                    {hasTransactionsInReport && <col className="w-20" />}
                    <col className="w-14" />
                  </colgroup>
                  <thead className="table-header-group">
                    <tr className="bg-slate-950 text-white">
                      <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">
                        Timestamp
                      </th>
                      <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">Code</th>
                      <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">
                        Entry Details
                      </th>
                      {hasAttachmentsInReport && (
                        <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-center">QR</th>
                      )}
                      {hasTransactionsInReport && (
                        <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-right">
                          Account
                        </th>
                      )}
                      <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-center">Pts</th>
                    </tr>
                  </thead>
                  <tbody id="annual-chronological-ledger-tbody" className="divide-y divide-slate-50">
                    {sortedDateKeys.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3 + (hasAttachmentsInReport ? 1 : 0) + (hasTransactionsInReport ? 1 : 0) + 1}
                          className="p-6 text-center text-[9px] font-medium text-slate-300 italic w-full"
                        >
                          No records found for {selectedYear}.
                        </td>
                      </tr>
                    ) : (
                      sortedDateKeys.map(dateStr => {
                        const baseDateLogs = groupedLogsByDate[dateStr] || [];
                        const filteredLogs = filteredGroupedLogsByDate[dateStr] || [];
                        const dayLogs = filteredLogs
                          .map(entry => ({
                            entry,
                            ascIndex: Math.max(0, baseDateLogs.indexOf(entry)),
                          }))
                          .sort((a, b) => {
                            const cmp = getSortableTime(a.entry).localeCompare(getSortableTime(b.entry));
                            if (cmp !== 0) return sortOrder === 'asc' ? cmp : -cmp;
                            return sortOrder === 'asc' ? a.ascIndex - b.ascIndex : b.ascIndex - a.ascIndex;
                          });

                        const dayPts = dayLogs.reduce((s, item) => s + (item.entry.points || 0), 0);
                        const dayDebit = dayLogs.reduce((s, item) => s + (item.entry.debit || 0), 0);
                        const dayCredit = dayLogs.reduce((s, item) => s + (item.entry.credit || 0), 0);
                        const dayRawEntries = dayLogs.map(item => item.entry);
                        const achievedGoalsToday = goals.filter(g => g.achievedAt === dateStr);

                        return (
                          <React.Fragment key={dateStr}>
                            <tr
                              id={`annual-ledger-date-${dateStr}`}
                              data-date={dateStr}
                              className="bg-slate-100/50 border-y border-slate-100 transition-colors duration-500"
                            >
                              <td
                                colSpan={
                                  hasAttachmentsInReport && hasTransactionsInReport
                                    ? 6
                                    : hasAttachmentsInReport || hasTransactionsInReport
                                      ? 5
                                      : 4
                                }
                                className="px-4 py-1.5"
                              >
                                <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-semibold text-slate-950 tracking-[0.05em] uppercase flex items-center gap-2 rounded-full px-3.5 py-0.5 shadow-[0px_0px_8px_0px_rgba(0,_0,_0,_0.1)]">
                                    <Clock size={10} className="text-blue-500" />
                                    {new Date(dateStr).toLocaleDateString('en-GB', {
                                      day: '2-digit',
                                      month: 'short',
                                      year: 'numeric',
                                    })}
                                    <span className="text-gray-600/75">{` (${new Date(dateStr).toLocaleDateString('en-GB', { weekday: 'long' })})`}</span>
                                    {achievedGoalsToday.length > 0 && (
                                      <Star size={10} className="text-amber-500 fill-amber-500" />
                                    )}
                                  </span>
                                  <span className="text-[7px] font-semibold text-slate-400 uppercase tracking-widest px-1.5 py-0.25 p-0.5 rounded-full bg-white shadow-[0px_0px_10px_0px_rgba(0,_0,_0,_0.1)] flex items-center gap-2">
                                    <span>
                                      Debit:{' '}
                                      <span className="text-red-600 font-bold">
                                        -{dayDebit} {getCurrencySymbol(getAggregateCurrencyDisplay(dayRawEntries))}
                                      </span>
                                    </span>
                                    <span className="text-slate-300">|</span>
                                    <span>
                                      Credit:{' '}
                                      <span className="text-emerald-600 font-bold">
                                        +{dayCredit} {getCurrencySymbol(getAggregateCurrencyDisplay(dayRawEntries))}
                                      </span>
                                    </span>
                                    <span className="text-slate-300">|</span>
                                    <span>
                                      DAY YIELD: <span className="text-slate-950">{dayPts} PTS</span>
                                    </span>
                                  </span>
                                </div>
                              </td>
                            </tr>

                            {/* TodayProgressBar per day */}
                            <tr
                              data-parent-date={dateStr}
                              className={`today-progress-row ${!showTodayProgressBar ? 'progress-hidden' : ''}`}
                            >
                              <td
                                colSpan={
                                  hasAttachmentsInReport && hasTransactionsInReport
                                    ? 6
                                    : hasAttachmentsInReport || hasTransactionsInReport
                                      ? 5
                                      : 4
                                }
                                className="px-4 py-2"
                              >
                                <div className="today-progress-wrapper">
                                  <TodayProgressBar
                                    entries={entries}
                                    selectedDate={dateStr}
                                    goals={goals}
                                    variant="stats"
                                    onActivityClick={entryId => {
                                      const target = document.getElementById(`annual-activity-${entryId}`);
                                      if (target) {
                                        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                        target.classList.add('bg-blue-50', 'dark:bg-blue-900/20');
                                        setTimeout(() => {
                                          target.classList.remove('bg-blue-50', 'dark:bg-blue-900/20');
                                        }, 2000);
                                      }
                                    }}
                                  />
                                </div>
                              </td>
                            </tr>

                            {dayLogs.map(({ entry: e, ascIndex }) => {
                              const isHighlighted = highlightedCode === e.code || isEntryFinanceHighlighted(e);
                              const isGoal = isGoalEntry(e);
                              const hasDescription = !!(e.description && e.description.trim().length > 0);
                              const hasQR = e.attachment && hasAttachmentsInReport;
                              const hasTransaction = (e.debit! > 0 || e.credit! > 0) && hasTransactionsInReport;

                              let qrSize = 42;
                              if (hasQR && (!hasTransaction || hasDescription)) {
                                qrSize = 55;
                              }

                              const shouldExpandDesc = hasAttachmentsInReport && !hasQR;

                              return (
                                <tr
                                  key={e.id}
                                  id={`annual-activity-${e.id}`}
                                  data-code={e.code}
                                  data-debit={e.debit || 0}
                                  data-credit={e.credit || 0}
                                  data-has-desc={hasDescription ? 'true' : 'false'}
                                  data-parent-date={dateStr}
                                  data-time={getSortableTime(e)}
                                  data-order-index={ascIndex}
                                  className={`annual-log-row align-top transition-colors duration-200 ${
                                    isHighlighted
                                      ? 'bg-amber-50 ring-1 ring-inset ring-amber-200'
                                      : 'hover:bg-slate-50/50'
                                  }`}
                                >
                                  <td className="px-4 py-2 text-[9px] font-semibold text-slate-900 whitespace-nowrap leading-tight text-left">
                                    {e.isLongEvent ? (
                                      <>
                                        {e.fromTime || e.toTime} <span className="text-gray-600/75">To</span>{' '}
                                        {e.toTime || e.fromTime}
                                      </>
                                    ) : (
                                      e.fromTime || e.toTime
                                    )}
                                  </td>

                                  <td className="px-2 py-2 text-left">
                                    <span
                                      className={`text-[7px] font-semibold uppercase px-1.5 py-0.5 rounded border transition-colors ${
                                        isHighlighted
                                          ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                                          : isGoal
                                            ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
                                            : 'text-blue-600 bg-blue-50 border-blue-100'
                                      }`}
                                    >
                                      {e.code}
                                    </span>
                                  </td>

                                  <td colSpan={shouldExpandDesc ? 2 : 1} className="px-4 py-2 text-left">
                                    <p className="text-[10px] font-semibold leading-tight text-slate-950 mb-1 uppercase tracking-tighter flex items-center gap-1 justify-start">
                                      {isGoal && <Star size={8} className="text-amber-500 fill-amber-500" />}
                                      {e.name}
                                    </p>
                                    {hasDescription && (
                                      <p
                                        className={`text-[8px] leading-normal whitespace-pre-wrap border-l pl-2 mt-1 transition-colors text-left ${
                                          isHighlighted
                                            ? 'text-slate-900 border-amber-400'
                                            : 'text-slate-600 border-slate-200'
                                        }`}
                                      >
                                        {e.description}
                                      </p>
                                    )}
                                  </td>

                                  {hasAttachmentsInReport && !shouldExpandDesc && (
                                    <td className="px-1 py-1 text-center">
                                      <div className="flex flex-col items-center justify-center">
                                        <a
                                          href={e.attachment}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title={`Open link: ${e.attachment}`}
                                          className="qr-hover-link group/qr relative inline-flex items-center justify-center rounded-none overflow-hidden active:opacity-50 transition-opacity"
                                        >
                                          <QRCodeSVG value={e.attachment} size={qrSize} level="M" />
                                          <span className="qr-hover-overlay absolute inset-0 bg-slate-950/70 text-sky-400 flex items-center justify-center opacity-0 group-hover/qr:opacity-100 transition-opacity duration-150 pointer-events-none no-print">
                                            <Globe size={16} />
                                          </span>
                                        </a>
                                      </div>
                                    </td>
                                  )}

                                  {hasTransactionsInReport && (
                                    <td className="px-4 py-2 text-[8px] font-semibold whitespace-pre-wrap text-right">
                                      {hasTransaction ? (
                                        <>
                                          {e.debit! > 0 && (
                                            <span className="text-red-600">
                                              -{e.debit}
                                              {getCurrencySymbol(e.moneyCode)}
                                            </span>
                                          )}
                                          {e.credit! > 0 && (
                                            <span className="text-emerald-600 ml-1">
                                              +{e.credit}
                                              {getCurrencySymbol(e.moneyCode)}
                                            </span>
                                          )}
                                        </>
                                      ) : null}
                                    </td>
                                  )}

                                  <td className="px-4 py-2 text-center text-[10px] font-semibold text-slate-950 tabular-nums">
                                    {new Intl.NumberFormat('en-US', { signDisplay: 'always' }).format(
                                      Number(e.points) || 0
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 9. Verified Annual Transcript Footer */}
            <div className="mt-auto pt-3 border-t-2 border-slate-900 flex items-center justify-between gap-6 print-section">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center">
                    <BadgeCheck size={22} strokeWidth={2.5} className="text-emerald-400" />
                  </div>
                  <div>
                    <p className="m-0 text-[7px] font-medium text-slate-500 uppercase tracking-widest">
                      SoloDiary • EST 2026
                    </p>
                    <h4 className="m-0 text-[10px] font-semibold uppercase tracking-tight text-slate-900 leading-none">
                      Verified Annual Transcript ({selectedYear})
                    </h4>
                  </div>
                </div>

                <p className="text-[7.5px] text-slate-600 leading-relaxed m-0 border-l-2 border-slate-200 pl-2 italic">
                  This SoloDiary Annual Report for {userName.toUpperCase()} certifies all recorded achievements,
                  financial flows, and chronological logs across fiscal year {selectedYear}.
                </p>

                <div className="pt-0 flex items-center gap-1">
                  <span className="text-[7px] font-semibold text-slate-900 uppercase">Authorized Signatory:</span>
                  <span className="text-[8px] font-medium text-slate-700 border-b border-slate-300 px-2 min-w-[80px]">
                    {userName.toUpperCase()}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center gap-1 shrink-0">
                <div className="qr-frame p-1 flex items-center justify-center bg-white border border-slate-200 rounded-none shadow-sm">
                  <a
                    href="https://solo-diary-khaki.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Visit SoloDiary website"
                    className="qr-hover-link group/qr relative inline-flex items-center justify-center rounded-none overflow-hidden active:opacity-50 transition-opacity"
                  >
                    <QRCodeSVG
                      value="https://solo-diary-khaki.vercel.app/"
                      size={54}
                      level="M"
                      includeMargin={false}
                      imageSettings={{
                        src: solodiarySvgDataUrl,
                        height: 15,
                        width: 15,
                        excavate: true,
                      }}
                    />
                    <span className="qr-hover-overlay absolute inset-0 bg-slate-950/70 text-sky-400 flex items-center justify-center opacity-0 group-hover/qr:opacity-100 transition-opacity duration-150 pointer-events-none no-print">
                      <Globe size={18} />
                    </span>
                  </a>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest">
                    Scan to Visit
                  </span>
                  <span className="text-[5px] font-medium text-slate-300 lowercase">solodiary website</span>
                </div>
              </div>
            </div>

            <span className="text-[6px] font-medium text-slate-300 text-center mt-1">
              &copy; {currentYearNum} • <span className="text-green-300">SoloDiary</span> @{' '}
              <span className="text-blue-300">Raj Prajapati</span>
            </span>
          </div>
          </>
          ) : (
            (() => {
              const yearCurr = getCurrencySymbol(getAggregateCurrencyDisplay(currentYearEntries));
              const LITE_LOG_LIMIT = 60;
              const flatEntries = liteShowAllLogs ? currentYearEntries : currentYearEntries.slice(0, LITE_LOG_LIMIT);
              const grouped: Record<string, ActivityEntry[]> = {};
              flatEntries.forEach(e => {
                const k = e.fromDate || e.toDate;
                if (!grouped[k]) grouped[k] = [];
                grouped[k].push(e);
              });
              const dateKeys = Object.keys(grouped).sort((a, b) => a.localeCompare(b));
              const hasMore = !liteShowAllLogs && currentYearEntries.length > LITE_LOG_LIMIT;
              return (
                <div
                  ref={printableReportRef}
                  id="lite-annual-preview"
                  className="antialiased font-medium bg-white p-10 text-slate-900 min-h-[297mm] w-[210mm] flex flex-col mx-auto shadow-lg border border-slate-100 overflow-hidden"
                >
                  {/* 1. Document Header (Matches Original) */}
                  <div className="flex justify-between items-start border-b-[3px] border-slate-950 pb-4 mb-6">
                    <div className="flex items-center gap-2.5 p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                      <div className="w-12 h-12 bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 100 100"
                          width="100%"
                          height="100%"
                          className="w-full h-full object-cover"
                        >
                          <rect width="100" height="100" fill={getAvatarColor(userName)} />
                          <text
                            x="50%"
                            y="50%"
                            fontFamily="ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
                            fontSize="44"
                            fontWeight="500"
                            fill="#ffffff"
                            textAnchor="middle"
                            dominantBaseline="central"
                            letterSpacing="1"
                          >
                            {getUserInitials(userName)}
                          </text>
                        </svg>
                      </div>

                      <div className="text-left space-y-0.5">
                        <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-slate-900">
                          PRINCIPAL: {userName.toUpperCase()}
                        </p>
                        <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-emerald-600">
                          ANNUAL: {selectedYear} (JAN – DEC)
                        </p>
                        <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-indigo-600">
                          STATUS: {rankSpaceName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-right">
                      <div>
                        <h1 className="text-2xl font-semibold tracking-tighter leading-none mb-0.5">SOLODIARY</h1>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                          <span className="text-blue-500">Think.</span>{' '}
                          <span className="text-green-500">Write.</span>{' '}
                          <span className="text-pink-500">Grow.</span>
                        </p>
                        <p className="text-[7px] font-semibold text-slate-400 uppercase tracking-[0.2em]">
                          Annual Chronicle • Year {selectedYear}
                        </p>
                      </div>
                      <div
                        className="w-[55px] h-[55px] bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover"
                        dangerouslySetInnerHTML={{ __html: cleanSolodiarySvg }}
                      />
                    </div>
                  </div>

                  {/* 2. Annual Executive Overview + 4-Box Highlight Strip (Matches Original, zero transitions) */}
                  <div className="mb-7">
                    <div className="flex justify-between items-end mb-4">
                      <div className="space-y-0.5">
                        <p className="text-base font-semibold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                          Annual ({selectedYear}) Overview
                          <TrendingUp size={16} className="text-indigo-600" />
                        </p>
                        <h3 className="text-4xl font-semibold text-slate-900 leading-none tracking-tighter tabular-nums">
                          {userYearPoints.toLocaleString()} /{' '}
                          <span className="font-black text-slate-300">{annualTargetBase.toLocaleString()}</span>
                        </h3>
                        <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-[0.1em]">
                          Annual Points Earned <span className="text-black font-black">vs</span> {totalYearDays}-Day
                          Baseline
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <div className="shadow-sm bg-slate-950 text-white px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[92px]">
                          <span className="text-2xl font-semibold leading-none tabular-nums">
                            {yearProgressPct.toFixed(1)}%
                          </span>
                          <span className="text-[8px] uppercase font-semibold opacity-60 mt-1 tracking-widest">
                            Efficiency
                          </span>
                        </div>
                        <div className="shadow-sm border-[2px] border-slate-950 text-slate-950 px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[92px]">
                          <span className="text-2xl font-semibold leading-none tabular-nums">
                            {activeDaysCount}/{totalYearDays}
                          </span>
                          <span className="text-[8px] uppercase font-semibold opacity-50 mt-1 tracking-widest">
                            Active Days
                          </span>
                        </div>
                        <div className="shadow-sm border-[2px] border-indigo-600 text-indigo-700 bg-indigo-50/40 px-5 py-3.5 rounded-xl flex flex-col items-center justify-center min-w-[78px]">
                          <span className="text-2xl font-semibold leading-none">{annualGrade}</span>
                          <span className="text-[8px] uppercase font-semibold opacity-70 mt-1 tracking-widest">
                            Grade
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-0.5 shadow-sm mb-3">
                      <div
                        className="h-full bg-gradient-to-r from-slate-950 via-indigo-700 to-blue-600 rounded-full"
                        style={{ width: `${Math.min(Math.max(yearProgressPct, 0), 100)}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-2.5">
                      <div className="relative overflow-hidden p-2.5 rounded-xl border border-pink-200/80 bg-gradient-to-br from-white via-white to-pink-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                        <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-pink-500 pointer-events-none">
                          <FileBraces size={42} strokeWidth={1.75} />
                        </div>
                        <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                          <FileBraces size={14} className="text-pink-500 shrink-0" /> Total Year Logs
                        </p>
                        <p className="relative z-10 text-xs font-black text-slate-950 tabular-nums mt-1 leading-none">
                          {currentYearEntries.length.toLocaleString()}{' '}
                          <span className="text-[9px] font-semibold text-pink-600">({activeMonthsCount}/12 mo)</span>
                        </p>
                      </div>

                      <div className="relative overflow-hidden p-2.5 rounded-xl border border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                        <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-amber-500 pointer-events-none">
                          <Flame size={42} strokeWidth={1.75} />
                        </div>
                        <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                          <Flame size={14} className="text-amber-500 shrink-0" /> Longest Streak
                        </p>
                        <p className="relative z-10 text-xs font-black text-slate-950 tabular-nums mt-1 leading-none">
                          {longestStreak} Days{' '}
                          <span className="text-[9px] font-semibold text-amber-600">
                            ({consistencyPct.toFixed(0)}%)
                          </span>
                        </p>
                      </div>

                      <div className="relative overflow-hidden p-2.5 rounded-xl border border-indigo-200/80 bg-gradient-to-br from-white via-white to-indigo-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                        <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-indigo-500 pointer-events-none">
                          <Trophy size={42} strokeWidth={1.75} />
                        </div>
                        <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                          <Trophy size={14} className="text-indigo-500 shrink-0" /> Peak Month
                        </p>
                        <p className="relative z-10 text-xs font-black text-slate-950 tabular-nums mt-1 leading-none truncate">
                          {peakMonth && peakMonth.points > 0 ? (
                            <>
                              {peakMonth.shortName}{' '}
                              <span className="text-[9px] font-semibold text-indigo-600">
                                ({peakMonth.points.toLocaleString()})
                              </span>
                            </>
                          ) : (
                            '—'
                          )}
                        </p>
                      </div>

                      <div className="relative overflow-hidden p-2.5 rounded-xl border border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/60 shadow-sm flex flex-col justify-between min-h-[65px]">
                        <div className="absolute -top-1.5 -right-1.5 opacity-[0.14] text-emerald-500 pointer-events-none">
                          <CalendarCheck size={42} strokeWidth={1.75} />
                        </div>
                        <p className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-slate-500 flex items-center gap-1">
                          <CalendarCheck size={14} className="text-emerald-600 shrink-0" /> Active Day Avg
                        </p>
                        <p className="relative z-10 text-xs font-black text-slate-950 tabular-nums mt-1 leading-none">
                          {avgPointsPerActiveDay} PTS{' '}
                          <span className="text-[9px] font-semibold text-emerald-600">/ day</span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 3. Annual Data Matrix Module (Static 12-Month Dark Matrix + Finance Stack) */}
                  <div className="grid grid-cols-2 gap-6 mb-8 items-stretch">
                    <div className="bg-slate-800/95 rounded-2xl border border-slate-700/80 p-4 flex flex-col justify-between shadow-lg">
                      <div className="flex items-center justify-between mb-3">
                        <CalendarDays size={28} className="text-indigo-500" />
                        <div className="text-center">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                            {selectedYear} Month Matrix
                          </h4>
                          <p className="text-[8px] text-slate-400 uppercase tracking-widest">
                            12-Month Overview
                          </p>
                        </div>
                        <div className="text-[9px] text-center font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 tabular-nums">
                          <p>{activeMonthsCount} / 12</p>
                          <span>Active</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 flex-1">
                        {monthlyBreakdown.map(m => {
                          const isPeak = peakMonth && peakMonth.points > 0 && peakMonth.monthNum === m.monthNum;
                          return (
                            <div
                              key={m.monthNum}
                              className={`text-left p-2 rounded-xl border flex flex-col justify-between ${
                                m.count > 0
                                  ? 'bg-slate-900/75 border-slate-700/70'
                                  : 'bg-slate-900/35 border-slate-700/30 opacity-60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[9px] font-black tracking-wider text-white">{m.shortName}</span>
                                <div className="flex items-center gap-0.5">
                                  {isPeak && <Trophy size={8} className="text-amber-400" />}
                                  {m.achievedGoals.length > 0 && (
                                    <Star size={8} className="text-emerald-400 fill-emerald-400" />
                                  )}
                                </div>
                              </div>
                              <div className="my-1">
                                <p className="text-[11px] font-bold text-white tabular-nums leading-tight">
                                  {m.points.toLocaleString()}
                                  <span className="text-[7px] text-slate-400 font-normal ml-0.5">pts</span>
                                </p>
                                <p className="text-[7px] text-slate-400 tabular-nums">
                                  {m.activeDays}d · {m.count} logs
                                </p>
                              </div>
                              <div className="w-full h-1 bg-slate-700/80 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    m.pct >= 80
                                      ? 'bg-emerald-400'
                                      : m.pct >= 40
                                        ? 'bg-blue-400'
                                        : m.points > 0
                                          ? 'bg-indigo-400'
                                          : 'bg-slate-600'
                                  }`}
                                  style={{ width: `${Math.min(m.pct, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3 flex flex-col justify-between h-full">
                      <div className="p-4 border-[2px] border-slate-950 rounded-xl bg-white flex flex-col justify-center relative overflow-hidden shadow-lg">
                        <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                          <Zap size={40} />
                        </div>
                        <p className="text-[9px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest">
                          Year Net Yield ({selectedYear})
                        </p>
                        <p className="text-3xl font-bold text-slate-950 tracking-tighter tabular-nums">
                          {userYearPoints.toLocaleString()} PTS
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3.5 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden shadow-lg">
                          <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                            <Award size={36} />
                          </div>
                          <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                            <Award size={10} className="text-blue-500 inline mr-1" /> Peak Day
                          </p>
                          <p className="text-base font-bold text-slate-950 relative z-10 tabular-nums leading-tight">
                            {bestDay ? `${bestDay.points} PTS` : '—'}
                          </p>
                          <p className="text-[7px] font-semibold text-slate-400 uppercase relative z-10">
                            {bestDay ? bestDay.formatted : 'No logs'}
                          </p>
                        </div>

                        <div className="p-3.5 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden shadow-lg">
                          <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                            <Target size={36} />
                          </div>
                          <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                            <Target size={10} className="text-purple-500 inline mr-1" /> Year Goals
                          </p>
                          <p className="text-base font-bold text-slate-950 relative z-10 tabular-nums leading-tight">
                            {achievedAnnualGoals.length} / {annualGoals.length}
                          </p>
                          <p className="text-[7px] font-semibold text-purple-600 uppercase relative z-10">
                            {annualGoals.length > 0
                              ? `${Math.round((achievedAnnualGoals.length / annualGoals.length) * 100)}% Achieved`
                              : 'No goals'}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div
                          className={`p-4 border-[2px] rounded-xl flex flex-col justify-center relative overflow-hidden shadow-lg bg-white ${
                            isNegative ? 'border-red-500' : 'border-emerald-500'
                          }`}
                        >
                          <div
                            className={`absolute top-0 right-0 p-2 opacity-10 pointer-events-none ${
                              isNegative ? 'text-red-900' : 'text-emerald-900'
                            }`}
                          >
                            <Landmark size={38} />
                          </div>
                          <p
                            className={`text-[9px] font-semibold uppercase mb-0.5 tracking-widest ${
                              isNegative ? 'text-red-400' : 'text-emerald-400'
                            }`}
                          >
                            Annual Net Cashflow
                          </p>
                          <p
                            className={`text-2xl [overflow-wrap:anywhere] font-bold tracking-tighter tabular-nums ${
                              isNegative ? 'text-red-600' : 'text-emerald-600'
                            }`}
                          >
                            {isNegative ? '- ' : '+ '}
                            {yearCurr} {Math.abs(netAmount).toLocaleString()}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="shadow-lg p-3.5 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between relative overflow-hidden bg-red-50/50 border border-red-100">
                            <div className="absolute top-0 right-0 p-2 opacity-10 text-red-900 pointer-events-none">
                              <Banknote size={36} />
                            </div>
                            <p className="text-[8px] font-semibold uppercase text-red-500 mb-0.5 tracking-widest relative z-10">
                              <Banknote size={10} className="inline mr-1" /> Annual Debit
                            </p>
                            <p className="text-base font-semibold text-red-600 relative z-10 tabular-nums">
                              {yearCurr} {totalDebitAmt.toLocaleString()}
                            </p>
                          </div>

                          <div className="shadow-lg p-3.5 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between relative overflow-hidden bg-emerald-50/50 border border-emerald-100">
                            <div className="absolute top-0 right-0 p-2 opacity-10 text-emerald-900 pointer-events-none">
                              <Banknote size={36} />
                            </div>
                            <p className="text-[8px] font-semibold uppercase text-emerald-600 mb-0.5 tracking-widest relative z-10">
                              <Banknote size={10} className="inline mr-1" /> Annual Credit
                            </p>
                            <p className="text-base font-semibold text-emerald-600 relative z-10 tabular-nums">
                              {yearCurr} {totalCreditAmt.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4A. Annual Variance Projection Curve (Static SVG, Matches Original) */}
                  <div className="mb-5">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 m-0">
                        <ChartLine size={16} strokeWidth={3} className="text-purple-600 shrink-0" />
                        <span>Annual Variance Projection (Jan – Dec {selectedYear})</span>
                      </h3>
                    </div>

                    <div className="border border-slate-100 py-2.5 rounded-xl shadow-md bg-slate-50/50 relative">
                      <div className="flex items-center justify-between px-4 mb-2">
                        <ChartNetwork size={16} className="text-purple-400" />
                        <span className="flex-1 text-[8px] pl-1 font-bold uppercase tracking-[0.3em] text-slate-400">
                          12-Month Yield Curve ({selectedYear})
                        </span>
                        <div className="text-[7px] text-slate-100 uppercase tracking-widest bg-slate-600/70 px-2 py-0.5 rounded-full">
                          Monthly Target ~3,000 Pts
                        </div>
                      </div>

                      <div className="w-full px-2">
                        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto block">
                          <defs>
                            <linearGradient id="liteAnnualLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.24" />
                              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
                            </linearGradient>
                          </defs>
                          <line
                            x1={svgPadX}
                            y1={svgHeight - svgPadBottom}
                            x2={svgWidth - svgPadX}
                            y2={svgHeight - svgPadBottom}
                            stroke="#cbd5e1"
                            strokeWidth="1"
                          />
                          <line
                            x1={svgPadX}
                            y1={baselineY}
                            x2={svgWidth - svgPadX}
                            y2={baselineY}
                            stroke="#94a3b8"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                            opacity="0.55"
                          />
                          <path
                            d={`M ${svgPadX},${svgHeight - svgPadBottom} L ${polylineStr} L ${svgWidth - svgPadX},${svgHeight - svgPadBottom} Z`}
                            fill="url(#liteAnnualLineGrad)"
                          />
                          <polyline
                            fill="none"
                            stroke="#4f46e5"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polylineStr}
                          />
                          {monthlySvgPoints.map(p => {
                            const hasGoals = p.achievedGoals.length > 0;
                            return (
                              <g key={p.monthNum}>
                                <circle cx={p.x} cy={p.y} r="4.5" fill={hasGoals ? '#10b981' : '#4f46e5'} />
                                <text
                                  x={p.x}
                                  y={p.y - 10}
                                  textAnchor="middle"
                                  fontSize="9"
                                  className="fill-indigo-700 font-bold"
                                >
                                  {p.points}
                                </text>
                                {hasGoals && (
                                  <g>
                                    <circle
                                      cx={p.x}
                                      cy={p.y}
                                      r="8"
                                      fill="none"
                                      stroke="#10b981"
                                      strokeWidth="1.2"
                                      strokeDasharray="2 1"
                                    />
                                    <text
                                      x={p.x}
                                      y={p.y - 20}
                                      textAnchor="middle"
                                      className="fill-emerald-500 text-[13px] font-black"
                                    >
                                      ★
                                    </text>
                                    {showLabels && (
                                      <text
                                        x={p.x}
                                        y={p.y - 32 - (Math.min(p.achievedGoals.length, 2) - 1) * 10}
                                        textAnchor="middle"
                                        style={{
                                          paintOrder: 'stroke',
                                          strokeLinejoin: 'round',
                                          stroke: 'white',
                                          strokeWidth: '3px',
                                        }}
                                        className="fill-emerald-600 text-[8.5px] font-extrabold"
                                      >
                                        {p.achievedGoals.slice(0, 2).map((g, gi) => (
                                          <tspan key={g.id || gi} x={p.x} dy={gi === 0 ? 0 : '10px'}>
                                            {g.name.length > 14 ? `${g.name.slice(0, 12)}…` : g.name}
                                          </tspan>
                                        ))}
                                      </text>
                                    )}
                                  </g>
                                )}
                                <text
                                  x={p.x}
                                  y={svgHeight - 13}
                                  textAnchor="middle"
                                  fontSize="9.5"
                                  className="fill-slate-500 font-mono font-bold"
                                >
                                  {p.shortName}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* 4B. 12-Month Breakdown Table (Matches Original) */}
                  <div className="mb-7">
                    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900 text-white">
                            <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">Month</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                              Active
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                              Logs
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                              Yield Pts
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                              Efficiency
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">
                              Goals
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                              Debit
                            </th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                              Credit
                            </th>
                            <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">
                              Net Flow
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-[8.5px] tabular-nums">
                          {monthlyBreakdown.map(m => {
                            const curr = getCurrencySymbol(getAggregateCurrencyDisplay(m.entries));
                            const hasGoals = m.achievedGoals.length > 0;
                            return (
                              <tr key={m.monthNum}>
                                <td className="px-2.5 py-1 font-bold text-slate-900">{m.fullName}</td>
                                <td className="px-2 py-1 text-center text-slate-600">
                                  {m.activeDays}/{m.daysCount}
                                </td>
                                <td className="px-2 py-1 text-center text-slate-700 font-medium">{m.count}</td>
                                <td className="px-2 py-1 text-right font-bold text-slate-950">
                                  {m.points.toLocaleString()}
                                </td>
                                <td className="px-2 py-1 text-center">
                                  <span
                                    className={`font-semibold ${
                                      m.pct >= 80
                                        ? 'text-emerald-600'
                                        : m.pct >= 40
                                          ? 'text-blue-600'
                                          : 'text-slate-500'
                                    }`}
                                  >
                                    {m.pct.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="px-2 py-1 text-center font-semibold text-emerald-600">
                                  {hasGoals ? `${m.achievedGoals.length} ★` : '—'}
                                </td>
                                <td className="px-2 py-1 text-right text-red-600">
                                  {m.debit > 0 ? `-${curr}${m.debit.toLocaleString()}` : '—'}
                                </td>
                                <td className="px-2 py-1 text-right text-emerald-600">
                                  {m.credit > 0 ? `+${curr}${m.credit.toLocaleString()}` : '—'}
                                </td>
                                <td
                                  className={`px-2.5 py-1 text-right font-bold ${
                                    m.net < 0 ? 'text-red-600' : m.net > 0 ? 'text-emerald-600' : 'text-slate-400'
                                  }`}
                                >
                                  {m.debit > 0 || m.credit > 0
                                    ? `${m.net < 0 ? '-' : '+'}${curr}${Math.abs(m.net).toLocaleString()}`
                                    : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* 5. Full-Year Progression Frequency Index (Static Lightweight SVG Heatmap) */}
                  {(() => {
                    const dayData: Record<string, { pts: number; count: number; hasGoal: boolean }> = {};
                    entries.forEach(e => {
                      const d = e.fromDate || e.toDate;
                      if (d && d.startsWith(`${selectedYear}-`)) {
                        if (!dayData[d]) dayData[d] = { pts: 0, count: 0, hasGoal: false };
                        dayData[d].pts += e.points || 0;
                        dayData[d].count += 1;
                      }
                    });
                    goals.forEach(g => {
                      if (g.achievedAt && g.achievedAt.startsWith(`${selectedYear}-`)) {
                        if (!dayData[g.achievedAt]) dayData[g.achievedAt] = { pts: 0, count: 0, hasGoal: false };
                        dayData[g.achievedAt].hasGoal = true;
                      }
                    });

                    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                    const weekdayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
                    const jan1 = new Date(yearNum, 0, 1);
                    const startOfGrid = new Date(jan1);
                    startOfGrid.setDate(jan1.getDate() - jan1.getDay());
                    const runner = new Date(startOfGrid);

                    const cellSize = 12;
                    const gap = 2;
                    const pitch = cellSize + gap;
                    const leftGutter = 32;
                    const topGutter = 16;

                    const monthLabels: Array<{ x: number; label: string }> = [];
                    const cells: Array<{ x: number; y: number; fill: string; stroke: string; key: string }> = [];
                    let prevMonth = -1;

                    for (let wIdx = 0; wIdx < 53; wIdx++) {
                      let firstMonthInWeek: number | null = null;
                      let fallbackMonth = runner.getMonth();
                      for (let dIdx = 0; dIdx < 7; dIdx++) {
                        const isCurrentYear = runner.getFullYear() === yearNum;
                        const mIdx = runner.getMonth();
                        if (isCurrentYear && firstMonthInWeek === null) firstMonthInWeek = mIdx;
                        const mStr = String(mIdx + 1).padStart(2, '0');
                        const dStr = String(runner.getDate()).padStart(2, '0');
                        const key = `${runner.getFullYear()}-${mStr}-${dStr}`;
                        if (isCurrentYear) {
                          const info = dayData[key];
                          let fill = 'rgba(229,231,235,0.6)';
                          let stroke = 'rgba(209,213,219,0.25)';
                          if (info && (info.count > 0 || info.hasGoal)) {
                            if (info.hasGoal) {
                              fill =
                                info.pts >= 100
                                  ? '#059669'
                                  : info.pts >= 60
                                    ? 'rgba(16,185,129,0.75)'
                                    : info.pts >= 30
                                      ? 'rgba(16,185,129,0.45)'
                                      : 'rgba(16,185,129,0.20)';
                              stroke = 'rgba(16,185,129,0.18)';
                            } else {
                              fill =
                                info.pts >= 100
                                  ? '#4f46e5'
                                  : info.pts >= 60
                                    ? 'rgba(99,102,241,0.75)'
                                    : info.pts >= 30
                                      ? 'rgba(99,102,241,0.45)'
                                      : 'rgba(99,102,241,0.20)';
                              stroke = 'rgba(99,102,241,0.18)';
                            }
                          }
                          cells.push({
                            x: leftGutter + wIdx * pitch,
                            y: topGutter + dIdx * pitch,
                            fill,
                            stroke,
                            key,
                          });
                        }
                        runner.setDate(runner.getDate() + 1);
                      }
                      const weekMonth = firstMonthInWeek !== null ? firstMonthInWeek : fallbackMonth;
                      if (wIdx === 0 || prevMonth !== weekMonth) {
                        monthLabels.push({ x: leftGutter + wIdx * pitch, label: monthNames[weekMonth].toUpperCase() });
                      }
                      prevMonth = weekMonth;
                    }
                    const hmW = leftGutter + 53 * pitch - gap;
                    const hmH = topGutter + 7 * pitch - gap;
                    return (
                      <div className="mb-7 w-full">
                        <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                          <ClipboardList size={16} className="text-indigo-600" />
                          Progression Frequency Index ({selectedYear})
                        </h3>
                        <div className="border border-slate-100 p-2.5 rounded-xl bg-slate-100/50 shadow-[0px_0px_12px_1px_rgba(0,_0,_0,_0.1)] w-full">
                          <div className="grid grid-cols-3 items-center w-full text-[9px] font-medium whitespace-nowrap mb-2">
                            <div className="flex items-center gap-1 justify-start">
                              <Grid3x3 size={16} className="text-indigo-400 font-bold" />
                              <span className="text-gray-500 font-bold">Full-Year Journey Heatmap</span>
                            </div>
                            <div className="text-center font-bold text-indigo-500 tracking-wider">{`( ${selectedYear} )`}</div>
                            <div className="text-right tabular-nums text-slate-600">
                              <span className="text-indigo-500 font-bold">
                                {String(activeDaysCount).padStart(3, '0')}
                              </span>
                              <span className="font-bold"> / {totalYearDays}</span> Days Active
                            </div>
                          </div>

                          <svg viewBox={`0 0 ${hmW} ${hmH}`} className="w-full h-auto block my-1">
                            {monthLabels.map(ml => (
                              <text
                                key={`${ml.label}-${ml.x}`}
                                x={ml.x}
                                y={10}
                                fontSize="8"
                                fontWeight="900"
                                letterSpacing="0.06em"
                                fill="#4f46e5"
                              >
                                {ml.label}
                              </text>
                            ))}
                            {weekdayNames.map((wd, idx) => (
                              <text
                                key={wd}
                                x={leftGutter - 5}
                                y={topGutter + idx * pitch + cellSize - 2.5}
                                textAnchor="end"
                                fontSize="7.5"
                                fontWeight="900"
                                letterSpacing="0.08em"
                                fill="#9ca3af"
                              >
                                {wd}
                              </text>
                            ))}
                            {cells.map(c => (
                              <rect
                                key={c.key}
                                x={c.x}
                                y={c.y}
                                width={cellSize}
                                height={cellSize}
                                rx="2"
                                fill={c.fill}
                                stroke={c.stroke}
                                strokeWidth="0.5"
                              />
                            ))}
                          </svg>

                          <div className="mt-1 pt-1 border-t border-slate-100 grid grid-cols-3 items-center w-full text-[9px] text-gray-500 font-medium whitespace-nowrap">
                            <div className="flex items-center gap-1 justify-start font-bold">
                              <span className="text-gray-400">Less Active </span>
                              <div className="w-3 h-3 rounded-[2px] bg-gray-200/60 shrink-0" />
                              <div className="w-3 h-3 rounded-[2px] bg-indigo-500/20 shrink-0" />
                              <div className="w-3 h-3 rounded-[2px] bg-indigo-500/45 shrink-0" />
                              <div className="w-3 h-3 rounded-[2px] bg-indigo-500/75 shrink-0" />
                              <div className="w-3 h-3 rounded-[2px] bg-indigo-600 shrink-0" />
                              <span className="text-gray-400"> More Active</span>
                            </div>
                            <div className="text-center tracking-wider">
                              <span>Classification: </span>
                              <span className="text-indigo-600 font-bold">{rankSpaceName}</span>
                            </div>
                            <div className="text-right tabular-nums text-slate-500">
                              <div className="inline-block bg-indigo-100/60 rounded-full p-0.5 px-3">
                                <span className="text-indigo-600 font-bold">{annualGrade}</span>
                                <span> : Grade</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 6. Annual Strategic Objectives (4-Col Grid Matching Original) */}
                  <div className="mb-7">
                    <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                      <Target size={16} className="text-green-600" />
                      Annual Strategic Objectives ({selectedYear})
                      <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                        ({annualGoals.filter(g => !!g.achievedAt).length}/{annualGoals.length} ACHIEVED)
                      </span>
                    </h3>
                    <div className="grid grid-cols-4 gap-2.5">
                      {[...annualGoals]
                        .sort((a, b) => {
                          const aAch = !!a.achievedAt;
                          const bAch = !!b.achievedAt;
                          if (aAch && !bAch) return -1;
                          if (!aAch && bAch) return 1;
                          if (aAch && bAch) {
                            const cmp = String(a.achievedAt).localeCompare(String(b.achievedAt));
                            if (cmp !== 0) return cmp;
                          }
                          return (a.name || '').localeCompare(b.name || '');
                        })
                        .map(g => {
                          const isAchieved = !!g.achievedAt;
                          return (
                            <div
                              key={g.id}
                              className={`relative p-2.5 border rounded-xl flex flex-col justify-between min-h-[84px] shadow-sm ${
                                isAchieved
                                  ? 'border-emerald-300/90 bg-gradient-to-br from-emerald-50/60 to-white'
                                  : 'border-slate-200 bg-white'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span
                                  className={`text-[7px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                                    isAchieved
                                      ? 'text-emerald-700 bg-emerald-100/70 border-emerald-200'
                                      : 'text-rose-600 bg-rose-50 border-rose-200'
                                  }`}
                                >
                                  {g.code}
                                </span>
                                <span className="text-[10px] font-black text-slate-950 tabular-nums">+{g.points}</span>
                              </div>
                              <div className="mb-1.5">
                                <p className="text-[10px] font-bold text-slate-950 leading-snug line-clamp-2 uppercase tracking-tight">
                                  {g.name}
                                </p>
                                <p className="text-[7px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">
                                  Target: {g.deadlineMonth} {g.deadlineYear}
                                </p>
                              </div>
                              <div className="pt-1.5 mt-auto border-t border-slate-100 flex items-center justify-between gap-1">
                                <span
                                  className={`text-[7px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                                    isAchieved ? 'text-emerald-700' : 'text-rose-600'
                                  }`}
                                >
                                  {isAchieved ? <CheckCircle2 size={10} /> : <Clock size={10} />}
                                  {isAchieved ? formatDateDDMMYYYY(g.achievedAt) : 'PENDING'}
                                </span>
                                {isAchieved && <Star size={10} className="text-emerald-500 fill-emerald-500 shrink-0" />}
                              </div>
                            </div>
                          );
                        })}

                      {annualGoals.length === 0 && (
                        <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                          No annual objectives recorded for {selectedYear}.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 7. Annual Participation Matrix (5-Col Grid Matching Original) */}
                  <div className="mb-7">
                    <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                      <BarChart3 size={16} className="text-blue-600" />
                      Annual Participation Matrix
                      <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                        ({activitySummary.length} Categories)
                      </span>
                    </h3>
                    <div className="grid grid-cols-5 gap-2">
                      {activitySummary.map(item => {
                        const hasGoal = goals && goals.some(g => g.code === item.code);
                        return (
                          <div
                            key={item.code}
                            className={`relative p-2 border rounded-lg flex flex-col justify-between min-h-[64px] shadow-md bg-white ${
                              hasGoal ? 'border-emerald-300' : 'border-slate-100'
                            }`}
                          >
                            <div className="flex justify-between items-start mb-0.5">
                              <span
                                className={`text-[7px] font-bold uppercase px-1 py-0.25 rounded border ${
                                  hasGoal
                                    ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
                                    : 'text-blue-600 bg-blue-50 border-blue-100'
                                }`}
                              >
                                {item.code}
                              </span>
                              <span className="text-[10px] font-black text-slate-950 tabular-nums">
                                +{item.totalPoints.toLocaleString()}
                              </span>
                            </div>
                            <div className="pr-4">
                              <p className="text-[9px] font-medium text-slate-950 uppercase truncate mb-0.25">
                                {item.name}
                              </p>
                              <p className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest tabular-nums">
                                Logs: {item.count} · {item.sharePct.toFixed(0)}%
                              </p>
                            </div>
                            {hasGoal && (
                              <div className="absolute bottom-1 right-1 text-emerald-500">
                                <Star size={10} color="#10b981" fill="#10b981" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {activitySummary.length === 0 && (
                        <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                          No participation records for {selectedYear}.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 8. Annual Log Diary (Matches Original Table UI, static & capped at 60 rows) */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-3 gap-2">
                      <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 whitespace-nowrap">
                        <NotebookText size={16} className="text-pink-600" />
                        Annual Log Diary
                        <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                          ({currentYearEntries.length} LOGS)
                        </span>
                      </h3>
                      {currentYearEntries.length > LITE_LOG_LIMIT && (
                        <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-wider">
                          Showing {flatEntries.length} of {currentYearEntries.length}
                        </span>
                      )}
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm">
                      <table className="w-full text-left border-collapse table-fixed">
                        <colgroup>
                          <col className="w-24" />
                          <col className="w-12" />
                          <col />
                          {hasAttachmentsInReport && <col className="w-16" />}
                          {hasTransactionsInReport && <col className="w-20" />}
                          <col className="w-14" />
                        </colgroup>
                        <thead>
                          <tr className="bg-slate-950 text-white">
                            <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">
                              Timestamp
                            </th>
                            <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">
                              Code
                            </th>
                            <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-left">
                              Entry Details
                            </th>
                            {hasAttachmentsInReport && (
                              <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-center">
                                QR
                              </th>
                            )}
                            {hasTransactionsInReport && (
                              <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-right">
                                Account
                              </th>
                            )}
                            <th className="px-4 py-2 text-[7px] font-semibold uppercase tracking-widest text-center">
                              Pts
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {dateKeys.length === 0 ? (
                            <tr>
                              <td
                                colSpan={3 + (hasAttachmentsInReport ? 1 : 0) + (hasTransactionsInReport ? 1 : 0) + 1}
                                className="p-6 text-center text-[9px] font-medium text-slate-300 italic"
                              >
                                No records found for {selectedYear}.
                              </td>
                            </tr>
                          ) : (
                            dateKeys.map(dateStr => {
                              const dayLogs = grouped[dateStr];
                              const dayPts = dayLogs.reduce((s, x) => s + (x.points || 0), 0);
                              const dayDebit = dayLogs.reduce((s, x) => s + (x.debit || 0), 0);
                              const dayCredit = dayLogs.reduce((s, x) => s + (x.credit || 0), 0);
                              const dayCurr = getCurrencySymbol(getAggregateCurrencyDisplay(dayLogs));
                              const achievedToday = goals.some(g => g.achievedAt === dateStr);
                              const colCount =
                                3 + (hasAttachmentsInReport ? 1 : 0) + (hasTransactionsInReport ? 1 : 0) + 1;

                              return (
                                <React.Fragment key={dateStr}>
                                  <tr className="bg-slate-100/50 border-y border-slate-100">
                                    <td colSpan={colCount} className="px-4 py-1.5">
                                      <div className="flex justify-between items-center gap-2">
                                        <span className="text-[10px] font-semibold text-slate-950 tracking-[0.05em] uppercase flex items-center gap-2 rounded-full px-3.5 py-0.5 bg-white shadow-[0px_0px_8px_0px_rgba(0,_0,_0,_0.08)]">
                                          <Clock size={10} className="text-blue-500" />
                                          {new Date(dateStr).toLocaleDateString('en-GB', {
                                            day: '2-digit',
                                            month: 'short',
                                            year: 'numeric',
                                          })}
                                          <span className="text-gray-600/75">{` (${new Date(dateStr).toLocaleDateString('en-GB', { weekday: 'long' })})`}</span>
                                          {achievedToday && (
                                            <Star size={10} className="text-amber-500 fill-amber-500" />
                                          )}
                                        </span>
                                        <span className="text-[7px] font-semibold text-slate-400 uppercase tracking-widest px-2 py-0.5 rounded-full bg-white shadow-[0px_0px_8px_0px_rgba(0,_0,_0,_0.08)] flex items-center gap-2">
                                          <span>
                                            Debit:{' '}
                                            <span className="text-red-600 font-bold">
                                              -{dayDebit} {dayCurr}
                                            </span>
                                          </span>
                                          <span className="text-slate-300">|</span>
                                          <span>
                                            Credit:{' '}
                                            <span className="text-emerald-600 font-bold">
                                              +{dayCredit} {dayCurr}
                                            </span>
                                          </span>
                                          <span className="text-slate-300">|</span>
                                          <span>
                                            DAY YIELD: <span className="text-slate-950">{dayPts} PTS</span>
                                          </span>
                                        </span>
                                      </div>
                                    </td>
                                  </tr>

                                  {dayLogs.map(e => {
                                    const isGoal = isGoalEntry(e);
                                    const hasDescription = !!(e.description && e.description.trim().length > 0);
                                    const hasQR = !!(e.attachment && hasAttachmentsInReport);
                                    const hasTransaction = (e.debit! > 0 || e.credit! > 0) && hasTransactionsInReport;
                                    const qrSize = hasQR && (!hasTransaction || hasDescription) ? 55 : 42;
                                    const shouldExpandDesc = hasAttachmentsInReport && !hasQR;
                                    return (
                                      <tr key={e.id} className="align-top">
                                        <td className="px-4 py-2 text-[9px] font-semibold text-slate-900 whitespace-nowrap leading-tight text-left">
                                          {e.isLongEvent ? (
                                            <>
                                              {e.fromTime || e.toTime}{' '}
                                              <span className="text-gray-600/75">To</span>{' '}
                                              {e.toTime || e.fromTime}
                                            </>
                                          ) : (
                                            e.fromTime || e.toTime
                                          )}
                                        </td>
                                        <td className="px-2 py-2 text-left">
                                          <span
                                            className={`text-[7px] font-semibold uppercase px-1.5 py-0.5 rounded border ${
                                              isGoal
                                                ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
                                                : 'text-blue-600 bg-blue-50 border-blue-100'
                                            }`}
                                          >
                                            {e.code}
                                          </span>
                                        </td>
                                        <td colSpan={shouldExpandDesc ? 2 : 1} className="px-4 py-2 text-left">
                                          <p className="text-[10px] font-semibold leading-tight text-slate-950 mb-1 uppercase tracking-tighter flex items-center gap-1 justify-start">
                                            {isGoal && <Star size={8} className="text-amber-500 fill-amber-500" />}
                                            {e.name}
                                          </p>
                                          {hasDescription && (
                                            <p className="text-[8px] leading-normal whitespace-pre-wrap border-l pl-2 mt-1 text-left text-slate-600 border-slate-200">
                                              {e.description}
                                            </p>
                                          )}
                                        </td>
                                        {hasAttachmentsInReport && !shouldExpandDesc && (
                                          <td className="px-1 py-1 text-center">
                                            <div className="flex flex-col items-center justify-center">
                                              <a
                                                href={e.attachment}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title={`Open link: ${e.attachment}`}
                                                className="inline-flex items-center justify-center rounded-none overflow-hidden active:opacity-50"
                                              >
                                                <QRCodeSVG value={e.attachment} size={qrSize} level="M" />
                                              </a>
                                            </div>
                                          </td>
                                        )}
                                        {hasTransactionsInReport && (
                                          <td className="px-4 py-2 text-[8px] font-semibold whitespace-pre-wrap text-right tabular-nums">
                                            {hasTransaction ? (
                                              <>
                                                {e.debit! > 0 && (
                                                  <span className="text-red-600">
                                                    -{e.debit}
                                                    {getCurrencySymbol(e.moneyCode)}
                                                  </span>
                                                )}
                                                {e.credit! > 0 && (
                                                  <span className="text-emerald-600 ml-1">
                                                    +{e.credit}
                                                    {getCurrencySymbol(e.moneyCode)}
                                                  </span>
                                                )}
                                              </>
                                            ) : null}
                                          </td>
                                        )}
                                        <td className="px-4 py-2 text-center text-[10px] font-semibold text-slate-950 tabular-nums">
                                          {new Intl.NumberFormat('en-US', { signDisplay: 'always' }).format(
                                            Number(e.points) || 0
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                      {hasMore && (
                        <div className="p-2.5 text-center border-t border-slate-200 bg-slate-50 no-print">
                          <button
                            type="button"
                            onClick={() => setLiteShowAllLogs(true)}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-950 text-white text-[9px] font-bold uppercase tracking-wider"
                          >
                            Show all {currentYearEntries.length} logs
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 9. Verified Annual Transcript Footer (Matches Original) */}
                  <div className="mt-auto pt-3 border-t-2 border-slate-900 flex items-center justify-between gap-6">
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center justify-center">
                          <BadgeCheck size={22} strokeWidth={2.5} className="text-emerald-400" />
                        </div>
                        <div>
                          <p className="m-0 text-[7px] font-medium text-slate-500 uppercase tracking-widest">
                            SoloDiary • EST 2026
                          </p>
                          <h4 className="m-0 text-[10px] font-semibold uppercase tracking-tight text-slate-900 leading-none">
                            Verified Annual Transcript ({selectedYear})
                          </h4>
                        </div>
                      </div>

                      <p className="text-[7.5px] text-slate-600 leading-relaxed m-0 border-l-2 border-slate-200 pl-2 italic">
                        This SoloDiary Annual Report for {userName.toUpperCase()} certifies all recorded achievements,
                        financial flows, and chronological logs across fiscal year {selectedYear}.
                      </p>

                      <div className="pt-0 flex items-center gap-1">
                        <span className="text-[7px] font-semibold text-slate-900 uppercase">
                          Authorized Signatory:
                        </span>
                        <span className="text-[8px] font-medium text-slate-700 border-b border-slate-300 px-2 min-w-[80px]">
                          {userName.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <div className="qr-frame p-1 flex items-center justify-center bg-white border border-slate-200 rounded-none shadow-sm">
                        <a
                          href="https://solo-diary-khaki.vercel.app/"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Visit SoloDiary website"
                          className="inline-flex items-center justify-center rounded-none overflow-hidden active:opacity-50"
                        >
                          <QRCodeSVG
                            value="https://solo-diary-khaki.vercel.app/"
                            size={54}
                            level="M"
                            includeMargin={false}
                            imageSettings={{
                              src: solodiarySvgDataUrl,
                              height: 15,
                              width: 15,
                              excavate: true,
                            }}
                          />
                        </a>
                      </div>
                      <div className="flex flex-col items-center">
                        <span className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest">
                          Scan to Visit
                        </span>
                        <span className="text-[5px] font-medium text-slate-300 lowercase">solodiary website</span>
                      </div>
                    </div>
                  </div>

                  <span className="text-[6px] font-medium text-slate-300 text-center mt-1">
                    &copy; {currentYearNum} • <span className="text-green-300">SoloDiary</span> @{' '}
                    <span className="text-blue-300">Raj Prajapati</span> • Lite Preview
                  </span>
                </div>
              );
            })()
          )}
        </div>
      )}

      {isDesktop && (
        <button onClick={closeDesktop} className="close-desktop-btn">
          <X size={20} />
        </button>
      )}

      {hoverTooltip && hoverTooltip.goals.length > 0 && (
        <div
          className="fixed z-[9999] pointer-events-none bg-slate-950/95 text-white border border-emerald-500/40 rounded-lg px-3 py-2 shadow-xl text-[10px] max-w-[260px]"
          style={{
            left: Math.min(hoverTooltip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 270),
            top: Math.max(hoverTooltip.y - 14, 12),
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1 mb-1">
            <span className="font-bold text-emerald-400 uppercase">{hoverTooltip.title}</span>
            <span className="font-semibold text-slate-300 tabular-nums">{hoverTooltip.points} pts</span>
          </div>
          <div className="space-y-0.5">
            {hoverTooltip.goals.map((g, idx) => (
              <div key={g.id || idx} className="flex items-center justify-between gap-2 text-white">
                <span className="font-medium truncate">
                  <span className="text-emerald-400 mr-1">★</span>
                  {g.name}
                </span>
                <span className="text-emerald-300 font-bold shrink-0">+{g.points}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rich hover tooltip for 12-Month Matrix tiles in OG preview */}
      {monthTileTooltip && (
        <div
          className={`no-print fixed z-[99999] pointer-events-none bg-slate-950/95 text-white border rounded-xl px-3 py-2 shadow-2xl text-[10px] min-w-[195px] max-w-[275px] ${
            monthTileTooltip.goals.length > 0 ? 'border-emerald-500/50' : 'border-slate-600/80'
          }`}
          style={{
            left: Math.min(monthTileTooltip.x + 14, typeof window !== 'undefined' ? window.innerWidth - 285 : 500),
            top: Math.max(Math.min(monthTileTooltip.y - 14, typeof window !== 'undefined' ? window.innerHeight - 170 : 300), 12),
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1 mb-1">
            <span
              className={`font-bold uppercase tracking-wide ${
                monthTileTooltip.goals.length > 0 ? 'text-emerald-400' : 'text-sky-400'
              }`}
            >
              {monthTileTooltip.title}
            </span>
            <span
              className={`font-bold font-mono tabular-nums ${
                monthTileTooltip.points > 0
                  ? 'text-emerald-400'
                  : monthTileTooltip.points < 0
                    ? 'text-rose-400'
                    : 'text-slate-400'
              }`}
            >
              {monthTileTooltip.points > 0 ? `+${monthTileTooltip.points}` : monthTileTooltip.points} pts
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[9px] text-slate-300 font-semibold">
            <span>
              {monthTileTooltip.activeDays}d ·{' '}
              {monthTileTooltip.count > 0
                ? `${monthTileTooltip.count} Log${monthTileTooltip.count !== 1 ? 's' : ''}`
                : 'No logs'}
            </span>
            {(monthTileTooltip.credit > 0 || monthTileTooltip.debit > 0) && (
              <span className="font-mono tabular-nums">
                {monthTileTooltip.credit > 0 && (
                  <span className="text-emerald-400 mr-1">
                    +{monthTileTooltip.credit}
                    {monthTileTooltip.currency}
                  </span>
                )}
                {monthTileTooltip.debit > 0 && (
                  <span className="text-rose-400">
                    -{monthTileTooltip.debit}
                    {monthTileTooltip.currency}
                  </span>
                )}
              </span>
            )}
          </div>
          {monthTileTooltip.goals.length > 0 && (
            <div className="mt-1 pt-1 border-t border-slate-800/80 space-y-0.5">
              {monthTileTooltip.goals.map((g, idx) => (
                <div key={g.id || idx} className="flex items-center justify-between gap-2 text-white">
                  <span className="font-medium truncate">
                    <span className="text-emerald-400 mr-1">★</span>
                    {g.name}
                  </span>
                  <span className="text-emerald-300 font-bold shrink-0">+{g.points}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <style>{`
        .desktop-view-active #annual-printable-report,
        .desktop-view-active #lite-annual-preview {
          width: 1024px !important;
          min-width: 1024px;
          transform-origin: top left;
        }
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print { display: none !important; }
          #annual-report-wrapper {
            display: block !important;
            position: relative !important;
            inset: auto !important;
            width: auto !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
            z-index: auto !important;
            animation: none !important;
            transform: none !important;
          }
          #annual-printable-report {
            box-shadow: none !important;
            border: none !important;
            padding: 5mm 7mm !important;
            margin: 0 !important;
            width: 210mm !important;
            max-width: none !important;
            min-height: 0 !important;
            height: auto !important;
            overflow: visible !important;
            border-radius: 0 !important;
            display: block !important;
            font-size: 85% !important;
          }
          .print-section {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print-heading-sticky {
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
          .break-inside-avoid {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          thead.table-header-group { display: table-header-group !important; }
          @page {
            margin: 0;
            size: A4;
          }
          tr { page-break-inside: avoid !important; break-inside: avoid !important; }
          table { width: 100% !important; border-collapse: collapse !important; }
        }
        .annual-matrix-card.active {
          border: 2px solid #2563eb !important;
          background: #eff6ff !important;
          transform: translateY(-2px);
        }
        .annual-log-row.highlighted,
        tr.highlighted {
          background: #fffbeb !important;
          border-left: 4px solid #f59e0b !important;
        }
      `}</style>
    </>
  );
};

export default AnnuallyReportGenerator;
