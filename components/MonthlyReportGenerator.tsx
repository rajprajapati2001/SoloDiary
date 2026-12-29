import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';
import {
  Printer,
  FileChartColumn,
  FileText,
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
  FileX,
  Globe,
  Loader2,
  CalendarDays,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Activity,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import LineGraph from './LineGraph';
import CalendarView from './CalendarView';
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
    '#2563eb', // blue
    '#7c3aed', // purple
    '#059669', // emerald
    '#d97706', // amber
    '#dc2626', // red
    '#4f46e5', // indigo
    '#0284c7', // sky
    '#db2777', // pink
    '#0d9488', // teal
    '#475569', // slate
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

    console.log('Download triggered successfully');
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

export interface MonthlyReportGeneratorProps {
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

const MonthlyReportGenerator: React.FC<MonthlyReportGeneratorProps> = ({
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
  const [rankSpaceName, setRankSpaceName] = useState<string>('Zero-G Cadence');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return String(d.getMonth() + 1).padStart(2, '0');
  });
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());
  const [_selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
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
      return typeof window !== 'undefined' && window.localStorage.getItem('solodiary_monthly_lite_preview') === 'true';
    } catch {
      return false;
    }
  });
  const [forceOriginalForExport, setForceOriginalForExport] = useState<boolean>(false);
  const [liteShowAllLogs, setLiteShowAllLogs] = useState<boolean>(false);
  const [tableHoverTooltip, setTableHoverTooltip] = useState<{
    x: number;
    y: number;
    title: string;
    points: number;
    goals: Goal[];
  } | null>(null);

  const reportWrapperRef = useRef<HTMLDivElement>(null);
  const printableReportRef = useRef<HTMLDivElement>(null);
  const isReportMounted = isDesktop || isPreviewOpen || tempExportMount;
  const renderOriginal = !isLitePreview || forceOriginalForExport;

  useEffect(() => {
    try {
      window.localStorage.setItem('solodiary_monthly_lite_preview', isLitePreview ? 'true' : 'false');
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [isLitePreview]);

  useEffect(() => {
    setLiteShowAllLogs(false);
  }, [selectedMonth, selectedYear, isLitePreview]);

  const months = [
    { v: '01', l: 'January' }, { v: '02', l: 'February' }, { v: '03', l: 'March' },
    { v: '04', l: 'April' }, { v: '05', l: 'May' }, { v: '06', l: 'June' },
    { v: '07', l: 'July' }, { v: '08', l: 'August' }, { v: '09', l: 'September' },
    { v: '10', l: 'October' }, { v: '11', l: 'November' }, { v: '12', l: 'December' }
  ];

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
        const mObj = months.find(m => m.l.toLowerCase() === g.deadlineMonth.toLowerCase());
        if (mObj) set.add(mObj.v);
      }
      if (g.achievedAt) {
        const aParts = g.achievedAt.split('-');
        if (aParts[0] === selectedYear && aParts[1]) set.add(aParts[1].padStart(2, '0'));
      }
    });
    return set;
  }, [entries, goals, selectedYear]);

  const monthLabelText = months.find(m => m.v === selectedMonth)?.l || '';

  const formatDateDDMMYYYY = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('default', { month: 'short' }).toUpperCase();
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const handleDateClick = (dateStr: string) => {
    setSelectedDate(dateStr);
    const element = document.getElementById(`ledger-date-${dateStr}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      element.classList.add('bg-blue-50', 'dark:bg-blue-900/20');
      setTimeout(() => {
        element.classList.remove('bg-blue-50', 'dark:bg-blue-900/20');
      }, 200);
    }
  };

  const currentMonthEntries = useMemo(() => {
    return entries
      .filter(e => {
        const parts = (e.fromDate || e.toDate || '').split('-');
        return parts[0] === selectedYear && parts[1] === selectedMonth;
      })
      .sort(
        (a, b) =>
          (a.fromDate || a.toDate || '').localeCompare(b.fromDate || b.toDate || '') ||
          getSortableTime(a).localeCompare(getSortableTime(b))
      );
  }, [entries, selectedMonth, selectedYear]);

  const reportGoals = useMemo(() => {
    return goals.filter(g => {
      const isThisMonthDeadline = g.deadlineMonth === monthLabelText && g.deadlineYear.toString() === selectedYear;
      const isThisMonthAchieved = g.achievedAt && g.achievedAt.startsWith(`${selectedYear}-${selectedMonth}`);
      return isThisMonthDeadline || isThisMonthAchieved;
    });
  }, [goals, monthLabelText, selectedYear, selectedMonth]);

  const activitySummary = useMemo(() => {
    const summaryMap: Record<string, { name: string; count: number; totalPoints: number }> = {};
    currentMonthEntries.forEach(e => {
      if (!summaryMap[e.code]) {
        summaryMap[e.code] = { name: e.name, count: 0, totalPoints: 0 };
      }
      summaryMap[e.code].count += 1;
      summaryMap[e.code].totalPoints += e.points || 0;
    });
    return Object.entries(summaryMap)
      .map(([code, data]) => ({
        code,
        ...data,
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [currentMonthEntries]);

  const userMonthPoints = useMemo(() => {
    return currentMonthEntries.reduce((s, e) => s + (e.points || 0), 0);
  }, [currentMonthEntries]);

  const daysInMonthCount = new Date(parseInt(selectedYear), parseInt(selectedMonth), 0).getDate();
  const monthTargetBase = daysInMonthCount * 100;

  const monthProgressPct = useMemo(() => {
    if (monthTargetBase === 0) return 0;
    return (userMonthPoints / monthTargetBase) * 100;
  }, [userMonthPoints, monthTargetBase]);

  // Cumulative yearly points calculation: January until selected month
  const yearPoints = useMemo(() => {
    return entries
      .filter(e => {
        const parts = (e.fromDate || e.toDate).split('-');
        return parts[0] === selectedYear && parts[1] <= selectedMonth;
      })
      .reduce((s, e) => s + (e.points || 0), 0);
  }, [entries, selectedYear, selectedMonth]);

  // Cumulative yearly goals calculation: January until selected month
  const yearGoalsAchievedCount = useMemo(() => {
    return goals.filter(g => {
      if (!g.achievedAt) return false;
      const parts = g.achievedAt.split('-');
      return parts[0] === selectedYear && parts[1] <= selectedMonth;
    }).length;
  }, [goals, selectedYear, selectedMonth]);

  const totalDebitAmt = currentMonthEntries.reduce((s, e) => s + (e.debit || 0), 0);
  const totalCreditAmt = currentMonthEntries.reduce((s, e) => s + (e.credit || 0), 0);

  const groupedLogsByDate = useMemo(() => {
    const groups: Record<string, ActivityEntry[]> = {};
    currentMonthEntries.forEach(e => {
      const eDate = e.fromDate || e.toDate;
      if (!groups[eDate]) groups[eDate] = [];
      groups[eDate].push(e);
    });
    return groups;
  }, [currentMonthEntries]);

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
  }, [groupedLogsByDate, searchQuery, cashFilter, descFilter]);

  const sortedDateKeys = useMemo(() => {
    return Object.keys(filteredGroupedLogsByDate).sort((a, b) =>
      sortOrder === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
    );
  }, [filteredGroupedLogsByDate, sortOrder]);

  const visibleLogsCount = useMemo(() => {
    return sortedDateKeys.reduce((acc, k) => acc + (filteredGroupedLogsByDate[k]?.length || 0), 0);
  }, [sortedDateKeys, filteredGroupedLogsByDate]);

  // Selected Month Single-Line Summary for Variance Projection Bottom Table
  const selectedMonthSummary = useMemo(() => {
    const achievedGoals = goals.filter(
      g => g.achievedAt && g.achievedAt.startsWith(`${selectedYear}-${selectedMonth}`)
    );
    const activeDays = Object.keys(groupedLogsByDate).length;
    const net = totalCreditAmt - totalDebitAmt;
    return {
      monthLabel: `${monthLabelText} ${selectedYear}`,
      activeDays,
      totalDays: daysInMonthCount,
      logsCount: currentMonthEntries.length,
      points: userMonthPoints,
      pct: monthProgressPct,
      achievedGoals,
      debit: totalDebitAmt,
      credit: totalCreditAmt,
      net,
      currency: getCurrencySymbol(getAggregateCurrencyDisplay(currentMonthEntries)),
    };
  }, [
    goals,
    selectedYear,
    selectedMonth,
    monthLabelText,
    groupedLogsByDate,
    daysInMonthCount,
    currentMonthEntries,
    userMonthPoints,
    monthProgressPct,
    totalDebitAmt,
    totalCreditAmt,
  ]);

  const hasAttachmentsInReport = useMemo(() => currentMonthEntries.some(e => !!e.attachment), [currentMonthEntries]);
  const hasTransactionsInReport = useMemo(
    () => currentMonthEntries.some(e => (e.debit || 0) > 0 || (e.credit || 0) > 0),
    [currentMonthEntries]
  );

  const debitCodes = useMemo(() => {
    const codes = new Set<string>();
    currentMonthEntries.forEach(e => {
      if ((e.debit || 0) > 0) codes.add(e.code);
    });
    return codes;
  }, [currentMonthEntries]);

  const creditCodes = useMemo(() => {
    const codes = new Set<string>();
    currentMonthEntries.forEach(e => {
      if ((e.credit || 0) > 0) codes.add(e.code);
    });
    return codes;
  }, [currentMonthEntries]);

  const goalCodes = useMemo(() => new Set(reportGoals.map(g => g.code)), [reportGoals]);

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
        const el = document.getElementById('strategic-objectives');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const getGraphDataForMonth = () => {
    const data = [];
    const firstDay = new Date(parseInt(selectedYear), parseInt(selectedMonth) - 1, 1);
    const lastDay = new Date(parseInt(selectedYear), parseInt(selectedMonth), 0);

    const current = new Date(firstDay);

    while (current <= lastDay) {
      const year = current.getFullYear();
      const month = String(current.getMonth() + 1).padStart(2, '0');
      const day = String(current.getDate()).padStart(2, '0');
      const dStr = `${year}-${month}-${day}`;

      const pts = entries
        .filter(e => (e.fromDate || e.toDate) === dStr)
        .reduce((sum, e) => sum + (e.points || 0), 0);

      const achievedInDay = goals.filter(g => g.achievedAt === dStr);

      data.push({
        day: current.getDate(),
        points: pts,
        fullDate: dStr,
        achievedGoals: achievedInDay,
      });

      current.setDate(current.getDate() + 1);
    }
    return data;
  };

  const ensureMonthlyReportVisible = async () => {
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

  const handlePrintReport = async () => {
    if (exportBusy) return;
    setExportBusy('pdf');
    let didTempMount = false;
    let didForceOriginal = false;
    try {
      ({ didTempMount, didForceOriginal } = await ensureMonthlyReportVisible());
      const cleanName = userName.replace(/[^a-z0-9]/gi, '_');
      const fileName = `SoloDiary-${cleanName}-${selectedMonth}${selectedYear}`;

      // Android APK: Generate PDF, save to filesystem, open with system viewer
      if (Capacitor.isNativePlatform()) {
        try {
          const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
            import('html2canvas'),
            import('jspdf'),
          ]);

          const element = document.getElementById('printable-report');
          if (!element) {
            alert('Report element not found');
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

          const imgData = canvas.toDataURL('image/JPEG', 0.95);
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: 'a4' });
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
          pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

          const pdfBlob = pdf.output('blob');
          const base64Data = await blobToBase64(pdfBlob);

          const savedFile = await Filesystem.writeFile({
            path: `${fileName}.pdf`,
            data: base64Data as string,
            directory: Directory.Documents,
          });

          await FileOpener.openFile({
            path: savedFile.uri,
            mimeType: 'application/pdf',
          });
        } catch (error) {
          console.error('Android PDF generation failed:', error);
          alert('PDF generation failed. Please try again.');
        }
        return;
      }

      // Web: Use browser print with title hack for PDF filename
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

  // Mobile PDF Generator with html2canvas + jsPDF
  const _generateMobilePDF = async (fileName: string) => {
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const element = document.getElementById('printable-report');
      if (!element) throw new Error('Report element not found');

      console.log('Generating PDF...');

      const canvas = await html2canvas(element, {
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        windowWidth: element.scrollWidth,
        windowHeight: element.scrollHeight,
      });

      const imgData = canvas.toDataURL('image/JPEG', 0.95);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'px',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

      const pdfBlob = pdf.output('blob');
      const pdfFile = new File([pdfBlob], `${fileName}.pdf`, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile],
          title: fileName,
          text: 'SoloDiary Report',
        });
      } else {
        pdf.save(`${fileName}.pdf`);
      }
    } catch (error) {
      console.error('PDF generation failed:', error);
      window.print();
    }
  };
  void _generateMobilePDF;

  const handleImageReport = async () => {
    if (exportBusy) return;
    setExportBusy('png');
    let didTempMount = false;
    let didForceOriginal = false;
    try {
      ({ didTempMount, didForceOriginal } = await ensureMonthlyReportVisible());
      const element = document.getElementById('printable-report');
      if (!element) {
        alert('Report element not found');
        return;
      }

      const { default: html2canvas } = await import('html2canvas');
      const canvas = await html2canvas(element, {
        useCORS: true,
        logging: false,
        scale: 3, // Increased to 3 for extra sharp text on mobile
        backgroundColor: '#ffffff',
      });

      const fileName = `SoloDiary-${userName || 'User'}-${selectedMonth}${selectedYear}.png`;

      // Android APK: Save to filesystem and share
      if (Capacitor.isNativePlatform()) {
        try {
          const pngDataUrl = canvas.toDataURL('image/png', 1.0);

          const savedFile = await Filesystem.writeFile({
            path: fileName,
            data: pngDataUrl,
            directory: Directory.Documents,
          });

          await Share.share({
            title: 'SoloDiary Report',
            text: `SoloDiary Report - ${monthLabelText} ${selectedYear}`,
            url: savedFile.uri,
            dialogTitle: 'Share or Save Report',
          });
        } catch (nativeErr: any) {
          if (nativeErr?.message !== 'Share canceled') {
            console.error('Android PNG share failed:', nativeErr);
            // Fallback: open the file directly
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
              console.error('Android PNG fallback failed:', fallbackErr);
              alert('Could not save image report.');
            }
          }
        }
        return;
      }

      // Web/PC: Use blob sharing or fallback download
      await new Promise<void>(resolve => {
        canvas.toBlob(
          async blob => {
            try {
              if (!blob) {
                console.error('Canvas to Blob conversion failed');
                return;
              }

              const file = new File([blob], fileName, { type: 'image/png' });

              if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                  await navigator.share({
                    files: [file],
                    title: 'SoloDiary Report',
                    text: `Check out my report for ${selectedMonth} ${selectedYear}`,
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
      console.error('Screenshot generation failed:', err);
      alert('Failed to generate image. Please try again.');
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
    try {
      ({ didTempMount, didForceOriginal } = await ensureMonthlyReportVisible());
      if (previousSearch) {
        setSearchQuery('');
        await new Promise(resolve => setTimeout(resolve, 80));
      }

      const element = document.getElementById('printable-report');
      if (!element) {
        if (previousSearch) setSearchQuery(previousSearch);
        return;
      }

    // Clear search input value attribute for clean initial state in exported HTML
    const searchInputEl = element.querySelector('#search-description-input') as HTMLInputElement | null;
    if (searchInputEl) {
      searchInputEl.setAttribute('value', '');
      searchInputEl.value = '';
    }

    // Sync filter & sort button attributes before outerHTML extraction
    const sortBtnEl = element.querySelector('#toggle-sort-order-btn') as HTMLButtonElement | null;
    if (sortBtnEl) {
      sortBtnEl.setAttribute('data-sort-order', sortOrder);
    }
    const cashFilterBtnEl = element.querySelector('#toggle-cash-filter-btn') as HTMLButtonElement | null;
    if (cashFilterBtnEl) {
      cashFilterBtnEl.setAttribute('data-cash-filter', cashFilter);
    }
    const descFilterBtnEl = element.querySelector('#toggle-desc-filter-btn') as HTMLButtonElement | null;
    if (descFilterBtnEl) {
      descFilterBtnEl.setAttribute('data-desc-filter', descFilter);
    }

    // Sync Today's ProgressBar icon button attribute before outerHTML extraction
    const progressBtnEl = element.querySelector('#toggle-progress-bar-btn') as HTMLButtonElement | null;
    if (progressBtnEl) {
      progressBtnEl.setAttribute('data-progress-enabled', showTodayProgressBar ? 'true' : 'false');
    }

    // 1. Gather Styles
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

    // 2. Build the HTML Document
    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link rel="icon" type="image/svg+xml" href="${solodiarySvgDataUrl}">
      <title>SoloDiary Report</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <style>
        ${styles}
        body { background-color: #f3f4f6; }
        /* Force CalendarView dark styling in print & export (works completely offline) */
        [class*="bg-slate-800"] {
          background-color: #1e293b !important;
          color: #ffffff !important;
          border-color: #334155 !important;
        }
        [class*="bg-slate-800"] h3 {
          color: #ffffff !important;
        }
        [class*="bg-slate-800"] button {
          color: #f1f5f9 !important;
        }
        [class*="bg-slate-800"] .grid {
          display: grid !important;
        }
        [class*="bg-slate-800"] .grid-cols-7 {
          display: grid !important;
          grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
          gap: 4px !important;
        }
        [class*="bg-slate-800"] .flex {
          display: flex !important;
        }
        [class*="bg-slate-800"] .items-center {
          align-items: center !important;
        }
        [class*="bg-slate-800"] .justify-between {
          justify-content: space-between !important;
        }
        [class*="bg-slate-800"] .justify-center {
          justify-content: center !important;
        }
        [class*="bg-slate-800"] .flex-col {
          flex-direction: column !important;
        }
        [class*="bg-slate-800"] .text-center {
          text-align: center !important;
        }
        [class*="bg-slate-800"] .text-slate-400,
        [class*="bg-slate-800"] .text-gray-400 {
          color: #94a3b8 !important;
        }
        [class*="bg-slate-800"] .text-slate-200,
        [class*="bg-slate-800"] .text-gray-700,
        [class*="bg-slate-800"] [class*="text-gray-300"] {
          color: #e2e8f0 !important;
        }
        [class*="bg-slate-800"] [class*="bg-blue-900"],
        [class*="bg-slate-800"] .bg-blue-100 {
          background-color: rgba(30, 58, 138, 0.7) !important;
          color: #93c5fd !important;
        }
        [class*="bg-slate-800"] [class*="bg-red-900"],
        [class*="bg-slate-800"] .bg-red-100 {
          background-color: rgba(127, 29, 29, 0.7) !important;
          color: #fca5a5 !important;
        }
        [class*="bg-slate-800"] [class*="bg-blue-600"] {
          background-color: #2563eb !important;
          color: #ffffff !important;
        }
        [class*="bg-slate-800"] [class*="bg-emerald-500"] {
          background-color: rgba(16, 185, 129, 0.6) !important;
          color: #ffffff !important;
        }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .matrix-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 10px; margin-bottom: 30px; }
        .matrix-card { padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; background: white; cursor: pointer; transition: all 0.2s ease; }
        /* Active state for regular cards (no goal) – blue */
        .matrix-card.active:not([data-has-goal="true"]) {
          border: 2px solid #2563eb !important;
          background: #eff6ff !important;
          transform: translateY(-2px);
        }

        /* Active state for goal cards – emerald green */
        .matrix-card.active[data-has-goal="true"] {
          border: 2px solid #10b981 !important;
          background: #d1fae5 !important;
          transform: translateY(-2px);
        }
        .log-row { border-bottom: 1px solid #f1f5f9; transition: all 0.3s ease; border-left: 4px solid transparent; }
        .log-row.highlighted { background: #fffbeb !important; border-left-color: #f59e0b !important; }
        .goal-row { cursor: pointer; transition: all 0.2s ease; }
        .goal-row:hover { background: #f8fafc; }
        .goal-row.active { border: 2px solid #f59e0b !important; background: #fffbeb !important; transform: translateY(-2px); }
        .code-badge { font-size: 7px; font-weight: 900; color: #2563eb; background: #eff6ff; padding: 2px 6px; border-radius: 4px; border: 1px solid #dbeafe; text-transform: uppercase; }
        [data-finance-toggle] { cursor: pointer; transition: all 0.3s ease; }
        [data-finance-toggle]:hover { transform: scale(1.02); }
        [data-finance-toggle].finance-active { outline: 3px solid #f59e0b !important; outline-offset: -3px; background: #fffbeb !important; }
        .goal-labels-hidden .goal-label { display: none !important; }
        [data-toggle-labels] { cursor: pointer; }

        /* Sort Filter Button offline-safe styles */
        #toggle-sort-order-btn {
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
        #toggle-sort-order-btn:hover {
          background-color: #1d4ed8;
          border-color: #1d4ed8;
          color: #ffffff;
        }
        #toggle-sort-order-btn[data-sort-order="desc"] {
          background-color: #1e3a8a !important;
          color: #ffffff !important;
          border-color: #1e3a8a !important;
          box-shadow: 0 0 0 2px #93c5fd !important;
        }

        /* TodayProgressBar row animation in exported HTML */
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
        #printable-report,
        #printable-report * {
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
        #toggle-progress-bar-btn[data-progress-enabled="true"] { background-color: #0f172a !important; color: #ffffff !important; border-color: #0f172a !important; }
        #toggle-progress-bar-btn[data-progress-enabled="false"] { background-color: #f8f9fa !important; color: #64748b !important; border-color: #cbd5e1 !important; box-shadow: none !important; }
        #toggle-cash-filter-btn[data-cash-filter="all"] { background-color: #f97316 !important; color: #ffffff !important; border-color: #f97316 !important; }
        #toggle-cash-filter-btn[data-cash-filter="transactions"] { background-color: #ea580c !important; color: #ffffff !important; border-color: #c2410c !important; box-shadow: 0 0 0 2px #fdba74 !important; }
        #toggle-cash-filter-btn[data-cash-filter="debit"] { background-color: #ef4444 !important; color: #ffffff !important; border-color: #dc2626 !important; box-shadow: 0 0 0 2px #fca5a5 !important; }
        #toggle-cash-filter-btn[data-cash-filter="credit"] { background-color: #10b981 !important; color: #ffffff !important; border-color: #059669 !important; box-shadow: 0 0 0 2px #6ee7b7 !important; }
        #toggle-desc-filter-btn[data-desc-filter="all"] { background-color: #db2777 !important; color: #ffffff !important; border-color: #db2777 !important; }
        #toggle-desc-filter-btn[data-desc-filter="with-desc"] { background-color: #be185d !important; color: #ffffff !important; border-color: #9d174d !important; box-shadow: 0 0 0 2px #f9a8d4 !important; }
        #toggle-desc-filter-btn[data-desc-filter="no-desc"] { background-color: #be123c !important; color: #ffffff !important; border-color: #9f1239 !important; box-shadow: 0 0 0 2px #fda4af !important; }
      </style>
    </head>
    <body>
      ${element.outerHTML}
      <script>
        // Goal Labels Toggle (Eye button)
        document.addEventListener('click', function(e) {
          var toggleBtn = e.target.closest('[data-toggle-labels]');
          if (toggleBtn) {
            var container = toggleBtn.closest('.print-section') || toggleBtn.closest('.relative') || document;
            var graphContainer = container.querySelector('.linegraph-container') || document.querySelector('.linegraph-container');
            if (!graphContainer) return;
            graphContainer.classList.toggle('goal-labels-hidden');
            var isHidden = graphContainer.classList.contains('goal-labels-hidden');
            toggleBtn.title = isHidden ? 'Show Labels' : 'Hide Labels';
            toggleBtn.innerHTML = isHidden
              ? '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" x2="22" y1="2" y2="22"></line></svg>'
              : '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
          }
        });

        // Date Highlighter (Calendar buttons & HeatMap cells)
        document.addEventListener('click', (e) => {
          const btn = e.target.closest('button[data-date], [data-heatmap-tooltip][data-date]');
          if (btn) {
            const dateStr = btn.getAttribute('data-date');
            if (dateStr) {
              const target = document.getElementById('ledger-date-' + dateStr);
              if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.style.backgroundColor = '#eff6ff';
                setTimeout(() => {
                  target.style.backgroundColor = '';
                }, 2000);
              }
            }
          }

          // Graph point click - scroll to ledger date
          const graphPoint = e.target.closest('g[data-fulldate]');
          if (graphPoint) {
            const fullDate = graphPoint.getAttribute('data-fulldate');
            if (fullDate) {
              const target = document.getElementById('ledger-date-' + fullDate);
              if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                target.style.backgroundColor = '#eff6ff';
                setTimeout(() => {
                  target.style.backgroundColor = '';
                }, 2000);
              }
            }
          }
        });

        // Matrix Card click delegation
        document.addEventListener('click', (e) => {
          const card = e.target.closest('.matrix-card');
          if (card) {
            const code = card.getAttribute('data-code');
            if (code) window.toggleHighlight(code);
            return;
          }
          // Goal row click delegation
          const goalRow = e.target.closest('.goal-row');
          if (goalRow) {
            const code = goalRow.getAttribute('data-code');
            if (code) window.toggleHighlight(code);
          }
        });

        // TodayProgressBar click delegation in exported HTML
        document.addEventListener('click', function(e) {
          var block = e.target.closest('[data-activity-id]');
          if (block) {
            var entryId = block.getAttribute('data-activity-id');
            var target = document.getElementById('activity-' + entryId);
            if (target) {
              target.scrollIntoView({ behavior: 'smooth', block: 'center' });
              target.style.backgroundColor = '#eff6ff';
              setTimeout(function() {
                target.style.backgroundColor = '';
              }, 2000);
            }
          }
        });

        // Code Highlighter (like in handleWebView)
        window.toggleHighlight = function(code) {
          const cards = document.querySelectorAll('.matrix-card');
          const rows = document.querySelectorAll('.log-row');
          const goalRows = document.querySelectorAll('.goal-row');
          const selectedCard = document.querySelector('.matrix-card[data-code="' + code + '"]');
          const selectedGoal = document.querySelector('.goal-row[data-code="' + code + '"]');

          const isAlreadyActive = (selectedCard && selectedCard.classList.contains('active')) ||
                                  (selectedGoal && selectedGoal.classList.contains('active'));

          // Reset everything
          cards.forEach(c => c.classList.remove('active'));
          rows.forEach(r => r.classList.remove('highlighted'));
          goalRows.forEach(r => r.classList.remove('active'));
          document.querySelectorAll('[data-finance-toggle]').forEach(el => el.classList.remove('finance-active'));

          // Apply highlight if it wasn't already active
          if (!isAlreadyActive) {
            document.querySelectorAll('.matrix-card[data-code="' + code + '"]').forEach(c => c.classList.add('active'));
            document.querySelectorAll('.log-row[data-code="' + code + '"]').forEach(r => r.classList.add('highlighted'));
            document.querySelectorAll('.goal-row[data-code="' + code + '"]').forEach(r => r.classList.add('active'));

            // Scroll to the first instance in the table
            const firstMatch = document.querySelector('.log-row[data-code="' + code + '"]');
            if (firstMatch) {
              firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        };

        // Finance toggle click delegation
        document.addEventListener('click', function(e) {
          var finCard = e.target.closest('[data-finance-toggle]');
          if (finCard) {
            var mode = finCard.getAttribute('data-finance-toggle');
            if (mode) window.toggleFinanceHighlight(mode);
          }
        });

        // --- Search Description, Date/Time Sort Filter & Today Progress Bar ---
        (function() {
          var searchInput = document.getElementById('search-description-input');
          var progressBtn = document.getElementById('toggle-progress-bar-btn');
          var sortBtn = document.getElementById('toggle-sort-order-btn');
          var cashBtn = document.getElementById('toggle-cash-filter-btn');
          var descBtn = document.getElementById('toggle-desc-filter-btn');
          var ledgerTbody = document.getElementById('chronological-ledger-tbody');
          var countLabel = document.getElementById('ledger-visible-count');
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
            var isProgressEnabled = isProgressEnabledState;
            var hasActiveFacet = currentCashFilter !== 'all' || currentDescFilter !== 'all';
            var visibleRowsTotal = 0;

            var headers = document.querySelectorAll('tr[id^="ledger-date-"]');
            headers.forEach(function(header) {
              var headerText = header.textContent.toLowerCase();
              var dateAttr = (header.getAttribute('data-date') || '').toLowerCase();
              var headerId = header.id.toLowerCase();
              var isDateMatch = (query !== '') && (
                headerText.indexOf(query) !== -1 ||
                dateAttr.indexOf(query) !== -1 ||
                headerId.indexOf(query) !== -1
              );

              var next = header.nextElementSibling;
              var hasVisibleLogs = false;
              var dateProgressRow = null;

              while (next && (!next.id || !next.id.startsWith('ledger-date-'))) {
                if (next.classList.contains('today-progress-row')) {
                  dateProgressRow = next;
                } else if (next.classList.contains('log-row')) {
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

                  var isRowMatch = searchMatch && cashMatch && descMatch;
                  next.style.display = isRowMatch ? '' : 'none';
                  if (isRowMatch) {
                    hasVisibleLogs = true;
                    visibleRowsTotal += 1;
                  }
                }
                next = next.nextElementSibling;
              }

              var isDateVisible = (!hasActiveFacet && query === '') || hasVisibleLogs || (!hasActiveFacet && isDateMatch);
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
            var headers = ledgerTbody.querySelectorAll('tr[id^="ledger-date-"]');
            if (!headers.length) return;

            var groups = [];
            headers.forEach(function(header) {
              var dateVal = header.getAttribute('data-date') || '';
              var progressRow = null;
              var logRows = [];
              var next = header.nextElementSibling;

              while (next && (!next.id || !next.id.startsWith('ledger-date-'))) {
                if (next.classList.contains('today-progress-row')) {
                  progressRow = next;
                } else if (next.classList.contains('log-row')) {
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
                ? 'Sorted 1 → 30 (Ascending) • Click to Reverse'
                : 'Sorted 30 → 1 (Descending) • Click to Reverse';
              var labelEl = sortBtn.querySelector('.sort-order-label');
              if (labelEl) {
                labelEl.textContent = order === 'asc' ? '1→30' : '30→1';
              }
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

          // Initial sync on load
          syncFilterButtonsUI();
          updateLedgerVisibility();
        })();

        window.toggleFinanceHighlight = function(mode) {
          var allFinCards = document.querySelectorAll('[data-finance-toggle]');
          var rows = document.querySelectorAll('.log-row');
          var cards = document.querySelectorAll('.matrix-card');
          var goalRows = document.querySelectorAll('.goal-row');
          var clickedCard = document.querySelector('[data-finance-toggle="' + mode + '"]');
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

            var obj = document.getElementById('strategic-objectives');
            if (obj) obj.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };

        // Cursor Hover Goals Tooltip for Variance Points & Bottom Table Rows
        (function() {
          var tipEl = document.createElement('div');
          tipEl.id = 'sd-goals-hover-tooltip';
          tipEl.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;display:none;background:rgba(2,6,23,0.95);color:#fff;border:1px solid rgba(16,185,129,0.45);border-radius:10px;padding:8px 12px;font-size:10px;box-shadow:0 16px 32px rgba(0,0,0,0.35);max-width:260px;';
          document.body.appendChild(tipEl);

          document.addEventListener('mouseover', function(e) {
            var target = e.target.closest('[data-goals-tooltip]');
            if (!target) return;
            var raw = target.getAttribute('data-goals-tooltip');
            if (!raw) return;
            var title = target.getAttribute('data-day-label') || target.getAttribute('data-fulldate') || 'Goals';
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

        // Rich Cursor Hover Tooltip for CalendarView & HeatMap cells in exported HTML
        (function() {
          var richTip = document.createElement('div');
          richTip.id = 'sd-rich-cell-tooltip';
          richTip.style.cssText = 'position:fixed;z-index:100000;pointer-events:none;display:none;background:rgba(2,6,23,0.95);color:#fff;border:1px solid rgba(71,85,105,0.8);border-radius:12px;padding:8px 12px;font-size:10px;font-family:ui-sans-serif,system-ui,sans-serif;box-shadow:0 18px 36px rgba(0,0,0,0.4);min-width:195px;max-width:275px;';
          document.body.appendChild(richTip);

          function buildHtml(el) {
            var label = el.getAttribute('data-day-label') || el.getAttribute('data-date') || '';
            var pts = parseFloat(el.getAttribute('data-points') || '0');
            var count = parseInt(el.getAttribute('data-logs-count') || '0', 10);
            var debit = parseFloat(el.getAttribute('data-debit') || '0');
            var credit = parseFloat(el.getAttribute('data-credit') || '0');
            var curr = el.getAttribute('data-currency') || '';
            var goalsRaw = el.getAttribute('data-goals-tooltip') || '';
            var entriesRaw = el.getAttribute('data-entries-tooltip') || '';
            var moreCount = parseInt(el.getAttribute('data-more-entries') || '0', 10);
            var goalsArr = goalsRaw ? goalsRaw.split(' || ').filter(Boolean) : [];
            var entriesArr = entriesRaw ? entriesRaw.split(' || ').filter(Boolean) : [];

            richTip.style.borderColor = goalsArr.length > 0 ? 'rgba(16,185,129,0.5)' : 'rgba(71,85,105,0.8)';
            var ptsColor = pts > 0 ? '#34d399' : pts < 0 ? '#fb7185' : '#94a3b8';
            var html = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-bottom:4px;margin-bottom:4px;border-bottom:1px solid #1e293b;">' +
              '<span style="color:' + (goalsArr.length > 0 ? '#34d399' : '#38bdf8') + ';font-weight:700;text-transform:uppercase;">' + label + '</span>' +
              '<span style="color:' + ptsColor + ';font-weight:700;font-family:monospace;">' + (pts > 0 ? '+' + pts : pts) + ' pts</span>' +
              '</div>';
            html += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:9px;color:#cbd5e1;font-weight:600;">' +
              '<span>' + (count > 0 ? count + ' Log' + (count !== 1 ? 's' : '') : 'No logs recorded') + '</span>' +
              ((credit > 0 || debit > 0) ? '<span style="font-family:monospace;">' + (credit > 0 ? '<span style="color:#34d399;margin-right:4px;">+' + credit + curr + '</span>' : '') + (debit > 0 ? '<span style="color:#fb7185;">-' + debit + curr + '</span>' : '') + '</span>' : '') +
              '</div>';
            if (goalsArr.length > 0) {
              html += '<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(30,41,59,0.85);">' +
                goalsArr.map(function(g) { return '<div style="font-weight:600;color:#f8fafc;margin:2px 0;"><span style="color:#34d399;margin-right:4px;">★</span>' + g + '</div>'; }).join('') +
                '</div>';
            }
            if (entriesArr.length > 0) {
              html += '<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(30,41,59,0.85);">' +
                entriesArr.map(function(en) { return '<div style="font-size:9px;color:#e2e8f0;margin:1px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + en + '</div>'; }).join('') +
                (moreCount > 0 ? '<div style="font-size:8px;color:#94a3b8;margin-top:2px;">+' + moreCount + ' more</div>' : '') +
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
      </script>
    </body>
    </html>
  `;

    if (previousSearch) {
      setSearchQuery(previousSearch);
    }

    const fileName = `SoloDiary-${userName || 'User'}-${selectedMonth}${selectedYear}.html`;

    try {
      // Android APK: Save HTML to filesystem and share
      if (Capacitor.isNativePlatform()) {
        try {
          const blob = new Blob([htmlContent], { type: 'text/html' });
          const base64Data = await blobToBase64(blob);

          const savedFile = await Filesystem.writeFile({
            path: fileName,
            data: base64Data as string,
            directory: Directory.Documents,
          });

          // Let user share/save via system share sheet
          await Share.share({
            title: 'SoloDiary HTML Report',
            text: `SoloDiary Report - ${monthLabelText} ${selectedYear}`,
            url: savedFile.uri,
            dialogTitle: 'Share or Save Report',
          });
        } catch (nativeErr: any) {
          if (nativeErr?.message !== 'Share canceled') {
            console.error('Android HTML export failed:', nativeErr);
            // Fallback: open the saved file directly
            try {
              const blob = new Blob([htmlContent], { type: 'text/html' });
              const base64Data = await blobToBase64(blob);
              const savedFile = await Filesystem.writeFile({
                path: fileName,
                data: base64Data as string,
                directory: Directory.Documents,
              });
              await FileOpener.openFile({
                path: savedFile.uri,
                mimeType: 'text/html',
              });
            } catch (fallbackErr) {
              console.error('Android HTML fallback failed:', fallbackErr);
              alert('Could not save HTML report.');
            }
          }
        }
        return;
      }

      // Web/PC: Standard Blob Download
      htmlDownloadFallback(htmlContent, fileName);
    } catch (err) {
      console.error('HTML Export failed:', err);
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

  // Lock body scroll when fullscreen report is open
  useEffect(() => {
    onFullscreenChange?.(isDesktop);

    if (isDesktop) {
      document.body.style.overflow = 'hidden';
      document.body.dataset.disableSwipeNav = 'true';
    } else if (!document.getElementById('annual-report-wrapper')?.classList.contains('desktop-view-active')) {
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

  // Calculate the net balance
  const netAmount = totalCreditAmt - totalDebitAmt;
  const isNegative = netAmount < 0;

  const handleCardPreviewClick = () => {
    onActivateReport?.();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onDesktopChange(true);
    } else if (onPreviewToggle) {
      onPreviewToggle();
    } else {
      onDesktopChange(true);
    }
  };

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
          className={`group relative col-span-1 order-3 w-full rounded-2xl overflow-hidden cursor-pointer select-none transition-all duration-200 active:scale-[0.985] border shadow-lg no-print flex flex-col justify-between p-2.5 sm:p-4 min-h-[210px] sm:min-h-[250px] ${
            isPreviewOpen && isActiveReport
              ? 'border-blue-500 ring-2 ring-blue-500/35'
              : 'border-slate-200 dark:border-slate-700 hover:border-blue-400/70'
          }`}
        >
          {/* Backdrop Image */}
          <img
            src={BGSDReport}
            alt="Monthly Report Background"
            className="absolute inset-0 w-full h-full object-cover blur-[4px] scale-105 block pointer-events-none"
          />

          {/* Contrast Scrim */}
          <div className="absolute inset-0 bg-slate-900/55 dark:bg-slate-950/65 backdrop-blur-[1px] pointer-events-none" />

          {/* Shimmer sweep */}
          <div className="absolute inset-0 -translate-x-full group-hover:animate-[shimmer_2.5s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

          {/* Subtle Watermark */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-hidden">
            <span className="text-[48px] sm:text-[78px] font-black text-white/10 tracking-[-0.04em] rotate-[-18deg] leading-none">
              MONTHLY
            </span>
          </div>

          {/* Top Row: Identity + Month/Year Selection right on the image */}
          <div className="relative z-10 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <div className="p-1.5 sm:p-2 bg-blue-600 rounded-xl text-white shadow-md shrink-0">
                  <FileText size={16} className="sm:w-5 sm:h-5" strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-base font-black uppercase tracking-tight text-white leading-tight truncate">
                    Monthly Report
                  </h2>
                  <p className="text-[8px] sm:text-[10px] font-semibold text-blue-200/90 uppercase tracking-wider truncate">
                    PDF · HTML · PNG
                  </p>
                </div>
              </div>

              {isPreviewOpen && isActiveReport && (
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-blue-500 text-white shrink-0">
                  Open
                </span>
              )}
            </div>

            {/* Selection Pickers integrated directly on card */}
            <div
              onClick={e => e.stopPropagation()}
              className="flex items-center justify-between gap-1 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-1.5 sm:px-2.5 py-1 rounded-xl border border-white/40 dark:border-slate-700 shadow-sm"
            >
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                aria-label="Select Report Month"
                className="bg-transparent text-slate-800 dark:text-slate-100 font-bold outline-none text-[10px] sm:text-xs cursor-pointer min-w-0 flex-1 truncate"
              >
                {months.map(m => (
                  <option key={m.v} value={m.v} className="dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    {m.l}{monthsWithDataInSelectedYear.has(m.v) ? ' •' : ''}
                  </option>
                ))}
              </select>

              <div className="h-3.5 w-[1px] bg-slate-300 dark:bg-slate-700 shrink-0" />

              <select
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                aria-label="Select Report Year"
                className="bg-transparent text-slate-800 dark:text-slate-100 font-bold outline-none text-[10px] sm:text-xs cursor-pointer pl-1 shrink-0"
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
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-blue-600/30 group-hover:scale-105 transition-transform mb-1.5">
              {isPreviewOpen && isActiveReport ? (
                <EyeOff size={20} className="text-white sm:w-6 sm:h-6" />
              ) : (
                <FileChartColumn size={20} className="text-white sm:w-6 sm:h-6" />
              )}
            </div>
            <p className="text-[11px] sm:text-sm font-black text-white uppercase tracking-tight leading-tight">
              {isPreviewOpen && isActiveReport ? 'Hide Preview' : 'Preview Report'}
            </p>
            <p className="text-[8px] sm:text-[10px] text-slate-200 font-bold uppercase tracking-widest mt-0.5">
              {monthLabelText.slice(0, 3)} {selectedYear} · Tap to View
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
                aria-label="Toggle Lite Monthly Preview"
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
          id="report-wrapper"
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
                <CalendarDays size={16} className="text-blue-600 shrink-0" />
                <span className="text-xs font-black uppercase tracking-tight text-slate-800 dark:text-white truncate">
                  Monthly Report Preview · {monthLabelText} {selectedYear}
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
                    aria-label="Toggle Lite Monthly Preview"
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
        {/* PRINTABLE TRANSCRIPT AREA */}
        <div
          ref={printableReportRef}
          id="printable-report"
          className="antialiased font-medium bg-white p-10 text-slate-900 min-h-[297mm] w-[210mm] flex flex-col mx-auto shadow-lg border border-slate-100 overflow-hidden"
        >
          {/* Document Header */}
          <div className="flex justify-between items-start border-b-[3px] border-slate-950 pb-4 mb-6">
            <div className="flex items-center gap-2 p-2 bg-white rounded-lg shadow-sm border border-slate-200">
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
                  PERIOD: {monthLabelText} {selectedYear}
                </p>
                <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-blue-600">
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
                  Where your stories stay yours
                </p>
              </div>
              {/* Round Logo */}
              <div
                className="w-[55px] h-[55px] bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover"
                dangerouslySetInnerHTML={{ __html: cleanSolodiarySvg }}
              />
            </div>
          </div>

          {/* Overview Module */}
          <div className="mb-8 print-section">
            <div className="flex justify-between items-end mb-4">
              <div className="space-y-0.5">
                <p className="text-base font-semibold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                  {monthLabelText} ({selectedYear}) Overview
                  <TrendingUp size={16} className="text-blue-600" />
                </p>
                <h3 className="text-4xl font-semibold text-slate-900 leading-none tracking-tighter">
                  {userMonthPoints.toLocaleString()} /{' '}
                  <span className="font-black text-slate-300">{monthTargetBase.toLocaleString()}</span>
                </h3>
                <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-[0.1em]">
                  Points Earned <span className="text-black font-black">vs</span> Monthly Baseline
                </p>
              </div>

              <div className="flex gap-2">
                <div className="shadow-sm bg-slate-950 text-white px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[100px]">
                  <span className="text-3xl font-semibold leading-none">{monthProgressPct.toFixed(1)}%</span>
                  <span className="text-[8px] uppercase font-semibold opacity-60 mt-1 tracking-widest">
                    Efficiency
                  </span>
                </div>
                <div className="shadow-sm border-[2px] border-slate-950 text-slate-950 px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[100px]">
                  <span className="text-3xl font-semibold leading-none">{userMonthPoints}</span>
                  <span className="text-[8px] uppercase font-semibold opacity-40 mt-1 tracking-widest">
                    Points
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full h-6 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-0.5 shadow-sm">
              <div
                className="h-full bg-gradient-to-r from-slate-950 to-blue-700 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(monthProgressPct, 100)}%` }}
              />
            </div>
          </div>

          {/* Data Matrix Module */}
          <div className="grid grid-cols-2 lg:grid-cols-2 gap-6 mb-8 items-start print-section">
            <div
              className="bg-slate-800/80 rounded-2xl border border-slate-700/60 overflow-hidden"
              style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
            >
              <CalendarView
                key={`${selectedYear}-${selectedMonth}`}
                entries={entries}
                goals={goals}
                selectedDate={`${selectedYear}-${selectedMonth}-01`}
                onSelectDate={handleDateClick}
                onMonthChange={(m, y) => {
                  setSelectedMonth(m);
                  setSelectedYear(y);
                  setSelectedDate(`${y}-${m}-01`);
                }}
                disableActiveHighlight={true}
                theme="dark"
              />
            </div>
            <div className="space-y-3 flex flex-col h-full">
              <div className="p-5 border-[2px] border-slate-950 rounded-xl bg-white flex flex-col justify-center relative overflow-hidden group shadow-lg">
                <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900">
                  <Zap size={40} />
                </div>
                <p className="text-[9px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest">
                  Month Net Yield
                </p>
                <p className="text-3xl font-bold text-slate-950 tracking-tighter">
                  {userMonthPoints.toLocaleString()} PTS
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Yearly Points Card */}
                <div className="p-4 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden group shadow-lg">
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                    <Award size={40} />
                  </div>

                  <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                    <Award size={10} className="text-blue-500 inline mr-1" /> Yearly Points
                  </p>
                  <p className="text-lg font-semibold text-slate-950 relative z-10">
                    {yearPoints.toLocaleString()}
                  </p>
                </div>

                {/* Yearly Goals Card */}
                <div
                  data-finance-toggle="goals"
                  onClick={() => handleFinanceToggle('goals')}
                  className={`p-4 rounded-xl flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden group shadow-lg ${
                    financeHighlight === 'goals'
                      ? 'bg-purple-100 border-2 border-purple-400 ring-2 ring-purple-200'
                      : 'bg-white border-[2px] border-slate-950'
                  }`}
                >
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                    <Target size={40} />
                  </div>

                  <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                    <Target size={10} className="text-purple-500 inline mr-1" /> Yearly Goals
                  </p>
                  <p className="text-lg font-semibold text-slate-950 relative z-10">{yearGoalsAchievedCount}</p>
                </div>
              </div>

              <div className="space-y-3">
                {/* Dynamic Top Card */}
                <div
                  data-finance-toggle="net"
                  onClick={() => handleFinanceToggle('net')}
                  className={`p-5 border-[2px] rounded-xl flex flex-col justify-center relative overflow-hidden group shadow-lg transition-all duration-300 cursor-pointer hover:scale-[1.02] active:scale-95 ${
                    financeHighlight === 'net'
                      ? 'border-amber-500 ring-2 ring-amber-200 bg-amber-50'
                      : isNegative
                        ? 'border-red-500 bg-white'
                        : 'border-emerald-500 bg-white'
                  }`}
                >
                  <div className={`absolute top-0 right-0 p-2 opacity-10 ${isNegative ? 'text-red-900' : 'text-emerald-900'}`}>
                    <Landmark size={40} />
                  </div>

                  <p className={`text-[9px] font-semibold uppercase mb-0.5 tracking-widest ${isNegative ? 'text-red-400' : 'text-emerald-400'}`}>
                    Month Net Amount
                  </p>

                  <p className={`text-3xl [overflow-wrap:anywhere] font-bold tracking-tighter ${isNegative ? 'text-red-600' : 'text-emerald-600'}`}>
                    {isNegative ? '- ' : '+ '}{' '}
                    {getCurrencySymbol(getAggregateCurrencyDisplay(currentMonthEntries))}{' '}
                    {Math.abs(netAmount).toLocaleString()}
                  </p>
                </div>

                {/* Bottom Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Debit Card */}
                  <div
                    data-finance-toggle="debit"
                    onClick={() => handleFinanceToggle('debit')}
                    className={`shadow-lg p-4 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden group ${
                      financeHighlight === 'debit'
                        ? 'bg-red-100 border-2 border-red-400 ring-2 ring-red-200'
                        : 'bg-red-50/50 border border-red-100'
                    }`}
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-red-900 pointer-events-none">
                      <Banknote size={40} />
                    </div>

                    <p className="text-[8px] font-semibold uppercase text-red-500 mb-0.5 tracking-widest relative z-10">
                      <Banknote size={10} className="inline mr-1" /> Debit
                    </p>
                    <p className="text-lg font-semibold text-red-600 relative z-10">
                      {getCurrencySymbol(getAggregateCurrencyDisplay(currentMonthEntries))} {totalDebitAmt.toLocaleString()}
                    </p>
                  </div>

                  {/* Credit Card */}
                  <div
                    data-finance-toggle="credit"
                    onClick={() => handleFinanceToggle('credit')}
                    className={`shadow-lg p-4 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between cursor-pointer transition-all duration-300 hover:scale-[1.02] active:scale-95 relative overflow-hidden group ${
                      financeHighlight === 'credit'
                        ? 'bg-emerald-100 border-2 border-emerald-400 ring-2 ring-emerald-200'
                        : 'bg-emerald-50/50 border border-emerald-100'
                    }`}
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-emerald-900 pointer-events-none">
                      <Banknote size={40} />
                    </div>

                    <p className="text-[8px] font-semibold uppercase text-emerald-600 mb-0.5 tracking-widest relative z-10">
                      <Banknote size={10} className="inline mr-1" /> Credit
                    </p>
                    <p className="text-lg font-semibold text-emerald-600 relative z-10">
                      {getCurrencySymbol(getAggregateCurrencyDisplay(currentMonthEntries))} {totalCreditAmt.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Trajectory Module - Monthly Variance Projection */}
          <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
            <ChartLine size={16} strokeWidth={3} className="text-purple-600" />
            Monthly Variance Projection
          </h3>

          <div className="mb-8 border border-slate-100 py-2 rounded-xl shadow-md bg-slate-50/50 relative print-section">
            {/* Header Container */}
            <div className="flex items-center justify-between px-4 mb-4">
              <ChartNetwork size={16} className="text-purple-400 shrink-0" />

              {/* Title */}
              <span className="flex-1 text-[8px] pl-1 font-bold uppercase tracking-[0.3em] text-slate-400">
                Yield Trajectory ({monthLabelText} {selectedYear})
              </span>

              <div className="text-[7px] text-slate-100 uppercase tracking-widest bg-slate-600/60 px-2 py-0.5 rounded-full mr-2 shrink-0">
                1 Day = 100 Points
              </div>

              <button
                type="button"
                onClick={e => {
                  e.preventDefault();
                  setShowLabels(prev => !prev);
                }}
                data-toggle-labels
                className="relative z-10 w-8 flex justify-end text-slate-400 hover:text-blue-500 transition-colors cursor-pointer shrink-0"
                title={showLabels ? 'Hide Labels' : 'Show Labels'}
              >
                {showLabels ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
            </div>

            {/* Graph Container */}
            <div className="w-full">
              <LineGraph
                data={getGraphDataForMonth()}
                monthName={monthLabelText}
                showGoalNames={showLabels}
                onPointClick={fullDate => {
                  const target = document.getElementById(`ledger-date-${fullDate}`);
                  if (target) {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    target.style.backgroundColor = '#eff6ff';
                    setTimeout(() => {
                      target.style.backgroundColor = '';
                    }, 2000);
                  }
                }}
              />
            </div>

            {/* Selected Month Summary Table (Single Row matching Annual Style) */}
            <div className="px-3 pt-2">
              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                <table className="w-full text-left border-collapse">
                  <thead>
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
                  <tbody className="text-[8.5px] tabular-nums">
                    {(() => {
                      const hasGoals = selectedMonthSummary.achievedGoals.length > 0;
                      const goalsTooltipStr = hasGoals
                        ? selectedMonthSummary.achievedGoals.map(g => `${g.name} (+${g.points} pts)`).join(' || ')
                        : '';
                      return (
                        <tr
                          data-points={selectedMonthSummary.points}
                          data-day-label={selectedMonthSummary.monthLabel}
                          data-goals-tooltip={goalsTooltipStr}
                          onClick={() => {
                            const obj = document.getElementById('strategic-objectives');
                            if (obj) obj.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          onMouseEnter={e => {
                            if (!hasGoals) return;
                            setTableHoverTooltip({
                              x: e.clientX,
                              y: e.clientY,
                              title: selectedMonthSummary.monthLabel,
                              points: selectedMonthSummary.points,
                              goals: selectedMonthSummary.achievedGoals,
                            });
                          }}
                          onMouseMove={e => {
                            if (!hasGoals) return;
                            setTableHoverTooltip(prev =>
                              prev
                                ? { ...prev, x: e.clientX, y: e.clientY }
                                : {
                                    x: e.clientX,
                                    y: e.clientY,
                                    title: selectedMonthSummary.monthLabel,
                                    points: selectedMonthSummary.points,
                                    goals: selectedMonthSummary.achievedGoals,
                                  }
                            );
                          }}
                          onMouseLeave={() => {
                            if (hasGoals) setTableHoverTooltip(null);
                          }}
                          className="cursor-pointer transition-colors hover:bg-blue-50/50 bg-white"
                        >
                          <td className="px-2.5 py-1.5 font-bold text-slate-900">
                            {selectedMonthSummary.monthLabel}
                          </td>
                          <td className="px-2 py-1.5 text-center text-slate-600">
                            {selectedMonthSummary.activeDays}/{selectedMonthSummary.totalDays}
                          </td>
                          <td className="px-2 py-1.5 text-center text-slate-700 font-medium">
                            {selectedMonthSummary.logsCount}
                          </td>
                          <td className="px-2 py-1.5 text-right font-bold text-slate-950">
                            {selectedMonthSummary.points.toLocaleString()}
                          </td>
                          <td className="px-2 py-1.5 text-center">
                            <span
                              className={`font-semibold ${
                                selectedMonthSummary.pct >= 80
                                  ? 'text-emerald-600'
                                  : selectedMonthSummary.pct >= 40
                                    ? 'text-blue-600'
                                    : 'text-slate-500'
                              }`}
                            >
                              {selectedMonthSummary.pct.toFixed(1)}%
                            </span>
                          </td>
                          <td
                            className="px-2 py-1.5 text-center font-semibold text-emerald-600"
                            title={
                              hasGoals
                                ? `Goals: ${selectedMonthSummary.achievedGoals.map(g => `${g.name} (+${g.points})`).join(', ')}`
                                : undefined
                            }
                          >
                            {hasGoals ? `${selectedMonthSummary.achievedGoals.length} ★` : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right text-red-600">
                            {selectedMonthSummary.debit > 0
                              ? `-${selectedMonthSummary.currency}${selectedMonthSummary.debit.toLocaleString()}`
                              : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right text-emerald-600">
                            {selectedMonthSummary.credit > 0
                              ? `+${selectedMonthSummary.currency}${selectedMonthSummary.credit.toLocaleString()}`
                              : '—'}
                          </td>
                          <td
                            className={`px-2.5 py-1.5 text-right font-bold ${
                              selectedMonthSummary.net < 0
                                ? 'text-red-600'
                                : selectedMonthSummary.net > 0
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                            }`}
                          >
                            {selectedMonthSummary.debit > 0 || selectedMonthSummary.credit > 0
                              ? `${selectedMonthSummary.net < 0 ? '-' : '+'}${selectedMonthSummary.currency}${Math.abs(selectedMonthSummary.net).toLocaleString()}`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Progression Frequency Index */}
          <div className="mb-8 print-section w-full">
            <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
              <ClipboardList size={16} className="text-indigo-650" />
              Progression Frequency Index ({selectedYear})
            </h3>

            <div className="border border-slate-100 p-2.5 rounded-xl bg-slate-100/50 shadow-[0px_0px_12px_1px_rgba(0,_0,_0,_0.1)] w-full">
              {/* Ultra-Stable CSS Grid Header Layout */}
              <div className="grid grid-cols-3 items-center w-full text-[9px] font-medium select-none whitespace-nowrap">
                <div className="flex items-center gap-1 justify-start">
                  <Grid3x3 size={16} className="text-indigo-400 font-bold" />
                  <span className="text-gray-500 font-bold">Annual Journey Heatmap</span>
                </div>

                <div className="text-center font-bold text-indigo-500 tracking-wider">{`( ${selectedYear} )`}</div>

                <div className="text-right tabular-nums text-slate-600 dark:text-slate-400">
                  {(() => {
                    const yearNum = parseInt(selectedYear);
                    const monthNum = parseInt(selectedMonth);

                    const isLeapYear = (yearNum % 4 === 0 && yearNum % 100 !== 0) || yearNum % 400 === 0;
                    const totalYearDays = isLeapYear ? 366 : 365;

                    const daysInMonths = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

                    let daysPassed = 0;
                    for (let i = 0; i < monthNum; i++) {
                      daysPassed += daysInMonths[i];
                    }

                    const daysLeft = totalYearDays - daysPassed;

                    return (
                      <>
                        <span className="text-indigo-500 font-bold">{String(Math.max(0, daysLeft)).padStart(3, '0')}</span>
                        <span className="font-bold"> / {totalYearDays}</span> Days Left
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Heatmap Grid Component */}
              <HeatMap
                year={parseInt(selectedYear)}
                entries={entries}
                goals={goals}
                themeColor="indigo"
                maxMonth={parseInt(selectedMonth) - 1}
                onDayClick={dateStr => {
                  const scrollTo = (ds: string) => {
                    const target = document.getElementById(`ledger-date-${ds}`);
                    if (target) {
                      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      target.style.backgroundColor = '#eff6ff';
                      setTimeout(() => {
                        target.style.backgroundColor = '';
                      }, 2000);
                      return true;
                    }
                    return false;
                  };
                  if (!scrollTo(dateStr)) {
                    const [yr, mo] = dateStr.split('-');
                    if (yr === selectedYear && mo && mo !== selectedMonth) {
                      setSelectedMonth(mo);
                      setSelectedDate(dateStr);
                      setTimeout(() => scrollTo(dateStr), 120);
                    }
                  }
                }}
              />

              {/* Ultra-Stable CSS Grid Footer Layout */}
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
                  <span className="text-indigo-600 font-bold">
                    {(() => {
                      const currentRank = (() => {
                        const totalYearPointsMax = 365 * 100;
                        const pct = (yearPoints / totalYearPointsMax) * 100;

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
                          'Zenith Zeal'
                        ];

                        if (pct === 100.0) return 'Astral Vanguard';
                        if (pct > 100.0) return 'Sovereign of Space-Time';

                        const index = Math.floor(pct);
                        return spaceRanks[index] || 'Zero-G Cadence';
                      })();

                      if (rankSpaceName !== currentRank) {
                        setTimeout(() => setRankSpaceName(currentRank), 0);
                      }

                      return currentRank;
                    })()}
                  </span>
                </div>

                <div className="text-right tabular-nums text-slate-500">
                  <div className="inline-block bg-indigo-100/60 rounded-full p-0.5 px-3">
                    <span className="text-indigo-600 font-bold">
                      {(() => {
                        const pct = (yearPoints / (365 * 100)) * 100;
                        if (pct >= 85) return 'S';
                        if (pct >= 60) return 'A';
                        if (pct >= 35) return 'B';
                        if (pct >= 15) return 'C';
                        return 'D';
                      })()}
                    </span>
                    <span> : Grade</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Goal Ledger Module - Objective Matrix Grid */}
          <div className="mb-8 print-section">
            <h3
              id="strategic-objectives"
              className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2"
            >
              <Target size={16} className="text-green-600" />
              Strategic Objectives
              <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                ({reportGoals.filter(g => !!g.achievedAt).length}/{reportGoals.length} ACHIEVED)
              </span>
            </h3>
            <div className="grid grid-cols-4 gap-2.5">
              {[...reportGoals]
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
                          const row = document.querySelector(`tr.log-row[data-code="${g.code}"]`);
                          if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 50);
                      }}
                      className={`goal-row relative p-2.5 border rounded-xl flex flex-col justify-between min-h-[78px] shadow-sm transition-all cursor-pointer break-inside-avoid ${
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

                      <p className="text-[10px] font-bold text-slate-950 leading-snug line-clamp-2 mb-1.5 uppercase tracking-tight">
                        {g.name}
                      </p>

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

              {reportGoals.length === 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                  No objectives recorded.
                </div>
              )}
            </div>
          </div>

          {/* Participation Matrix */}
          <div className="mb-8">
            <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
              <Zap size={16} className="text-blue-600" />
              Participation Matrix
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
                    className={`matrix-card relative p-2 border rounded-lg flex flex-col justify-between min-h-[60px] shadow-md transition-all cursor-pointer break-inside-avoid ${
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
                      <span className="text-[10px] font-black text-slate-950">+{item.totalPoints}</span>
                    </div>

                    <div className="pr-4">
                      <p className="text-[9px] font-medium text-slate-950 uppercase truncate mb-0.25">{item.name}</p>
                      <p className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest">
                        Logs: {item.count}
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
                  No summary data.
                </div>
              )}
            </div>
          </div>

          {/* Detailed Ledger */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 whitespace-nowrap">
                <NotebookText size={16} className="text-pink-600" />
                Chronological Log Diary
                <span id="ledger-visible-count" className="text-[9px] font-semibold text-slate-400 tracking-wider">
                  ({visibleLogsCount} LOGS)
                </span>
              </h3>

              {/* Right side container holding search | filter | progress bar toggle in one line */}
              <div className="flex items-center gap-2.5">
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
                    id="search-description-input"
                    type="text"
                    placeholder="Search Descriptions..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{
                      padding: '4px 12px 4px 28px',
                      backgroundColor: '#f8f9fa',
                      border: '1px solid #cbd5e1',
                      borderRadius: '12px',
                      fontSize: '10px',
                      fontWeight: 500,
                      width: '235px',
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
                  id="toggle-progress-bar-btn"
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
                  id="toggle-sort-order-btn"
                  type="button"
                  data-sort-order={sortOrder}
                  onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
                  title={
                    sortOrder === 'asc'
                      ? 'Sorted 1 → 30 (Ascending) • Click to Reverse'
                      : 'Sorted 30 → 1 (Descending) • Click to Reverse'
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
                  id="toggle-cash-filter-btn"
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
                  id="toggle-desc-filter-btn"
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
                <tbody id="chronological-ledger-tbody" className="divide-y divide-slate-50">
                  {sortedDateKeys.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3 + (hasAttachmentsInReport ? 1 : 0) + (hasTransactionsInReport ? 1 : 0) + 1}
                        className="p-6 text-center text-[9px] font-medium text-slate-300 italic w-full"
                      >
                        No records found.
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
                            id={`ledger-date-${dateStr}`}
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

                          {/* TodayProgressBar */}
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
                                    const target = document.getElementById(`activity-${entryId}`);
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
                                id={`activity-${e.id}`}
                                data-code={e.code}
                                data-debit={e.debit || 0}
                                data-credit={e.credit || 0}
                                data-has-desc={hasDescription ? 'true' : 'false'}
                                data-parent-date={dateStr}
                                data-time={getSortableTime(e)}
                                data-order-index={ascIndex}
                                className={`log-row align-top transition-colors duration-200 ${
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

                                <td className="px-4 py-2 text-center text-[10px] font-semibold text-slate-950">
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

          {/* Footer Module */}
          <div className="mt-auto pt-3 border-t-2 border-slate-900 flex items-center justify-between gap-6 print-section">
            {/* LEFT: Official Credentials */}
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
                    Verified Transcript
                  </h4>
                </div>
              </div>

              {/* Legal/Verification Text */}
              <p className="text-[7.5px] text-slate-600 leading-relaxed m-0 border-l-2 border-slate-200 pl-2 italic">
                This SoloDiary report for {userName.toUpperCase()} is a verified digital record. Scan the official QR
                code to visit our platform to initialize your own secure system archive.
              </p>

              {/* Signature Line */}
              <div className="pt-0 flex items-center gap-1">
                <span className="text-[7px] font-semibold text-slate-900 uppercase">Authorized Signatory:</span>
                <span className="text-[8px] font-medium text-slate-700 border-b border-slate-300 px-2 min-w-[80px]">
                  {userName.toUpperCase()}
                </span>
              </div>
            </div>

            {/* RIGHT: Functional QR Code */}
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

          <span className="text-[6px] font-medium text-slate-300 text-center">
            &copy; {currentYearNum} • <span className="text-green-300">SoloDiary</span> @{' '}
            <span className="text-blue-300">Raj Prajapati</span>
          </span>
          </div>
        </>
        ) : (
          <div
            ref={printableReportRef}
            id="lite-monthly-preview"
            className="antialiased font-medium bg-white p-10 text-slate-900 min-h-[297mm] w-[210mm] flex flex-col mx-auto shadow-lg border border-slate-100 overflow-hidden"
          >
            {/* 1. Document Header (Matches Original) */}
            <div className="flex justify-between items-start border-b-[3px] border-slate-950 pb-4 mb-6">
              <div className="flex items-center gap-2 p-2 bg-white rounded-lg shadow-sm border border-slate-200">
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
                    PERIOD: {monthLabelText} {selectedYear}
                  </p>
                  <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-blue-600">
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
                    Where your stories stay yours
                  </p>
                </div>
                <div
                  className="w-[55px] h-[55px] bg-slate-950 flex items-center justify-center rounded-full shadow-lg border-2 border-slate-200 overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-cover"
                  dangerouslySetInnerHTML={{ __html: cleanSolodiarySvg }}
                />
              </div>
            </div>

            {/* 2. Overview Module (Matches Original, zero transitions) */}
            <div className="mb-8">
              <div className="flex justify-between items-end mb-4">
                <div className="space-y-0.5">
                  <p className="text-base font-semibold text-slate-900 uppercase tracking-widest flex items-center gap-2">
                    {monthLabelText} ({selectedYear}) Overview
                    <TrendingUp size={16} className="text-blue-600" />
                  </p>
                  <h3 className="text-4xl font-semibold text-slate-900 leading-none tracking-tighter tabular-nums">
                    {userMonthPoints.toLocaleString()} /{' '}
                    <span className="font-black text-slate-300">{monthTargetBase.toLocaleString()}</span>
                  </h3>
                  <p className="text-[9px] font-semibold text-slate-400 uppercase tracking-[0.1em]">
                    Points Earned <span className="text-black font-black">vs</span> Monthly Baseline
                  </p>
                </div>

                <div className="flex gap-2">
                  <div className="shadow-sm bg-slate-950 text-white px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[100px]">
                    <span className="text-3xl font-semibold leading-none tabular-nums">
                      {monthProgressPct.toFixed(1)}%
                    </span>
                    <span className="text-[8px] uppercase font-semibold opacity-60 mt-1 tracking-widest">
                      Efficiency
                    </span>
                  </div>
                  <div className="shadow-sm border-[2px] border-slate-950 text-slate-950 px-6 py-4 rounded-xl flex flex-col items-center justify-center min-w-[100px]">
                    <span className="text-3xl font-semibold leading-none tabular-nums">{userMonthPoints}</span>
                    <span className="text-[8px] uppercase font-semibold opacity-40 mt-1 tracking-widest">
                      Points
                    </span>
                  </div>
                </div>
              </div>

              <div className="w-full h-6 bg-slate-100 rounded-full overflow-hidden border border-slate-200 p-0.5 shadow-sm">
                <div
                  className="h-full bg-gradient-to-r from-slate-950 to-blue-700 rounded-full"
                  style={{ width: `${Math.min(Math.max(monthProgressPct, 0), 100)}%` }}
                />
              </div>
            </div>

            {/* 3. Data Matrix Module (Static Dark Calendar + Finance/Yield Cards) */}
            <div className="grid grid-cols-2 gap-6 mb-8 items-start">
              {/* Left: Static Dark Calendar View (Matches CalendarView.tsx theme="dark" exactly, zero handlers) */}
              {(() => {
                const yr = parseInt(selectedYear, 10);
                const mo = parseInt(selectedMonth, 10) - 1;
                const firstWeekday = new Date(yr, mo, 1).getDay();
                const monthPrefix = `${selectedYear}-${selectedMonth}`;
                const dayPts: Record<number, number> = {};
                const goalDays = new Set<number>();
                entries.forEach(e => {
                  const ed = e.fromDate || e.toDate;
                  if (ed && ed.startsWith(monthPrefix)) {
                    const dn = parseInt(ed.split('-')[2], 10);
                    if (!Number.isNaN(dn)) dayPts[dn] = (dayPts[dn] || 0) + (e.points || 0);
                  }
                });
                goals.forEach(g => {
                  if (g.achievedAt && g.achievedAt.startsWith(monthPrefix)) {
                    const dn = parseInt(g.achievedAt.split('-')[2], 10);
                    if (!Number.isNaN(dn)) goalDays.add(dn);
                  }
                });
                const blanks = Array.from({ length: firstWeekday }, (_, i) => i);
                const daysArr = Array.from({ length: daysInMonthCount }, (_, i) => i + 1);
                const handleLiteMonthStep = (delta: number) => {
                  const next = new Date(yr, mo + delta, 1);
                  const nextM = String(next.getMonth() + 1).padStart(2, '0');
                  const nextY = String(next.getFullYear());
                  setSelectedMonth(nextM);
                  setSelectedYear(nextY);
                  setSelectedDate(`${nextY}-${nextM}-01`);
                };
                return (
                  <div className="bg-slate-800/80 rounded-2xl border border-slate-700/60 overflow-hidden">
                    <div className="rounded-2xl shadow-sm p-6 bg-slate-800/80 border border-slate-700/80 text-white">
                      <div className="flex items-center justify-between mb-6">
                        <Calendar className="text-blue-500" size={30} />
                        <h3 className="text-lg font-bold text-white">
                          {monthLabelText} {selectedYear}
                        </h3>
                        <div className="flex gap-2 text-white">
                          <button
                            type="button"
                            onClick={() => handleLiteMonthStep(-1)}
                            aria-label="Previous month"
                            className="p-2 rounded-lg hover:bg-slate-700"
                          >
                            <ChevronLeft size={20} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLiteMonthStep(1)}
                            aria-label="Next month"
                            className="p-2 rounded-lg hover:bg-slate-700"
                          >
                            <ChevronRight size={20} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                          <div
                            key={d}
                            className="text-center text-[10px] font-bold uppercase py-2 text-slate-400"
                          >
                            {d}
                          </div>
                        ))}
                        {blanks.map(b => (
                          <div key={`e-${b}`} />
                        ))}
                        {daysArr.map(day => {
                          const points = dayPts[day] || 0;
                          const hasAchievedGoal = goalDays.has(day);
                          const badgeClass = hasAchievedGoal
                            ? 'bg-white/20 text-white'
                            : points < 0
                              ? 'bg-red-900/50 text-red-300'
                              : 'bg-blue-900/50 text-blue-300';
                          return (
                            <div
                              key={day}
                              className={`relative min-h-[50px] rounded-xl flex flex-col items-center justify-center ${
                                hasAchievedGoal ? 'bg-emerald-500/50 text-white' : 'text-slate-200'
                              }`}
                            >
                              <span className="text-sm font-bold">{day}</span>
                              {points !== 0 && (
                                <span className={`text-[9px] font-black mt-1 px-1 rounded ${badgeClass}`}>
                                  {points > 0 ? `+${points}` : points}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Right: Exact Yield & Finance Card Stack (Static, zero click/hover) */}
              <div className="space-y-3 flex flex-col h-full">
                <div className="p-5 border-[2px] border-slate-950 rounded-xl bg-white flex flex-col justify-center relative overflow-hidden shadow-lg">
                  <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                    <Zap size={40} />
                  </div>
                  <p className="text-[9px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest">
                    Month Net Yield
                  </p>
                  <p className="text-3xl font-bold text-slate-950 tracking-tighter tabular-nums">
                    {userMonthPoints.toLocaleString()} PTS
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden shadow-lg">
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                      <Award size={40} />
                    </div>
                    <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                      <Award size={10} className="text-blue-500 inline mr-1" /> Yearly Points
                    </p>
                    <p className="text-lg font-semibold text-slate-950 relative z-10 tabular-nums">
                      {yearPoints.toLocaleString()}
                    </p>
                  </div>

                  <div className="p-4 bg-white border-[2px] border-slate-950 rounded-xl flex flex-col justify-between relative overflow-hidden shadow-lg">
                    <div className="absolute top-0 right-0 p-2 opacity-10 text-slate-900 pointer-events-none">
                      <Target size={40} />
                    </div>
                    <p className="text-[8px] font-semibold uppercase text-slate-400 mb-0.5 tracking-widest relative z-10">
                      <Target size={10} className="text-purple-500 inline mr-1" /> Yearly Goals
                    </p>
                    <p className="text-lg font-semibold text-slate-950 relative z-10 tabular-nums">
                      {yearGoalsAchievedCount}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div
                    className={`p-5 border-[2px] rounded-xl flex flex-col justify-center relative overflow-hidden shadow-lg bg-white ${
                      isNegative ? 'border-red-500' : 'border-emerald-500'
                    }`}
                  >
                    <div
                      className={`absolute top-0 right-0 p-2 opacity-10 pointer-events-none ${
                        isNegative ? 'text-red-900' : 'text-emerald-900'
                      }`}
                    >
                      <Landmark size={40} />
                    </div>
                    <p
                      className={`text-[9px] font-semibold uppercase mb-0.5 tracking-widest ${
                        isNegative ? 'text-red-400' : 'text-emerald-400'
                      }`}
                    >
                      Month Net Amount
                    </p>
                    <p
                      className={`text-3xl [overflow-wrap:anywhere] font-bold tracking-tighter tabular-nums ${
                        isNegative ? 'text-red-600' : 'text-emerald-600'
                      }`}
                    >
                      {isNegative ? '- ' : '+ '}
                      {selectedMonthSummary.currency} {Math.abs(netAmount).toLocaleString()}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="shadow-lg p-4 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between relative overflow-hidden bg-red-50/50 border border-red-100">
                      <div className="absolute top-0 right-0 p-2 opacity-10 text-red-900 pointer-events-none">
                        <Banknote size={40} />
                      </div>
                      <p className="text-[8px] font-semibold uppercase text-red-500 mb-0.5 tracking-widest relative z-10">
                        <Banknote size={10} className="inline mr-1" /> Debit
                      </p>
                      <p className="text-lg font-semibold text-red-600 relative z-10 tabular-nums">
                        {selectedMonthSummary.currency} {totalDebitAmt.toLocaleString()}
                      </p>
                    </div>

                    <div className="shadow-lg p-4 [overflow-wrap:anywhere] rounded-lg flex flex-col justify-between relative overflow-hidden bg-emerald-50/50 border border-emerald-100">
                      <div className="absolute top-0 right-0 p-2 opacity-10 text-emerald-900 pointer-events-none">
                        <Banknote size={40} />
                      </div>
                      <p className="text-[8px] font-semibold uppercase text-emerald-600 mb-0.5 tracking-widest relative z-10">
                        <Banknote size={10} className="inline mr-1" /> Credit
                      </p>
                      <p className="text-lg font-semibold text-emerald-600 relative z-10 tabular-nums">
                        {selectedMonthSummary.currency} {totalCreditAmt.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Monthly Variance Projection (Matches Original UI, static SVG) */}
            <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
              <ChartLine size={16} strokeWidth={3} className="text-purple-600" />
              Monthly Variance Projection
            </h3>

            {(() => {
              const graphPts = getGraphDataForMonth();
              const maxPts = Math.max(...graphPts.map(d => d.points), 100);
              const w = 800;
              const h = 240;
              const pad = 40;
              const denom = Math.max(graphPts.length - 1, 1);
              const tickStep = Math.max(1, Math.ceil(graphPts.length / 10));
              const pts = graphPts.map((d, i) => ({
                ...d,
                idx: i,
                x: pad + (i * (w - pad * 2)) / denom,
                y: h - pad - (d.points * (h - pad * 2)) / maxPts,
              }));
              const line = pts.map(p => `${p.x},${p.y}`).join(' ');
              return (
                <div className="mb-8 border border-slate-100 py-2 rounded-xl shadow-md bg-slate-50/50 relative">
                  <div className="flex items-center justify-between px-4 mb-4">
                    <ChartNetwork size={16} className="text-purple-400" />
                    <span className="flex-1 text-[8px] pl-1 font-bold uppercase tracking-[0.3em] text-slate-400">
                      Yield Trajectory ({monthLabelText} {selectedYear})
                    </span>
                    <div className="text-[7px] text-slate-100 uppercase tracking-widest bg-slate-600/60 px-2 py-0.5 rounded-full">
                      1 Day = 100 Points
                    </div>
                  </div>

                  <div className="w-full">
                    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block">
                      <defs>
                        <linearGradient id="liteMonthLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#e2e8f0" strokeWidth="1" />
                      <path
                        d={`M ${pad},${h - pad} L ${line} L ${w - pad},${h - pad} Z`}
                        fill="url(#liteMonthLineGrad)"
                        opacity="0.1"
                      />
                      <polyline
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={line}
                      />
                      {pts.map(p => {
                        const achievedGoals = p.achievedGoals || [];
                        const hasGoals = achievedGoals.length > 0;
                        return (
                          <g key={p.fullDate}>
                            <circle cx={p.x} cy={p.y} r="4" fill={hasGoals ? '#10b981' : '#3b82f6'} />
                            {(p.points > 0 || p.idx % tickStep === 0) && (
                              <text
                                x={p.x}
                                y={p.y - 10}
                                textAnchor="middle"
                                fontSize="9"
                                className="fill-blue-600 font-bold"
                              >
                                {p.points}
                              </text>
                            )}
                            {hasGoals && (
                              <g>
                                <circle
                                  cx={p.x}
                                  cy={p.y}
                                  r="8"
                                  fill="none"
                                  stroke="#10b981"
                                  strokeWidth="1"
                                  strokeDasharray="2 1"
                                />
                                <text
                                  x={p.x}
                                  y={p.y - 20}
                                  textAnchor="middle"
                                  className="fill-emerald-500 text-[14px] font-black"
                                >
                                  ★
                                </text>
                                {showLabels && (
                                  <text
                                    x={p.x}
                                    y={p.y - 33 - (achievedGoals.length - 1) * 11}
                                    textAnchor="middle"
                                    style={{
                                      paintOrder: 'stroke',
                                      strokeLinejoin: 'round',
                                      stroke: 'white',
                                      strokeWidth: '3px',
                                    }}
                                    className="fill-emerald-600 text-[10px] font-extrabold tracking-tight"
                                  >
                                    {achievedGoals
                                      .slice()
                                      .reverse()
                                      .map((g, gi) => (
                                        <tspan key={g.id || gi} x={p.x} dy={gi === 0 ? 0 : '11px'}>
                                          {g.name}
                                        </tspan>
                                      ))}
                                  </text>
                                )}
                              </g>
                            )}
                            {(p.idx % tickStep === 0 || p.idx === pts.length - 1) && (
                              <text
                                x={p.x}
                                y={h - 15}
                                textAnchor="middle"
                                fontSize="10"
                                className="fill-gray-500 font-mono font-bold"
                              >
                                {p.day}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Single-Row Selected Month Summary Table (Exact Original Style) */}
                  <div className="px-3 pt-2">
                    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900 text-white">
                            <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest">Month</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Active</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Logs</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Yield Pts</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Efficiency</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-center">Goals</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Debit</th>
                            <th className="px-2 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Credit</th>
                            <th className="px-2.5 py-1.5 text-[7px] font-semibold uppercase tracking-widest text-right">Net Flow</th>
                          </tr>
                        </thead>
                        <tbody className="text-[8.5px] tabular-nums">
                          <tr className="bg-white">
                            <td className="px-2.5 py-1.5 font-bold text-slate-900">{selectedMonthSummary.monthLabel}</td>
                            <td className="px-2 py-1.5 text-center text-slate-600">
                              {selectedMonthSummary.activeDays}/{selectedMonthSummary.totalDays}
                            </td>
                            <td className="px-2 py-1.5 text-center text-slate-700 font-medium">
                              {selectedMonthSummary.logsCount}
                            </td>
                            <td className="px-2 py-1.5 text-right font-bold text-slate-950">
                              {selectedMonthSummary.points.toLocaleString()}
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <span
                                className={`font-semibold ${
                                  selectedMonthSummary.pct >= 80
                                    ? 'text-emerald-600'
                                    : selectedMonthSummary.pct >= 40
                                      ? 'text-blue-600'
                                      : 'text-slate-500'
                                }`}
                              >
                                {selectedMonthSummary.pct.toFixed(1)}%
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-center font-semibold text-emerald-600">
                              {selectedMonthSummary.achievedGoals.length > 0
                                ? `${selectedMonthSummary.achievedGoals.length} ★`
                                : '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right text-red-600">
                              {selectedMonthSummary.debit > 0
                                ? `-${selectedMonthSummary.currency}${selectedMonthSummary.debit.toLocaleString()}`
                                : '—'}
                            </td>
                            <td className="px-2 py-1.5 text-right text-emerald-600">
                              {selectedMonthSummary.credit > 0
                                ? `+${selectedMonthSummary.currency}${selectedMonthSummary.credit.toLocaleString()}`
                                : '—'}
                            </td>
                            <td
                              className={`px-2.5 py-1.5 text-right font-bold ${
                                selectedMonthSummary.net < 0
                                  ? 'text-red-600'
                                  : selectedMonthSummary.net > 0
                                    ? 'text-emerald-600'
                                    : 'text-slate-400'
                              }`}
                            >
                              {selectedMonthSummary.debit > 0 || selectedMonthSummary.credit > 0
                                ? `${selectedMonthSummary.net < 0 ? '-' : '+'}${selectedMonthSummary.currency}${Math.abs(
                                    selectedMonthSummary.net
                                  ).toLocaleString()}`
                                : '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 5. Progression Frequency Index (Static Lightweight SVG Heatmap) */}
            {(() => {
              const yearNum = parseInt(selectedYear, 10);
              const monthNum = parseInt(selectedMonth, 10);
              const isLeap = (yearNum % 4 === 0 && yearNum % 100 !== 0) || yearNum % 400 === 0;
              const totalYearDays = isLeap ? 366 : 365;
              const daysInMonths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
              let daysPassed = 0;
              for (let i = 0; i < monthNum; i++) daysPassed += daysInMonths[i];
              const daysLeft = Math.max(0, totalYearDays - daysPassed);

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

              const maxMonthIdx = monthNum - 1;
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
                    const isFutureMonth = mIdx > maxMonthIdx;
                    let fill = 'rgba(229,231,235,0.6)';
                    let stroke = 'rgba(209,213,219,0.25)';
                    if (!isFutureMonth && info && (info.count > 0 || info.hasGoal)) {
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
              const pct = (yearPoints / (365 * 100)) * 100;
              const grade = pct >= 85 ? 'S' : pct >= 60 ? 'A' : pct >= 35 ? 'B' : pct >= 15 ? 'C' : 'D';

              return (
                <div className="mb-8 w-full">
                  <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                    <ClipboardList size={16} className="text-indigo-600" />
                    Progression Frequency Index ({selectedYear})
                  </h3>

                  <div className="border border-slate-100 p-2.5 rounded-xl bg-slate-100/50 shadow-[0px_0px_12px_1px_rgba(0,_0,_0,_0.1)] w-full">
                    <div className="grid grid-cols-3 items-center w-full text-[9px] font-medium whitespace-nowrap mb-2">
                      <div className="flex items-center gap-1 justify-start">
                        <Grid3x3 size={16} className="text-indigo-400 font-bold" />
                        <span className="text-gray-500 font-bold">Annual Journey Heatmap</span>
                      </div>
                      <div className="text-center font-bold text-indigo-500 tracking-wider">{`( ${selectedYear} )`}</div>
                      <div className="text-right tabular-nums text-slate-600">
                        <span className="text-indigo-500 font-bold">{String(daysLeft).padStart(3, '0')}</span>
                        <span className="font-bold"> / {totalYearDays}</span> Days Left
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
                          <span className="text-indigo-600 font-bold">{grade}</span>
                          <span> : Grade</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 6. Strategic Objectives (4-Col Grid Matching Original) */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                <Target size={16} className="text-green-600" />
                Strategic Objectives
                <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                  ({reportGoals.filter(g => !!g.achievedAt).length}/{reportGoals.length} ACHIEVED)
                </span>
              </h3>
              <div className="grid grid-cols-4 gap-2.5">
                {[...reportGoals]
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
                        className={`relative p-2.5 border rounded-xl flex flex-col justify-between min-h-[78px] shadow-sm ${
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
                        <p className="text-[10px] font-bold text-slate-950 leading-snug line-clamp-2 mb-1.5 uppercase tracking-tight">
                          {g.name}
                        </p>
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

                {reportGoals.length === 0 && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-sm col-span-full p-6 text-center text-[9px] font-medium text-slate-300 italic">
                    No objectives recorded.
                  </div>
                )}
              </div>
            </div>

            {/* 7. Participation Matrix (5-Col Grid Matching Original) */}
            <div className="mb-8">
              <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 mb-3 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2">
                <Zap size={16} className="text-blue-600" />
                Participation Matrix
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
                      className={`relative p-2 border rounded-lg flex flex-col justify-between min-h-[60px] shadow-md bg-white ${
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
                        <span className="text-[10px] font-black text-slate-950">+{item.totalPoints}</span>
                      </div>
                      <div className="pr-4">
                        <p className="text-[9px] font-medium text-slate-950 uppercase truncate mb-0.25">{item.name}</p>
                        <p className="text-[6px] font-semibold text-slate-400 uppercase tracking-widest">
                          Logs: {item.count}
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
                    No summary data.
                  </div>
                )}
              </div>
            </div>

            {/* 8. Chronological Log Diary (Matches Original Table UI, static & capped at 60 rows) */}
            {(() => {
              const LITE_LOG_LIMIT = 60;
              const flatEntries = liteShowAllLogs ? currentMonthEntries : currentMonthEntries.slice(0, LITE_LOG_LIMIT);
              const grouped: Record<string, ActivityEntry[]> = {};
              flatEntries.forEach(e => {
                const k = e.fromDate || e.toDate;
                if (!grouped[k]) grouped[k] = [];
                grouped[k].push(e);
              });
              const dateKeys = Object.keys(grouped).sort((a, b) => a.localeCompare(b));
              const hasMore = !liteShowAllLogs && currentMonthEntries.length > LITE_LOG_LIMIT;
              const totalCols = 3 + (hasAttachmentsInReport ? 1 : 0) + (hasTransactionsInReport ? 1 : 0) + 1;

              return (
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold uppercase tracking-tighter text-slate-950 border-l-[3px] border-slate-950 pl-2 flex items-center gap-2 whitespace-nowrap">
                      <NotebookText size={16} className="text-pink-600" />
                      Chronological Log Diary
                      <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                        ({currentMonthEntries.length} LOGS)
                      </span>
                    </h3>
                    {currentMonthEntries.length > LITE_LOG_LIMIT && (
                      <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-wider">
                        Showing {flatEntries.length} of {currentMonthEntries.length}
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
                              colSpan={totalCols}
                              className="p-6 text-center text-[9px] font-medium text-slate-300 italic"
                            >
                              No records found.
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

                            return (
                              <React.Fragment key={dateStr}>
                                <tr className="bg-slate-100/50 border-y border-slate-100">
                                  <td colSpan={totalCols} className="px-4 py-1.5">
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
                          Show all {currentMonthEntries.length} logs
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 9. Verified Footer Module (Matches Original) */}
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
                      Verified Transcript
                    </h4>
                  </div>
                </div>
                <p className="text-[7.5px] text-slate-600 leading-relaxed m-0 border-l-2 border-slate-200 pl-2 italic">
                  This SoloDiary report for {userName.toUpperCase()} is a verified digital record. Scan the official QR
                  code to visit our platform to initialize your own secure system archive.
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
        )}
        </div>
      )}

      {tableHoverTooltip && tableHoverTooltip.goals.length > 0 && (
        <div
          className="fixed z-[99999] pointer-events-none bg-slate-950/95 text-white border border-emerald-500/40 rounded-xl shadow-2xl px-3 py-2 min-w-[190px] max-w-[270px] backdrop-blur-md no-print"
          style={{
            left: Math.min(tableHoverTooltip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1000) - 280),
            top: Math.max(tableHoverTooltip.y - 14, 12),
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              {tableHoverTooltip.title}
            </span>
            <span className="text-[10px] font-mono font-bold text-slate-300 tabular-nums">
              {tableHoverTooltip.points} pts
            </span>
          </div>
          <div className="space-y-1">
            {tableHoverTooltip.goals.map((g, idx) => (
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

      {isDesktop && (
        <button onClick={closeDesktop} className="close-desktop-btn">
          <X size={20} />
        </button>
      )}

      <style>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print { display: none !important; }
          #report-wrapper {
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
          body { 
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #printable-report { 
            box-shadow: none !important; 
            border: none !important; 
            padding: 5mm !important; 
            margin: 0 !important;
            width: 210mm !important;
            max-width: none !important;
            min-height: 297mm !important;
            border-radius: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            font-size: 85% !important;
          }
          .print-section {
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

          /* Keep CalendarView dark styling when printing */
          #printable-report [class*="bg-slate-800"] {
            background-color: #1e293b !important;
            color: #ffffff !important;
            border-color: #334155 !important;
          }
          #printable-report [class*="bg-slate-800"] h3 {
            color: #ffffff !important;
          }
          #printable-report [class*="bg-slate-800"] button,
          #printable-report [class*="bg-slate-800"] span {
            color: #ffffff !important;
          }
          #printable-report [class*="bg-slate-800"] .text-slate-400,
          #printable-report [class*="bg-slate-800"] .text-gray-400 {
            color: #94a3b8 !important;
          }
          #printable-report [class*="bg-slate-800"] .text-slate-200,
          #printable-report [class*="bg-slate-800"] .text-gray-700 {
            color: #cbd5e1 !important;
          }
          #printable-report [class*="bg-slate-800"] [class*="bg-blue-900"],
          #printable-report [class*="bg-slate-800"] .bg-blue-100 {
            background-color: rgba(30, 58, 138, 0.7) !important;
            color: #93c5fd !important;
          }
          #printable-report [class*="bg-slate-800"] [class*="bg-red-900"],
          #printable-report [class*="bg-slate-800"] .bg-red-100 {
            background-color: rgba(127, 29, 29, 0.7) !important;
            color: #fca5a5 !important;
          }
        }
        .matrix-card.active {
          border: 2px solid #2563eb !important;
          background: #eff6ff !important;
          transform: translateY(-2px);
        }

        .log-row.highlighted,
        tr.highlighted {
          background: #fffbeb !important;
          border-left: 4px solid #f59e0b !important;
        }
      `}</style>
    </>
  );
};

export default MonthlyReportGenerator;
