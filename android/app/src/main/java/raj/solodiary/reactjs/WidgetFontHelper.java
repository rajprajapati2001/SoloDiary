package raj.solodiary.reactjs;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.os.Build;
import android.util.DisplayMetrics;
import android.util.TypedValue;

import androidx.core.content.res.ResourcesCompat;

import java.util.Locale;

public class WidgetFontHelper {

    private static Typeface cachedDigitalTypeface = null;

    private static Typeface getDigitalTypeface(Context context) {
        if (cachedDigitalTypeface != null) {
            return cachedDigitalTypeface;
        }

        // 1. Try res/font/digitaldismay dynamically via getIdentifier (avoids compile-time R.font failure)
        try {
            int fontId = context.getResources().getIdentifier("digitaldismay", "font", context.getPackageName());
            if (fontId != 0) {
                Typeface tf = ResourcesCompat.getFont(context, fontId);
                if (tf != null) {
                    cachedDigitalTypeface = tf;
                    return tf;
                }
            }
        } catch (Exception ignored) {
        }

        // 2. Try assets/fonts/digitaldismay.otf
        try {
            Typeface tf = Typeface.createFromAsset(context.getAssets(), "fonts/digitaldismay.otf");
            if (tf != null) {
                cachedDigitalTypeface = tf;
                return tf;
            }
        } catch (Exception ignored) {
        }

        // 3. Try assets/public/assets/digitaldismay*.otf (always bundled by Vite + Capacitor sync)
        try {
            String[] publicAssets = context.getAssets().list("public/assets");
            if (publicAssets != null) {
                for (String file : publicAssets) {
                    if (file != null) {
                        String lower = file.toLowerCase(Locale.US);
                        if (lower.startsWith("digitaldismay") && (lower.endsWith(".otf") || lower.endsWith(".ttf"))) {
                            Typeface tf = Typeface.createFromAsset(context.getAssets(), "public/assets/" + file);
                            if (tf != null) {
                                cachedDigitalTypeface = tf;
                                return tf;
                            }
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }

        // 4. Safe fallback if font asset is unavailable
        return Typeface.create(Typeface.MONOSPACE, Typeface.BOLD);
    }

    public static Bitmap renderDigitalNumberBitmap(Context context, String text, int color, float spSize) {
        try {
            String safeText = (text == null || text.isEmpty()) ? "0" : text;
            DisplayMetrics metrics = context.getResources().getDisplayMetrics();
            float textSizePx = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, spSize, metrics);

            Typeface tf = getDigitalTypeface(context);

            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setTypeface(tf);
            paint.setTextSize(textSizePx);
            paint.setColor(color);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                paint.setLetterSpacing(0.08f);
            }

            Rect refBounds = new Rect();
            paint.getTextBounds("08", 0, 2, refBounds);

            Rect textBounds = new Rect();
            paint.getTextBounds(safeText, 0, safeText.length(), textBounds);

            float measuredWidth = paint.measureText(safeText);
            int padX = Math.max(2, Math.round(2f * metrics.density));
            int padY = Math.max(2, Math.round(2f * metrics.density));

            int contentHeight = Math.max(refBounds.height(), textBounds.height());
            if (contentHeight <= 0) {
                Paint.FontMetrics fm = paint.getFontMetrics();
                contentHeight = Math.max(1, (int) Math.ceil(fm.descent - fm.ascent));
            }

            int width = Math.max(1, (int) Math.ceil(Math.max(measuredWidth, textBounds.width())) + padX * 2);
            int height = Math.max(1, contentHeight + padY * 2);

            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            bitmap.setDensity(metrics.densityDpi);
            Canvas canvas = new Canvas(bitmap);

            int topRef = Math.min(refBounds.top, textBounds.top);
            float drawX = padX - Math.min(0, textBounds.left);
            float drawY = padY - topRef;

            canvas.drawText(safeText, drawX, drawY, paint);
            return bitmap;
        } catch (Exception e) {
            return null;
        }
    }
}
