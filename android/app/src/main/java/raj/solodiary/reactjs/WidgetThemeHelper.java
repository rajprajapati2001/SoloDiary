package raj.solodiary.reactjs;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;

public class WidgetThemeHelper {

    public static final String PREFS_NAME = "SoloDiaryWidgetPrefs";
    public static final String KEY_IS_DARK_MODE = "is_dark_mode";

    public static boolean isDarkMode(Context context) {
        if (context == null) return true;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(KEY_IS_DARK_MODE, true);
    }

    public static int getCardBackgroundRes(boolean isDark) {
        return isDark ? R.drawable.widget_card_background : R.drawable.widget_card_background_light;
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
}
