package raj.solodiary.reactjs;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class SoloDiaryWidgetProvider extends AppWidgetProvider {

    public static final String KEY_USER_NAME = "solo_diary_user_name";
    public static final String KEY_TODAY_DATE_LONG = "solo_diary_today_date_long";
    public static final String KEY_PROFILE_BG_IMAGE = "solo_diary_profile_bg_image";
    public static final String KEY_WIDGET_CUSTOM_BG_ENABLED = "solo_diary_widget_custom_bg_enabled";
    public static final String KEY_SKY_TOP_COLOR = "solo_diary_sky_top_color";
    public static final String KEY_SKY_BOTTOM_COLOR = "solo_diary_sky_bottom_color";
    public static final String KEY_SKY_IS_LIGHT_TEXT = "solo_diary_sky_is_light_text";

    public static final String KEY_WIDGET_THEME_MODE = "solo_diary_widget_theme_mode";
    public static final String KEY_WIDGET_BG_TRANSPARENCY = "solo_diary_widget_bg_transparency";
    public static final String KEY_SHOW_VOICE_BTN = "solo_diary_show_voice_btn";
    public static final String KEY_SHOW_ADD_BTN = "solo_diary_show_add_btn";
    public static final String KEY_LAST_SKY_SLOT = "solo_diary_last_sky_slot";

    public static final String ACTION_SKY_TICK = "raj.solodiary.reactjs.ACTION_SOLODIARY_SKY_TICK";
    private static final int SKY_JOB_ID = 4051;

    /**
     * Resolves whether SoloDiary widget foreground UI should use dark-backdrop styling
     * (white/light text & dark-tinted glass) vs light-backdrop styling (slate text & light glass).
     */
    public static boolean shouldUseDarkPalette(Context context, SharedPreferences prefs) {
        if (prefs == null) return WidgetThemeHelper.isDarkMode(context);
        boolean customBgOn = prefs.getBoolean(KEY_WIDGET_CUSTOM_BG_ENABLED, false);
        if (!customBgOn) {
            return WidgetThemeHelper.isDarkMode(context);
        }

        String themeMode = prefs.getString(KEY_WIDGET_THEME_MODE, "auto");
        if ("dark".equalsIgnoreCase(themeMode)) {
            return true;
        }
        if ("light".equalsIgnoreCase(themeMode)) {
            return false;
        }

        String bgImage = prefs.getString(KEY_PROFILE_BG_IMAGE, "");
        if (bgImage != null && !bgImage.trim().isEmpty()) {
            return true;
        }

        WidgetThemeHelper.SkyTheme liveSky = WidgetThemeHelper.getCurrentSkyTheme();
        return liveSky.isLightText;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (ACTION_SKY_TICK.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || Intent.ACTION_DATE_CHANGED.equals(action)
                || Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(action)) {
            updateAllWidgets(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        syncSkySchedule(context);
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateAppWidget(context, appWidgetManager, appWidgetId);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        syncSkySchedule(context);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelSkyTick(context);
    }

    public static void updateAllWidgets(Context context) {
        try {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, SoloDiaryWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            if (appWidgetIds != null && appWidgetIds.length > 0) {
                for (int id : appWidgetIds) {
                    updateAppWidget(context, appWidgetManager, id);
                }
                syncSkySchedule(context);
            } else {
                cancelSkyTick(context);
            }
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent getSkyTickPendingIntent(Context context) {
        Intent intent = new Intent(context, SoloDiaryWidgetProvider.class);
        intent.setAction(ACTION_SKY_TICK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, 4050, intent, flags);
    }

    public static void syncSkySchedule(Context context) {
        if (context == null) return;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(context, SoloDiaryWidgetProvider.class));
            if (ids == null || ids.length == 0) {
                cancelSkyTick(context);
                return;
            }
            SharedPreferences prefs = context.getSharedPreferences(WidgetThemeHelper.PREFS_NAME, Context.MODE_PRIVATE);
            boolean customBgEnabled = prefs.getBoolean(KEY_WIDGET_CUSTOM_BG_ENABLED, false);
            String profileBgImage = prefs.getString(KEY_PROFILE_BG_IMAGE, "");
            boolean hasPhoto = profileBgImage != null && !profileBgImage.trim().isEmpty();

            if (!customBgEnabled || hasPhoto) {
                cancelSkyTick(context);
                return;
            }

            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager != null) {
                Calendar next = Calendar.getInstance();
                int minute = next.get(Calendar.MINUTE);
                next.set(Calendar.SECOND, 2);
                next.set(Calendar.MILLISECOND, 0);
                if (minute < 30) {
                    next.set(Calendar.MINUTE, 30);
                } else {
                    next.set(Calendar.MINUTE, 0);
                    next.add(Calendar.HOUR_OF_DAY, 1);
                }

                PendingIntent pi = getSkyTickPendingIntent(context);
                boolean canExact = true;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    canExact = alarmManager.canScheduleExactAlarms();
                }

                try {
                    if (canExact) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
                        } else {
                            alarmManager.setExact(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), pi);
                        }
                    } else {
                        alarmManager.setWindow(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), 60_000L, pi);
                    }
                } catch (SecurityException se) {
                    try {
                        alarmManager.setWindow(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), 60_000L, pi);
                    } catch (Exception ignored2) {
                    }
                }
            }

            try {
                JobScheduler jobScheduler = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
                if (jobScheduler != null && jobScheduler.getPendingJob(SKY_JOB_ID) == null) {
                    ComponentName serviceComponent = new ComponentName(context, SkyWidgetUpdateJobService.class);
                    JobInfo.Builder builder = new JobInfo.Builder(SKY_JOB_ID, serviceComponent)
                            .setPeriodic(15 * 60 * 1000L)
                            .setPersisted(true);
                    jobScheduler.schedule(builder.build());
                }
            } catch (Exception ignored) {
            }
        } catch (Exception ignored) {
        }
    }

    public static void cancelSkyTick(Context context) {
        if (context == null) return;
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager != null) {
                alarmManager.cancel(getSkyTickPendingIntent(context));
            }
        } catch (Exception ignored) {
        }
        try {
            JobScheduler jobScheduler = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (jobScheduler != null) {
                jobScheduler.cancel(SKY_JOB_ID);
            }
        } catch (Exception ignored) {
        }
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(WidgetThemeHelper.PREFS_NAME, Context.MODE_PRIVATE);
            boolean themeDark = WidgetThemeHelper.isDarkMode(context);
            boolean customBgEnabled = prefs.getBoolean(KEY_WIDGET_CUSTOM_BG_ENABLED, false);
            String profileBgImage = prefs.getString(KEY_PROFILE_BG_IMAGE, "");
            boolean hasPhoto = profileBgImage != null && !profileBgImage.trim().isEmpty();

            int transparency = Math.max(0, Math.min(90, prefs.getInt(KEY_WIDGET_BG_TRANSPARENCY, 35)));
            boolean showVoiceBtn = prefs.getBoolean(KEY_SHOW_VOICE_BTN, true);
            boolean showAddBtn = prefs.getBoolean(KEY_SHOW_ADD_BTN, true);

            WidgetThemeHelper.SkyTheme liveSky = WidgetThemeHelper.getCurrentSkyTheme();

            String userName = prefs.getString(KEY_USER_NAME, "SoloDiary");
            if (userName == null || userName.trim().isEmpty()) {
                userName = "SoloDiary";
            }

            int todayPoints = prefs.getInt(TodayPointsWidgetProvider.KEY_TODAY_POINTS, 0);
            int todayTarget = prefs.getInt(TodayPointsWidgetProvider.KEY_TODAY_TARGET, 100);
            int todayProgress = prefs.getInt(
                    TodayPointsWidgetProvider.KEY_TODAY_PROGRESS,
                    todayTarget > 0 ? Math.min(Math.max((todayPoints * 100) / todayTarget, 0), 100) : 0
            );

            Calendar cal = Calendar.getInstance();
            int defaultMonthTarget = cal.getActualMaximum(Calendar.DAY_OF_MONTH) * 100;
            int monthPoints = prefs.getInt(MonthlyProgressWidgetProvider.KEY_MONTH_POINTS, 0);
            int monthTarget = prefs.getInt(MonthlyProgressWidgetProvider.KEY_MONTH_TARGET, defaultMonthTarget);
            if (monthTarget <= 0) monthTarget = defaultMonthTarget;
            int monthProgress = prefs.getInt(
                    MonthlyProgressWidgetProvider.KEY_MONTH_PROGRESS,
                    Math.min(Math.max((monthPoints * 100) / monthTarget, 0), 100)
            );

            String spaceName = prefs.getString(MonthlyProgressWidgetProvider.KEY_MONTH_SPACE_NAME, "Zero-G Cadence");
            if (spaceName == null || spaceName.trim().isEmpty()) {
                spaceName = "Zero-G Cadence";
            }

            String defaultLongDate;
            try {
                SimpleDateFormat sdf = new SimpleDateFormat("dd MMM yyyy", Locale.ENGLISH);
                defaultLongDate = sdf.format(new Date());
            } catch (Exception e) {
                defaultLongDate = "03 Dec 2026";
            }
            String longDate = prefs.getString(KEY_TODAY_DATE_LONG, defaultLongDate);
            if (longDate == null || longDate.trim().isEmpty()) {
                longDate = defaultLongDate;
            }

            int debit = prefs.getInt(DailyActivitiesWidgetProvider.KEY_TODAY_DEBIT, 0);
            int credit = prefs.getInt(DailyActivitiesWidgetProvider.KEY_TODAY_CREDIT, 0);
            String currency = prefs.getString(DailyActivitiesWidgetProvider.KEY_CURRENCY_SYMBOL, "₹");
            if (currency == null) currency = "";

            Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
            int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280) : 280;
            int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 220) : 220;
            if (minWidthDp < 200) minWidthDp = 260;
            if (minHeightDp < 160) minHeightDp = 210;

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_solodiary);

            boolean useLightForeground = customBgEnabled ? shouldUseDarkPalette(context, prefs) : themeDark;

            // Background logic:
            // ON + Uploaded Image -> Cropped photo bitmap rounded background
            // ON + No Image -> Live clock-computed Sky CSS gradient rounded background
            // OFF -> Default Dark/Light Theme background
            boolean renderedCustomBg = false;
            if (customBgEnabled) {
                if (hasPhoto) {
                    Uri bgUri = WidgetThemeHelper.savePhotoBgToCacheUri(
                            context, profileBgImage, appWidgetId, minWidthDp, minHeightDp, 16, useLightForeground);
                    if (bgUri != null) {
                        views.setInt(R.id.solodiary_widget_root, "setBackgroundResource", 0);
                        views.setImageViewUri(R.id.solodiary_bg_image, bgUri);
                        views.setViewVisibility(R.id.solodiary_bg_image, View.VISIBLE);
                        renderedCustomBg = true;
                    } else {
                        Bitmap bgBitmap = WidgetThemeHelper.renderPhotoBgBitmap(
                                context, profileBgImage, minWidthDp, minHeightDp, 16, transparency, useLightForeground);
                        if (bgBitmap != null) {
                            views.setInt(R.id.solodiary_widget_root, "setBackgroundResource", 0);
                            views.setImageViewBitmap(R.id.solodiary_bg_image, bgBitmap);
                            views.setViewVisibility(R.id.solodiary_bg_image, View.VISIBLE);
                            renderedCustomBg = true;
                        }
                    }
                } else {
                    Bitmap bgBitmap = WidgetThemeHelper.renderSkyBgBitmap(
                            context, minWidthDp, minHeightDp, liveSky.topColor, liveSky.bottomColor, 16);
                    if (bgBitmap != null) {
                        views.setInt(R.id.solodiary_widget_root, "setBackgroundResource", 0);
                        views.setImageViewBitmap(R.id.solodiary_bg_image, bgBitmap);
                        views.setViewVisibility(R.id.solodiary_bg_image, View.VISIBLE);
                        renderedCustomBg = true;
                    }
                }
            }
            if (renderedCustomBg && !hasPhoto) {
                prefs.edit().putString(KEY_LAST_SKY_SLOT, WidgetThemeHelper.getCurrentSkySlotKey()).apply();
            }
            if (!renderedCustomBg) {
                views.setViewVisibility(R.id.solodiary_bg_image, View.GONE);
                views.setImageViewBitmap(R.id.solodiary_bg_image, null);
                views.setInt(R.id.solodiary_widget_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(themeDark));
                useLightForeground = themeDark;
            }

            // Palette & Opposite Foreground Contrast
            views.setInt(R.id.solodiary_header_user_pill, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_blur_pill_bg : R.drawable.widget_blur_pill_bg_light);
            views.setInt(R.id.solodiary_cog_btn, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_blur_circle_bg : R.drawable.widget_blur_circle_bg_light);

            views.setTextColor(R.id.solodiary_user_name,
                    useLightForeground ? Color.WHITE : Color.parseColor("#0F172A"));
            views.setImageViewResource(R.id.solodiary_cog_icon,
                    useLightForeground ? R.drawable.ic_widget_cog_white : R.drawable.ic_widget_cog);

            views.setInt(R.id.solodiary_pill_pts, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_pill_green_bg : R.drawable.widget_pill_green_bg_light);
            views.setTextColor(R.id.solodiary_pill_pts,
                    useLightForeground ? Color.parseColor("#D1FAE5") : Color.parseColor("#166534"));

            views.setInt(R.id.solodiary_pill_space_container, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_pill_space_bg : R.drawable.widget_pill_space_bg_light);
            views.setInt(R.id.solodiary_pill_space_icon, "setColorFilter",
                    useLightForeground ? Color.parseColor("#FBBF24") : Color.parseColor("#D97706"));
            views.setTextColor(R.id.solodiary_pill_space,
                    useLightForeground ? Color.parseColor("#F8FAFC") : Color.parseColor("#0F172A"));

            views.setInt(R.id.solodiary_pill_percent, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_pill_cyan_bg : R.drawable.widget_pill_cyan_bg_light);
            views.setTextColor(R.id.solodiary_pill_percent,
                    useLightForeground ? Color.parseColor("#E0F2FE") : Color.parseColor("#075985"));

            views.setTextColor(R.id.solodiary_month_target,
                    useLightForeground ? Color.parseColor("#F1F5F9") : Color.parseColor("#1E293B"));
            views.setTextColor(R.id.solodiary_month_total_pts,
                    useLightForeground ? Color.parseColor("#38BDF8") : Color.parseColor("#1D4ED8"));
            views.setInt(R.id.solodiary_today_date_icon, "setColorFilter",
                    useLightForeground ? Color.parseColor("#BAE6FD") : Color.parseColor("#0369A1"));
            views.setTextColor(R.id.solodiary_today_date_long,
                    useLightForeground ? Color.parseColor("#BAE6FD") : Color.parseColor("#0369A1"));
            views.setTextColor(R.id.solodiary_widget_empty,
                    useLightForeground ? Color.parseColor("#E2E8F0") : Color.parseColor("#334155"));

            views.setInt(R.id.solodiary_badge_points, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_badge_points_bg : R.drawable.widget_badge_points_bg_light);
            views.setTextColor(R.id.solodiary_badge_points, useLightForeground ? 0xFF38BDF8 : 0xFF1D4ED8);

            views.setInt(R.id.solodiary_badge_credit, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_badge_credit_bg : R.drawable.widget_badge_credit_bg_light);
            views.setTextColor(R.id.solodiary_badge_credit, useLightForeground ? 0xFF34D399 : 0xFF059669);

            views.setInt(R.id.solodiary_badge_debit, "setBackgroundResource",
                    useLightForeground ? R.drawable.widget_badge_spend_bg : R.drawable.widget_badge_spend_bg_light);
            views.setTextColor(R.id.solodiary_badge_debit, useLightForeground ? 0xFFF87171 : 0xFFDC2626);

            // Populate Text Values
            views.setTextViewText(R.id.solodiary_user_name, userName.trim());
            views.setTextViewText(R.id.solodiary_pill_pts, "pts " + todayPoints);
            views.setTextViewText(R.id.solodiary_pill_space, spaceName);
            views.setTextViewText(R.id.solodiary_pill_percent, monthProgress + " %");

            String formattedTarget = String.format(Locale.ENGLISH, "%,d", monthTarget);
            views.setTextViewText(R.id.solodiary_month_target, "Target: " + formattedTarget + " pts");
            views.setTextViewText(R.id.solodiary_month_total_pts, monthPoints + " pts");
            views.setTextViewText(R.id.solodiary_today_date_long, longDate);

            views.setTextViewText(R.id.solodiary_badge_points, (todayPoints >= 0 ? "+" : "") + todayPoints + " pts");
            views.setTextViewText(R.id.solodiary_badge_credit, "+" + currency + " " + credit);
            views.setTextViewText(R.id.solodiary_badge_debit, "-" + currency + " " + debit);

            // Render Dashboard-style Dual Progress Bars (Today L->R, Monthly Flipped R->L)
            int barWidthDp = Math.max(200, minWidthDp - 20);
            int trackAlpha = renderedCustomBg
                    ? Math.max(40, Math.min(255, Math.round(((100 - transparency) / 100f) * 255f)))
                    : 255;
            Bitmap todayBar = WidgetThemeHelper.renderProgressBarBitmap(context, barWidthDp, 12, todayProgress, false, true, useLightForeground, trackAlpha);
            Bitmap monthBarFlipped = WidgetThemeHelper.renderProgressBarBitmap(context, barWidthDp, 12, monthProgress, true, false, useLightForeground, trackAlpha);
            if (todayBar != null) {
                views.setImageViewBitmap(R.id.solodiary_progress_today_img, todayBar);
            }
            if (monthBarFlipped != null) {
                views.setImageViewBitmap(R.id.solodiary_progress_month_img, monthBarFlipped);
            }

            // Toggle Voice Fill / Add Entry FAB visibility & adjust list bottom padding
            views.setViewVisibility(R.id.solodiary_fab_voice, showVoiceBtn ? View.VISIBLE : View.GONE);
            views.setViewVisibility(R.id.solodiary_fab_add, showAddBtn ? View.VISIBLE : View.GONE);
            float density = context.getResources().getDisplayMetrics().density;
            int bottomPadPx = Math.round(((showVoiceBtn || showAddBtn) ? 44 : 6) * density);
            views.setViewPadding(R.id.solodiary_widget_list, 0, 0, 0, bottomPadPx);

            // Bind Scrollable Activity List
            Intent serviceIntent = new Intent(context, SoloDiaryWidgetService.class);
            serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            serviceIntent.setData(Uri.parse(serviceIntent.toUri(Intent.URI_INTENT_SCHEME)));
            views.setRemoteAdapter(R.id.solodiary_widget_list, serviceIntent);
            views.setEmptyView(R.id.solodiary_widget_list, R.id.solodiary_widget_empty);

            // Wire Click Actions
            views.setOnClickPendingIntent(R.id.solodiary_header_user_pill, createMainPendingIntent(context, 200));

            PendingIntent widgetSettingsIntent = createWidgetNavPendingIntent(context, 201, "solodiary_widget_settings");
            views.setOnClickPendingIntent(R.id.solodiary_cog_btn, widgetSettingsIntent);

            PendingIntent profileIntent = createWidgetNavPendingIntent(context, 208, "profile_quickpop");
            views.setOnClickPendingIntent(R.id.solodiary_pill_space_container, profileIntent);

            PendingIntent todayIntent = createWidgetNavPendingIntent(context, 202, "today_points");
            views.setOnClickPendingIntent(R.id.solodiary_pill_pts, todayIntent);
            views.setOnClickPendingIntent(R.id.solodiary_progress_today_img, todayIntent);
            views.setOnClickPendingIntent(R.id.solodiary_badge_points, todayIntent);

            PendingIntent monthIntent = createWidgetNavPendingIntent(context, 203, "monthly_progress");
            views.setOnClickPendingIntent(R.id.solodiary_pill_percent, monthIntent);
            views.setOnClickPendingIntent(R.id.solodiary_progress_month_img, monthIntent);
            views.setOnClickPendingIntent(R.id.solodiary_target_row, monthIntent);

            PendingIntent dailyIntent = createWidgetNavPendingIntent(context, 204, "daily_activities");
            views.setOnClickPendingIntent(R.id.solodiary_date_row, dailyIntent);
            views.setOnClickPendingIntent(R.id.solodiary_badge_credit, dailyIntent);
            views.setOnClickPendingIntent(R.id.solodiary_badge_debit, dailyIntent);
            views.setOnClickPendingIntent(R.id.solodiary_widget_empty, dailyIntent);

            // ListView PendingIntentTemplate -> WidgetUrlActivity (handles attachment URL OR activity item scroll)
            Intent templateIntent = new Intent(context, WidgetUrlActivity.class);
            templateIntent.setData(Uri.parse("solodiary://widget/solodiary_item"));
            int templateFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                templateFlags |= PendingIntent.FLAG_MUTABLE;
            }
            PendingIntent templatePendingIntent = PendingIntent.getActivity(context, 205, templateIntent, templateFlags);
            views.setPendingIntentTemplate(R.id.solodiary_widget_list, templatePendingIntent);

            // Voice Fill FAB
            Intent voiceIntent = new Intent(context, MainActivity.class);
            voiceIntent.setAction("raj.solodiary.action.OPEN_VOICE_FILL");
            voiceIntent.putExtra("open_voice", true);
            voiceIntent.putExtra("action", "voice_fill");
            voiceIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            views.setOnClickPendingIntent(R.id.solodiary_fab_voice,
                    PendingIntent.getActivity(context, 206, voiceIntent, getImmutableFlags()));

            // Add Entry FAB
            Intent addIntent = new Intent(context, MainActivity.class);
            addIntent.setAction("raj.solodiary.action.OPEN_ADD_ENTRY");
            addIntent.putExtra("open_form", true);
            addIntent.putExtra("action", "add_entry");
            addIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            views.setOnClickPendingIntent(R.id.solodiary_fab_add,
                    PendingIntent.getActivity(context, 207, addIntent, getImmutableFlags()));

            appWidgetManager.updateAppWidget(appWidgetId, views);
            appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.solodiary_widget_list);
        } catch (Exception ignored) {
        }
    }

    private static PendingIntent createMainPendingIntent(Context context, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(Intent.ACTION_MAIN);
        intent.addCategory(Intent.CATEGORY_LAUNCHER);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, requestCode, intent, getImmutableFlags());
    }

    private static PendingIntent createWidgetNavPendingIntent(Context context, int requestCode, String target) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("raj.solodiary.action.WIDGET_NAV");
        intent.setData(Uri.parse("solodiary://widget/solodiary/" + target));
        intent.putExtra("widget_target", target);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, requestCode, intent, getImmutableFlags());
    }

    private static int getImmutableFlags() {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return flags;
    }
}
