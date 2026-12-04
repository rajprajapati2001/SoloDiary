package raj.solodiary.reactjs;

import android.app.PendingIntent;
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
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class TodayPointsWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_TODAY_POINTS = "today_points";
    public static final String KEY_TODAY_TARGET = "today_target";
    public static final String KEY_TODAY_DATE = "today_date";
    public static final String KEY_TODAY_PROGRESS = "today_progress";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateAppWidget(context, appWidgetManager, appWidgetId);
    }

    public static void updateAllWidgets(Context context) {
        try {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, TodayPointsWidgetProvider.class);
            int[] appWidgetIds = appWidgetManager.getAppWidgetIds(thisWidget);
            if (appWidgetIds != null && appWidgetIds.length > 0) {
                for (int id : appWidgetIds) {
                    updateAppWidget(context, appWidgetManager, id);
                }
            }
        } catch (Exception e) {
            // ignore
        }
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean isDark = WidgetThemeHelper.isDarkMode(context);

        int points = prefs.getInt(KEY_TODAY_POINTS, 0);
        int target = prefs.getInt(KEY_TODAY_TARGET, 100);
        int progress = prefs.getInt(KEY_TODAY_PROGRESS, target > 0 ? Math.min((points * 100) / target, 100) : 0);

        String defaultDate;
        try {
            SimpleDateFormat sdf = new SimpleDateFormat("dd MMM yy", Locale.ENGLISH);
            defaultDate = sdf.format(new Date());
        } catch (Exception e) {
            defaultDate = "07 Nov 26";
        }
        String storedDate = prefs.getString(KEY_TODAY_DATE, null);
        String dateText = defaultDate;
        if (storedDate != null && !storedDate.isEmpty()) {
            if (storedDate.length() <= 10 && !storedDate.toLowerCase().contains("today") && !storedDate.contains("202")) {
                dateText = storedDate;
            }
        }

        Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 145) : 145;
        int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 60) : 60;
        if (minWidthDp <= 0) minWidthDp = 145;
        if (minHeightDp <= 0) minHeightDp = 60;

        boolean isWide = minWidthDp >= 185;
        boolean isTall = minHeightDp >= 85;
        boolean isExtraTall = minHeightDp >= 135;

        float density = context.getResources().getDisplayMetrics().density;
        int hPad = Math.round((isWide ? 12 : 9) * density);
        int vPad = Math.round((isTall ? (isExtraTall ? 14 : 11) : 6) * density);

        float titleSp = isWide ? (isTall ? 15f : 13.5f) : (isTall ? 13f : 11.5f);
        float dateSp = isTall ? 11f : 9f;
        float digitalSp = isExtraTall ? 32f : (isTall ? 26f : 19f);
        float unitSp = isTall ? 11.5f : 9.5f;
        float metaSp = isTall ? 10.5f : 9f;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today_points);

        // Apply Dark / Light Theme
        views.setInt(R.id.widget_today_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
        views.setViewPadding(R.id.widget_today_content, hPad, vPad, hPad, vPad);

        views.setTextColor(R.id.widget_today_title, WidgetThemeHelper.getTitleColor(isDark));
        views.setTextColor(R.id.widget_today_date, WidgetThemeHelper.getSecondaryTextColor(isDark));
        views.setTextColor(R.id.widget_today_unit, WidgetThemeHelper.getMutedColor(isDark));
        views.setTextColor(R.id.widget_today_target_label, WidgetThemeHelper.getSecondaryTextColor(isDark));
        views.setTextColor(R.id.widget_today_percent, WidgetThemeHelper.getEmeraldAccentColor(isDark));

        views.setTextViewTextSize(R.id.widget_today_title, TypedValue.COMPLEX_UNIT_SP, titleSp);
        views.setTextViewTextSize(R.id.widget_today_date, TypedValue.COMPLEX_UNIT_SP, dateSp);
        views.setTextViewTextSize(R.id.widget_today_unit, TypedValue.COMPLEX_UNIT_SP, unitSp);
        views.setTextViewTextSize(R.id.widget_today_target_label, TypedValue.COMPLEX_UNIT_SP, metaSp);
        views.setTextViewTextSize(R.id.widget_today_percent, TypedValue.COMPLEX_UNIT_SP, metaSp);

        views.setTextViewText(R.id.widget_today_title, isWide ? "Today's Points" : "Today's Pts");
        views.setTextViewText(R.id.widget_today_date, dateText);

        int digitalColor = isDark ? Color.parseColor("#10B981") : Color.parseColor("#059669");
        Bitmap ptsBitmap = WidgetFontHelper.renderDigitalNumberBitmap(
                context,
                String.valueOf(points),
                digitalColor,
                digitalSp
        );
        if (ptsBitmap != null) {
            views.setImageViewBitmap(R.id.widget_today_points_val, ptsBitmap);
        }
        views.setTextViewText(R.id.widget_today_target_label, (isWide ? "Daily Target: " : "Target: ") + target + " pts");
        views.setTextViewText(R.id.widget_today_percent, progress + "%");

        int clampedProgress = Math.max(0, Math.min(progress, 100));
        if (isDark) {
            views.setViewVisibility(R.id.widget_today_progress_bar, View.VISIBLE);
            views.setViewVisibility(R.id.widget_today_progress_bar_light, View.GONE);
            views.setProgressBar(R.id.widget_today_progress_bar, 100, clampedProgress, false);
        } else {
            views.setViewVisibility(R.id.widget_today_progress_bar, View.GONE);
            views.setViewVisibility(R.id.widget_today_progress_bar_light, View.VISIBLE);
            views.setProgressBar(R.id.widget_today_progress_bar_light, 100, clampedProgress, false);
        }

        // Click to launch app to Homepage & scroll to Today's Points
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("raj.solodiary.action.WIDGET_NAV");
        intent.setData(Uri.parse("solodiary://widget/today_points"));
        intent.putExtra("widget_target", "today_points");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        PendingIntent pendingIntent = PendingIntent.getActivity(context, 101, intent, flags);
        views.setOnClickPendingIntent(R.id.widget_today_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
