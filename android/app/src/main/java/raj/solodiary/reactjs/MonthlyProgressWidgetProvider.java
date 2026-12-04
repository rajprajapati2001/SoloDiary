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

public class MonthlyProgressWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_MONTH_POINTS = "month_points";
    public static final String KEY_MONTH_TARGET = "month_target";
    public static final String KEY_MONTH_NAME = "month_name";
    public static final String KEY_MONTH_PROGRESS = "month_progress";
    public static final String KEY_MONTH_SPACE_NAME = "month_space_name";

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
            ComponentName thisWidget = new ComponentName(context, MonthlyProgressWidgetProvider.class);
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

        int points = prefs.getInt(KEY_MONTH_POINTS, 0);
        int target = prefs.getInt(KEY_MONTH_TARGET, 3000);
        int progress = prefs.getInt(KEY_MONTH_PROGRESS, target > 0 ? Math.min((points * 100) / target, 100) : 0);
        String spaceName = prefs.getString(KEY_MONTH_SPACE_NAME, "Zero-G Cadence");

        String defaultMonth;
        try {
            SimpleDateFormat sdf = new SimpleDateFormat("MMMM yyyy", Locale.getDefault());
            defaultMonth = sdf.format(new Date());
        } catch (Exception e) {
            defaultMonth = "This Month";
        }
        String monthText = prefs.getString(KEY_MONTH_NAME, defaultMonth);

        Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 145) : 145;
        int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 60) : 60;
        if (minWidthDp <= 0) minWidthDp = 145;
        if (minHeightDp <= 0) minHeightDp = 60;

        boolean isWide = minWidthDp >= 190;
        boolean isTall = minHeightDp >= 85;
        boolean isExtraTall = minHeightDp >= 135;

        float density = context.getResources().getDisplayMetrics().density;
        int hPad = Math.round((isWide ? 12 : 9) * density);
        int vPad = Math.round((isTall ? (isExtraTall ? 14 : 11) : 6) * density);

        float titleSp = isWide ? (isTall ? 15f : 13.5f) : (isTall ? 13f : 11.5f);
        float dateSp = isTall ? 11f : 9f;
        float digitalSp = isExtraTall ? 32f : (isTall ? 26f : 19f);
        float unitSp = isTall ? 12f : 10f;
        float metaSp = isTall ? 10.5f : 9f;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_monthly_progress);

        // Apply Dark / Light Theme
        views.setInt(R.id.widget_monthly_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
        views.setViewPadding(R.id.widget_monthly_content, hPad, vPad, hPad, vPad);

        views.setTextColor(R.id.widget_monthly_title, WidgetThemeHelper.getTitleColor(isDark));
        views.setTextColor(R.id.widget_monthly_date, WidgetThemeHelper.getSecondaryTextColor(isDark));
        views.setTextColor(R.id.widget_monthly_unit, WidgetThemeHelper.getMutedColor(isDark));
        views.setTextColor(R.id.widget_monthly_target_label, WidgetThemeHelper.getSecondaryTextColor(isDark));
        views.setTextColor(R.id.widget_monthly_dot, WidgetThemeHelper.getMutedColor(isDark));
        views.setTextColor(R.id.widget_monthly_space_name, WidgetThemeHelper.getBlueAccentColor(isDark));
        views.setTextColor(R.id.widget_monthly_points_label, WidgetThemeHelper.getBlueAccentColor(isDark));

        views.setTextViewTextSize(R.id.widget_monthly_title, TypedValue.COMPLEX_UNIT_SP, titleSp);
        views.setTextViewTextSize(R.id.widget_monthly_date, TypedValue.COMPLEX_UNIT_SP, dateSp);
        views.setTextViewTextSize(R.id.widget_monthly_unit, TypedValue.COMPLEX_UNIT_SP, unitSp);
        views.setTextViewTextSize(R.id.widget_monthly_target_label, TypedValue.COMPLEX_UNIT_SP, metaSp);
        views.setTextViewTextSize(R.id.widget_monthly_dot, TypedValue.COMPLEX_UNIT_SP, metaSp);
        views.setTextViewTextSize(R.id.widget_monthly_space_name, TypedValue.COMPLEX_UNIT_SP, metaSp);
        views.setTextViewTextSize(R.id.widget_monthly_points_label, TypedValue.COMPLEX_UNIT_SP, metaSp);

        views.setTextViewText(R.id.widget_monthly_title, isWide ? "Monthly Progress" : "Monthly");
        views.setTextViewText(R.id.widget_monthly_date, monthText);

        int digitalColor = isDark ? Color.parseColor("#3B82F6") : Color.parseColor("#2563EB");
        Bitmap pctBitmap = WidgetFontHelper.renderDigitalNumberBitmap(
                context,
                String.valueOf(progress),
                digitalColor,
                digitalSp
        );
        if (pctBitmap != null) {
            views.setImageViewBitmap(R.id.widget_monthly_percent_val, pctBitmap);
        }

        String formattedTarget = String.format(Locale.getDefault(), "%,d", target);
        String formattedPoints = String.format(Locale.getDefault(), "%,d", points);
        views.setTextViewText(R.id.widget_monthly_target_label, isWide ? ("Target: " + formattedTarget + " pts") : ("T: " + formattedTarget));
        views.setTextViewText(R.id.widget_monthly_space_name, spaceName);
        views.setTextViewText(R.id.widget_monthly_points_label, formattedPoints + " pts");

        int clampedProgress = Math.max(0, Math.min(progress, 100));
        if (isDark) {
            views.setViewVisibility(R.id.widget_monthly_progress_bar, View.VISIBLE);
            views.setViewVisibility(R.id.widget_monthly_progress_bar_light, View.GONE);
            views.setProgressBar(R.id.widget_monthly_progress_bar, 100, clampedProgress, false);
        } else {
            views.setViewVisibility(R.id.widget_monthly_progress_bar, View.GONE);
            views.setViewVisibility(R.id.widget_monthly_progress_bar_light, View.VISIBLE);
            views.setProgressBar(R.id.widget_monthly_progress_bar_light, 100, clampedProgress, false);
        }

        // Click to launch app to Homepage & scroll to Monthly Progress
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("raj.solodiary.action.WIDGET_NAV");
        intent.setData(Uri.parse("solodiary://widget/monthly_progress"));
        intent.putExtra("widget_target", "monthly_progress");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        PendingIntent pendingIntent = PendingIntent.getActivity(context, 102, intent, flags);
        views.setOnClickPendingIntent(R.id.widget_monthly_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
