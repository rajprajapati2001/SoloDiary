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
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class HeatMapWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_HEATMAP_DATA = "heatmap_json";

    private static final String ACTION_HEATMAP_PREV = "raj.solodiary.reactjs.ACTION_HEATMAP_PREV";
    private static final String ACTION_HEATMAP_NEXT = "raj.solodiary.reactjs.ACTION_HEATMAP_NEXT";
    private static final String KEY_START_WEEK_PREFIX = "heatmap_start_week_";
    private static final String KEY_YEAR_PREFIX = "heatmap_year_";

    private static final String[] MONTH_NAMES = {
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    };
    private static final String[] WEEK_LETTERS = {"M", "T", "W", "T", "F", "S", "S"};

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null) {
            String action = intent.getAction();
            if (ACTION_HEATMAP_PREV.equals(action) || ACTION_HEATMAP_NEXT.equals(action)) {
                int deltaDir = ACTION_HEATMAP_PREV.equals(action) ? -1 : 1;
                int appWidgetId = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
                if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID && intent.getData() != null) {
                    try {
                        String lastSeg = intent.getData().getLastPathSegment();
                        if (lastSeg != null) {
                            appWidgetId = Integer.parseInt(lastSeg);
                        }
                    } catch (Exception ignored) {
                    }
                }

                AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
                if (appWidgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                    stepAndRenderWidget(context, appWidgetManager, appWidgetId, deltaDir);
                } else {
                    ComponentName thisWidget = new ComponentName(context, HeatMapWidgetProvider.class);
                    int[] ids = appWidgetManager.getAppWidgetIds(thisWidget);
                    if (ids != null) {
                        for (int id : ids) {
                            stepAndRenderWidget(context, appWidgetManager, id, deltaDir);
                        }
                    }
                }
                return;
            }
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
        super.onUpdate(context, appWidgetManager, appWidgetIds);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateAppWidget(context, appWidgetManager, appWidgetId);
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        super.onDeleted(context, appWidgetIds);
        if (appWidgetIds == null) return;
        try {
            SharedPreferences.Editor editor = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit();
            for (int id : appWidgetIds) {
                editor.remove(KEY_START_WEEK_PREFIX + id);
                editor.remove(KEY_YEAR_PREFIX + id);
            }
            editor.apply();
        } catch (Exception ignored) {
        }
    }

    public static void updateAllWidgets(Context context) {
        try {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName thisWidget = new ComponentName(context, HeatMapWidgetProvider.class);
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

    private static void stepAndRenderWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId, int deltaDir) {
        updateAppWidgetInternal(context, appWidgetManager, appWidgetId, deltaDir);
    }

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        updateAppWidgetInternal(context, appWidgetManager, appWidgetId, 0);
    }

    private static void updateAppWidgetInternal(Context context, AppWidgetManager appWidgetManager, int appWidgetId, int stepDir) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean isDark = WidgetThemeHelper.isDarkMode(context);
            String rawJson = prefs.getString(KEY_HEATMAP_DATA, "");

            Calendar now = Calendar.getInstance();
            int year = now.get(Calendar.YEAR);
            int daysInYear = now.getActualMaximum(Calendar.DAY_OF_YEAR);
            int activeDays = 0;
            String todayStr = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now.getTime());
            JSONObject cellsObj = new JSONObject();

            try {
                if (rawJson != null && !rawJson.isEmpty()) {
                    JSONObject data = new JSONObject(rawJson);
                    year = data.optInt("year", year);
                    daysInYear = data.optInt("daysInYear", daysInYear);
                    activeDays = data.optInt("activeDays", 0);
                    String t = data.optString("todayStr", "");
                    if (!t.isEmpty()) todayStr = t;
                    JSONObject parsedCells = data.optJSONObject("cells");
                    if (parsedCells != null) {
                        cellsObj = parsedCells;
                    }
                }
            } catch (Exception ignored) {
            }

            Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
            int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 290) : 290;
            int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 120) : 120;
            if (minWidthDp <= 0) minWidthDp = 290;
            if (minHeightDp <= 0) minHeightDp = 120;

            float contentW = Math.max(200f, minWidthDp - 24f);
            float contentH = Math.max(58f, minHeightDp - 60f);
            float scale = 2.6f;
            int bmpW = Math.max(560, Math.min(1040, Math.round(contentW * scale)));
            int bmpH = Math.max(170, Math.min(620, Math.round(bmpW * (contentH / contentW))));

            Calendar jan1 = Calendar.getInstance();
            jan1.set(year, Calendar.JANUARY, 1, 0, 0, 0);
            jan1.set(Calendar.MILLISECOND, 0);
            int jan1OffsetMon = (jan1.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            Calendar gridStart = (Calendar) jan1.clone();
            gridStart.add(Calendar.DAY_OF_YEAR, -jan1OffsetMon);

            int totalWeeks = computeTotalWeeks(year, gridStart);
            int todayWeekIdx = computeTodayWeekIndex(gridStart, todayStr, totalWeeks);

            // Calculate exact square-cell geometry so colsFit matches bitmap layout 1:1
            float padX = 14f;
            float padTop = 10f;
            float padBottom = 10f;
            float monthBarH = Math.max(20f, Math.min(30f, bmpH * 0.14f));
            float gridAvailH = bmpH - padTop - monthBarH - padBottom;
            float stepY = gridAvailH / 7f;
            float weekdayColW = Math.max(22f, Math.min(34f, stepY * 1.15f));
            float gridAvailW = bmpW - (padX * 2f) - weekdayColW - 6f;

            int colsFit = Math.max(8, Math.min(totalWeeks, (int) Math.floor(gridAvailW / stepY)));
            int maxStart = Math.max(0, totalWeeks - colsFit);
            int defaultTodayStart = Math.max(0, Math.min(maxStart, todayWeekIdx - Math.round(colsFit * 0.65f)));

            int savedYear = prefs.getInt(KEY_YEAR_PREFIX + appWidgetId, -1);
            int savedStart = prefs.getInt(KEY_START_WEEK_PREFIX + appWidgetId, -1);

            int startWeek;
            if (savedYear != year || savedStart < 0) {
                startWeek = defaultTodayStart;
            } else {
                startWeek = Math.max(0, Math.min(maxStart, savedStart));
            }

            if (stepDir != 0) {
                int stepWeeks = Math.max(4, Math.min(8, Math.round(colsFit / 4f)));
                startWeek = Math.max(0, Math.min(maxStart, startWeek + (stepDir * stepWeeks)));
                prefs.edit()
                        .putInt(KEY_YEAR_PREFIX + appWidgetId, year)
                        .putInt(KEY_START_WEEK_PREFIX + appWidgetId, startWeek)
                        .apply();
            } else if (savedYear != year) {
                prefs.edit()
                        .putInt(KEY_YEAR_PREFIX + appWidgetId, year)
                        .putInt(KEY_START_WEEK_PREFIX + appWidgetId, -1)
                        .apply();
            }

            boolean canGoPrev = startWeek > 0;
            boolean canGoNext = startWeek < maxStart;

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_heatmap);

            // Apply Dark / Light Theme
            views.setInt(R.id.widget_heatmap_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
            views.setInt(R.id.widget_heatmap_summary, "setBackgroundResource",
                    isDark ? R.drawable.widget_badge_indigo_bg : R.drawable.widget_badge_indigo_bg_light);
            views.setInt(R.id.widget_heatmap_nav_pill, "setBackgroundResource",
                    isDark ? R.drawable.widget_nav_pill_bg : R.drawable.widget_nav_pill_bg_light);

            views.setTextColor(R.id.widget_heatmap_title, WidgetThemeHelper.getTitleColor(isDark));
            views.setTextColor(R.id.widget_heatmap_summary, Color.parseColor(isDark ? "#A5B4FC" : "#4F46E5"));

            int activeNavColor = Color.parseColor(isDark ? "#E2E8F0" : "#1E293B");
            int disabledNavColor = Color.parseColor(isDark ? "#475569" : "#CBD5E1");
            views.setTextColor(R.id.widget_heatmap_prev, canGoPrev ? activeNavColor : disabledNavColor);
            views.setTextColor(R.id.widget_heatmap_nav_divider, Color.parseColor(isDark ? "#334155" : "#CBD5E1"));
            views.setTextColor(R.id.widget_heatmap_next, canGoNext ? activeNavColor : disabledNavColor);

            views.setTextViewText(R.id.widget_heatmap_title, year + " HeatMap");
            views.setTextViewText(R.id.widget_heatmap_summary, activeDays + "/" + daysInYear + " day");

            Bitmap bitmap = renderHeatMapBitmap(
                    year,
                    gridStart,
                    startWeek,
                    colsFit,
                    todayStr,
                    cellsObj,
                    bmpW,
                    bmpH,
                    isDark
            );
            if (bitmap != null) {
                views.setImageViewBitmap(R.id.widget_heatmap_img, bitmap);
            }

            // Launch app to QuickPop Profile & scroll to HeatMap on title, day counter, or heatmap grid tap
            Intent launchIntent = new Intent(context, MainActivity.class);
            launchIntent.setAction("raj.solodiary.action.WIDGET_NAV");
            launchIntent.setData(Uri.parse("solodiary://widget/heatmap_quickpop"));
            launchIntent.putExtra("widget_target", "heatmap_quickpop");
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

            int baseFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                baseFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent launchPending = PendingIntent.getActivity(context, 108, launchIntent, baseFlags);
            views.setOnClickPendingIntent(R.id.widget_heatmap_title_group, launchPending);
            views.setOnClickPendingIntent(R.id.widget_heatmap_summary, launchPending);
            views.setOnClickPendingIntent(R.id.widget_heatmap_img, launchPending);

            // Top-Right Horizontal Navigation (< | >) PendingIntents with unique Data URIs
            Intent prevIntent = new Intent(context, HeatMapWidgetProvider.class);
            prevIntent.setPackage(context.getPackageName());
            prevIntent.setAction(ACTION_HEATMAP_PREV);
            prevIntent.setData(Uri.parse("solodiary://widget/heatmap/prev/" + appWidgetId));
            prevIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            PendingIntent prevPending = PendingIntent.getBroadcast(context, 4100 + appWidgetId * 2, prevIntent, baseFlags);
            views.setOnClickPendingIntent(R.id.widget_heatmap_prev, prevPending);

            Intent nextIntent = new Intent(context, HeatMapWidgetProvider.class);
            nextIntent.setPackage(context.getPackageName());
            nextIntent.setAction(ACTION_HEATMAP_NEXT);
            nextIntent.setData(Uri.parse("solodiary://widget/heatmap/next/" + appWidgetId));
            nextIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            PendingIntent nextPending = PendingIntent.getBroadcast(context, 4100 + appWidgetId * 2 + 1, nextIntent, baseFlags);
            views.setOnClickPendingIntent(R.id.widget_heatmap_next, nextPending);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        } catch (Exception e) {
            // ignore
        }
    }

    private static int computeTotalWeeks(int year, Calendar gridStart) {
        Calendar probe = (Calendar) gridStart.clone();
        int weeks = 0;
        for (int w = 0; w < 54; w++) {
            if (w > 0 && probe.get(Calendar.YEAR) > year) break;
            boolean hasDay = false;
            for (int d = 0; d < 7; d++) {
                if (probe.get(Calendar.YEAR) == year) hasDay = true;
                probe.add(Calendar.DAY_OF_YEAR, 1);
            }
            if (!hasDay && w > 0) break;
            weeks++;
        }
        return Math.max(52, weeks);
    }

    private static int computeTodayWeekIndex(Calendar gridStart, String todayStr, int totalWeeks) {
        try {
            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            Calendar runner = (Calendar) gridStart.clone();
            for (int w = 0; w < totalWeeks; w++) {
                for (int d = 0; d < 7; d++) {
                    if (isoFmt.format(runner.getTime()).equals(todayStr)) {
                        return w;
                    }
                    runner.add(Calendar.DAY_OF_YEAR, 1);
                }
            }
        } catch (Exception ignored) {
        }
        int m = Calendar.getInstance().get(Calendar.MONTH);
        return Math.max(0, Math.min(totalWeeks - 1, Math.round((m / 11f) * (totalWeeks - 1))));
    }

    private static Bitmap renderHeatMapBitmap(
            int year,
            Calendar gridStart,
            int startWeek,
            int colsFit,
            String todayStr,
            JSONObject cellsObj,
            int width,
            int height,
            boolean isDark
    ) {
        try {
            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            // Inner container matching CalendarWidgetProvider & LineGraphWidgetProvider
            RectF container = new RectF(1f, 1f, width - 1f, height - 1f);
            float containerRadius = 18f;

            Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            bgPaint.setColor(Color.parseColor(isDark ? "#0F172A" : "#F8FAFC"));
            canvas.drawRoundRect(container, containerRadius, containerRadius, bgPaint);

            Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            borderPaint.setColor(Color.parseColor(isDark ? "#334155" : "#E2E8F0"));
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(2f);
            canvas.drawRoundRect(container, containerRadius, containerRadius, borderPaint);

            float padX = 14f;
            float padTop = 10f;
            float padBottom = 10f;
            float monthBarH = Math.max(20f, Math.min(30f, height * 0.14f));
            float gridAvailH = height - padTop - monthBarH - padBottom;
            float stepY = gridAvailH / 7f;

            float weekdayColW = Math.max(22f, Math.min(34f, stepY * 1.15f));
            float gridAvailW = width - (padX * 2f) - weekdayColW - 6f;
            float stepX = stepY;
            float usedGridW = colsFit * stepX;
            float gridStartX = padX + weekdayColW + 6f + Math.max(0f, (gridAvailW - usedGridW) / 2f);

            float sqSize = Math.max(8f, stepY * 0.78f);
            float colOffset = Math.max(0f, (stepX - sqSize) / 2f);
            float rowOffset = Math.max(0f, (stepY - sqSize) / 2f);
            float gridStartY = padTop + monthBarH + rowOffset;
            float cellRadius = Math.max(3f, sqSize * 0.24f);

            // Left Pinned M..S Weekday Labels
            Paint weekPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            weekPaint.setColor(Color.parseColor(isDark ? "#94A3B8" : "#64748B"));
            weekPaint.setTextAlign(Paint.Align.CENTER);
            weekPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
            weekPaint.setTextSize(Math.max(11f, Math.min(18f, sqSize * 0.72f)));
            Paint.FontMetrics weekFm = weekPaint.getFontMetrics();
            float weekCenterX = padX + (weekdayColW / 2f);

            for (int d = 0; d < 7; d++) {
                float cellCenterY = gridStartY + (d * stepY) + (sqSize / 2f);
                float baselineY = cellCenterY - ((weekFm.ascent + weekFm.descent) / 2f);
                canvas.drawText(WEEK_LETTERS[d], weekCenterX, baselineY, weekPaint);
            }

            // Month Labels
            Paint monthPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            monthPaint.setColor(Color.parseColor(isDark ? "#818CF8" : "#4F46E5"));
            monthPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
            monthPaint.setTextSize(Math.max(13f, Math.min(20f, monthBarH * 0.72f)));
            Paint.FontMetrics monthFm = monthPaint.getFontMetrics();
            float monthBaselineY = padTop + (monthBarH / 2f) - ((monthFm.ascent + monthFm.descent) / 2f);

            Paint cellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            Paint todayStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            todayStrokePaint.setColor(Color.parseColor(isDark ? "#38BDF8" : "#2563EB"));
            todayStrokePaint.setStyle(Paint.Style.STROKE);
            todayStrokePaint.setStrokeWidth(Math.max(2f, sqSize * 0.16f));

            int colorEmpty = Color.parseColor(isDark ? "#1E293B" : "#E2E8F0");
            int colorIndigoLow = Color.parseColor(isDark ? "#312E81" : "#C7D2FE");
            int colorIndigoMed = Color.parseColor(isDark ? "#4F46E5" : "#818CF8");
            int colorIndigoHigh = Color.parseColor(isDark ? "#6366F1" : "#6366F1");
            int colorIndigoFull = Color.parseColor(isDark ? "#818CF8" : "#4338CA");
            int colorGoalLow = Color.parseColor(isDark ? "#059669" : "#34D399");
            int colorGoalFull = Color.parseColor(isDark ? "#10B981" : "#059669");

            Calendar runner = (Calendar) gridStart.clone();
            runner.add(Calendar.DAY_OF_YEAR, startWeek * 7);
            SimpleDateFormat isoFmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);

            int[] colFirstMonth = new int[colsFit];
            boolean[] colHasFirstDay = new boolean[colsFit];
            float[] colXs = new float[colsFit];

            for (int v = 0; v < colsFit; v++) {
                float colX = gridStartX + (v * stepX) + colOffset;
                colXs[v] = colX;
                int weekFirstInYearMonth = -1;
                boolean weekHasFirstOfMonth = false;

                for (int d = 0; d < 7; d++) {
                    int cYear = runner.get(Calendar.YEAR);
                    int cMonth = runner.get(Calendar.MONTH);
                    int cDom = runner.get(Calendar.DAY_OF_MONTH);
                    String dateStr = isoFmt.format(runner.getTime());

                    if (cYear == year) {
                        if (weekFirstInYearMonth == -1) weekFirstInYearMonth = cMonth;
                        if (cDom == 1) {
                            weekHasFirstOfMonth = true;
                            weekFirstInYearMonth = cMonth;
                        }

                        int pts = 0;
                        int goals = 0;
                        JSONObject cellObj = cellsObj != null ? cellsObj.optJSONObject(dateStr) : null;
                        if (cellObj != null) {
                            pts = cellObj.optInt("p", 0);
                            goals = cellObj.optInt("g", 0);
                        }

                        if (goals > 0) {
                            cellPaint.setColor(pts >= 50 ? colorGoalFull : colorGoalLow);
                        } else if (pts <= 0) {
                            cellPaint.setColor(colorEmpty);
                        } else if (pts < 30) {
                            cellPaint.setColor(colorIndigoLow);
                        } else if (pts < 60) {
                            cellPaint.setColor(colorIndigoMed);
                        } else if (pts < 100) {
                            cellPaint.setColor(colorIndigoHigh);
                        } else {
                            cellPaint.setColor(colorIndigoFull);
                        }

                        float rowY = gridStartY + (d * stepY);
                        RectF cellRect = new RectF(colX, rowY, colX + sqSize, rowY + sqSize);
                        canvas.drawRoundRect(cellRect, cellRadius, cellRadius, cellPaint);

                        if (dateStr.equals(todayStr)) {
                            canvas.drawRoundRect(cellRect, cellRadius, cellRadius, todayStrokePaint);
                        }
                    }

                    runner.add(Calendar.DAY_OF_YEAR, 1);
                }

                colFirstMonth[v] = weekFirstInYearMonth;
                colHasFirstDay[v] = weekHasFirstOfMonth;
            }

            // Draw non-overlapping month labels across visible columns
            float minLabelGap = monthPaint.measureText("Aug ") + 6f;
            float lastLabelX = -1000f;
            int lastLabeledMonth = -1;

            for (int v = 0; v < colsFit; v++) {
                int m = colFirstMonth[v];
                if (m == -1) continue;

                boolean shouldLabel = false;
                if (v == 0) {
                    // Draw initial month label unless next month starts very close
                    boolean nextMonthSoon = false;
                    for (int k = 1; k <= 2 && (v + k) < colsFit; k++) {
                        if (colHasFirstDay[v + k] && (colXs[v + k] - colXs[v]) < minLabelGap) {
                            nextMonthSoon = true;
                            break;
                        }
                    }
                    shouldLabel = !nextMonthSoon;
                } else if (colHasFirstDay[v] && m != lastLabeledMonth) {
                    shouldLabel = true;
                }

                if (shouldLabel && (colXs[v] - lastLabelX) >= minLabelGap) {
                    canvas.drawText(MONTH_NAMES[m], colXs[v], monthBaselineY, monthPaint);
                    lastLabelX = colXs[v];
                    lastLabeledMonth = m;
                }
            }

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }
}
