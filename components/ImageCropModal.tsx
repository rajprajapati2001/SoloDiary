import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  X,
  ZoomIn,
  ZoomOut,
  Move,
  RotateCcw,
  Upload,
  Sun,
  Moon,
  Sparkles,
  Mic,
  Plus,
  SlidersHorizontal,
  Settings,
  Trophy,
  Zap,
  Paperclip,
  BookOpen,
} from 'lucide-react';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';
import { getSkyColorsForClass } from '../utils/skyTheme';
import soloDiaryLogo from '../assets/solodiary_icon_128x128.png';

export type WidgetThemeMode = 'auto' | 'light' | 'dark';
type CropAspectPreset = '4:3' | '1:1' | '16:10' | '3:4' | 'custom';

interface ImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  profileBgImage: string | null;
  onUpdateProfileBgImage: (img: string | null) => void;
  widgetCustomBgEnabled: boolean;
  onToggleWidgetCustomBg: (enabled: boolean) => void;
  widgetThemeMode: WidgetThemeMode;
  onChangeWidgetThemeMode: (mode: WidgetThemeMode) => void;
  widgetBgTransparency: number;
  onChangeWidgetBgTransparency: (value: number) => void;
  widgetShowVoiceBtn: boolean;
  onToggleWidgetShowVoiceBtn: (show: boolean) => void;
  widgetShowAddBtn: boolean;
  onToggleWidgetShowAddBtn: (show: boolean) => void;
  // Optional live app context for an accurate widget showcase
  userName?: string | null;
  entries?: ActivityEntry[];
  goals?: Goal[];
  isAppDarkMode?: boolean;
}

const PRESET_RATIOS: Record<Exclude<CropAspectPreset, 'custom'>, number> = {
  '4:3': 4 / 3,
  '1:1': 1,
  '16:10': 16 / 10,
  '3:4': 3 / 4,
};

const SPACE_RANKS = [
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
  'Galaxy Guardian',
];

/** Mirrors Android WidgetThemeHelper.getItemBgForTransparency() exact 5-tier steps */
const getItemCardStyle = (isDarkPalette: boolean, transparency: number): React.CSSProperties => {
  const t = Math.max(0, Math.min(90, transparency));
  if (isDarkPalette) {
    if (t <= 15) return { backgroundColor: 'rgba(15, 23, 42, 0.90)', borderColor: 'rgba(51, 65, 85, 0.90)' };
    if (t <= 35) return { backgroundColor: 'rgba(15, 23, 42, 0.70)', borderColor: 'rgba(51, 65, 85, 0.70)' };
    if (t <= 55) return { backgroundColor: 'rgba(15, 23, 42, 0.50)', borderColor: 'rgba(51, 65, 85, 0.50)' };
    if (t <= 75) return { backgroundColor: 'rgba(15, 23, 42, 0.30)', borderColor: 'rgba(51, 65, 85, 0.40)' };
    return { backgroundColor: 'rgba(15, 23, 42, 0.15)', borderColor: 'rgba(71, 85, 105, 0.30)' };
  }
  if (t <= 15) return { backgroundColor: 'rgba(248, 250, 252, 0.90)', borderColor: 'rgba(203, 213, 225, 0.90)' };
  if (t <= 35) return { backgroundColor: 'rgba(248, 250, 252, 0.70)', borderColor: 'rgba(203, 213, 225, 0.70)' };
  if (t <= 55) return { backgroundColor: 'rgba(248, 250, 252, 0.50)', borderColor: 'rgba(203, 213, 225, 0.50)' };
  if (t <= 75) return { backgroundColor: 'rgba(248, 250, 252, 0.30)', borderColor: 'rgba(203, 213, 225, 0.40)' };
  return { backgroundColor: 'rgba(255, 255, 255, 0.15)', borderColor: 'rgba(148, 163, 184, 0.30)' };
};

