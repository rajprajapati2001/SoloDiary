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
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class LineGraphWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_LINE_GRAPH_DATA = "line_graph_json";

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
            ComponentName thisWidget = new ComponentName(context, LineGraphWidgetProvider.class);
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
        String rawJson = prefs.getString(KEY_LINE_GRAPH_DATA, "");

        Calendar now = Calendar.getInstance();
        int daysInMonth = now.getActualMaximum(Calendar.DAY_OF_MONTH);
        int todayDay = now.get(Calendar.DAY_OF_MONTH);
        int monthPoints = 0;

        String monthName;
        try {
            monthName = new SimpleDateFormat("MMMM yyyy", Locale.getDefault()).format(now.getTime());
        } catch (Exception e) {
            monthName = "This Month";
        }
        JSONArray pointsArr = null;

        try {
            if (rawJson != null && !rawJson.isEmpty()) {
                JSONObject data = new JSONObject(rawJson);
                String parsedMonth = data.optString("monthName", "");
                if (!parsedMonth.isEmpty()) monthName = parsedMonth;
                daysInMonth = data.optInt("daysInMonth", daysInMonth);
                todayDay = data.optInt("todayDay", todayDay);
                monthPoints = data.optInt("monthPoints", 0);
                pointsArr = data.optJSONArray("points");
            }
        } catch (Exception e) {
            // Fallback to defaults
        }

        if (pointsArr == null || pointsArr.length() == 0) {
            pointsArr = new JSONArray();
            for (int d = 1; d <= daysInMonth; d++) {
                try {
                    JSONObject item = new JSONObject();
                    item.put("d", d);
                    item.put("p", 0);
                    item.put("g", 0);
                    pointsArr.put(item);
                } catch (Exception ignored) {
                }
            }
        }

        Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280) : 280;
        int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 120) : 120;
        if (minWidthDp <= 0) minWidthDp = 280;
        if (minHeightDp <= 0) minHeightDp = 120;

        float contentW = Math.max(200f, minWidthDp - 24f);
        float contentH = Math.max(60f, minHeightDp - 56f);
        float scale = 2.6f;
        int bmpW = Math.max(560, Math.min(1020, Math.round(contentW * scale)));
        int bmpH = Math.max(180, Math.min(620, Math.round(bmpW * (contentH / contentW))));

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_line_graph);
        views.setInt(R.id.widget_line_graph_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
        views.setTextColor(R.id.widget_line_graph_title, WidgetThemeHelper.getTitleColor(isDark));
        views.setTextColor(R.id.widget_line_graph_points, WidgetThemeHelper.getEmeraldAccentColor(isDark));

        views.setTextViewText(R.id.widget_line_graph_title, monthName);
        String ptsStr = (monthPoints > 0 ? "+" : "") + NumberFormat.getIntegerInstance(Locale.getDefault()).format(monthPoints) + " pts";
        views.setTextViewText(R.id.widget_line_graph_points, ptsStr);

        Bitmap bitmap = renderLineGraphBitmap(pointsArr, todayDay, bmpW, bmpH, isDark);
        if (bitmap != null) {
            views.setImageViewBitmap(R.id.widget_line_graph_img, bitmap);
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("raj.solodiary.action.WIDGET_NAV");
        intent.setData(Uri.parse("solodiary://widget/line_graph"));
        intent.putExtra("widget_target", "line_graph");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(context, 107, intent, flags);
        views.setOnClickPendingIntent(R.id.widget_line_graph_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    private static Bitmap renderLineGraphBitmap(JSONArray pointsArr, int todayDay, int width, int height, boolean isDark) {
        try {
            int n = pointsArr.length();
            if (n < 2) return null;

            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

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

            int[] days = new int[n];
            int[] pts = new int[n];
            int[] goals = new int[n];

            int maxP = 100;
            int minP = 0;
            for (int i = 0; i < n; i++) {
                JSONObject obj = pointsArr.optJSONObject(i);
                days[i] = obj != null ? obj.optInt("d", i + 1) : (i + 1);
                pts[i] = obj != null ? obj.optInt("p", 0) : 0;
                goals[i] = obj != null ? obj.optInt("g", 0) : 0;
                if (pts[i] > maxP) maxP = pts[i];
                if (pts[i] < minP) minP = pts[i];
            }
            int span = Math.max(1, maxP - minP);

            float padLeft = 24f;
            float padRight = 24f;
            float padTop = 30f;
            float padBottom = 34f;
            float plotW = width - padLeft - padRight;
            float plotH = height - padTop - padBottom;

            float[] xs = new float[n];
            float[] ys = new float[n];
            for (int i = 0; i < n; i++) {
                xs[i] = padLeft + (i * plotW) / (n - 1);
                ys[i] = (padTop + plotH) - ((pts[i] - minP) * plotH) / span;
            }
            float baselineY = (padTop + plotH) - ((0 - minP) * plotH) / span;

            Paint gridPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            gridPaint.setColor(Color.parseColor(isDark ? "#1E293B" : "#E2E8F0"));
            gridPaint.setStrokeWidth(1.5f);
            canvas.drawLine(padLeft, padTop, width - padRight, padTop, gridPaint);
            canvas.drawLine(padLeft, padTop + plotH * 0.5f, width - padRight, padTop + plotH * 0.5f, gridPaint);

            Paint baseLinePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            baseLinePaint.setColor(Color.parseColor(isDark ? "#334155" : "#CBD5E1"));
            baseLinePaint.setStrokeWidth(1.8f);
            canvas.drawLine(padLeft, baselineY, width - padRight, baselineY, baseLinePaint);

            Path areaPath = new Path();
            areaPath.moveTo(xs[0], baselineY);
            for (int i = 0; i < n; i++) {
                areaPath.lineTo(xs[i], ys[i]);
            }
            areaPath.lineTo(xs[n - 1], baselineY);
            areaPath.close();

            Paint areaPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            areaPaint.setShader(new LinearGradient(
                    0f, padTop, 0f, baselineY,
                    Color.argb(isDark ? 80 : 60, 59, 130, 246),
                    Color.argb(0, 59, 130, 246),
                    Shader.TileMode.CLAMP
            ));
            canvas.drawPath(areaPath, areaPaint);

            Path linePath = new Path();
            linePath.moveTo(xs[0], ys[0]);
            for (int i = 1; i < n; i++) {
                linePath.lineTo(xs[i], ys[i]);
            }
            Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            linePaint.setColor(Color.parseColor("#3B82F6"));
            linePaint.setStyle(Paint.Style.STROKE);
            linePaint.setStrokeWidth(3.8f);
            linePaint.setStrokeCap(Paint.Cap.ROUND);
            linePaint.setStrokeJoin(Paint.Join.ROUND);
            canvas.drawPath(linePath, linePaint);

            Paint blueDotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            blueDotPaint.setColor(Color.parseColor("#3B82F6"));

            Paint greenDotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            greenDotPaint.setColor(Color.parseColor(isDark ? "#10B981" : "#059669"));

            Paint goalRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            goalRingPaint.setColor(Color.parseColor("#10B981"));
            goalRingPaint.setStyle(Paint.Style.STROKE);
            goalRingPaint.setStrokeWidth(2f);

            Paint todayGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            todayGlowPaint.setColor(Color.argb(75, 56, 189, 248));

            Paint todayDotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            todayDotPaint.setColor(Color.parseColor(isDark ? "#38BDF8" : "#2563EB"));

            Paint whitePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            whitePaint.setColor(Color.WHITE);

            Paint valPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            valPaint.setTextAlign(Paint.Align.CENTER);
            valPaint.setTextSize(15f);
            valPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));

            Paint axisPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            axisPaint.setTextAlign(Paint.Align.CENTER);
            axisPaint.setTextSize(15f);
            axisPaint.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));

            float lastValLabelX = -100f;
            float minValGap = 40f;

            for (int i = 0; i < n; i++) {
                boolean hasGoal = goals[i] > 0;
                boolean isToday = days[i] == todayDay;

                if (isToday) {
                    canvas.drawCircle(xs[i], ys[i], 11f, todayGlowPaint);
                    canvas.drawCircle(xs[i], ys[i], 5.5f, todayDotPaint);
                    canvas.drawCircle(xs[i], ys[i], 2f, whitePaint);
                } else if (hasGoal) {
                    canvas.drawCircle(xs[i], ys[i], 9f, goalRingPaint);
                    canvas.drawCircle(xs[i], ys[i], 5f, greenDotPaint);
                } else {
                    canvas.drawCircle(xs[i], ys[i], 4f, blueDotPaint);
                }

                boolean shouldDrawVal = isToday || hasGoal || (pts[i] != 0 && (xs[i] - lastValLabelX) >= minValGap);
                if (shouldDrawVal && (isToday || (xs[i] - lastValLabelX) >= 24f)) {
                    if (hasGoal) {
                        valPaint.setColor(Color.parseColor(isDark ? "#34D399" : "#059669"));
                    } else if (isToday) {
                        valPaint.setColor(Color.parseColor(isDark ? "#38BDF8" : "#2563EB"));
                    } else {
                        valPaint.setColor(Color.parseColor(isDark ? "#93C5FD" : "#2563EB"));
                    }
                    canvas.drawText(String.valueOf(pts[i]), xs[i], Math.max(16f, ys[i] - 11f), valPaint);
                    lastValLabelX = xs[i];
                }

                if (days[i] == 1 || days[i] % 5 == 0 || i == n - 1) {
                    if (isToday) {
                        axisPaint.setColor(Color.parseColor(isDark ? "#38BDF8" : "#2563EB"));
                    } else {
                        axisPaint.setColor(Color.parseColor(isDark ? "#64748B" : "#64748B"));
                    }
                    canvas.drawText(String.valueOf(days[i]), xs[i], height - 10f, axisPaint);
                }
            }

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }
}
