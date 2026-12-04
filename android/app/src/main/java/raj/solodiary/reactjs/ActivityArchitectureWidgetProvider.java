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
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.Locale;

public class ActivityArchitectureWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_TIMELINE_DATA = "timeline_data";
    public static final String KEY_TIMELINE_COUNT = "timeline_count";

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
            ComponentName thisWidget = new ComponentName(context, ActivityArchitectureWidgetProvider.class);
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

        String timelineJson = prefs.getString(KEY_TIMELINE_DATA, "[]");
        int timelineCount = prefs.getInt(KEY_TIMELINE_COUNT, 0);
        int todayPoints = prefs.getInt(TodayPointsWidgetProvider.KEY_TODAY_POINTS, 0);

        try {
            JSONArray arr = new JSONArray(timelineJson != null ? timelineJson : "[]");
            if (timelineCount == 0 && arr.length() > 0) {
                timelineCount = arr.length();
            }
        } catch (Exception ignored) {
        }

        Bundle options = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minWidthDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280) : 280;
        int minHeightDp = options != null ? options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 58) : 58;
        if (minWidthDp <= 0) minWidthDp = 280;
        if (minHeightDp <= 0) minHeightDp = 58;

        boolean isTall = minHeightDp >= 85;
        float density = context.getResources().getDisplayMetrics().density;
        int hPad = Math.round((isTall ? 12 : 10) * density);
        int vPad = Math.round((isTall ? 10 : 6) * density);

        float contentW = Math.max(180f, minWidthDp - (isTall ? 24f : 20f));
        float contentH = Math.max(18f, minHeightDp - (isTall ? 50f : 36f));
        int bmpW = 1440;
        int bmpH = Math.max(96, Math.min(540, Math.round(bmpW * (contentH / contentW))));

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_activity_architecture);

        // Apply Dark / Light Theme & Responsive Padding
        views.setInt(R.id.widget_arch_root, "setBackgroundResource", WidgetThemeHelper.getCardBackgroundRes(isDark));
        views.setViewPadding(R.id.widget_arch_content, hPad, vPad, hPad, vPad);
        views.setTextColor(R.id.widget_arch_title, WidgetThemeHelper.getTitleColor(isDark));
        views.setTextColor(R.id.widget_arch_summary, WidgetThemeHelper.getBlueAccentColor(isDark));
        views.setTextViewTextSize(R.id.widget_arch_title, TypedValue.COMPLEX_UNIT_SP, isTall ? 13.5f : 12f);
        views.setTextViewTextSize(R.id.widget_arch_summary, TypedValue.COMPLEX_UNIT_SP, isTall ? 11.5f : 10.5f);

        views.setTextViewText(R.id.widget_arch_title, "Activity Architecture");
        String actLabel = timelineCount == 1 ? "1 Act" : timelineCount + " Acts";
        String ptsFormatted = NumberFormat.getIntegerInstance(Locale.getDefault()).format(todayPoints);
        views.setTextViewText(R.id.widget_arch_summary, actLabel + " • " + ptsFormatted + " pts");

        Bitmap timelineBitmap = renderTimelineBitmap(timelineJson, bmpW, bmpH, isDark);
        if (timelineBitmap != null) {
            views.setImageViewBitmap(R.id.widget_arch_timeline_img, timelineBitmap);
        }

        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("raj.solodiary.action.WIDGET_NAV");
        intent.setData(Uri.parse("solodiary://widget/activity_architecture"));
        intent.putExtra("widget_target", "activity_architecture");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }

        PendingIntent pendingIntent = PendingIntent.getActivity(context, 103, intent, flags);
        views.setOnClickPendingIntent(R.id.widget_arch_root, pendingIntent);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    public static Bitmap renderTimelineBitmap(String timelineJson, int width, int height, boolean isDark) {
        try {
            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            RectF trackRect = new RectF(0, 0, width, height);
            float cornerRadius = Math.min(24f, height * 0.22f);

            Path clipPath = new Path();
            clipPath.addRoundRect(trackRect, cornerRadius, cornerRadius, Path.Direction.CW);
            canvas.clipPath(clipPath);

            Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            bgPaint.setColor(Color.parseColor(isDark ? "#0F172A" : "#F1F5F9"));
            canvas.drawRect(trackRect, bgPaint);

            JSONArray blocks = new JSONArray(timelineJson != null ? timelineJson : "[]");
            float mainTextSize = Math.max(26f, Math.min(44f, height * 0.36f));
            float compactTextSize = Math.max(20f, Math.min(34f, height * 0.28f));

            if (blocks.length() == 0) {
                Paint emptyPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
                emptyPaint.setColor(Color.parseColor(isDark ? "#64748B" : "#94A3B8"));
                emptyPaint.setTextSize(mainTextSize);
                emptyPaint.setTextAlign(Paint.Align.CENTER);
                emptyPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.ITALIC));

                Paint.FontMetrics fm = emptyPaint.getFontMetrics();
                float y = (height / 2f) - ((fm.ascent + fm.descent) / 2f);
                canvas.drawText("No entries logged for today", width / 2f, y, emptyPaint);
            } else {
                Paint blockPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
                Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
                textPaint.setColor(Color.WHITE);
                textPaint.setTextAlign(Paint.Align.CENTER);
                textPaint.setTypeface(Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD));
                textPaint.setShadowLayer(4f, 0f, 1.5f, Color.argb(220, 0, 0, 0));

                Paint borderPaint = new Paint();
                borderPaint.setColor(Color.argb(55, 0, 0, 0));
                borderPaint.setStrokeWidth(2f);

                for (int i = 0; i < blocks.length(); i++) {
                    JSONObject block = blocks.getJSONObject(i);
                    int startMin = block.optInt("startMin", 0);
                    int endMin = block.optInt("endMin", startMin + 25);
                    String colorHex = block.optString("color", "#3B82F6");
                    String rawCode = block.optString("code", "").trim();

                    float left = (startMin / 1440f) * width;
                    float right = (endMin / 1440f) * width;
                    if ((right - left) < 8f) {
                        right = Math.min((float) width, left + 8f);
                    }

                    int color;
                    try {
                        color = Color.parseColor(colorHex);
                    } catch (Exception e) {
                        color = Color.parseColor("#3B82F6");
                    }
                    blockPaint.setColor(color);

                    RectF rect = new RectF(left, 0, right, height);
                    canvas.drawRect(rect, blockPaint);

                    canvas.drawLine(right, 0, right, height, borderPaint);

                    float blockWidth = right - left;
                    float centerX = left + (blockWidth / 2f);

                    if (rawCode.length() > 0) {
                        if (blockWidth >= 42f) {
                            textPaint.setTextSize(mainTextSize);
                            Paint.FontMetrics fm = textPaint.getFontMetrics();
                            float textY = (height / 2f) - ((fm.ascent + fm.descent) / 2f);
                            canvas.drawText(rawCode, centerX, textY, textPaint);
                        } else if (blockWidth >= 20f) {
                            if (rawCode.length() == 1) {
                                textPaint.setTextSize(mainTextSize * 0.9f);
                                Paint.FontMetrics fm = textPaint.getFontMetrics();
                                float textY = (height / 2f) - ((fm.ascent + fm.descent) / 2f);
                                canvas.drawText(rawCode, centerX, textY, textPaint);
                            } else {
                                textPaint.setTextSize(compactTextSize);
                                float lineShift = compactTextSize * 0.55f;
                                canvas.drawText(String.valueOf(rawCode.charAt(0)), centerX, (height / 2f) - (lineShift * 0.35f), textPaint);
                                canvas.drawText(String.valueOf(rawCode.charAt(1)), centerX, (height / 2f) + lineShift, textPaint);
                            }
                        } else if (blockWidth >= 12f) {
                            textPaint.setTextSize(compactTextSize * 0.85f);
                            Paint.FontMetrics fm = textPaint.getFontMetrics();
                            float textY = (height / 2f) - ((fm.ascent + fm.descent) / 2f);
                            canvas.drawText(String.valueOf(rawCode.charAt(0)), centerX, textY, textPaint);
                        }
                    }
                }
            }

            Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            strokePaint.setColor(Color.parseColor(isDark ? "#334155" : "#CBD5E1"));
            strokePaint.setStyle(Paint.Style.STROKE);
            strokePaint.setStrokeWidth(3f);
            canvas.drawRoundRect(trackRect, cornerRadius, cornerRadius, strokePaint);

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }
}
