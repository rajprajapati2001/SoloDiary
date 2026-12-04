package raj.solodiary.reactjs;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class CalendarWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_CALENDAR_DATA = "calendar_json";

    private static final int[] WEEKDAY_IDS = {
            R.id.widget_cal_wd_0, R.id.widget_cal_wd_1, R.id.widget_cal_wd_2,
            R.id.widget_cal_wd_3, R.id.widget_cal_wd_4, R.id.widget_cal_wd_5, R.id.widget_cal_wd_6
    };

    private static final int[] ROW_IDS = {
            R.id.widget_cal_row_0, R.id.widget_cal_row_1, R.id.widget_cal_row_2,
            R.id.widget_cal_row_3, R.id.widget_cal_row_4, R.id.widget_cal_row_5
    };

    private static final int[] CELL_IDS = {
            R.id.widget_cal_cell_0, R.id.widget_cal_cell_1, R.id.widget_cal_cell_2, R.id.widget_cal_cell_3, R.id.widget_cal_cell_4, R.id.widget_cal_cell_5, R.id.widget_cal_cell_6,
            R.id.widget_cal_cell_7, R.id.widget_cal_cell_8, R.id.widget_cal_cell_9, R.id.widget_cal_cell_10, R.id.widget_cal_cell_11, R.id.widget_cal_cell_12, R.id.widget_cal_cell_13,
            R.id.widget_cal_cell_14, R.id.widget_cal_cell_15, R.id.widget_cal_cell_16, R.id.widget_cal_cell_17, R.id.widget_cal_cell_18, R.id.widget_cal_cell_19, R.id.widget_cal_cell_20,
            R.id.widget_cal_cell_21, R.id.widget_cal_cell_22, R.id.widget_cal_cell_23, R.id.widget_cal_cell_24, R.id.widget_cal_cell_25, R.id.widget_cal_cell_26, R.id.widget_cal_cell_27,
            R.id.widget_cal_cell_28, R.id.widget_cal_cell_29, R.id.widget_cal_cell_30, R.id.widget_cal_cell_31, R.id.widget_cal_cell_32, R.id.widget_cal_cell_33, R.id.widget_cal_cell_34,
            R.id.widget_cal_cell_35, R.id.widget_cal_cell_36, R.id.widget_cal_cell_37, R.id.widget_cal_cell_38, R.id.widget_cal_cell_39, R.id.widget_cal_cell_40, R.id.widget_cal_cell_41
    };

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
            ComponentName thisWidget = new ComponentName(context, CalendarWidgetProvider.class);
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
        String rawJson = prefs.getString(KEY_CALENDAR_DATA, "");

        Calendar now = Calendar.getInstance();
        int calYear = now.get(Calendar.YEAR);
        int calMonth = now.get(Calendar.MONTH) + 1;
        int daysInMonth = now.getActualMaximum(Calendar.DAY_OF_MONTH);
        int todayDay = now.get(Calendar.DAY_OF_MONTH);
        Calendar firstDayCal = (Calendar) now.clone();
        firstDayCal.set(Calendar.DAY_OF_MONTH, 1);
        int firstDayOfWeek = firstDayCal.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;

        String monthName;
        try {
            monthName = new SimpleDateFormat("MMMM yyyy", Locale.getDefault()).format(now.getTime());
        } catch (Exception e) {
            monthName = "This Month";
        }
        int monthPoints = 0;
        JSONObject daysObj = new JSONObject();

        try {
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject data = new JSONObject(rawJson);
                calYear = data.optInt("year", calYear);
                calMonth = data.optInt("month", calMonth);
                String parsedMonth = data.optString("monthName", "");
                if (!parsedMonth.isEmpty()) monthName = parsedMonth;
                daysInMonth = data.optInt("daysInMonth", daysInMonth);
                firstDayOfWeek = data.optInt("firstDayOfWeek", firstDayOfWeek);
                todayDay = data.optInt("todayDay", todayDay);
                monthPoints = data.optInt("monthPoints", 0);
                JSONObject parsedDays = data.optJSONObject("days");
                if (parsedDays != null) {
                    daysObj = parsedDays;
                }
            }
        } catch (Exception e) {
            // Fallback to current calendar defaults
        }

        int rows = (int) Math.ceil((firstDayOfWeek + daysInMonth) / 7.0);
        if (rows < 4) rows = 4;
        if (rows > 6) rows = 6;

        Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280) : 280;
        int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 125) : 125;
        if (minWidthDp <= 0) minWidthDp = 280;
        if (minHeightDp <= 0) minHeightDp = 125;

        boolean isTall = minHeightDp >= 165;
        float density = context.getResources().getDisplayMetrics().density;
        int hPad = Math.round((isTall ? 12 : 10) * density);
        int vPad = Math.round((isTall ? 11 : 8) * density);

        float contentW = Math.max(185f, minWidthDp - (isTall ? 34f : 28f));
        float contentH = Math.max(58f, minHeightDp - (isTall ? 74f : 58f));
        float scale = 2.5f;
        int bmpW = Math.max(520, Math.min(980, Math.round(contentW * scale)));
        int bmpH = Math.max(180, Math.min(840, Math.round(bmpW * (contentH / contentW))));

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_calendar);
        views.setInt(R.id.widget_calendar_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
        views.setViewPadding(R.id.widget_calendar_content, hPad, vPad, hPad, vPad);
        views.setInt(R.id.widget_calendar_box, "setBackgroundResource", isDark ? R.drawable.widget_item_bg : R.drawable.widget_item_bg_light);
        views.setTextColor(R.id.widget_calendar_title, WidgetThemeHelper.getTitleColor(isDark));
        views.setTextColor(R.id.widget_calendar_points, WidgetThemeHelper.getBlueAccentColor(isDark));
        int wdColor = WidgetThemeHelper.getSecondaryTextColor(isDark);
        for (int wdId : WEEKDAY_IDS) {
            views.setTextColor(wdId, wdColor);
        }

        views.setTextViewText(R.id.widget_calendar_title, monthName);
        String ptsStr = (monthPoints > 0 ? "+" : "") + NumberFormat.getIntegerInstance(Locale.getDefault()).format(monthPoints) + " pts";
        views.setTextViewText(R.id.widget_calendar_points, ptsStr);

        Bitmap bitmap = renderCalendarTilesBitmap(daysInMonth, firstDayOfWeek, todayDay, rows, daysObj, bmpW, bmpH, isDark);
        if (bitmap != null) {
            views.setImageViewBitmap(R.id.widget_calendar_img, bitmap);
        }

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        // Header tap -> Homepage & scroll to CalendarView
        Intent headerIntent = new Intent(context, MainActivity.class);
        headerIntent.setAction("raj.solodiary.action.WIDGET_NAV");
        headerIntent.setData(Uri.parse("solodiary://widget/calendar_view"));
        headerIntent.putExtra("widget_target", "calendar_view");
        headerIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent headerPending = PendingIntent.getActivity(context, 106, headerIntent, flags);
        views.setOnClickPendingIntent(R.id.widget_calendar_header, headerPending);

        // Configure visible rows & per-date click targets
        for (int r = 0; r < 6; r++) {
            views.setViewVisibility(ROW_IDS[r], r < rows ? View.VISIBLE : View.GONE);
        }

        int totalSlots = rows * 7;
        for (int slot = 0; slot < totalSlots; slot++) {
            int day = slot - firstDayOfWeek + 1;
            if (day >= 1 && day <= daysInMonth) {
                String dateStr = String.format(Locale.US, "%04d-%02d-%02d", calYear, calMonth, day);
                Intent dayIntent = new Intent(context, MainActivity.class);
                dayIntent.setAction("raj.solodiary.action.WIDGET_NAV");
                dayIntent.setData(Uri.parse("solodiary://widget/calendar_date/" + dateStr));
                dayIntent.putExtra("widget_target", "calendar_date");
                dayIntent.putExtra("date", dateStr);
                dayIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

                PendingIntent dayPending = PendingIntent.getActivity(context, 2000 + day, dayIntent, flags);
                views.setOnClickPendingIntent(CELL_IDS[slot], dayPending);
            } else {
                views.setOnClickPendingIntent(CELL_IDS[slot], headerPending);
            }
        }

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static Bitmap renderCalendarTilesBitmap(int daysInMonth, int firstDayOfWeek, int todayDay, int rows, JSONObject daysObj, int width, int height, boolean isDark) {
        try {
            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            int cols = 7;
            float cellStepX = (float) width / cols;
            float cellStepY = (float) height / rows;
            float gap = Math.max(3.5f, Math.min(8f, Math.min(cellStepX, cellStepY) * 0.12f));
            float tileW = cellStepX - gap;
            float tileH = cellStepY - gap;
            float tileRadius = Math.max(5f, Math.min(14f, Math.min(tileW, tileH) * 0.22f));

            Paint tilePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            Paint tileStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            tileStrokePaint.setStyle(Paint.Style.STROKE);
            tileStrokePaint.setStrokeWidth(2f);

            Paint dayTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            dayTextPaint.setTextAlign(Paint.Align.CENTER);
            dayTextPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));

            boolean showBadge = tileH >= 40f;
            float dayFontSize = showBadge
                    ? Math.max(15f, Math.min(24f, tileH * 0.36f))
                    : Math.max(15f, Math.min(24f, tileH * 0.56f));
            dayTextPaint.setTextSize(dayFontSize);

            Paint badgeBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            Paint badgeTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            badgeTextPaint.setTextAlign(Paint.Align.CENTER);
            badgeTextPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
            float badgeFontSize = Math.max(10f, Math.min(16f, tileH * 0.25f));
            badgeTextPaint.setTextSize(badgeFontSize);

            for (int day = 1; day <= daysInMonth; day++) {
                int slot = firstDayOfWeek + (day - 1);
                int col = slot % 7;
                int row = slot / 7;

                float left = (col * cellStepX) + (gap / 2f);
                float top = (row * cellStepY) + (gap / 2f);
                RectF tileRect = new RectF(left, top, left + tileW, top + tileH);

                int pts = 0;
                int goals = 0;
                JSONObject dayObj = daysObj.optJSONObject(String.valueOf(day));
                if (dayObj != null) {
                    pts = dayObj.optInt("p", 0);
                    goals = dayObj.optInt("g", 0);
                }

                boolean isToday = (day == todayDay);
                boolean hasGoal = (goals > 0);

                if (isToday) {
                    tilePaint.setColor(Color.parseColor("#2563EB"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tilePaint);
                    tileStrokePaint.setColor(Color.parseColor(isDark ? "#60A5FA" : "#1D4ED8"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tileStrokePaint);
                    dayTextPaint.setColor(Color.WHITE);
                } else if (hasGoal) {
                    tilePaint.setColor(isDark ? Color.argb(135, 16, 185, 129) : Color.parseColor("#10B981"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tilePaint);
                    tileStrokePaint.setColor(Color.parseColor(isDark ? "#34D399" : "#059669"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tileStrokePaint);
                    dayTextPaint.setColor(Color.WHITE);
                } else if (pts != 0) {
                    tilePaint.setColor(Color.parseColor(isDark ? "#1E293B" : "#FFFFFF"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tilePaint);
                    if (!isDark) {
                        tileStrokePaint.setColor(Color.parseColor("#E2E8F0"));
                        canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tileStrokePaint);
                    }
                    dayTextPaint.setColor(Color.parseColor(isDark ? "#E2E8F0" : "#1E293B"));
                } else {
                    tilePaint.setColor(Color.parseColor(isDark ? "#141E33" : "#F1F5F9"));
                    canvas.drawRoundRect(tileRect, tileRadius, tileRadius, tilePaint);
                    dayTextPaint.setColor(Color.parseColor(isDark ? "#94A3B8" : "#64748B"));
                }

                float centerX = left + (tileW / 2f);
                Paint.FontMetrics dayFm = dayTextPaint.getFontMetrics();

                if (pts != 0 && showBadge) {
                    float dayCenterY = top + (tileH * 0.36f);
                    float dayBaseline = dayCenterY - ((dayFm.ascent + dayFm.descent) / 2f);
                    canvas.drawText(String.valueOf(day), centerX, dayBaseline, dayTextPaint);

                    String ptsText = (pts > 0 ? "+" : "") + pts;
                    float badgeTextW = badgeTextPaint.measureText(ptsText);
                    float pillW = Math.min(tileW - 6f, badgeTextW + 10f);
                    float pillH = Math.max(14f, tileH * 0.28f);
                    float pillCenterY = top + (tileH * 0.72f);
                    RectF pillRect = new RectF(
                            centerX - (pillW / 2f),
                            pillCenterY - (pillH / 2f),
                            centerX + (pillW / 2f),
                            pillCenterY + (pillH / 2f)
                    );

                    if (isToday || hasGoal) {
                        badgeBgPaint.setColor(Color.argb(55, 255, 255, 255));
                        badgeTextPaint.setColor(Color.WHITE);
                    } else if (pts < 0) {
                        badgeBgPaint.setColor(Color.parseColor(isDark ? "#7F1D1D" : "#FEE2E2"));
                        badgeTextPaint.setColor(Color.parseColor(isDark ? "#FCA5A5" : "#DC2626"));
                    } else {
                        badgeBgPaint.setColor(Color.parseColor(isDark ? "#1E3A8A" : "#DBEAFE"));
                        badgeTextPaint.setColor(Color.parseColor(isDark ? "#93C5FD" : "#2563EB"));
                    }
                    canvas.drawRoundRect(pillRect, 6f, 6f, badgeBgPaint);

                    Paint.FontMetrics bFm = badgeTextPaint.getFontMetrics();
                    float bBaseline = pillCenterY - ((bFm.ascent + bFm.descent) / 2f);
                    canvas.drawText(ptsText, centerX, bBaseline, badgeTextPaint);
                } else {
                    float dayCenterY = top + (tileH / 2f);
                    float dayBaseline = dayCenterY - ((dayFm.ascent + dayFm.descent) / 2f);
                    canvas.drawText(String.valueOf(day), centerX, dayBaseline, dayTextPaint);
                }
            }

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }
}
