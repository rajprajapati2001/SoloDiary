import React, { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ActivityEntry, Goal } from '../types';
import { getCurrencySymbol, getAggregateCurrencyDisplay } from '../constants';
import TimeProgressBar from './TimeProgressBar';
import { TodayProgressBar } from './TodayProgressBar';

import {
  X,
  Target,
  Calendar,
  TrendingUp,
  Award,
  Banknote,
  Star,
  ChevronLeft,
  ChevronRight,
  Check, 
  Edit2,
  Trophy,
  Activity,
  Coins,
  ListTodo,
  Settings
} from 'lucide-react';

import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import HeatMap from './HeatMap';

interface QuickPopDataProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'daily' | 'monthly_pts' | 'yearly_pts' | 'yearly_goals' | 'financial' | 'profile';
  entries: ActivityEntry[];
  goals: Goal[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  scrollToActivities: () => void;
  scrollToActivity: (entryId: string, date?: string) => void;
  userName?: string;
  currentTimeClass?: string;
  onUpdateUserName?: (newName: string) => void;
  scrollTarget?: 'heatmap' | null;
  onScrollTargetHandled?: () => void;
  profileBgImage?: string | null;
  onOpenWidgetSettings?: () => void;
}

const formatGoalDate = (dateStr?: string) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = monthNames[d.getMonth()].toUpperCase();
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
};

