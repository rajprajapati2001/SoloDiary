package raj.solodiary.reactjs;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AssistantActions")
public class AssistantActionsPlugin extends Plugin {

    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        try {
            Context context = getContext();
            if (context == null && getActivity() != null) {
                context = getActivity().getApplicationContext();
            }
            if (context != null) {
                SharedPreferences prefs = context.getSharedPreferences(TodayPointsWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit();

                if (call.hasOption("userName")) {
                    editor.putString(SoloDiaryWidgetProvider.KEY_USER_NAME, call.getString("userName"));
                }
                if (call.hasOption("todayDateLong")) {
                    editor.putString(SoloDiaryWidgetProvider.KEY_TODAY_DATE_LONG, call.getString("todayDateLong"));
                }

                if (call.hasOption("todayPoints")) {
                    editor.putInt(TodayPointsWidgetProvider.KEY_TODAY_POINTS, call.getInt("todayPoints", 0));
                }
                if (call.hasOption("todayTarget")) {
                    editor.putInt(TodayPointsWidgetProvider.KEY_TODAY_TARGET, call.getInt("todayTarget", 100));
                }
                if (call.hasOption("todayDate")) {
                    editor.putString(TodayPointsWidgetProvider.KEY_TODAY_DATE, call.getString("todayDate"));
                }
                if (call.hasOption("todayProgress")) {
                    editor.putInt(TodayPointsWidgetProvider.KEY_TODAY_PROGRESS, call.getInt("todayProgress", 0));
                }

                if (call.hasOption("monthPoints")) {
                    editor.putInt(MonthlyProgressWidgetProvider.KEY_MONTH_POINTS, call.getInt("monthPoints", 0));
                }
                if (call.hasOption("monthTarget")) {
                    editor.putInt(MonthlyProgressWidgetProvider.KEY_MONTH_TARGET, call.getInt("monthTarget", 3000));
                }
                if (call.hasOption("monthName")) {
                    editor.putString(MonthlyProgressWidgetProvider.KEY_MONTH_NAME, call.getString("monthName"));
                }
                if (call.hasOption("monthProgress")) {
                    editor.putInt(MonthlyProgressWidgetProvider.KEY_MONTH_PROGRESS, call.getInt("monthProgress", 0));
                }
                if (call.hasOption("monthSpaceName")) {
                    editor.putString(MonthlyProgressWidgetProvider.KEY_MONTH_SPACE_NAME, call.getString("monthSpaceName"));
                }

                if (call.hasOption("timelineData")) {
                    editor.putString(ActivityArchitectureWidgetProvider.KEY_TIMELINE_DATA, call.getString("timelineData"));
                }
                if (call.hasOption("timelineCount")) {
                    editor.putInt(ActivityArchitectureWidgetProvider.KEY_TIMELINE_COUNT, call.getInt("timelineCount", 0));
                }

                if (call.hasOption("todayActivitiesJson")) {
                    editor.putString(DailyActivitiesWidgetProvider.KEY_ACTIVITIES_LIST_JSON, call.getString("todayActivitiesJson"));
                }
                if (call.hasOption("todayTotalDebit")) {
                    editor.putInt(DailyActivitiesWidgetProvider.KEY_TODAY_DEBIT, call.getInt("todayTotalDebit", 0));
                }
                if (call.hasOption("todayTotalCredit")) {
                    editor.putInt(DailyActivitiesWidgetProvider.KEY_TODAY_CREDIT, call.getInt("todayTotalCredit", 0));
                }
                if (call.hasOption("todayDateFull")) {
                    editor.putString(DailyActivitiesWidgetProvider.KEY_TODAY_DATE_FULL, call.getString("todayDateFull"));
                }
                if (call.hasOption("currencySymbol")) {
                    editor.putString(DailyActivitiesWidgetProvider.KEY_CURRENCY_SYMBOL, call.getString("currencySymbol"));
                }

                if (call.hasOption("heatmapJson")) {
                    editor.putString(HeatMapWidgetProvider.KEY_HEATMAP_DATA, call.getString("heatmapJson"));
                }
                if (call.hasOption("calendarJson")) {
                    editor.putString(CalendarWidgetProvider.KEY_CALENDAR_DATA, call.getString("calendarJson"));
                }
                if (call.hasOption("lineGraphJson")) {
                    editor.putString(LineGraphWidgetProvider.KEY_LINE_GRAPH_DATA, call.getString("lineGraphJson"));
                }
                if (call.hasOption("isDarkMode")) {
                    editor.putBoolean(WidgetThemeHelper.KEY_IS_DARK_MODE, Boolean.TRUE.equals(call.getBoolean("isDarkMode", true)));
                }

                if (call.hasOption("profileBgImage")) {
                    String img = call.getString("profileBgImage", "");
                    editor.putString(SoloDiaryWidgetProvider.KEY_PROFILE_BG_IMAGE, img != null ? img : "");
                }
                if (call.hasOption("widgetCustomBgEnabled")) {
                    editor.putBoolean(SoloDiaryWidgetProvider.KEY_WIDGET_CUSTOM_BG_ENABLED, Boolean.TRUE.equals(call.getBoolean("widgetCustomBgEnabled", false)));
                }
                if (call.hasOption("skyTopColor")) {
                    String top = call.getString("skyTopColor", "#172030");
                    editor.putString(SoloDiaryWidgetProvider.KEY_SKY_TOP_COLOR, top != null ? top : "#172030");
                }
                if (call.hasOption("skyBottomColor")) {
                    String bottom = call.getString("skyBottomColor", "#0F172A");
                    editor.putString(SoloDiaryWidgetProvider.KEY_SKY_BOTTOM_COLOR, bottom != null ? bottom : "#0F172A");
                }
                if (call.hasOption("skyIsLightText")) {
                    editor.putBoolean(SoloDiaryWidgetProvider.KEY_SKY_IS_LIGHT_TEXT, Boolean.TRUE.equals(call.getBoolean("skyIsLightText", true)));
                }
                if (call.hasOption("widgetThemeMode")) {
                    String mode = call.getString("widgetThemeMode", "auto");
                    editor.putString(SoloDiaryWidgetProvider.KEY_WIDGET_THEME_MODE, mode != null ? mode : "auto");
                }
                if (call.hasOption("widgetBgTransparency")) {
                    editor.putInt(SoloDiaryWidgetProvider.KEY_WIDGET_BG_TRANSPARENCY, call.getInt("widgetBgTransparency", 35));
                }
                if (call.hasOption("widgetShowVoiceBtn")) {
                    editor.putBoolean(SoloDiaryWidgetProvider.KEY_SHOW_VOICE_BTN, Boolean.TRUE.equals(call.getBoolean("widgetShowVoiceBtn", true)));
                }
                if (call.hasOption("widgetShowAddBtn")) {
                    editor.putBoolean(SoloDiaryWidgetProvider.KEY_SHOW_ADD_BTN, Boolean.TRUE.equals(call.getBoolean("widgetShowAddBtn", true)));
                }

                editor.apply();

                SoloDiaryWidgetProvider.updateAllWidgets(context);
                TodayPointsWidgetProvider.updateAllWidgets(context);
                MonthlyProgressWidgetProvider.updateAllWidgets(context);
                DailyActivitiesWidgetProvider.updateAllWidgets(context);
                CalendarWidgetProvider.updateAllWidgets(context);
                ActivityArchitectureWidgetProvider.updateAllWidgets(context);
                HeatMapWidgetProvider.updateAllWidgets(context);
                LineGraphWidgetProvider.updateAllWidgets(context);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to update widget data", e);
        }
    }

    @PluginMethod
    public void checkLaunchIntent(PluginCall call) {
        Intent intent = getActivity() != null ? getActivity().getIntent() : null;
        JSObject ret = new JSObject();
        boolean shouldOpenForm = isAddEntryIntent(intent);
        boolean shouldOpenVoice = isVoiceFillIntent(intent);
        String widgetTarget = extractWidgetTarget(intent);
        ret.put("openForm", shouldOpenForm);
        ret.put("openVoice", shouldOpenVoice);

        if (widgetTarget != null && !widgetTarget.isEmpty()) {
            ret.put("widgetTarget", widgetTarget);
            String entryId = intent.getStringExtra("entry_id");
            String date = intent.getStringExtra("date");
            if (entryId != null && !entryId.isEmpty()) {
                ret.put("entryId", entryId);
            }
            if (date != null && !date.isEmpty()) {
                ret.put("date", date);
            }
            clearWidgetNavExtras(intent);
        }

        if (shouldOpenForm && intent != null) {
            intent.removeExtra("open_form");
            intent.removeExtra("action");
            if ("raj.solodiary.action.OPEN_ADD_ENTRY".equals(intent.getAction())) {
                intent.setAction(null);
            }
        }
        if (shouldOpenVoice && intent != null) {
            intent.removeExtra("open_voice");
            intent.removeExtra("action");
            if ("raj.solodiary.action.OPEN_VOICE_FILL".equals(intent.getAction())) {
                intent.setAction(null);
            }
        }
        call.resolve(ret);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (isVoiceFillIntent(intent)) {
            JSObject data = new JSObject();
            data.put("openVoice", true);
            notifyListeners("openVoiceFill", data, true);
            return;
        }

        if (isAddEntryIntent(intent)) {
            JSObject data = new JSObject();
            data.put("openForm", true);
            notifyListeners("openAddEntry", data, true);
            return;
        }

        String widgetTarget = extractWidgetTarget(intent);
        if (widgetTarget != null && !widgetTarget.isEmpty()) {
            JSObject data = new JSObject();
            data.put("widgetTarget", widgetTarget);
            String entryId = intent.getStringExtra("entry_id");
            String date = intent.getStringExtra("date");
            if (entryId != null && !entryId.isEmpty()) {
                data.put("entryId", entryId);
            }
            if (date != null && !date.isEmpty()) {
                data.put("date", date);
            }
            clearWidgetNavExtras(intent);
            notifyListeners("widgetNavigate", data, true);
            return;
        }

        JSObject record = recordFromIntent(intent);
        if (record == null) return;

        notifyListeners("addRecord", record, true);
    }

    private String extractWidgetTarget(Intent intent) {
        if (intent == null) return null;
        String target = intent.getStringExtra("widget_target");
        if (target != null && !target.trim().isEmpty()) {
            return target.trim();
        }
        return null;
    }

    private void clearWidgetNavExtras(Intent intent) {
        if (intent == null) return;
        intent.removeExtra("widget_target");
        intent.removeExtra("entry_id");
        intent.removeExtra("date");
        if ("raj.solodiary.action.WIDGET_NAV".equals(intent.getAction())) {
            intent.setAction(null);
        }
        intent.setData(null);
    }

    private boolean isVoiceFillIntent(Intent intent) {
        if (intent == null) return false;
        if ("raj.solodiary.action.OPEN_VOICE_FILL".equals(intent.getAction())) {
            return true;
        }
        if (intent.getBooleanExtra("open_voice", false)) {
            return true;
        }
        if ("voice_fill".equals(intent.getStringExtra("action"))) {
            return true;
        }
        return false;
    }

    private boolean isAddEntryIntent(Intent intent) {
        if (intent == null) return false;
        if ("raj.solodiary.action.OPEN_ADD_ENTRY".equals(intent.getAction())) {
            return true;
        }
        if (intent.getBooleanExtra("open_form", false)) {
            return true;
        }
        if ("add_entry".equals(intent.getStringExtra("action"))) {
            return true;
        }
        return false;
    }

    private JSObject recordFromIntent(Intent intent) {
        if (intent == null || !"raj.solodiary.intent.ADD_RECORD".equals(intent.getAction())) {
            return null;
        }

        JSObject record = new JSObject();
        for (String key : new String[] {
                "activity", "name", "code", "points", "cash", "debit", "credit",
                "currency", "description", "date", "time", "secondTime", "toDate", "toTime"
        }) {
            Object value = intent.getExtras() == null ? null : intent.getExtras().get(key);
            if (value != null) record.put(key, value);
        }
        return record.length() == 0 ? null : record;
    }
}