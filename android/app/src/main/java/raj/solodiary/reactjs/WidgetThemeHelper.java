package raj.solodiary.reactjs;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.util.Base64;

import java.util.Calendar;

public class WidgetThemeHelper {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_IS_DARK_MODE = "is_dark_mode";

    public static class SkyTheme {
        public final String topColor;
        public final String bottomColor;
        public final boolean isLightText;

        public SkyTheme(String topColor, String bottomColor, boolean isLightText) {
            this.topColor = topColor;
            this.bottomColor = bottomColor;
            this.isLightText = isLightText;
        }
    }

    private static final String[] SKY_TOP_HEX = new String[]{
            "#020111", "#03031a", "#05051f", "#0a0d2e", "#1b1e3a", "#2c3e6e",
            "#ffb56b", "#ffcc88", "#87ceeb", "#6ec6ff", "#59b7ff", "#4aaeff",
            "#3fa9ff", "#48b0ff", "#55b8ff", "#66c2ff", "#7acbff", "#ffb46b",
            "#ff9966", "#ff7043", "#ff512f", "#2c3e50", "#16222a", "#0f2027"
    };

    private static final String[] SKY_BOTTOM_HEX = new String[]{
            "#1b1f3b", "#242a52", "#2f3564", "#3f4b78", "#5f7fa6", "#9db7d5",
            "#6a82fb", "#b7dcff", "#e6f7ff", "#f0fbff", "#e0f4ff", "#d9f0ff",
            "#bde4ff", "#d4f1ff", "#e2f6ff", "#f0fbff", "#ffffff", "#ffd699",
            "#ffcc70", "#3a3a6a", "#1b2735", "#0f1724", "#0b1320", "#2c5364"
    };

    private static final boolean[] SKY_LIGHT_TEXT = new boolean[]{
            true, true, true, true, true, true,
            false, false, false, false, false, false,
            false, false, false, false, false, false,
            true, true, true, true, true, true
    };

    public static SkyTheme getCurrentSkyTheme() {
        Calendar cal = Calendar.getInstance();
        int hour = Math.max(0, Math.min(23, cal.get(Calendar.HOUR_OF_DAY)));
        boolean isHalf = cal.get(Calendar.MINUTE) >= 30;
        if (!isHalf) {
            return new SkyTheme(SKY_TOP_HEX[hour], SKY_BOTTOM_HEX[hour], SKY_LIGHT_TEXT[hour]);
        }
        int next = (hour + 1) % 24;
        boolean halfLightText = (hour == 5) ? false : (hour == 17 ? true : SKY_LIGHT_TEXT[next]);
        return new SkyTheme(
                mixHex(SKY_TOP_HEX[hour], SKY_TOP_HEX[next]),
                mixHex(SKY_BOTTOM_HEX[hour], SKY_BOTTOM_HEX[next]),
                halfLightText
        );
    }

    public static String getCurrentSkySlotKey() {
        Calendar cal = Calendar.getInstance();
        int hour = Math.max(0, Math.min(23, cal.get(Calendar.HOUR_OF_DAY)));
        String half = cal.get(Calendar.MINUTE) >= 30 ? "30" : "00";
        return String.format(java.util.Locale.ENGLISH, "%02d:%s", hour, half);
    }

    private static String mixHex(String hexA, String hexB) {
        int a = parseColorSafe(hexA, Color.BLACK);
        int b = parseColorSafe(hexB, Color.BLACK);
        int r = Math.round((Color.red(a) + Color.red(b)) / 2f);
        int g = Math.round((Color.green(a) + Color.green(b)) / 2f);
        int bl = Math.round((Color.blue(a) + Color.blue(b)) / 2f);
        return String.format("#%02X%02X%02X", r, g, bl);
    }