const QuickPopData: React.FC<QuickPopDataProps> = ({
  isOpen,
  onClose,
  type,
  entries,
  goals,
  selectedDate,
  onSelectDate,
  scrollToActivities,
  scrollToActivity,
  userName = 'User',
  currentTimeClass = '',
  onUpdateUserName,
  scrollTarget = null,
  onScrollTargetHandled,
  profileBgImage = null,
  onOpenWidgetSettings
}) => {
  // Animation states
  const shouldReduceMotion = useReducedMotion();
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isHeavyUiReady, setIsHeavyUiReady] = useState(false);

  // State for name editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState(userName || "");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const heatmapCardRef = useRef<HTMLDivElement>(null);

  // Sync with external userName updates
  useEffect(() => {
    setEditNameValue(userName);
  }, [userName]);

  // Keyboard handler
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSaveName();
    } else if (e.key === 'Escape') {
      setEditNameValue(userName);
      setIsEditingName(false);
    }
  };

  // Save handler
  const handleSaveName = () => {
    if (editNameValue.trim() && editNameValue.trim() !== userName) {
      if (onUpdateUserName) {
        onUpdateUserName(editNameValue.trim());
      }
    }
    setIsEditingName(false);
  };

  const dateObj = useMemo(() => new Date(selectedDate), [selectedDate]);
  const currentYear = isNaN(dateObj.getFullYear()) ? 2026 : dateObj.getFullYear();

  const [activeDate, setActiveDate] = useState(selectedDate);
  const [activeYear, setActiveYear] = useState(currentYear);
  // Dedicated profile view tracking year navigation state
  const [profileYear, setProfileYear] = useState(currentYear);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      setIsVisible(false);
      setIsHeavyUiReady(false);
      const frame = window.requestAnimationFrame(() => {
        setIsVisible(true);
      });
      const timer = window.setTimeout(() => {
        setIsHeavyUiReady(true);
      }, 220); // Delay heavy UI rendering until the opening animation finishes
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    } else {
      setIsClosing(true);
      setIsVisible(false);
      setIsHeavyUiReady(false);
      const closeTimer = window.setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 180);
      return () => {
        window.clearTimeout(closeTimer);
      };
    }
  }, [isOpen]);

  useEffect(() => {
    if (shouldRender) {
      setActiveDate(selectedDate);
      setActiveYear(currentYear);
      setProfileYear(currentYear);
    }
  }, [selectedDate, currentYear, shouldRender]);

  // Smoothly scroll directly to Annual Journey Heatmap when opened from HeatMap widget
  useEffect(() => {
    if (!isOpen || type !== 'profile' || !isHeavyUiReady || scrollTarget !== 'heatmap') return;
    const timer = window.setTimeout(() => {
      heatmapCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onScrollTargetHandled?.();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [isOpen, type, isHeavyUiReady, scrollTarget, onScrollTargetHandled]);

  const activeMonth = activeDate.substring(0, 7);

  const activeDayEntries = useMemo(() => {
    if (!shouldRender) return [];
    return entries.filter(
      e => (e.fromDate || e.toDate) === activeDate
    );
  }, [entries, activeDate, shouldRender]);

  const activeMonthEntries = useMemo(() => {
    if (!shouldRender) return [];
    return entries.filter(
      e => (e.fromDate || e.toDate).startsWith(activeMonth)
    );
  }, [entries, activeMonth, shouldRender]);

  const activeYearEntries = useMemo(() => {
    if (!shouldRender) return [];
    return entries.filter(
      e => {
        try {
          return new Date(e.fromDate || e.toDate).getFullYear() === activeYear;
        } catch {
          return false;
        }
      }
    );
  }, [entries, activeYear, shouldRender]);

  const financialSummary = useMemo(() => {
    let credit = 0;
    let debit = 0;

    if (!shouldRender) {
      return {
        credit,
        debit,
        balance: 0
      };
    }

    activeMonthEntries.forEach(e => {
      if (e.credit) credit += e.credit;
      if (e.debit) debit += e.debit;
    });

    return {
      credit,
      debit,
      balance: credit - debit
    };
  }, [activeMonthEntries, shouldRender]);
  
  // Profile Stats Calculation
  const profileStats = useMemo(() => {
    if (!shouldRender || (type === 'profile' && !isHeavyUiReady)) {
      return {
        entriesYear: [],
        totalPointsYear: 0,
        totalActivitiesYear: 0,
        completedGoalsYear: [],
        totalGoalsInYear: [],
        avgPointsPerDayYear: 0,
        currentStreak: 0,
        rank: "Novice Logger",
        totalDebitYear: 0,
        totalCreditYear: 0,
        netBalanceYear: 0,
        trackingYear: profileYear,
        activeDaysCountYear: 0,
        annualGradeYear: "D",
        annualGradeDescription: "Aspirant",
        yearGrid: []
      };
    }

    const entriesYear = entries.filter(e => {
      try {
        return new Date(e.fromDate || e.toDate).getFullYear() === profileYear;
      } catch {
        return false;
      }
    });

    const totalPointsYear = entriesYear.reduce((sum, e) => sum + (e.points || 0), 0);
    const totalActivitiesYear = entriesYear.length;
    
    const completedGoalsYear = goals.filter(g => g.achievedAt && new Date(g.achievedAt).getFullYear() === profileYear);
    const totalGoalsInYear = goals.filter(g => 
      (g.achievedAt && new Date(g.achievedAt).getFullYear() === profileYear) || 
      (!g.achievedAt && parseInt(g.deadlineYear) === profileYear)
    );

    const entriesByDateInYear: Record<string, { count: number; points: number }> = {};
    entriesYear.forEach(e => {
      const eDate = e.fromDate || e.toDate;
      if (!entriesByDateInYear[eDate]) {
        entriesByDateInYear[eDate] = { count: 0, points: 0 };
      }
      entriesByDateInYear[eDate].count += 1;
      entriesByDateInYear[eDate].points += (e.points || 0);
    });

    const activeDaysCountYear = Object.keys(entriesByDateInYear).length;
    const totalActiveDaysCount = Math.max(activeDaysCountYear, 1);
    const avgPointsPerDayYear = Math.round(totalPointsYear / totalActiveDaysCount);

    // Streaks calculations
    const sortedDates = (Array.from(new Set(entries.map(e => e.fromDate || e.toDate))) as string[])
      .sort((a, b) => b.localeCompare(a));

    let currentStreak = 0;
    if (sortedDates.length > 0) {
      const todayStr = new Date().toISOString().split('T')[0];
      const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      
      if (sortedDates[0] === todayStr || sortedDates[0] === yesterdayStr) {
        currentStreak = 1;
        let checkDate = new Date(sortedDates[0]);
        for (let i = 1; i < sortedDates.length; i++) {
          const prevDate = new Date(sortedDates[i]);
          const diffTime = Math.abs(checkDate.getTime() - prevDate.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          if (diffDays === 1) {
            currentStreak++;
            checkDate = prevDate;
          } else if (diffDays > 1) {
            break;
          }
        }
      }
    }

// 1. Calculate the max baseline points for the year
const pointsPerDay = 100;
const isLeapYear = new Date(new Date().getFullYear(), 1, 29).getMonth() === 1;
const daysInYear = isLeapYear ? 366 : 365;
const perfectYearPoints = daysInYear * pointsPerDay; // 36,500 or 36,600

// 2. Your exact point calculation logic
//const totalPointsYear = entriesYear.reduce((sum, e) => sum + (e.points || 0), 0);

// 3. Calculate the percentage (e.g., 50, 100, 105, 120)
const completionPercentage = (totalPointsYear / perfectYearPoints) * 100;

// 4. Assign ranks based on the percentage achieved
let rank = "Zero-G Cadence";

if (completionPercentage >= 0.0 && completionPercentage < 0.5) {
    rank = "Zero-G Cadence";
} else if (completionPercentage >= 0.5 && completionPercentage < 1.0) {
    rank = "Terrestrial Tether";
} else if (completionPercentage >= 1.0 && completionPercentage < 1.5) {
    rank = "Grounded Observer";
} else if (completionPercentage >= 1.5 && completionPercentage < 2.0) {
    rank = "Gravity Bound";
} else if (completionPercentage >= 2.0 && completionPercentage < 2.5) {
    rank = "Atmos Apprentice";
} else if (completionPercentage >= 2.5 && completionPercentage < 3.0) {
    rank = "Launchpad Larva";
} else if (completionPercentage >= 3.0 && completionPercentage < 3.5) {
    rank = "Stratosphere Scanner";
} else if (completionPercentage >= 3.5 && completionPercentage < 4.0) {
    rank = "Sub-Orbital Spotter";
} else if (completionPercentage >= 4.0 && completionPercentage < 4.5) {
    rank = "Orbit Initiate";
} else if (completionPercentage >= 4.5 && completionPercentage < 5.0) {
    rank = "Perigee Plebeian";
} else if (completionPercentage >= 5.0 && completionPercentage < 5.5) {
    rank = "Horizon Chaser";
} else if (completionPercentage >= 5.5 && completionPercentage < 6.0) {
    rank = "Velocity Vestige";
} else if (completionPercentage >= 6.0 && completionPercentage < 7.0) {
    rank = "Vacuum Venture";
} else if (completionPercentage >= 7.0 && completionPercentage < 8.0) {
    rank = "Cosmic Cadet";
} else if (completionPercentage >= 8.0 && completionPercentage < 9.0) {
    rank = "Nebula Neophyte";
} else if (completionPercentage >= 9.0 && completionPercentage < 10.0) {
    rank = "Apogee Aspirant";
} else if (completionPercentage >= 10.0 && completionPercentage < 11.0) {
    rank = "Solar Scouter";
} else if (completionPercentage >= 11.0 && completionPercentage < 12.0) {
    rank = "Flare Finder";
} else if (completionPercentage >= 12.0 && completionPercentage < 13.0) {
    rank = "Zenith Zealot";
} else if (completionPercentage >= 13.0 && completionPercentage < 14.0) {
    rank = "Eclipse Escort";
} else if (completionPercentage >= 14.0 && completionPercentage < 15.0) {
    rank = "Orbit Operator";
} else if (completionPercentage >= 15.0 && completionPercentage < 16.0) {
    rank = "Interstellar Intern";
} else if (completionPercentage >= 16.0 && completionPercentage < 17.0) {
    rank = "Meteor Midshipman";
} else if (completionPercentage >= 17.0 && completionPercentage < 18.0) {
    rank = "Comet Courier";
} else if (completionPercentage >= 18.0 && completionPercentage < 19.0) {
    rank = "Nova Novice";
} else if (completionPercentage >= 19.0 && completionPercentage < 20.0) {
    rank = "Pulsar Pacer";
} else if (completionPercentage >= 20.0 && completionPercentage < 21.0) {
    rank = "Astral Apprentice";
} else if (completionPercentage >= 21.0 && completionPercentage < 22.0) {
    rank = "Asteroid Auditor";
} else if (completionPercentage >= 22.0 && completionPercentage < 23.0) {
    rank = "Rocket Rigging";
} else if (completionPercentage >= 23.0 && completionPercentage < 24.0) {
    rank = "Void Venture";
} else if (completionPercentage >= 24.0 && completionPercentage < 25.0) {
    rank = "Cluster Custodian";
} else if (completionPercentage >= 25.0 && completionPercentage < 26.0) {
    rank = "Elite Chronicler";
} else if (completionPercentage >= 26.0 && completionPercentage < 27.0) {
    rank = "Cosmos Cataloger";
} else if (completionPercentage >= 27.0 && completionPercentage < 28.0) {
    rank = "Nebula Notary";
} else if (completionPercentage >= 28.0 && completionPercentage < 29.0) {
    rank = "Stellar Scribe";
} else if (completionPercentage >= 29.0 && completionPercentage < 30.0) {
    rank = "Orbit Overseer";
} else if (completionPercentage >= 30.0 && completionPercentage < 31.0) {
    rank = "Galaxy Archivist";
} else if (completionPercentage >= 31.0 && completionPercentage < 32.0) {
    rank = "System Surveyor";
} else if (completionPercentage >= 32.0 && completionPercentage < 33.0) {
    rank = "Vector Validator";
} else if (completionPercentage >= 33.0 && completionPercentage < 34.0) {
    rank = "Sector Supervisor";
} else if (completionPercentage >= 34.0 && completionPercentage < 35.0) {
    rank = "Eclipse Evaluator";
} else if (completionPercentage >= 35.0 && completionPercentage < 36.0) {
    rank = "Celestial Curator";
} else if (completionPercentage >= 36.0 && completionPercentage < 37.0) {
    rank = "Flare Forecaster";
} else if (completionPercentage >= 37.0 && completionPercentage < 38.0) {
    rank = "Constellation Registrar";
} else if (completionPercentage >= 38.0 && completionPercentage < 39.0) {
    rank = "Parallax Paladin";
} else if (completionPercentage >= 39.0 && completionPercentage < 40.0) {
    rank = "Zenith Warden";
} else if (completionPercentage >= 40.0 && completionPercentage < 41.0) {
    rank = "Void Visualizer";
} else if (completionPercentage >= 41.0 && completionPercentage < 42.0) {
    rank = "Cosmos Cartographer";
} else if (completionPercentage >= 42.0 && completionPercentage < 43.0) {
    rank = "Nebula Navigator";
} else if (completionPercentage >= 43.0 && completionPercentage < 44.0) {
    rank = "Quasar Quorum";
} else if (completionPercentage >= 44.0 && completionPercentage < 45.0) {
    rank = "Continuum Keeper";
} else if (completionPercentage >= 45.0 && completionPercentage < 46.0) {
    rank = "Astral Analyst";
} else if (completionPercentage >= 46.0 && completionPercentage < 47.0) {
    rank = "Gravity Governor";
} else if (completionPercentage >= 47.0 && completionPercentage < 48.0) {
    rank = "Solar Sentinel";
} else if (completionPercentage >= 48.0 && completionPercentage < 49.0) {
    rank = "Void Vignette";
} else if (completionPercentage >= 49.0 && completionPercentage < 50.0) {
    rank = "Star System Sentry";
} else if (completionPercentage >= 50.0 && completionPercentage < 51.0) {
    rank = "Deep Space Dean";
} else if (completionPercentage >= 51.0 && completionPercentage < 52.0) {
    rank = "Meridian Marshal";
} else if (completionPercentage >= 52.0 && completionPercentage < 53.0) {
    rank = "Cluster Commander";
} else if (completionPercentage >= 53.0 && completionPercentage < 54.0) {
    rank = "Orbit Officer";
} else if (completionPercentage >= 54.0 && completionPercentage < 55.0) {
    rank = "Horizon Herald";
} else if (completionPercentage >= 55.0 && completionPercentage < 56.0) {
    rank = "Eclipse Enforcer";
} else if (completionPercentage >= 56.0 && completionPercentage < 57.0) {
    rank = "Nova Superintendent";
} else if (completionPercentage >= 57.0 && completionPercentage < 58.0) {
    rank = "Vector Vanguard";
} else if (completionPercentage >= 58.0 && completionPercentage < 59.0) {
    rank = "Epoch Examiner";
} else if (completionPercentage >= 59.0 && completionPercentage < 60.0) {
    rank = "Zenith Zenithith";
} else if (completionPercentage >= 60.0 && completionPercentage < 61.0) {
    rank = "Master Navigator";
} else if (completionPercentage >= 61.0 && completionPercentage < 62.0) {
    rank = "Celestial Helmsman";
} else if (completionPercentage >= 62.0 && completionPercentage < 63.0) {
    rank = "Starpath Skipper";
} else if (completionPercentage >= 63.0 && completionPercentage < 64.0) {
    rank = "Cosmic Commodore";
} else if (completionPercentage >= 64.0 && completionPercentage < 65.0) {
    rank = "Void Voyager";
} else if (completionPercentage >= 65.0 && completionPercentage < 66.0) {
    rank = "Nebula Skipper";
} else if (completionPercentage >= 66.0 && completionPercentage < 67.0) {
    rank = "Solar Skipper";
} else if (completionPercentage >= 67.0 && completionPercentage < 68.0) {
    rank = "Continuum Pilot";
} else if (completionPercentage >= 68.0 && completionPercentage < 69.0) {
    rank = "Deep Space Director";
} else if (completionPercentage >= 69.0 && completionPercentage < 70.0) {
    rank = "Stellar Steersman";
} else if (completionPercentage >= 70.0 && completionPercentage < 71.0) {
    rank = "Galaxy Guide";
} else if (completionPercentage >= 71.0 && completionPercentage < 72.0) {
    rank = "Vector Voyager";
} else if (completionPercentage >= 72.0 && completionPercentage < 73.0) {
    rank = "Orbit Orchestrator";
} else if (completionPercentage >= 73.0 && completionPercentage < 74.0) {
    rank = "Meridian Master";
} else if (completionPercentage >= 74.0 && completionPercentage < 75.0) {
    rank = "Zenith Pathfinder";
} else if (completionPercentage >= 74.0 && completionPercentage < 75.0) {
    rank = "Zenith Pathfinder";
} else if (completionPercentage >= 75.0 && completionPercentage < 76.0) {
    rank = "Eclipse Explorer";
} else if (completionPercentage >= 76.0 && completionPercentage < 77.0) {
    rank = "Cosmos Captain";
} else if (completionPercentage >= 77.0 && completionPercentage < 78.0) {
    rank = "Sector Skipper";
} else if (completionPercentage >= 78.0 && completionPercentage < 79.0) {
    rank = "Flare Fleetmaster";
} else if (completionPercentage >= 79.0 && completionPercentage < 80.0) {
    rank = "Cluster Captain";
} else if (completionPercentage >= 80.0 && completionPercentage < 81.0) {
    rank = "Void Viceroy";
} else if (completionPercentage >= 81.0 && completionPercentage < 82.0) {
    rank = "Starpath Sovereign";
} else if (completionPercentage >= 82.0 && completionPercentage < 83.0) {
    rank = "Galaxy Governor";
} else if (completionPercentage >= 83.0 && completionPercentage < 84.0) {
    rank = "Celestial Commander";
} else if (completionPercentage >= 84.0 && completionPercentage < 85.0) {
    rank = "Nebula Noble";
} else if (completionPercentage >= 85.0 && completionPercentage < 86.0) {
    rank = "Continuum Commander";
} else if (completionPercentage >= 86.0 && completionPercentage < 87.0) {
    rank = "Deep Space Dictator";
} else if (completionPercentage >= 87.0 && completionPercentage < 88.0) {
    rank = "Solar Sovereign";
} else if (completionPercentage >= 88.0 && completionPercentage < 89.0) {
    rank = "Cosmic Chancellor";
} else if (completionPercentage >= 89.0 && completionPercentage < 90.0) {
    rank = "Horizon High-Admiral";
} else if (completionPercentage >= 90.0 && completionPercentage < 91.0) {
    rank = "Legendary Voyager";
} else if (completionPercentage >= 91.0 && completionPercentage < 92.0) {
    rank = "Void Visionary";
} else if (completionPercentage >= 92.0 && completionPercentage < 93.0) {
    rank = "Starpath Sage";
} else if (completionPercentage >= 93.0 && completionPercentage < 94.0) {
    rank = "Celestial Paragon";
} else if (completionPercentage >= 94.0 && completionPercentage < 95.0) {
    rank = "Galaxy Guardian";
} else if (completionPercentage >= 95.0 && completionPercentage < 96.0) {
    rank = "Cosmos Champion";
} else if (completionPercentage >= 96.0 && completionPercentage < 97.0) {
    rank = "Nebula Nexus";
} else if (completionPercentage >= 97.0 && completionPercentage < 98.0) {
    rank = "Continuum Catalyst";
} else if (completionPercentage >= 98.0 && completionPercentage < 99.0) {
    rank = "Deep Space Deity";
} else if (completionPercentage >= 99.0 && completionPercentage < 100.0) {
    rank = "Zenith Zeal";
} else if (completionPercentage === 100.0) {
    rank = "Astral Vanguard";
} else if (completionPercentage > 100.0) {
    rank = "Sovereign of Space-Time";
}

    // Financial calculations scaled to the selected navigation year
    const totalDebitYear = entriesYear.reduce((s, e) => s + (e.debit || 0), 0);
    const totalCreditYear = entriesYear.reduce((s, e) => s + (e.credit || 0), 0);
    const netBalanceYear = totalCreditYear - totalDebitYear;
    
const spaceRanks = [
  "Zero-G Cadence", "Terrestrial Tether", "Grounded Observer", "Gravity Bound", "Atmos Apprentice",
  "Launchpad Larva", "Stratosphere Scanner", "Sub-Orbital Spotter", "Orbit Initiate", "Perigee Plebeian",
  "Horizon Chaser", "Velocity Vestige", "Vacuum Venture", "Cosmic Cadet", "Nebula Neophyte",
  "Apogee Aspirant", "Solar Scouter", "Flare Finder", "Zenith Zealot", "Eclipse Escort",
  "Orbit Operator", "Interstellar Intern", "Meteor Midshipman", "Comet Courier", "Nova Novice",
  "Pulsar Pacer", "Astral Apprentice", "Asteroid Auditor", "Rocket Rigging", "Void Venture",
  "Cluster Curator", "Elite Chronicler", "Cosmos Cataloger", "Nebula Notary", "Stellar Scribe",
  "Orbit Overseer", "Galaxy Archivist", "System Surveyor", "Vector Validator", "Sector Supervisor",
  "Eclipse Evaluator", "Celestial Curator", "Flare Forecaster", "Constellation Registrar", "Parallax Paladin",
  "Zenith Warden", "Void Visualizer", "Cosmos Cartographer", "Nebula Navigator", "Quasar Quorum",
  "Continuum Keeper", "Astral Analyst", "Gravity Governor", "Solar Sentinel", "Void Vignette",
  "Star System Sentry", "Deep Space Dean", "Meridian Marshal", "Cluster Commander", "Orbit Officer",
  "Horizon Herald", "Eclipse Enforcer", "Nova Superintendent", "Vector Vanguard", "Epoch Examiner",
  "Zenith Zenithith", "Master Navigator", "Celestial Helmsman", "Starpath Skipper", "Cosmic Commodore",
  "Void Voyager", "Nebula Skipper", "Solar Skipper", "Continuum Pilot", "Deep Space Director",
  "Stellar Steersman", "Galaxy Guide", "Vector Voyager", "Orbit Orchestrator", "Meridian Master",
  "Zenith Pathfinder", "Eclipse Explorer", "Cosmos Captain", "Sector Skipper", "Flare Fleetmaster",
  "Cluster Captain", "Void Viceroy", "Starpath Sovereign", "Galaxy Governor", "Celestial Commander",
  "Nebula Noble", "Continuum Commander", "Deep Space Dictator", "Solar Sovereign", "Cosmic Chancellor",
  "Horizon High-Admiral", "Legendary Voyager", "Void Visionary", "Starpath Sage", "Celestial Paragon",
  "Galaxy Guardian" // index 100 = 100%
];

// 4. Assign dynamic rank based on calculated completionPercentage
let annualGradeDescription = "Zero-G Cadence";

if (completionPercentage > 100.0) {
  annualGradeDescription = "Sovereign of Space-Time";
} else if (completionPercentage === 100.0) {
  annualGradeDescription = "Astral Vanguard";
} else if (completionPercentage >= 0) {
  // Finds the index using the floor integer (e.g., 25.4% becomes index 25 -> "Elite Chronicler")
  const rankIndex = Math.floor(completionPercentage);
  annualGradeDescription = spaceRanks[rankIndex] || "Zero-G Cadence";
}

// 5. Assign letter grades dynamically based on the percentage performance
let annualGradeYear = "D";
if (completionPercentage >= 85) {
  annualGradeYear = "S";
} else if (completionPercentage >= 60) {
  annualGradeYear = "A";
} else if (completionPercentage >= 35) {
  annualGradeYear = "B";
} else if (completionPercentage >= 15) {
  annualGradeYear = "C";
}

    const yearGrid = [];
    const firstJan = new Date(profileYear, 0, 1);
    const dayOfWeek = firstJan.getDay();
    const startOfGrid = new Date(firstJan);
    startOfGrid.setDate(firstJan.getDate() - dayOfWeek);
    const runner = new Date(startOfGrid);

    for (let w = 0; w < 53; w++) {
      const weekDays = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = runner.toISOString().split('T')[0];
        const isCurrentYear = runner.getFullYear() === profileYear;
        const dayInfo = entriesByDateInYear[dateStr];
        weekDays.push({
          dateStr,
          isCurrentYear,
          count: dayInfo ? dayInfo.count : 0,
          points: dayInfo ? dayInfo.points : 0,
          dayOfWeek: d,
          dayOfMonth: runner.getDate(),
          month: runner.getMonth()
        });
        runner.setDate(runner.getDate() + 1);
      }
      yearGrid.push(weekDays);
    }

    return {
      entriesYear,
      totalPointsYear,
      totalActivitiesYear,
      completedGoalsYear,
      totalGoalsInYear,
      avgPointsPerDayYear,
      currentStreak,
      rank: annualGradeDescription,
      totalDebitYear,
      totalCreditYear,
      netBalanceYear,
      trackingYear: profileYear,
      activeDaysCountYear,
      annualGradeYear,
      annualGradeDescription,
      yearGrid
    };
  }, [entries, goals, profileYear, shouldRender, isHeavyUiReady, type]);

  const metadata = {
    daily: {
      title: 'Daily Target',
      icon: <Target className="text-emerald-500" size={24} />,
      headerBg: 'bg-emerald-500/10 border-emerald-500/20'
    },
    monthly_pts: {
      title: 'Months Target',
      icon: <Calendar className="text-blue-500" size={24} />,
      headerBg: 'bg-blue-500/10 border-blue-500/20'
    },
    yearly_pts: {
      title: 'Yearly Points',
      icon: <TrendingUp className="text-indigo-500" size={24} />,
      headerBg: 'bg-indigo-500/10 border-indigo-500/20'
    },
    yearly_goals: {
      title: 'Yearly Goals',
      icon: <Award className="text-purple-500" size={24} />,
      headerBg: 'bg-purple-500/10 border-purple-500/20'
    },
    financial: {
      title: 'Transaction',
      icon: <Banknote className="text-teal-500" size={24} />,
      headerBg: 'bg-teal-500/10 border-teal-500/20'
    },
    profile: {
      title: 'Performance Report',
      icon: <Award className="text-inherit" size={24} />,
      headerBg: currentTimeClass ? `${currentTimeClass} border-transparent text-inherit` : 'bg-slate-500/10 border-slate-500/20 text-gray-800 dark:text-white'
    }
  }[type];

  const handleCloseWithAnimation = () => {
    if (isClosing) return;
    onClose();
  };

  if (!shouldRender) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleCloseWithAnimation}
            className="fixed inset-0 z-[150] bg-black/70 backdrop-blur-[1px] cursor-pointer"
          />

          <motion.div
            key="modal"
            initial={shouldReduceMotion ? { opacity: 0, y: 15 } : {
              opacity: 0,
              scale: 0.95,
              y: 20,
              rotateX: -5,
              transformPerspective: 1000
            }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              rotateX: 0,
              transition: {
                type: "spring",
                stiffness: 280,
                damping: 26,
              }
            }}
            exit={shouldReduceMotion ? { opacity: 0, y: 15 } : {
              opacity: 0,
              scale: 0.95,
              y: 20,
              rotateX: 5,
              transition: { duration: 0.18, ease: "easeOut" }
            }}
            className="fixed inset-0 z-[151] flex items-center justify-center md:p-4 p-2 pointer-events-none"
          >
            <div
              className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-800 border border-gray-100 dark:border-slate-700 z-10 pointer-events-auto"
            >
        <div className={`flex items-center justify-between border-b p-4 ${metadata.headerBg}`}>
          <div className="flex items-center gap-3">
            {metadata.icon}
            <h3 className={`text-lg font-black uppercase tracking-tight ${type === 'profile' ? 'text-inherit' : 'text-gray-800 dark:text-white'}`}>
              {metadata.title}
            </h3>
          </div>

          <button
            onClick={handleCloseWithAnimation}
            className={`rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10 ${type === 'profile' ? 'text-inherit opacity-80 hover:opacity-100' : 'text-gray-400'}`}
          >
            <X size={18} />
          </button>
        </div>

        <div className="md:p-5 p-3 max-h-[70vh] overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] space-y-4">
            
            {/* DAILY */}
{type === 'daily' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => {
                      const d = new Date(activeDate);
                      d.setDate(d.getDate() - 1);
                      setActiveDate(d.toISOString().split('T')[0]);
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <div className="text-center">
                    <p className="text-xs uppercase text-gray-400">Selected Day</p>
                    <h3 className="font-black text-lg text-gray-800 dark:text-white">
                      {new Date(activeDate).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric'
                      })}
                    </h3>
                  </div>

                  <button
                    onClick={() => {
                      const d = new Date(activeDate);
                      d.setDate(d.getDate() + 1);
                      setActiveDate(d.toISOString().split('T')[0]);
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="bg-emerald-500/5 border border-emerald-500/10 p-4 rounded-2xl text-center">
                  <p className="text-xs uppercase tracking-widest text-gray-400">Daily Total Score</p>
                  <p className="text-5xl text-emerald-500 font-digital mt-2">
                    {activeDayEntries.reduce((s, e) => s + e.points, 0)}
                  </p>
                </div>

                <div>
<TodayProgressBar
  entries={entries}
  selectedDate={activeDate}
/>
                </div> 

                <div className="md:space-y-2 space-y-1">
                  {activeDayEntries
                    .slice()
                    .sort((a, b) => {
                      const timeA = a.fromTime || a.toTime;
                      const timeB = b.fromTime || b.toTime;
                      return timeA.localeCompare(timeB);
                    })
                    .map(item => {
                      {/* Determine if this item meets the goal criteria to accurately color the progress bar dynamically with the card layout */}
                      const isItemGoalAchieved = goals.some(g => g.code === item.code && g.achievedAt === (item.fromDate || item.toDate));

                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            const itemDate = item.fromDate || item.toDate;
                            onSelectDate(itemDate);
                            handleCloseWithAnimation();
                            setTimeout(() => {
                              scrollToActivity(item.id, itemDate);
                            }, 400);
                          }}
                          className={`w-full text-left p-3 rounded-2xl transition-all border ${
                            isItemGoalAchieved
                              ? 'border-emerald-500/40 shadow-md shadow-emerald-500/10 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01]' 
                              : 'border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900'
                          } hover:border-emerald-500/60`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-black text-gray-800 dark:text-white">
                                {item.name}
                              </p>
                              <p className="text-xs text-gray-400 mt-1">
                                {item.isLongEvent ? `${item.fromTime || item.toTime} – ${item.toTime || item.fromTime}` : item.fromTime || item.toTime}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-emerald-500 font-black">
                                {item.points >= 0 ? `+${item.points}` : item.points}
                              </p>
                            </div>
                          </div>

                          {(item.fromTime || item.toTime) && (
                            <div className="mt-2.5 pointer-events-none">
                              <TimeProgressBar
                                startTime={item.fromTime || item.toTime || ""}
                                endTime={item.isLongEvent ? (item.toTime || item.fromTime) : undefined}
                                isGoal={isItemGoalAchieved}
                              />
                            </div>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* MONTH */}
            {type === 'monthly_pts' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveYear(prev => prev - 1)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <h3 className="text-xl font-black text-gray-800 dark:text-white">
                    {activeYear}
                  </h3>

                  <button
                    onClick={() => setActiveYear(prev => prev + 1)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-blue-500/5 p-4 rounded-xl border border-blue-500/10 text-center">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                      Total Months Point
                    </p>
                    <p className="text-4xl text-blue-600 font-digital mt-1">
                      {activeYearEntries.reduce((s, e) => s + e.points, 0)}
                    </p>
                  </div>

                  <div className="bg-purple-500/5 p-4 rounded-xl border border-purple-500/10 text-center">
                    <p className="text-[10px] font-bold text-gray-400 uppercase">
                      Month Progress %
                    </p>
                    <p className="text-4xl text-purple-600 font-digital mt-1">
                      {Math.min(
                        (activeYearEntries.reduce((s, e) => s + e.points, 0) / (365 * 100)) * 100,
                        100
                      ).toFixed(0)}
                    </p>
                  </div>
                </div>

                <div className="md:space-y-2 space-y-1">
                  {[...Array(12)].map((_, i) => {
                    const monthDate = `${activeYear}-${String(i + 1).padStart(2, '0')}`;
                    const data = entries.filter(e => (e.fromDate || e.toDate).startsWith(monthDate));
                    const score = data.reduce((s, e) => s + e.points, 0);
                    const daysInMonth = new Date(activeYear, i + 1, 0).getDate(); // Get days in month
                    const maxPoints = daysInMonth * 100; // Max possible pts in the month
                    //const progress = Math.min((score / (30 * 100)) * 100, 100);
                    const progress = (score / maxPoints) * 100; // Correct progress calculation

                    return (
                      <button
                        key={monthDate}
                        onClick={() => {
                          const firstDate = `${monthDate}-01`;
                          onSelectDate(firstDate);
                          handleCloseWithAnimation();
                          setTimeout(() => {
                            scrollToActivities();
                          }, 300);
                        }}
                        disabled={score === 0}
                        className={`w-full p-3 rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 ${
                          score === 0 ? 'opacity-50 cursor-not-allowed bg-gray-50 dark:bg-slate-900' : 'hover:border-blue-500/30'
                        } transition-all relative overflow-hidden`}
                        style={
                          score > 0
                            ? { background: `linear-gradient(to right, rgba(59, 130, 246, 0.1) ${progress}%, transparent ${progress}%)` }
                            : {}
                        }
                      >
                        <div className="flex items-center justify-between relative z-10">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center font-black text-blue-500">
                              {activeYear.toString().slice(-2)}
                            </div>
                            <div className="text-left">
                              <p className="font-black text-gray-800 dark:text-white">
                                {new Date(`${monthDate}-01`).toLocaleString('default', { month: 'long' })}
                              </p>
                              <p className="text-xs text-gray-400">Month Analytics</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-blue-500">{score}</p>
                            <p className="text-xs text-gray-400">{progress.toFixed(0)}%</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* YEARLY POINTS */}
              {type === 'yearly_pts' && (
                <div className="md:space-y-3 space-y-1">
                  {Array.from(new Set([new Date().getFullYear(), ...entries.map(e => new Date(e.fromDate || e.toDate).getFullYear())]))
                    .sort((a, b) => (b as number) - (a as number))
                    .map(year => {
                      const score = entries
                        .filter(e => new Date(e.fromDate || e.toDate).getFullYear() === year)
                        .reduce((s, e) => s + (e.points || 0), 0);

                      // 1. Calculate percentage based on 1 day = 100 points (Max 36500)
                      // This calculates (score / (365 * 100)) * 100
                      const yearlyProgress = score / 365;

                      return (
                        <button
                          key={year}
                          onClick={() => {
                            const targetDate = `${year}-01-01`;
                            onSelectDate(targetDate);
                            handleCloseWithAnimation();
                          }}
                          className={`w-full text-left p-4 rounded-2xl border border-gray-100 dark:border-slate-700 hover:border-indigo-500/40 transition-all cursor-pointer block relative overflow-hidden ${
                            score === 0 ? 'bg-gray-50 dark:bg-slate-900 opacity-50' : ''
                          }`}
                          // 2. Button progress background bar using indigo color
                          style={
                            score > 0
                              ? {
                                  background: `linear-gradient(to right, rgba(99, 102, 241, 0.1) ${yearlyProgress}%, transparent ${yearlyProgress}%)`,
                                }
                              : {}
                          }
                        >
                          {/* 3. Text content sits safely on top of progress bar */}
                          <div className="flex items-center justify-between relative z-10">
                            <div>
                              <p className="text-xs text-gray-400 uppercase">Year</p>
                              <h3 className="text-2xl font-black text-gray-800 dark:text-white">{year}</h3>
                            </div>
                            <div className="text-right">
                              <p className="text-4xl text-indigo-500 font-digital">{score}</p>
                              {/* 4. Shows the percentage out of the yearly point goal */}
                              <p className="text-xs text-gray-400">{yearlyProgress.toFixed(0)}% • Total Points</p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

            {/* YEARLY GOALS */}
            {type === 'yearly_goals' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setActiveYear(prev => prev - 1)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <div className="text-center">
                    <p className="text-xs uppercase text-gray-400">Goals of</p>
                    <h3 className="text-lg font-black text-gray-800 dark:text-white">{activeYear}</h3>
                  </div>

                  <button
                    onClick={() => setActiveYear(prev => prev + 1)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="bg-purple-500/5 border border-purple-500/10 p-4 rounded-2xl text-center">
                  <p className="text-xs uppercase tracking-widest text-gray-400">Yearly Goals Achieved</p>
                  <p className="text-5xl text-purple-500 font-digital mt-2">
                    {goals.filter(g => g.achievedAt && new Date(g.achievedAt).getFullYear() === activeYear).length}
                  </p>
                </div>

                <div className="md:space-y-2 space-y-1">
                  {goals
                    .filter(g => g.achievedAt && new Date(g.achievedAt).getFullYear() === activeYear)
                    .slice()
                    .sort((a, b) => {
                      const dateA = new Date(a.achievedAt!).getTime();
                      const dateB = new Date(b.achievedAt!).getTime();
                      if (dateA !== dateB) return dateA - dateB;

                      const timeA = entries.find(e => (e.fromDate || e.toDate) === a.achievedAt && e.code === a.code)?.fromTime || "";
                      const timeB = entries.find(e => (e.fromDate || e.toDate) === b.achievedAt && e.code === b.code)?.fromTime || "";
                      return timeA.localeCompare(timeB);
                    })
                    .map(g => (
                      <button
                        key={g.id}
                        onClick={() => {
                          if (!g.achievedAt) return;
                          onSelectDate(g.achievedAt);
                          handleCloseWithAnimation();
                          setTimeout(() => {
                            const found = entries.find(e => (e.fromDate || e.toDate) === g.achievedAt && e.code === g.code);
                            if (found) scrollToActivity(found.id, found.fromDate || found.toDate);
                          }, 400);
                        }}
                        className="w-full p-3 rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 hover:border-purple-500/30 transition-all"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 text-left">
                            <div className="w-11 h-11 rounded-xl bg-purple-500/10 flex items-center justify-center">
                              <Star size={16} className="text-purple-500" fill="currentColor" />
                            </div>
                            <div>
                              <p className="font-black text-gray-800 dark:text-white leading-tight">{g.name}</p>
                              <p className="text-xs text-gray-400 mt-1">
                                {new Date(g.achievedAt!).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-emerald-500">{g.points >= 0 ? `+${g.points}` : g.points}</p>
                            <p className="text-[10px] text-gray-400 uppercase">Goal</p>
                          </div>
                        </div>
                      </button>
                    ))}

                  {goals.filter(g => g.achievedAt && new Date(g.achievedAt).getFullYear() === activeYear).length === 0 && (
                    <div className="text-center py-10 text-sm text-gray-400">
                      No Goals Found in {activeYear}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TRANSACTION */}
{type === 'financial' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => {
                      const d = new Date(activeDate);
                      d.setMonth(d.getMonth() - 1);
                      setActiveDate(d.toISOString().split('T')[0]);
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <h3 className="text-lg font-black text-gray-800 dark:text-white">
                    {new Date(activeDate).toLocaleString('default', { month: 'long', year: 'numeric' })}
                  </h3>

                  <button
                    onClick={() => {
                      const d = new Date(activeDate);
                      d.setMonth(d.getMonth() + 1);
                      setActiveDate(d.toISOString().split('T')[0]);
                    }}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="flex flex-wrap-reverse gap-2 w-full">
                  <div className="flex-grow flex-shrink-0 basis-[calc(33.333%-0.5rem)] min-w-[105px] p-3 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 dark:border-emerald-500/20 text-center">
                    <p className="text-[10px] uppercase text-gray-400">Credit</p>
                    <p className="text-xs sm:text-base font-black mt-1 text-emerald-500 break-all">+ {financialSummary.credit}</p>
                  </div>

                  <div className="flex-grow flex-shrink-0 basis-[calc(33.333%-0.5rem)] min-w-[105px] p-3 rounded-xl bg-red-500/5 dark:bg-red-500/10 border border-red-500/10 dark:border-red-500/20 text-center">
                    <p className="text-[10px] uppercase text-gray-400">Debit</p>
                    <p className="text-xs sm:text-base font-black mt-1 text-red-500 break-all">- {financialSummary.debit}</p>
                  </div>
                  
                  <div className={`flex-grow flex-shrink-0 basis-[calc(33.333%-0.5rem)] min-w-[105px] p-3 rounded-xl text-center ${
                    financialSummary.balance >= 0
                      ? 'bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 dark:border-emerald-500/20'
                      : 'bg-red-500/5 dark:bg-red-500/10 border border-red-500/10 dark:border-red-500/20'
                  }`}>
                    <p className="text-[10px] uppercase text-gray-400">Balance</p>
                    <p className={`text-xs sm:text-base font-black mt-1 break-all ${financialSummary.balance >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                      {financialSummary.balance >= 0 ? '' : ''}
                       {getCurrencySymbol(getAggregateCurrencyDisplay(activeMonthEntries))} 
                      {Math.abs(financialSummary.balance)}
                    </p>
                  </div>
                </div>

                <div className="md:space-y-2 space-y-1">
                  {activeMonthEntries
                    .filter(e => e.credit || e.debit)
                    .slice()
                    .sort((a, b) => {
                      const dateCompare = (a.fromDate || a.toDate).localeCompare(b.fromDate || b.toDate);
                      if (dateCompare !== 0) return dateCompare;
                      const timeA = a.fromTime || a.toTime || "";
                      const timeB = b.fromTime || b.toTime || "";
                      return timeA.localeCompare(timeB);
                    })
                    .map(item => {
                      const isGoalAchieved = goals.some(g => g.code === item.code && g.achievedAt === (item.fromDate || item.toDate));
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            const itemDate = item.fromDate || item.toDate;
                            onSelectDate(itemDate);
                            handleCloseWithAnimation();
                            setTimeout(() => {
                              scrollToActivity(item.id, itemDate);
                            }, 350);
                          }}
                          className={`w-full p-3 rounded-2xl border transition-all ${
                            isGoalAchieved
                              ? 'border-emerald-500/40 shadow-md shadow-emerald-500/10 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01]' 
                              : 'border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900'
                          } hover:border-emerald-500/40`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="text-left">
                              <p className="font-black text-gray-800 dark:text-white leading-tight">{item.name}</p>
                              <p className="text-[10px] font-bold text-blue-500 dark:text-blue-400 uppercase tracking-tight mt-0.5">
                                {item.isLongEvent ? `${item.fromTime || item.toTime} – ${item.toTime || item.fromTime}` : item.fromTime || item.toTime}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] font-black text-gray-400 dark:text-slate-500 uppercase mb-1">
                                {new Date(item.fromDate || item.toDate).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase()}
                              </p>
                              {item.credit > 0 && <p className="font-black text-emerald-500 leading-none">+{item.credit}{getCurrencySymbol(item.moneyCode)}</p>}
                              {item.debit > 0 && <p className="font-black text-red-500 leading-none">-{item.debit}{getCurrencySymbol(item.moneyCode)}</p>}
                            </div>
                          </div>

                          {/* INTEGRATED TIME PROGRESS BAR ALIGNED WITH GOAL/THEME RULES */}
                          {(item.fromTime || item.toTime) && (
                            <div className="mt-2.5 pointer-events-none">
                              <TimeProgressBar
                                startTime={item.fromTime || item.toTime || ""}
                                endTime={item.isLongEvent ? (item.toTime || item.fromTime) : undefined}
                                isGoal={isGoalAchieved}
                              />
                            </div>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* PROFILE PERFORMANCE CARD */}
            {type === 'profile' && (
              !isHeavyUiReady ? (
                <div className="space-y-4">
                  {/* Skeleton for Navigation Block */}
                  <div className="flex items-center justify-between bg-slate-100/60 dark:bg-slate-950/40 border border-gray-100/50 dark:border-slate-800/50 p-2.5 rounded-2xl h-[58px]">
                    <div className="w-8 h-8 bg-gray-200 dark:bg-slate-800 rounded-xl" />
                    <div className="space-y-1.5 flex flex-col items-center">
                      <div className="w-24 h-2 bg-gray-200 dark:bg-slate-800 rounded-full" />
                      <div className="w-12 h-3.5 bg-gray-200 dark:bg-slate-800 rounded-full" />
                    </div>
                    <div className="w-8 h-8 bg-gray-200 dark:bg-slate-800 rounded-xl" />
                  </div>

                  {/* Skeleton for Profile Header Card */}
                  <div className="p-6 rounded-3xl bg-slate-100/60 dark:bg-slate-950/40 border border-gray-100/50 dark:border-slate-800/50 flex flex-col sm:flex-row items-center justify-between gap-4 h-32">
                    <div className="space-y-3 w-full sm:w-auto flex flex-col items-center sm:items-start">
                      <div className="w-40 h-7 bg-gray-200 dark:bg-slate-800 rounded-xl" />
                      <div className="w-24 h-2.5 bg-gray-200 dark:bg-slate-800 rounded-full" />
                    </div>
                    <div className="w-32 h-9 bg-gray-200 dark:bg-slate-800 rounded-xl" />
                  </div>

                  {/* Skeleton for Rank Progression */}
                  <div className="bg-slate-100/60 dark:bg-slate-950/40 border border-gray-100/50 dark:border-slate-800/50 p-5 rounded-3xl space-y-4 h-[100px] flex flex-col justify-center">
                    <div className="flex justify-between items-end">
                      <div className="space-y-1.5">
                        <div className="w-20 h-2 bg-gray-200 dark:bg-slate-800 rounded-full" />
                        <div className="w-32 h-3.5 bg-gray-200 dark:bg-slate-800 rounded-full" />
                      </div>
                      <div className="space-y-1.5 flex flex-col items-end">
                        <div className="w-12 h-2 bg-gray-200 dark:bg-slate-800 rounded-full" />
                        <div className="w-16 h-3 bg-gray-200 dark:bg-slate-800 rounded-full" />
                      </div>
                    </div>
                    <div className="w-full h-3 bg-gray-200 dark:bg-slate-800 rounded-full" />
                  </div>

                  {/* Skeleton for Heatmap */}
                  <div className="bg-slate-100/60 dark:bg-slate-950/40 border border-gray-100/50 dark:border-slate-800/50 p-5 rounded-3xl space-y-4 h-[180px] flex flex-col justify-center">
                    <div className="flex justify-between items-center">
                      <div className="space-y-2">
                        <div className="w-48 h-3.5 bg-gray-200 dark:bg-slate-800 rounded-full" />
                        <div className="w-32 h-2 bg-gray-200 dark:bg-slate-800 rounded-full" />
                      </div>
                      <div className="w-12 h-5 bg-gray-200 dark:bg-slate-800 rounded-full" />
                    </div>
                    <div className="w-full h-24 bg-gray-200 dark:bg-slate-800 rounded-2xl" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Global Profile Year Controls Navigation Block */}
                <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-900/60 border border-gray-100 dark:border-slate-800 p-2.5 rounded-2xl">
                  <button
                    onClick={() => setProfileYear(prev => prev - 1)}
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className="text-center">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">Inspecting Journal Year</p>
                    <h4 className="text-base font-black text-indigo-500 dark:text-indigo-400 font-digital">{profileYear}</h4>
                  </div>
                  <button
                    onClick={() => setProfileYear(prev => prev + 1)}
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                {/* Profile Header Card */}
                <div className={`p-6 rounded-3xl ${profileBgImage ? 'bg-slate-900 text-white' : (currentTimeClass || 'bg-slate-900')} relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg border border-white/10`}>
                  {profileBgImage && (
                    <>
                      <img
                        src={profileBgImage}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none select-none"
                      />
                      <div className="absolute inset-0 bg-slate-950/45 z-0 pointer-events-none" />
                    </>
                  )}
                  <div className="absolute right-[-10px] bottom-[-20px] opacity-[0.08]">
                    <Trophy size={160} />
                  </div>
                  
                  <div className="text-center sm:text-left z-10 space-y-1 w-full sm:w-auto">
                    <AnimatePresence mode="wait" initial={false}>
                      {isEditingName ? (
                        <motion.div
                          key="editing"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2, ease: 'easeOut' }}
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2 justify-center sm:justify-start"
                        >
                          <input
                            ref={nameInputRef}
                            type="text"
                            value={editNameValue}
                            onChange={(e) => setEditNameValue(e.target.value)}
                            onKeyDown={handleKeyDown}
                            className="w-[70%] sm:w-auto sm:min-w-[240px] text-2xl font-black uppercase tracking-tight bg-white/20 border-b-2 border-white outline-none text-white px-2 py-1 rounded-t-lg"
                            autoFocus
                          />
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={(e) => { e.stopPropagation(); handleSaveName(); }}
                            className="p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition-colors backdrop-blur-sm"
                          >
                            <Check size={18} />
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={(e) => { e.stopPropagation(); setEditNameValue(userName); setIsEditingName(false); }}
                            className="p-2 bg-white/10 hover:bg-white/20 text-white/80 rounded-full transition-colors backdrop-blur-sm"
                          >
                            <X size={18} />
                          </motion.button>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="viewing"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2, ease: 'easeOut' }}
                          className="flex items-center gap-2 justify-center sm:justify-start group text-left cursor-pointer"
                          onClick={(e) => { e.stopPropagation(); setIsEditingName(true); }}
                        >
                          <h3 className="text-3xl md:text-4xl uppercase font-black tracking-tight leading-none text-white group-hover:underline decoration-dotted decoration-2">
                            {userName || "Guest"}
                          </h3>
                          <motion.button
                            whileTap={{ scale: 0.9 }}
                            className="opacity-0 group-hover:opacity-100 text-white/60 hover:text-white transition-all p-1"
                            title="Edit name"
                          >
                            <Edit2 size={16} />
                          </motion.button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <p className="text-[10px] pt-2 font-black tracking-widest uppercase opacity-80 text-white/90">
                      Annual Journal Performance Card
                    </p>
                  </div>

                  <div className="text-center sm:text-right z-10 flex flex-col items-center sm:items-end gap-1">

<div className="relative overflow-hidden px-4 py-2 rounded-2xl border font-black text-xs inline-flex items-center gap-2 backdrop-blur-md bg-white/20 border-white/30 shadow-sm isolation-isolate">
  <style>{`@keyframes inlineShimmer { 100% { transform: translateX(100%); } }`}</style>

  {/* Using Tailwind's custom arbitrary animation class */}
  <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent skew-x-[-45deg] animate-[inlineShimmer_2.5s_infinite_linear]" />
  
  <Trophy size={14} className="text-amber-300 relative z-10" />
  <span className="tracking-wide relative z-10">{profileStats.rank}</span>
</div>

                    <p className="text-[9px] mt-1 text-white/75 uppercase tracking-wider font-semibold">
                      Rank evaluated by tracking year points
                    </p>

                    {/* SoloDiary Widget & Background Settings Cog */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-2.5 flex items-center justify-center sm:justify-end"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenWidgetSettings?.()}
                        className="p-2.5 rounded-full border border-white/30 bg-slate-900/40 hover:bg-slate-900/60 text-white backdrop-blur-md shadow-sm transition-all active:scale-95"
                        title="SoloDiary Widget & Background Settings"
                        aria-label="SoloDiary Widget & Background Settings"
                      >
                        <Settings size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Rank Progression */}
                {(() => {
                  const isLeapYear = (profileYear % 4 === 0 && profileYear % 100 !== 0) || (profileYear % 400 === 0);
                  const maxYearPoints = isLeapYear ? 36600 : 36500;
                  const progressPercent = Math.min(Math.max((profileStats.totalPointsYear / maxYearPoints) * 100, 0), 100);
                  const pointsLeft = maxYearPoints - profileStats.totalPointsYear;

                  return (
                    <div className="bg-slate-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-5 rounded-3xl shadow-sm space-y-3">
                      <div className="flex justify-between items-end text-xs">
                        <div className="space-y-0.5">
                          <span className="text-gray-400 font-bold uppercase text-[9px] tracking-widest block">Rank Progression</span>
                          <span className="text-sm font-black text-gray-800 dark:text-gray-200">{profileStats.rank}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[9px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest block leading-tight">{profileStats.trackingYear}</span>
                          <span className="text-xs font-black text-gray-600 dark:text-gray-400">
                            {pointsLeft > 0 ? `${pointsLeft} pts left` : 'Max level reached!'}
                          </span>
                        </div>
                      </div>
                      
                      <div className="relative">
                        <div className="w-full h-4 bg-gray-200/60 dark:bg-slate-800/85 rounded-full overflow-hidden p-[3px] border border-gray-100 dark:border-slate-800">
                          <div 
                            className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 rounded-full transition-all duration-1000 shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center mt-2 px-1 text-[9px] font-mono text-gray-400 font-bold uppercase tracking-wider">
                          <span className="text-indigo-600 dark:text-indigo-400">{progressPercent.toFixed(2)}% LEVEL SECURED</span>
                          <span>{profileStats.totalPointsYear} / {maxYearPoints} pts</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

{/* Annual Calendar Heatmap Card */}
<div ref={heatmapCardRef} className="bg-slate-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-5 rounded-3xl shadow-sm space-y-3">
  <div className="flex items-center justify-between">
    <div className="flex items-center gap-2">
      <Calendar className="text-indigo-500" size={18} />
      <div className="text-left">
        <h4 className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
          {profileStats.trackingYear} Annual Journey Heatmap
        </h4>
      </div>
    </div>
    <div className="text-right flex items-center gap-2">
      {/* Dynamic Grade Label */}
      <div className="px-2 py-0.5 rounded-md text-center bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-wider">
        GRADE {profileStats.annualGradeYear}
      </div>
      {/* Dynamic Calendar Cap Indicator */}
      <div className="text-[10px] text-gray-500 dark:text-gray-400 font-bold">
        {profileStats.activeDaysCountYear} / {profileStats.trackingYear % 4 === 0 ? 366 : 365} Days
      </div>
    </div>
  </div>

  <div className="relative pt-1">
    <HeatMap
      year={profileStats.trackingYear}
      entries={entries}
      goals={goals}
      themeColor="indigo"
      isScrollable={true}
      onDayClick={(dateStr) => {
        onSelectDate(dateStr);
        handleCloseWithAnimation();
        setTimeout(() => {
          scrollToActivities();
        }, 300);
      }}
    />
  </div>

  <div className="flex items-center justify-between text-[9px] font-bold text-gray-400 dark:text-gray-500 pt-2.5 border-t border-gray-100 dark:border-slate-850 mt-1">
    <div className="flex items-center gap-1.5">
      <span>Less active</span>
      <div className="w-2.5 h-2.5 rounded-[2.5px] bg-gray-200/60 dark:bg-slate-800/80" />
      <div className="w-2.5 h-2.5 rounded-[2.5px] bg-indigo-500/20 dark:bg-indigo-500/20" />
      <div className="w-2.5 h-2.5 rounded-[2.5px] bg-indigo-500/40 dark:bg-indigo-500/45" />
      <div className="w-2.5 h-2.5 rounded-[2.5px] bg-indigo-500/75 dark:bg-indigo-500/80" />
      <div className="w-2.5 h-2.5 rounded-[2.5px] bg-indigo-600 dark:bg-indigo-500" />
      <span>More active</span>
    </div>
    {/* Dynamic Classification Space Rank Label */}
    <div className="uppercase tracking-wide text-gray-500 dark:text-gray-400">
      <span>Classification: </span>
      <span className="text-gray-700 dark:text-gray-300">{profileStats.annualGradeDescription}</span>
    </div>
  </div>
</div>

                {/* Statistics Bento Grid (Strictly Filtered by Year Navigation Selection) */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Yearly Points */}
                  <div className="bg-gradient-to-br from-amber-500/[0.03] to-amber-500/[0.07] border border-amber-500/10 p-4 rounded-3xl flex flex-col justify-between min-h-[3rem] h-auto relative overflow-hidden group hover:border-amber-500/25 transition-all shadow-sm">
                    <div className="absolute top-2 right-2 opacity-10 group-hover:scale-110 transition-transform">
                      <Star size={40} className="text-amber-500" />
                    </div>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Yearly Points</p>
                    <div className="flex flex-wrap items-baseline gap-1 mt-1">
                      <span className="text-2xl sm:text-3xl text-amber-500 font-digital leading-none break-all">{profileStats.totalPointsYear}</span>
                      <span className="text-[10px] sm:text-xs text-amber-500/70 font-bold uppercase tracking-wider ml-0.5">PTS</span>
                    </div>
                  </div>

                  {/* Action Logs */}
                  <div className="bg-gradient-to-br from-blue-500/[0.03] to-blue-500/[0.07] border border-blue-500/10 p-4 rounded-3xl flex flex-col justify-between min-h-[3rem] h-auto relative overflow-hidden group hover:border-blue-500/25 transition-all shadow-sm">
                    <div className="absolute top-2 right-2 opacity-10 group-hover:scale-110 transition-transform">
                      <Activity size={40} className="text-blue-500" />
                    </div>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Total Actions</p>
                    <div className="flex flex-wrap items-baseline gap-1 mt-1">
                      <span className="text-2xl sm:text-3xl text-blue-500 font-digital leading-none break-all">{profileStats.totalActivitiesYear}</span>
                      <span className="text-[10px] sm:text-xs text-blue-500/70 font-bold uppercase tracking-wider ml-0.5">logs</span>
                    </div>
                  </div>

                  {/* Target Goals Met */}
                  <div className="bg-gradient-to-br from-pink-500/[0.03] to-pink-500/[0.07] border border-pink-500/10 p-4 rounded-3xl flex flex-col justify-between min-h-[3rem] h-auto relative overflow-hidden group hover:border-pink-500/25 transition-all shadow-sm">
                    <div className="absolute top-2 right-2 opacity-10 group-hover:scale-110 transition-transform">
                      <Target size={40} className="text-pink-500" />
                    </div>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Target Goals Met</p>
                    <div className="flex flex-wrap items-baseline gap-1 mt-1">
                      <span className="text-2xl sm:text-3xl text-pink-500 font-digital leading-none break-all">
                        {profileStats.completedGoalsYear.length}
                      </span>
                      <span className="text-[10px] sm:text-xs text-pink-500/80 font-bold uppercase tracking-wider ml-0.5">
                        / {profileStats.totalGoalsInYear.length}
                      </span>
                    </div>
                  </div>

                  {/* Avg. Points Output */}
                  <div className="bg-gradient-to-br from-emerald-500/[0.03] to-emerald-500/[0.07] border border-emerald-500/10 p-4 rounded-3xl flex flex-col justify-between min-h-[3rem] h-auto relative overflow-hidden group hover:border-emerald-500/25 transition-all shadow-sm">
                    <div className="absolute top-2 right-2 opacity-10 group-hover:scale-110 transition-transform">
                      <TrendingUp size={40} className="text-emerald-500" />
                    </div>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Daily Score Avg</p>
                    <div className="flex flex-wrap items-baseline gap-1 mt-1">
                      <span className="text-2xl sm:text-3xl text-emerald-500 font-digital leading-none break-all">{profileStats.avgPointsPerDayYear}</span>
                      <span className="text-[10px] sm:text-xs text-emerald-500/70 font-bold uppercase tracking-wider ml-0.5">pts/d</span>
                    </div>
                  </div>
                </div>

                {/* Financial Standings Sub-Card */}
                <div className="bg-slate-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-4 rounded-3xl shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <Coins size={16} className="text-teal-500" />
                    <h4 className="text-[10px] font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider">Financial Standings ({profileYear})</h4>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-1">
                    <div className="p-1 rounded-2xl bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01] border border-emerald-500/10 flex flex-col justify-between items-center min-h-[2.5rem] h-auto text-center">
                      <p className="text-[9px] uppercase font-bold text-gray-400">Total Credit</p>
                      <p className="text-xs sm:text-sm font-black text-emerald-500 mt-1 break-all leading-snug">
                        + {getCurrencySymbol(getAggregateCurrencyDisplay(entries))} {profileStats.totalCreditYear}
                      </p>
                    </div>
                    <div className="p-1 rounded-2xl bg-red-500/[0.02] dark:bg-red-500/[0.01] border border-red-500/10 flex flex-col justify-between items-center min-h-[2.5rem] h-auto text-center">
                      <p className="text-[9px] uppercase font-bold text-gray-400">Total Debit</p>
                      <p className="text-xs sm:text-sm font-black text-red-500 mt-1 break-all leading-snug">
                        - {getCurrencySymbol(getAggregateCurrencyDisplay(entries))} {profileStats.totalDebitYear}
                      </p>
                    </div>
                    <div className={`p-1 rounded-2xl border flex flex-col justify-between items-center min-h-[2.5rem] h-auto text-center ${profileStats.netBalanceYear >= 0 ? 'bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01] border-emerald-500/10' : 'bg-red-500/[0.02] dark:bg-red-500/[0.01] border-red-500/10'}`}>
                      <p className="text-[9px] uppercase font-bold text-gray-400">Net Wealth</p>
                      <p className={`text-xs sm:text-sm font-black mt-1 break-all leading-snug ${profileStats.netBalanceYear >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                        {getCurrencySymbol(getAggregateCurrencyDisplay(entries))} {profileStats.netBalanceYear}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Goals Overview Block (Now Filtered By profileYear State Navigation Window) */}
                <div className="bg-slate-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-4 rounded-2xl shadow-sm">
                  <div className="flex items-center justify-between mb-3 border-b border-gray-100 dark:border-slate-850 pb-2">
                    <div className="flex items-center gap-2">
                      <ListTodo size={16} className="text-purple-500" />
                      <h4 className="text-[10px] font-black uppercase text-gray-500 dark:text-gray-400 tracking-wider">Target Goals Status</h4>
                    </div>
                    <span className="text-[10px] font-black bg-purple-500/10 text-purple-650 dark:text-purple-400 px-2.5 py-0.5 rounded-full uppercase">
                      {profileStats.completedGoalsYear.length} / {profileStats.totalGoalsInYear.length} Achieved
                    </span>
                  </div>

                  <div className="space-y-2 w-full">
                    {goals
                      .filter(g => 
                        (g.achievedAt && new Date(g.achievedAt).getFullYear() === profileYear) || 
                        (!g.achievedAt && parseInt(g.deadlineYear) === profileYear)
                      )
                      .map(g => {
                        const matchedEntry = entries
                          .filter(e => e.code === g.code && (g.achievedAt ? (e.fromDate || e.toDate) === g.achievedAt : true))
                          .sort((a, b) => (a.fromDate || a.toDate).localeCompare(b.fromDate || b.toDate) || (a.fromTime || a.toTime).localeCompare(b.fromTime || b.toTime))[0];

                        return (
                          <div 
                            key={g.id} 
                            onClick={() => {
                              if (matchedEntry) {
                                const mDate = matchedEntry.fromDate || matchedEntry.toDate;
                                onSelectDate(mDate);
                                handleCloseWithAnimation();
                                setTimeout(() => {
                                  scrollToActivity(matchedEntry.id, mDate);
                                }, 400);
                              }
                            }}
                            className={`flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-50 dark:border-slate-700/50 shadow-sm gap-4 transition-all ${
                              matchedEntry 
                                ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-purple-300 dark:hover:border-purple-800/85 hover:shadow-md active:scale-[0.995]' 
                                : ''
                            }`}
                          >
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                              <div className={`w-6 h-6 rounded-lg flex-shrink-0 ${g.achievedAt ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-200 dark:bg-slate-700 text-gray-400'} flex items-center justify-center`}>
                                <Star size={12} fill={g.achievedAt ? "currentColor" : "none"} />
                              </div>
                              
                              <div className="text-left min-w-0 flex flex-col justify-center">
                                <p className="text-xs font-black text-gray-800 dark:text-white leading-tight truncate mb-0.5">
                                  {g.name}
                                </p>
                                <p className="text-[9px] font-medium text-gray-400 dark:text-gray-400">
                                  Code: {g.code}
                                </p>
                              </div>
                            </div>

                            <div className="text-right flex flex-col items-end justify-center flex-shrink-0 gap-1.5">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-xs text-slate-500 dark:text-slate-400 font-digital font-bold">
                                  {g.points >= 0 ? `+${g.points}` : g.points} p
                                </span>
                              </div>
                              
                              <span className="text-[9px] font-mono font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                                {g.achievedAt ? formatGoalDate(g.achievedAt) : `${g.deadlineMonth.substring(0, 3).toUpperCase()} ${g.deadlineYear}`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    {goals.filter(g => 
                      (g.achievedAt && new Date(g.achievedAt).getFullYear() === profileYear) || 
                      (!g.achievedAt && parseInt(g.deadlineYear) === profileYear)
                    ).length === 0 && (
                      <div className="text-center py-4 text-xs text-gray-400">
                        No goals configured for {profileYear}
                      </div>
                    )}
                  </div>
                </div>

                {/* Journey Timeline details */}
                <div className="flex justify-between text-[9px] text-gray-400 dark:text-gray-500 p-1 font-mono">
                  <span>FIRST ENTRY: {entries.length > 0 ? (() => {
                    const sorted = entries.slice().sort((a,b) => (a.fromDate || a.toDate).localeCompare(b.fromDate || b.toDate));
                    return sorted[0].fromDate || sorted[0].toDate;
                  })() : 'Never'}</span>
                  <span>LAST ENTRY: {entries.length > 0 ? (() => {
                    const sorted = entries.slice().sort((a,b) => (b.fromDate || b.toDate).localeCompare(a.fromDate || a.toDate));
                    return sorted[0].fromDate || sorted[0].toDate;
                  })() : 'Never'}</span>
                </div>
              </div>
            )
          )}
          </div>
        </div>
      </motion.div>
    </>
  )}
</AnimatePresence>,
document.body
  );
};

export default QuickPopData;