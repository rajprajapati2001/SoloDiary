import { registerPlugin } from '@capacitor/core';

export interface AssistantRecordInput {
  activity?: string;
  name?: string;
  code?: string;
  points?: number | string;
  cash?: number | string;
  debit?: number | string;
  credit?: number | string;
  currency?: string;
  description?: string;
  date?: string;
  time?: string;
  secondTime?: string;
  toDate?: string;
  toTime?: string;
}

export type WidgetTarget =
  | 'today_points'
  | 'monthly_progress'
  | 'activity_architecture'
  | 'daily_activities'
  | 'daily_activity_item'
  | 'heatmap_quickpop'
  | 'profile_quickpop'
  | 'solodiary_widget_settings'
  | 'calendar_view'
  | 'calendar_date'
  | 'line_graph';

export interface WidgetNavEvent {
  widgetTarget?: WidgetTarget;
  entryId?: string;
  date?: string;
}

export interface WidgetDataInput {
  userName?: string;
  todayPoints?: number;
  todayTarget?: number;
  todayDate?: string;
  todayDateLong?: string;
  todayProgress?: number;
  monthPoints?: number;
  monthTarget?: number;
  monthName?: string;
  monthProgress?: number;
  timelineData?: string;
  timelineCount?: number;
  todayActivitiesJson?: string;
  todayTotalDebit?: number;
  todayTotalCredit?: number;
  todayDateFull?: string;
  currencySymbol?: string;
  monthSpaceName?: string;
  heatmapJson?: string;
  calendarJson?: string;
  lineGraphJson?: string;
  isDarkMode?: boolean;
  profileBgImage?: string;
  widgetCustomBgEnabled?: boolean;
  widgetThemeMode?: 'auto' | 'light' | 'dark';
  widgetBgTransparency?: number;
  widgetShowVoiceBtn?: boolean;
  widgetShowAddBtn?: boolean;
  skyTopColor?: string;
  skyBottomColor?: string;
  skyIsLightText?: boolean;
}

interface AssistantActionsPlugin {
  checkLaunchIntent(): Promise<{
    openForm?: boolean;
    openVoice?: boolean;
    widgetTarget?: WidgetTarget;
    entryId?: string;
    date?: string;
  }>;
  updateWidgetData(data: WidgetDataInput): Promise<void>;
  addListener(eventName: 'addRecord', listener: (record: AssistantRecordInput) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(eventName: 'openAddEntry', listener: (data: { openForm?: boolean }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(eventName: 'openVoiceFill', listener: (data: { openVoice?: boolean }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(eventName: 'widgetNavigate', listener: (data: WidgetNavEvent) => void): Promise<{ remove: () => Promise<void> }>;
}

export const AssistantActions = registerPlugin<AssistantActionsPlugin>('AssistantActions');