/** Exact Android CalendarDayLast vector icon matching ic_widget_calendar_day_last.xml */
const CalendarDayLastIcon: React.FC<{ color: string; size?: number }> = ({ color, size = 13 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0"
  >
    <path d="M8 2V6M16 2V6" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    <path
      d="M5 4H19C20.1 4 21 4.9 21 6V20C21 21.1 20.1 22 19 22H5C3.9 22 3 21.1 3 20V6C3 4.9 3.9 4 5 4Z"
      stroke={color}
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M3 10H21" stroke={color} strokeWidth="2.0" strokeLinecap="round" />
    <path
      d="M7 13H9V15H7V13ZM11 13H13V15H11V13ZM15 13H17V15H15V13ZM7 17H9V19H7V17ZM11 17H13V19H11V17Z"
      fill={color}
      fillOpacity="0.45"
    />
    <rect x="14.5" y="16.5" width="3" height="3" fill={color} />
  </svg>
);

interface ShowcaseItem {
  id: string;
  timeText: string;
  name: string;
  pointsText: string;
  debitText?: string;
  creditText?: string;
  description?: string;
  hasAttachment?: boolean;
  isGoal?: boolean;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  onClose,
  profileBgImage,
  onUpdateProfileBgImage,
  widgetCustomBgEnabled,
  onToggleWidgetCustomBg,
  widgetThemeMode,
  onChangeWidgetThemeMode,
  widgetBgTransparency,
  onChangeWidgetBgTransparency,
  widgetShowVoiceBtn,
  onToggleWidgetShowVoiceBtn,
  widgetShowAddBtn,
  onToggleWidgetShowAddBtn,
  userName,
  entries = [],
  goals = [],
  isAppDarkMode = true,
}) => {
  const [draftImageSrc, setDraftImageSrc] = useState<string | null>(null);
  const [aspectPreset, setAspectPreset] = useState<CropAspectPreset>('4:3');
  const [customRatio, setCustomRatio] = useState<number>(4 / 3);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState(false);
  const [clockTick, setClockTick] = useState(0);
  const [maxBoxWidth, setMaxBoxWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(320, Math.max(220, window.innerWidth - 72)) : 320
  );

  const objectUrlRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; startOffsetX: number; startOffsetY: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const clearDraftImage = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setDraftImageSrc(null);
    setNaturalSize({ w: 0, h: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setLoadError(false);
  };

  useEffect(() => {
    const updateSize = () => {
      setMaxBoxWidth(Math.min(320, Math.max(220, window.innerWidth - 72)));
    };
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearDraftImage();
      return;
    }
    // Keep live sky preview fresh if modal stays open across a half-hour boundary
    const timer = window.setInterval(() => setClockTick(t => t + 1), 60_000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ w: 0, h: 0 });
    setLoadError(false);

    if (draftImageSrc && imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setNaturalSize({
        w: imgRef.current.naturalWidth,
        h: imgRef.current.naturalHeight,
      });
    }
  }, [draftImageSrc]);

  // Real-time sky gradient synced identically with Android WidgetThemeHelper.getCurrentSkyTheme()
  const liveSky = useMemo(() => getSkyColorsForClass(''), [clockTick, isOpen]);

  // Real user stats for an accurate widget showcase (fallback matches widget_solodiary_preview_layout.xml)
  const showcaseData = useMemo(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;
    const monthPrefix = `${yyyy}-${mm}-`;
    const yearPrefix = `${yyyy}-`;
    const formattedDate = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const daysInMonth = new Date(yyyy, now.getMonth() + 1, 0).getDate();
    const monthTarget = daysInMonth * 100;

    if (!entries || entries.length === 0) {
      return {
        displayName: userName?.trim() || 'SoloDiary',
        todayPoints: 40,
        todayProgress: 40,
        monthPoints: 1934,
        monthTarget: 3100,
        monthProgress: 64,
        spaceName: 'Grounded Observer',
        longDate: formattedDate,
        creditText: '+₹ 400',
        debitText: '-₹ 30',
        items: [
          {
            id: 'sample-1',
            timeText: '02:45 to 10:40',
            name: 'Sleep',
            pointsText: '+10 pts',
          },
          {
            id: 'sample-2',
            timeText: '15:02',
            name: 'Travel',
            debitText: '-₹40',
            pointsText: '+5 pts',
            description: 'Railway Station Bought Mumbai Ticket',
            hasAttachment: true,
            isGoal: true,
          },
        ] as ShowcaseItem[],
      };
    }

    const todayEntries = entries.filter(e => (e.fromDate || e.toDate) === todayStr);
    const monthEntries = entries.filter(e => String(e.fromDate || e.toDate || '').startsWith(monthPrefix));
    const yearEntries = entries.filter(e => String(e.fromDate || e.toDate || '').startsWith(yearPrefix));

    const todayPoints = todayEntries.reduce((s, e) => s + (Number(e.points) || 0), 0);
    const monthPoints = monthEntries.reduce((s, e) => s + (Number(e.points) || 0), 0);
    const yearPoints = yearEntries.reduce((s, e) => s + (Number(e.points) || 0), 0);

    const todayProgress = Math.min(Math.max(todayPoints, 0), 100);
    const monthProgress = monthTarget > 0 ? Math.min(Math.max(Math.round((monthPoints * 100) / monthTarget), 0), 100) : 0;

    const isLeapYear = new Date(yyyy, 1, 29).getMonth() === 1;
    const yearPct = (yearPoints / ((isLeapYear ? 366 : 365) * 100)) * 100;
    let spaceName = 'Zero-G Cadence';
    if (yearPct > 100) spaceName = 'Sovereign of Space-Time';
    else if (yearPct === 100) spaceName = 'Astral Vanguard';
    else if (yearPct >= 0) spaceName = SPACE_RANKS[Math.floor(yearPct)] || 'Zero-G Cadence';

    const todayDebit = todayEntries.reduce((s, e) => s + (Number(e.debit) || 0), 0);
    const todayCredit = todayEntries.reduce((s, e) => s + (Number(e.credit) || 0), 0);
    const currency = getCurrencySymbol(getAggregateCurrencyDisplay(todayEntries)) || '₹';

    const goalKeys = new Set(
      goals.filter(g => g.code && g.achievedAt).map(g => `${g.code.toUpperCase()}_${g.achievedAt}`)
    );

    const sortedToday = [...todayEntries].sort((a, b) =>
      String(a.fromTime || a.toTime || '').localeCompare(String(b.fromTime || b.toTime || ''))
    );

    const items: ShowcaseItem[] =
      sortedToday.length > 0
        ? sortedToday.slice(0, 3).map(entry => {
            const fromT = (entry.fromTime || '').trim();
            const toT = (entry.toTime || '').trim();
            const timeText =
              entry.isLongEvent && fromT && toT ? `${fromT} to ${toT}` : fromT || toT || '00:00';
            const dVal = Number(entry.debit) || 0;
            const cVal = Number(entry.credit) || 0;
            const entryCurr = getCurrencySymbol(entry.moneyCode) || currency;
            const eDate = entry.fromDate || entry.toDate || todayStr;
            const isGoal = !!entry.code && goalKeys.has(`${entry.code.toUpperCase()}_${eDate}`);
            return {
              id: entry.id,
              timeText,
              name: entry.name?.trim() || entry.code || 'Activity',
              pointsText: `${(Number(entry.points) || 0) >= 0 ? '+' : ''}${Number(entry.points) || 0} pts`,
              debitText: dVal > 0 ? `-${entryCurr}${dVal}` : undefined,
              creditText: cVal > 0 ? `+${entryCurr}${cVal}` : undefined,
              description: entry.description?.trim() || undefined,
              hasAttachment: !!entry.attachment?.trim(),
              isGoal,
            };
          })
        : [];

    return {
      displayName: userName?.trim() || 'SoloDiary',
      todayPoints,
      todayProgress,
      monthPoints,
      monthTarget,
      monthProgress,
      spaceName,
      longDate: formattedDate,
      creditText: `+${currency} ${todayCredit}`,
      debitText: `-${currency} ${todayDebit}`,
      items,
    };
  }, [entries, goals, userName, clockTick, isOpen]);

  if (!isOpen) return null;

  const activeRatio = aspectPreset === 'custom' ? customRatio : PRESET_RATIOS[aspectPreset];
  const maxBoxHeight = 230;
  let frameWidth = maxBoxWidth;
  let frameHeight = Math.round(frameWidth / activeRatio);
  if (frameHeight > maxBoxHeight) {
    frameHeight = maxBoxHeight;
    frameWidth = Math.round(frameHeight * activeRatio);
  }

  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameWidth / naturalSize.w, frameHeight / naturalSize.h)
      : 1;
  const effectiveScale = baseScale * zoom;
  const renderedW = naturalSize.w * effectiveScale;
  const renderedH = naturalSize.h * effectiveScale;

  const clampOffset = (x: number, y: number, currentZoom = zoom) => {
    if (naturalSize.w <= 0 || naturalSize.h <= 0) return { x: 0, y: 0 };
    const s = baseScale * currentZoom;
    const maxOffsetX = Math.max(0, (naturalSize.w * s - frameWidth) / 2);
    const maxOffsetY = Math.max(0, (naturalSize.h * s - frameHeight) / 2);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
    };
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    try {
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      setDraftImageSrc(url);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDraftImageSrc(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || pinchStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(clampOffset(dragStartRef.current.startOffsetX + dx, dragStartRef.current.startOffsetY + dy));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      dragStartRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = {
        dist: Math.hypot(dx, dy),
        startZoom: zoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current && pinchStartRef.current.dist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      handleZoomChange(pinchStartRef.current.startZoom * (dist / pinchStartRef.current.dist));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3.5, nextZoom));
    setZoom(clamped);
    setOffset(prev => clampOffset(prev.x, prev.y, clamped));
  };

  const handleCropConfirm = () => {
    const img = imgRef.current;
    if (!img || naturalSize.w === 0 || naturalSize.h === 0) return;

    const longestSide = 1080;
    const outW = activeRatio >= 1 ? longestSide : Math.round(longestSide * activeRatio);
    const outH = activeRatio >= 1 ? Math.round(longestSide / activeRatio) : longestSide;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawX = frameWidth / 2 + offset.x - renderedW / 2;
    const drawY = frameHeight / 2 + offset.y - renderedH / 2;

    const ratioX = outW / frameWidth;
    const ratioY = outH / frameHeight;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, drawX * ratioX, drawY * ratioY, renderedW * ratioX, renderedH * ratioY);

    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      onUpdateProfileBgImage(dataUrl);
      if (!widgetCustomBgEnabled) {
        onToggleWidgetCustomBg(true);
      }
      clearDraftImage();
    } catch {
      clearDraftImage();
    }
  };

  const handleResetAll = () => {
    clearDraftImage();
    onUpdateProfileBgImage(null);
    onToggleWidgetCustomBg(false);
    onChangeWidgetThemeMode('auto');
    onChangeWidgetBgTransparency(35);
    onToggleWidgetShowVoiceBtn(true);
    onToggleWidgetShowAddBtn(true);
  };

  // --- Exact SoloDiaryWidgetProvider.shouldUseDarkPalette() resolution ---
  const hasPhoto = !!(profileBgImage && profileBgImage.trim().length > 0);
  const renderedCustomBg = widgetCustomBgEnabled;
  const useLightForeground = !widgetCustomBgEnabled
    ? isAppDarkMode
    : widgetThemeMode === 'dark'
      ? true
      : widgetThemeMode === 'light'
        ? false
        : hasPhoto
          ? true
          : liveSky.isLightText;

  // --- Exact progress track alpha from SoloDiaryWidgetProvider.java ---
  const clampedTransparency = Math.max(0, Math.min(90, widgetBgTransparency));
  const trackAlpha = renderedCustomBg
    ? Math.max(40, Math.min(255, Math.round(((100 - clampedTransparency) / 100) * 255))) / 255
    : 1;
  const borderAlphaDark = Math.max(135 / 255, trackAlpha);
  const borderAlphaLight = Math.max(155 / 255, trackAlpha);

  const itemCardStyle = getItemCardStyle(useLightForeground, clampedTransparency);
  const activeBgLabel = !widgetCustomBgEnabled
    ? isAppDarkMode
      ? 'Dark Theme'
      : 'Light Theme'
    : hasPhoto
      ? 'Photo Backdrop'
      : 'Live Sky';

  // Exact drawer colors from widget_blur_pill_bg / widget_blur_circle_bg XML
  const glassPillStyle: React.CSSProperties = useLightForeground
    ? {
        background: 'linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0.12))',
        border: '1px solid rgba(255,255,255,0.30)',
        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
      }
    : {
        background: 'linear-gradient(135deg, rgba(255,255,255,0.86), rgba(226,232,240,0.76))',
        border: '1px solid rgba(100,116,139,0.40)',
        boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.06)',
      };

  // Exact root backdrop style
  const widgetRootStyle: React.CSSProperties = !renderedCustomBg
    ? {
        backgroundColor: isAppDarkMode ? '#1E293B' : '#FFFFFF',
        borderColor: isAppDarkMode ? '#334155' : '#E2E8F0',
      }
    : hasPhoto
      ? {
          backgroundColor: '#0F172A',
          borderColor: useLightForeground ? 'rgba(255,255,255,0.37)' : 'rgba(15,23,42,0.45)',
        }
      : {
          background: `linear-gradient(180deg, ${liveSky.topColor} 0%, ${liveSky.bottomColor} 100%)`,
          borderColor: 'rgba(255,255,255,0.26)',
        };

  return createPortal(
    <div
      className="fixed inset-0 z-[260] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={e => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-4 sm:p-5 shadow-2xl space-y-3.5"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-slate-900 dark:text-white">
                SoloDiary Widget Settings
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Background, crop, theme &amp; quick buttons
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        {/* Hidden accessible native file input */}
        <input
          id="widget-settings-bg-upload"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleFileSelected}
        />

        {/* Section A: Either Active Cropper OR Accurate Live SoloDiary Widget Showcase */}
        {draftImageSrc ? (
          <div className="space-y-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3">
            {/* Aspect Ratio Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['4:3', '1:1', '16:10', '3:4', 'custom'] as CropAspectPreset[]).map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAspectPreset(preset);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-colors ${
                    aspectPreset === preset
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {preset === '4:3' ? '4:3 Widget' : preset}
                </button>
              ))}
            </div>

            {aspectPreset === 'custom' && (
              <div className="flex items-center gap-2 px-1">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase shrink-0">
                  Ratio {customRatio.toFixed(2)}
                </span>
                <input
                  type="range"
                  min={0.65}
                  max={2.0}
                  step={0.05}
                  value={customRatio}
                  onChange={e => {
                    setCustomRatio(parseFloat(e.target.value));
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="flex-1 accent-blue-600"
                />
              </div>
            )}

            {/* Crop Area */}
            <div className="flex justify-center">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                style={{ width: frameWidth, height: frameHeight, touchAction: 'none' }}
                className="relative overflow-hidden rounded-2xl border-2 border-blue-500 bg-slate-950 cursor-grab active:cursor-grabbing select-none shadow-inner"
              >
                <img
                  ref={imgRef}
                  src={draftImageSrc}
                  alt="Crop preview"
                  draggable={false}
                  onLoad={e => {
                    const el = e.currentTarget;
                    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                      setLoadError(false);
                    }
                  }}
                  onError={() => setLoadError(true)}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: renderedW || '100%',
                    height: renderedH || '100%',
                    maxWidth: 'none',
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    pointerEvents: 'none',
                  }}
                />

                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  <div className="border-r border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-r border-b border-white/20" />
                  <div className="border-b border-white/20" />
                  <div className="border-r border-white/20" />
                  <div className="border-r border-white/20" />
                  <div />
                </div>

                {loadError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-red-400 text-xs font-bold px-4 text-center">
                    Unable to load image. Please choose another photo.
                  </div>
                )}

                <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white/95 text-[10px] font-semibold inline-flex items-center gap-1">
                  <Move size={10} />
                  <span>{Math.round(zoom * 100)}%</span>
                </div>
              </div>
            </div>

            {/* Zoom & Crop Reset */}
            <div className="flex items-center gap-2 px-1">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - 0.2)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomOut size={14} />
              </button>
              <input
                type="range"
                min={1}
                max={3.5}
                step={0.05}
                value={zoom}
                onChange={e => handleZoomChange(parseFloat(e.target.value))}
                className="flex-1 accent-blue-600"
              />
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + 0.2)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomIn size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                title="Reset crop position & zoom"
              >
                <RotateCcw size={14} />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={clearDraftImage}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={naturalSize.w === 0 || loadError}
                onClick={handleCropConfirm}
                className="px-4 py-1.5 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white inline-flex items-center gap-1.5 shadow-md"
              >
                <Check size={14} />
                <span>Crop &amp; Set</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3">
            {/* Subtle external showcase label (kept outside the widget itself so the widget is 100% pure) */}
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Widget Preview
              </span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full inline-block border border-white/40"
                  style={
                    renderedCustomBg && !hasPhoto
                      ? { background: `linear-gradient(180deg, ${liveSky.topColor}, ${liveSky.bottomColor})` }
                      : { backgroundColor: renderedCustomBg && hasPhoto ? '#38BDF8' : isAppDarkMode ? '#334155' : '#CBD5E1' }
                  }
                />
                <span>{activeBgLabel}</span>
              </span>
            </div>

            {/* 1:1 Show-Only Accurate SoloDiary Widget Showcase (mirrors widget_solodiary.xml) */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none relative w-full rounded-[16px] overflow-hidden border-[1.2px] shadow-lg transition-all duration-200"
              style={widgetRootStyle}
            >
              {/* Crisp Custom Background Photo (NO blur, NO milky scrim wash) */}
              {renderedCustomBg && hasPhoto && (
                <img
                  src={profileBgImage!}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              {/* Large Faded Top-Left Book Watermark (matches widget_bg_icon_solodiary.xml) */}
              <BookOpen
                size={84}
                strokeWidth={1.5}
                className="absolute -top-1 -left-1 pointer-events-none"
                style={{ color: '#94A3B8', opacity: 0.09 }}
              />

              {/* Main Widget Content */}
              <div className="relative z-10 px-2.5 pt-2.5 pb-2 flex flex-col">
                {/* 1. Top Header Row: User Frosted Pill & Cog Circle */}
                <div className="flex items-center justify-between pb-2.5">
                  <div
                    className="h-[34px] pl-[5px] pr-3 rounded-full flex items-center gap-2"
                    style={glassPillStyle}
                  >
                    <img
                      src={soloDiaryLogo}
                      alt=""
                      className="w-[24px] h-[24px] object-contain shrink-0"
                    />
                    <span
                      className="text-[12px] font-bold truncate max-w-[165px]"
                      style={{ color: useLightForeground ? '#FFFFFF' : '#0F172A' }}
                    >
                      {showcaseData.displayName}
                    </span>
                  </div>

                  <div
                    className="w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0"
                    style={glassPillStyle}
                  >
                    <Settings
                      size={16}
                      strokeWidth={2}
                      style={{ color: useLightForeground ? '#FFFFFF' : '#0F172A' }}
                    />
                  </div>
                </div>

                {/* 2. 3-Column Status Pill Row: pts | Trophy + Space Name | % */}
                <div className="flex items-center gap-2 pb-2">
                  <span
                    className="px-2 py-[2.5px] rounded-full text-[10px] font-bold shrink-0 border"
                    style={
                      useLightForeground
                        ? { backgroundColor: 'rgba(34,197,94,0.17)', borderColor: '#4ADE80', color: '#D1FAE5' }
                        : { backgroundColor: 'rgba(229,252,235,0.65)', borderColor: '#16A34A', color: '#166534' }
                    }
                  >
                    pts {showcaseData.todayPoints}
                  </span>

                  <div
                    className="flex-1 min-w-0 px-2 py-[2.5px] rounded-full border flex items-center justify-center gap-1"
                    style={
                      useLightForeground
                        ? { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: '#94A3B8', color: '#F8FAFC' }
                        : { backgroundColor: '#EEF2F6', borderColor: '#94A3B8', color: '#0F172A' }
                    }
                  >
                    <Trophy
                      size={11}
                      className="shrink-0"
                      style={{ color: useLightForeground ? '#FBBF24' : '#D97706' }}
                    />
                    <span className="text-[10px] font-bold truncate">{showcaseData.spaceName}</span>
                  </div>

                  <span
                    className="px-2 py-[2.5px] rounded-full text-[10px] font-bold shrink-0 border"
                    style={
                      useLightForeground
                        ? { backgroundColor: 'rgba(14,165,233,0.15)', borderColor: '#38BDF8', color: '#E0F2FE' }
                        : { backgroundColor: 'rgba(2,132,199,0.10)', borderColor: '#0284C7', color: '#075985' }
                    }
                  >
                    {showcaseData.monthProgress} %
                  </span>
                </div>

                {/* 3. Stacked Dual Progress Bars (Today L→R, Monthly Flipped R→L) */}
                <div className="space-y-1">
                  {/* Today Progress Bar */}
                  <div
                    className="w-full h-[11px] rounded-full p-[2px] border flex items-center"
                    style={{
                      backgroundColor: useLightForeground
                        ? `rgba(15, 23, 42, ${trackAlpha})`
                        : `rgba(241, 245, 249, ${trackAlpha})`,
                      borderColor: useLightForeground
                        ? `rgba(148, 163, 184, ${borderAlphaDark})`
                        : `rgba(100, 116, 139, ${borderAlphaLight})`,
                    }}
                  >
                    {showcaseData.todayProgress > 0 && (
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.max(showcaseData.todayProgress, 4)}%`,
                          background: 'linear-gradient(90deg, #059669 0%, #10B981 50%, #4ADE80 100%)',
                        }}
                      />
                    )}
                  </div>

                  {/* Monthly Progress Bar (Flipped Right → Left!) */}
                  <div
                    className="w-full h-[11px] rounded-full p-[2px] border flex items-center justify-end"
                    style={{
                      backgroundColor: useLightForeground
                        ? `rgba(15, 23, 42, ${trackAlpha})`
                        : `rgba(241, 245, 249, ${trackAlpha})`,
                      borderColor: useLightForeground
                        ? `rgba(148, 163, 184, ${borderAlphaDark})`
                        : `rgba(100, 116, 139, ${borderAlphaLight})`,
                    }}
                  >
                    {showcaseData.monthProgress > 0 && (
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.max(showcaseData.monthProgress, 4)}%`,
                          background: 'linear-gradient(270deg, #2563EB 0%, #60A5FA 55%, #34D399 100%)',
                        }}
                      />
                    )}
                  </div>
                </div>

                {/* 4. Target & Monthly Total (with Zap icon) */}
                <div className="flex items-center justify-between mt-2">
                  <span
                    className="text-[10.5px] font-bold"
                    style={{ color: useLightForeground ? '#F1F5F9' : '#1E293B' }}
                  >
                    Target: {showcaseData.monthTarget.toLocaleString('en-US')} pts
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 text-[10.5px] font-bold"
                    style={{ color: useLightForeground ? '#38BDF8' : '#1D4ED8' }}
                  >
                    <Zap
                      size={12}
                      style={{ color: '#38BDF8', fill: 'rgba(56,189,248,0.18)' }}
                    />
                    {showcaseData.monthPoints.toLocaleString('en-US')} pts
                  </span>
                </div>

                {/* 5. Date Row (CalendarDayLast icon) & Summary Badges */}
                <div className="flex items-center gap-1 mt-2 mb-1.5">
                  <CalendarDayLastIcon
                    color={useLightForeground ? '#BAE6FD' : '#0369A1'}
                    size={13}
                  />
                  <span
                    className="text-[11.5px] font-bold flex-1 truncate ml-0.5"
                    style={{ color: useLightForeground ? '#BAE6FD' : '#0369A1' }}
                  >
                    {showcaseData.longDate}
                  </span>

                  <span
                    className="px-1.5 py-[1.5px] rounded-[6px] text-[9.5px] font-bold border shrink-0"
                    style={
                      useLightForeground
                        ? { backgroundColor: '#0C2538', borderColor: '#0369A1', color: '#38BDF8' }
                        : { backgroundColor: '#DBEAFE', borderColor: '#93C5FD', color: '#1D4ED8' }
                    }
                  >
                    {showcaseData.todayPoints >= 0 ? `+${showcaseData.todayPoints}` : showcaseData.todayPoints} pts
                  </span>
                  <span
                    className="px-1.5 py-[1.5px] rounded-[6px] text-[9.5px] font-bold border shrink-0"
                    style={
                      useLightForeground
                        ? { backgroundColor: '#06281B', borderColor: '#065F46', color: '#34D399' }
                        : { backgroundColor: '#D1FAE5', borderColor: '#6EE7B7', color: '#059669' }
                    }
                  >
                    {showcaseData.creditText}
                  </span>
                  <span
                    className="px-1.5 py-[1.5px] rounded-[6px] text-[9.5px] font-bold border shrink-0"
                    style={
                      useLightForeground
                        ? { backgroundColor: '#2A1215', borderColor: '#7F1D1D', color: '#F87171' }
                        : { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5', color: '#DC2626' }
                    }
                  >
                    {showcaseData.debitText}
                  </span>
                </div>

                {/* 6. Daily Activities List (exact 5-tier transparency matching SoloDiaryWidgetService) */}
                <div
                  className="space-y-[5px]"
                  style={{ paddingBottom: widgetShowVoiceBtn || widgetShowAddBtn ? 38 : 2 }}
                >
                  {showcaseData.items.length > 0 ? (
                    showcaseData.items.map(item => (
                      <div
                        key={item.id}
                        className="rounded-[8px] border px-1.5 py-[5px] transition-all duration-150"
                        style={itemCardStyle}
                      >
                        <div className="flex items-center gap-1.5 text-[9.5px] font-bold leading-tight">
                          <span
                            className="shrink-0"
                            style={{ color: useLightForeground ? '#CBD5E1' : '#334155' }}
                          >
                            {item.timeText}
                          </span>
                          <span
                            className="flex-1 truncate"
                            style={{
                              color: item.isGoal
                                ? useLightForeground
                                  ? '#34D399'
                                  : '#059669'
                                : useLightForeground
                                  ? '#FFFFFF'
                                  : '#0F172A',
                            }}
                          >
                            {item.name}
                          </span>
                          {item.debitText && (
                            <span
                              className="shrink-0 text-[9px]"
                              style={{ color: useLightForeground ? '#F87171' : '#DC2626' }}
                            >
                              {item.debitText}
                            </span>
                          )}
                          {item.creditText && (
                            <span
                              className="shrink-0 text-[9px]"
                              style={{ color: useLightForeground ? '#34D399' : '#059669' }}
                            >
                              {item.creditText}
                            </span>
                          )}
                          <span
                            className="shrink-0 text-[9px]"
                            style={{
                              color: item.isGoal
                                ? useLightForeground
                                  ? '#34D399'
                                  : '#059669'
                                : useLightForeground
                                  ? '#38BDF8'
                                  : '#1D4ED8',
                            }}
                          >
                            {item.pointsText}
                          </span>
                        </div>

                        {(item.description || item.hasAttachment) && (
                          <div className="flex items-center gap-1.5 mt-[3px]">
                            <span
                              className="flex-1 truncate text-[8.5px]"
                              style={{ color: useLightForeground ? '#E2E8F0' : '#334155' }}
                            >
                              {item.description || ''}
                            </span>
                            {item.hasAttachment && (
                              <span
                                className="w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0"
                                style={
                                  useLightForeground
                                    ? { backgroundColor: '#1E3A8A', borderColor: '#3B82F6', color: '#BFDBFE' }
                                    : { backgroundColor: '#DBEAFE', borderColor: '#60A5FA', color: '#1D4ED8' }
                                }
                              >
                                <Paperclip size={9} />
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div
                      className="rounded-[8px] border px-2 py-3 text-center text-[10px] italic"
                      style={{
                        ...itemCardStyle,
                        color: useLightForeground ? '#E2E8F0' : '#334155',
                      }}
                    >
                      No activities recorded for today.
                    </div>
                  )}
                </div>
              </div>

              {/* 7. Floating Bottom-Right Voice Fill & Add Entry FABs */}
              {(widgetShowVoiceBtn || widgetShowAddBtn) && (
                <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-[7px]">
                  {widgetShowVoiceBtn && (
                    <div
                      className="w-[33px] h-[33px] rounded-full flex items-center justify-center text-white shadow-md"
                      style={{
                        background: 'linear-gradient(135deg, #8B5CF6 0%, #7C3AED 50%, #4338CA 100%)',
                      }}
                    >
                      <Mic size={15} />
                    </div>
                  )}
                  {widgetShowAddBtn && (
                    <div
                      className="w-[33px] h-[33px] rounded-full flex items-center justify-center text-white shadow-md"
                      style={{
                        background: 'linear-gradient(135deg, #3B82F6 0%, #4338CA 100%)',
                      }}
                    >
                      <Plus size={17} strokeWidth={2.5} />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Upload + Reset Photo Row */}
            <div className="flex items-center gap-2 pt-0.5">
              <label
                htmlFor="widget-settings-bg-upload"
                className="flex-1 cursor-pointer px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors select-none"
              >
                <Upload size={14} />
                <span>{profileBgImage ? 'Change & Crop Image' : 'Upload & Crop Image'}</span>
              </label>

              {profileBgImage && (
                <button
                  type="button"
                  onClick={() => onUpdateProfileBgImage(null)}
                  className="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/25 text-xs font-bold inline-flex items-center gap-1 transition-colors"
                  title="Remove custom background image"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Section B: Widget Background Toggle */}
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div>
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget Custom BG
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {widgetCustomBgEnabled
                  ? hasPhoto
                    ? 'Showing cropped image in SoloDiary Widget'
                    : 'Auto Sky CSS updates by time of day'
                  : 'Using default App Dark/Light theme'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={widgetCustomBgEnabled}
              onClick={() => onToggleWidgetCustomBg(!widgetCustomBgEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                widgetCustomBgEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  widgetCustomBgEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Section C: Widget Contrast Theme Selector (Auto / Light / Dark) */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget Theme Contrast
              </p>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Highlights bars &amp; cards
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'auto', label: 'Auto', icon: Sparkles },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeWidgetThemeMode(id)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                    widgetThemeMode === id
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Section D: UI Transparency Control */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
                Widget UI Transparency
              </p>
              <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                {widgetBgTransparency}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={widgetBgTransparency}
              onChange={e => onChangeWidgetBgTransparency(parseInt(e.target.value, 10))}
              className="w-full accent-blue-600"
            />
            <div className="flex justify-between text-[9px] font-semibold text-slate-400">
              <span>Solid Cards (0%)</span>
              <span>Balanced Glass</span>
              <span>Ultra Clear (90%)</span>
            </div>
          </div>

          {/* Section E: Quick Action Buttons (Voice & Add Entry) Hide/Unhide */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <p className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-tight">
              SoloDiary Quick Buttons
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={widgetShowVoiceBtn}
                onClick={() => onToggleWidgetShowVoiceBtn(!widgetShowVoiceBtn)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <Mic size={13} className="text-violet-500" />
                  <span>Voice Fill</span>
                </span>
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    widgetShowVoiceBtn ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                      widgetShowVoiceBtn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={widgetShowAddBtn}
                onClick={() => onToggleWidgetShowAddBtn(!widgetShowAddBtn)}
                className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  <Plus size={13} className="text-blue-500" />
                  <span>Add Entry</span>
                </span>
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    widgetShowAddBtn ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                      widgetShowAddBtn ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-3 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-red-500 dark:text-slate-400 inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={13} />
            <span>Reset All</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-black bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