    public static boolean isDarkMode(Context context) {
        if (context == null) return true;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_IS_DARK_MODE, true);
    }

    public static int getCardBackgroundRes(boolean isDark) {
        return isDark ? R.drawable.widget_card_background : R.drawable.widget_card_background_light;
    }

    public static int getItemBgForTransparency(boolean isDarkPalette, int transparency) {
        int t = Math.max(0, Math.min(90, transparency));
        if (isDarkPalette) {
            if (t <= 15) return R.drawable.widget_item_bg_a90;
            if (t <= 35) return R.drawable.widget_item_bg_a70;
            if (t <= 55) return R.drawable.widget_item_bg_a50;
            if (t <= 75) return R.drawable.widget_item_bg_a30;
            return R.drawable.widget_item_bg_a15;
        } else {
            if (t <= 15) return R.drawable.widget_item_bg_light_a90;
            if (t <= 35) return R.drawable.widget_item_bg_light_a70;
            if (t <= 55) return R.drawable.widget_item_bg_light_a50;
            if (t <= 75) return R.drawable.widget_item_bg_light_a30;
            return R.drawable.widget_item_bg_light_a15;
        }
    }

    public static int getTitleColor(boolean isDark) {
        return isDark ? Color.WHITE : Color.parseColor("#0F172A");
    }

    public static int getSecondaryTextColor(boolean isDark) {
        return isDark ? Color.parseColor("#94A3B8") : Color.parseColor("#64748B");
    }

    public static int getMutedColor(boolean isDark) {
        return isDark ? Color.parseColor("#64748B") : Color.parseColor("#94A3B8");
    }

    public static int getBlueAccentColor(boolean isDark) {
        return isDark ? Color.parseColor("#60A5FA") : Color.parseColor("#2563EB");
    }

    public static int getIndigoAccentColor(boolean isDark) {
        return isDark ? Color.parseColor("#818CF8") : Color.parseColor("#4F46E5");
    }

    public static int getEmeraldAccentColor(boolean isDark) {
        return isDark ? Color.parseColor("#34D399") : Color.parseColor("#059669");
    }

    public static Bitmap renderProgressBarBitmap(
            Context context,
            int widthDp,
            int heightDp,
            int progressPercent,
            boolean flipped,
            boolean isTodayBar,
            boolean isDark
    ) {
        return renderProgressBarBitmap(context, widthDp, heightDp, progressPercent, flipped, isTodayBar, isDark, 255);
    }

    /**
     * Renders Dashboard-style pill progress bar bitmap (`h-4 rounded-full p-1 border`)
     * with optional track transparency for photo/sky backdrops.
     */
    public static Bitmap renderProgressBarBitmap(
            Context context,
            int widthDp,
            int heightDp,
            int progressPercent,
            boolean flipped,
            boolean isTodayBar,
            boolean isDark,
            int trackAlpha
    ) {
        try {
            float density = context.getResources().getDisplayMetrics().density;
            int widthPx = Math.max(120, Math.round(widthDp * density));
            int heightPx = Math.max(18, Math.round(heightDp * density));
            int clampedTrackAlpha = Math.max(38, Math.min(255, trackAlpha));

            Bitmap bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            float borderStroke = Math.max(1.2f, 1.0f * density);
            float halfStroke = borderStroke / 2f;
            float outerRadius = heightPx / 2f;

            Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            trackPaint.setColor(isDark
                    ? Color.argb(clampedTrackAlpha, 15, 23, 42)
                    : Color.argb(clampedTrackAlpha, 241, 245, 249));
            RectF trackRect = new RectF(halfStroke, halfStroke, widthPx - halfStroke, heightPx - halfStroke);
            canvas.drawRoundRect(trackRect, outerRadius, outerRadius, trackPaint);

            Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(borderStroke);
            borderPaint.setColor(isDark
                    ? Color.argb(Math.max(135, clampedTrackAlpha), 148, 163, 184)
                    : Color.argb(Math.max(155, clampedTrackAlpha), 100, 116, 139));
            canvas.drawRoundRect(trackRect, outerRadius, outerRadius, borderPaint);

            int clamped = Math.max(0, Math.min(progressPercent, 100));
            if (clamped > 0) {
                float inset = borderStroke + Math.max(1.5f, 1.5f * density);
                float innerWidth = Math.max(0f, widthPx - inset * 2f);
                float innerHeight = Math.max(2f, heightPx - inset * 2f);
                float innerRadius = innerHeight / 2f;

                float fillWidth = (innerWidth * clamped) / 100f;
                if (fillWidth < innerHeight) {
                    fillWidth = Math.min(innerWidth, innerHeight);
                }

                float left = flipped ? (widthPx - inset - fillWidth) : inset;
                float right = flipped ? (widthPx - inset) : (inset + fillWidth);
                RectF fillRect = new RectF(left, inset, right, heightPx - inset);

                Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
                if (isTodayBar) {
                    int[] colors = new int[]{
                            Color.parseColor("#059669"),
                            Color.parseColor("#10B981"),
                            Color.parseColor("#4ADE80")
                    };
                    fillPaint.setShader(new LinearGradient(
                            flipped ? right : left, 0f, flipped ? left : right, 0f,
                            colors, null, Shader.TileMode.CLAMP
                    ));
                } else {
                    int[] colors = new int[]{
                            Color.parseColor("#2563EB"),
                            Color.parseColor("#60A5FA"),
                            Color.parseColor("#34D399")
                    };
                    fillPaint.setShader(new LinearGradient(
                            flipped ? right : left, 0f, flipped ? left : right, 0f,
                            colors, null, Shader.TileMode.CLAMP
                    ));
                }
                canvas.drawRoundRect(fillRect, innerRadius, innerRadius, fillPaint);
            }

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Renders vertical sky gradient rounded bitmap for SoloDiary widget when Widget BG is ON with no photo.
     */
    public static Bitmap renderSkyBgBitmap(
            Context context,
            int widthDp,
            int heightDp,
            String topHex,
            String bottomHex,
            int cornerDp
    ) {
        try {
            float density = context.getResources().getDisplayMetrics().density;
            int rawW = Math.max(220, Math.round(widthDp * density));
            int rawH = Math.max(180, Math.round(heightDp * density));
            float scaleDown = rawW > 480 ? (480f / rawW) : 1f;
            int widthPx = Math.max(200, Math.round(rawW * scaleDown));
            int heightPx = Math.max(160, Math.round(rawH * scaleDown));
            float radiusPx = cornerDp * density * scaleDown;
            float borderStroke = Math.max(1.2f, 1.0f * density * scaleDown);

            double area = (double) widthPx * (double) heightPx;
            if (area > 150000.0) {
                float areaScale = (float) Math.sqrt(150000.0 / area);
                widthPx = Math.max(160, Math.round(widthPx * areaScale));
                heightPx = Math.max(120, Math.round(heightPx * areaScale));
                radiusPx *= areaScale;
                borderStroke = Math.max(1.0f, borderStroke * areaScale);
            }

            int topColor = parseColorSafe(topHex, Color.parseColor("#172030"));
            int bottomColor = parseColorSafe(bottomHex, Color.parseColor("#0F172A"));

            Bitmap bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);

            float half = borderStroke / 2f;
            RectF rect = new RectF(half, half, widthPx - half, heightPx - half);

            Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            bgPaint.setShader(new LinearGradient(0f, 0f, 0f, heightPx, topColor, bottomColor, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radiusPx, radiusPx, bgPaint);

            Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(borderStroke);
            borderPaint.setColor(Color.argb(65, 255, 255, 255));
            canvas.drawRoundRect(rect, radiusPx, radiusPx, borderPaint);

            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }

    public static Bitmap renderPhotoBgBitmap(
            Context context,
            String dataUrlOrBase64,
            int widthDp,
            int heightDp,
            int cornerDp
    ) {
        return renderPhotoBgBitmap(context, dataUrlOrBase64, widthDp, heightDp, cornerDp, 35, true);
    }

    /**
     * Decodes a Base64/dataURL cropped photo and renders a clean, sharp, center-cropped rounded bitmap
     * with NO blur and NO milky scrim wash.
     */
    public static Bitmap renderPhotoBgBitmap(
            Context context,
            String dataUrlOrBase64,
            int widthDp,
            int heightDp,
            int cornerDp,
            int transparency,
            boolean useDarkScrim
    ) {
        return renderPhotoBgBitmapInternal(context, dataUrlOrBase64, widthDp, heightDp, cornerDp, useDarkScrim, 480, 180000.0);
    }

    /**
     * Renders a crisp high-resolution rounded photo into cache and returns a content URI
     * granted to home-screen launchers, bypassing Android Binder RemoteViews 1MB bitmap caps.
     */
    public static android.net.Uri savePhotoBgToCacheUri(
            Context context,
            String dataUrlOrBase64,
            int appWidgetId,
            int widthDp,
            int heightDp,
            int cornerDp,
            boolean useDarkScrim
    ) {
        if (context == null || dataUrlOrBase64 == null || dataUrlOrBase64.trim().isEmpty()) return null;
        try {
            Bitmap highRes = renderPhotoBgBitmapInternal(
                    context, dataUrlOrBase64, widthDp, heightDp, cornerDp, useDarkScrim, 1080, 950000.0);
            if (highRes == null) return null;

            java.io.File cacheDir = context.getCacheDir();
            String prefix = "sd_widget_bg_" + appWidgetId + "_";
            String keyHash = Integer.toHexString((dataUrlOrBase64.hashCode() * 31) ^ (widthDp * 17 + heightDp) ^ (useDarkScrim ? 1 : 0));
            java.io.File outFile = new java.io.File(cacheDir, prefix + keyHash + ".png");

            if (!outFile.exists() || outFile.length() == 0) {
                java.io.File[] existing = cacheDir.listFiles();
                if (existing != null) {
                    for (java.io.File f : existing) {
                        if (f.getName().startsWith(prefix) && !f.getName().equals(outFile.getName())) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }
                }
                java.io.FileOutputStream fos = new java.io.FileOutputStream(outFile);
                highRes.compress(Bitmap.CompressFormat.PNG, 100, fos);
                fos.flush();
                fos.close();
            }
            highRes.recycle();

            String authority = context.getPackageName() + ".fileprovider";
            android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(context, authority, outFile);

            // Grant read permission to all installed home launchers so RemoteViews can read the crisp image
            android.content.Intent homeIntent = new android.content.Intent(android.content.Intent.ACTION_MAIN);
            homeIntent.addCategory(android.content.Intent.CATEGORY_HOME);
            java.util.List<android.content.pm.ResolveInfo> launchers =
                    context.getPackageManager().queryIntentActivities(homeIntent, 0);
            if (launchers != null) {
                for (android.content.pm.ResolveInfo info : launchers) {
                    if (info.activityInfo != null && info.activityInfo.packageName != null) {
                        context.grantUriPermission(
                                info.activityInfo.packageName,
                                uri,
                                android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION
                        );
                    }
                }
            }
            return uri;
        } catch (Exception e) {
            return null;
        }
    }

    private static Bitmap renderPhotoBgBitmapInternal(
            Context context,
            String dataUrlOrBase64,
            int widthDp,
            int heightDp,
            int cornerDp,
            boolean useDarkBorder,
            int maxWidthPx,
            double maxAreaPx
    ) {
        if (dataUrlOrBase64 == null || dataUrlOrBase64.trim().isEmpty()) return null;
        try {
            String base64Part = dataUrlOrBase64.trim();
            int commaIdx = base64Part.indexOf(',');
            if (commaIdx >= 0) {
                base64Part = base64Part.substring(commaIdx + 1);
            }
            byte[] decoded = Base64.decode(base64Part, Base64.DEFAULT);
            if (decoded == null || decoded.length == 0) return null;

            float density = context.getResources().getDisplayMetrics().density;
            int rawW = Math.max(240, Math.round(widthDp * density));
            int rawH = Math.max(190, Math.round(heightDp * density));
            float scaleDown = rawW > maxWidthPx ? ((float) maxWidthPx / rawW) : 1f;
            int outW = Math.max(220, Math.round(rawW * scaleDown));
            int outH = Math.max(170, Math.round(rawH * scaleDown));
            float radiusPx = cornerDp * density * scaleDown;
            float borderStroke = Math.max(1.2f, 1.0f * density * scaleDown);

            double area = (double) outW * (double) outH;
            if (area > maxAreaPx) {
                float areaScale = (float) Math.sqrt(maxAreaPx / area);
                outW = Math.max(160, Math.round(outW * areaScale));
                outH = Math.max(120, Math.round(outH * areaScale));
                radiusPx *= areaScale;
                borderStroke = Math.max(1.0f, borderStroke * areaScale);
            }

            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(decoded, 0, decoded.length, bounds);

            int sampleSize = 1;
            while ((bounds.outWidth / sampleSize) > outW * 2 && (bounds.outHeight / sampleSize) > outH * 2) {
                sampleSize *= 2;
            }

            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sampleSize;
            opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
            Bitmap src = BitmapFactory.decodeByteArray(decoded, 0, decoded.length, opts);
            if (src == null) return null;

            Bitmap output = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(output);

            RectF clipRect = new RectF(0f, 0f, outW, outH);
            Path clipPath = new Path();
            clipPath.addRoundRect(clipRect, radiusPx, radiusPx, Path.Direction.CW);
            canvas.save();
            canvas.clipPath(clipPath);

            float scaleX = (float) outW / src.getWidth();
            float scaleY = (float) outH / src.getHeight();
            float scale = Math.max(scaleX, scaleY);
            float dx = (outW - src.getWidth() * scale) * 0.5f;
            float dy = (outH - src.getHeight() * scale) * 0.5f;

            Matrix matrix = new Matrix();
            matrix.setScale(scale, scale);
            matrix.postTranslate(dx, dy);

            // Clean, sharp image with no blur and no scrim wash
            Paint imgPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG | Paint.DITHER_FLAG);
            canvas.drawBitmap(src, matrix, imgPaint);
            canvas.restore();

            float half = borderStroke / 2f;
            Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(borderStroke);
            borderPaint.setColor(useDarkBorder ? Color.argb(95, 255, 255, 255) : Color.argb(115, 15, 23, 42));
            canvas.drawRoundRect(new RectF(half, half, outW - half, outH - half), radiusPx, radiusPx, borderPaint);

            if (src != output) {
                src.recycle();
            }
            return output;
        } catch (Exception e) {
            return null;
        }
    }

    private static int parseColorSafe(String hex, int fallback) {
        try {
            if (hex != null && !hex.trim().isEmpty()) {
                return Color.parseColor(hex.trim());
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }
}
