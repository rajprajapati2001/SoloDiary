package raj.solodiary.reactjs;

import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.Build;

public class SoloDiaryApplication extends Application {

    private BroadcastReceiver skyTickerReceiver;

    @Override
    public void onCreate() {
        super.onCreate();
        registerDynamicSkyReceiver();
        SoloDiaryWidgetProvider.syncSkySchedule(this);
    }

    private void registerDynamicSkyReceiver() {
        try {
            skyTickerReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (context == null || intent == null) return;
                    SharedPreferences prefs = context.getSharedPreferences(WidgetThemeHelper.PREFS_NAME, Context.MODE_PRIVATE);
                    boolean customBgOn = prefs.getBoolean(SoloDiaryWidgetProvider.KEY_WIDGET_CUSTOM_BG_ENABLED, false);
                    String bgImg = prefs.getString(SoloDiaryWidgetProvider.KEY_PROFILE_BG_IMAGE, "");
                    boolean hasPhoto = bgImg != null && !bgImg.trim().isEmpty();
                    if (!customBgOn || hasPhoto) {
                        return;
                    }
                    String currentSlot = WidgetThemeHelper.getCurrentSkySlotKey();
                    String lastSlot = prefs.getString(SoloDiaryWidgetProvider.KEY_LAST_SKY_SLOT, "");
                    if (!currentSlot.equals(lastSlot)) {
                        SoloDiaryWidgetProvider.updateAllWidgets(context);
                    }
                }
            };

            IntentFilter filter = new IntentFilter();
            filter.addAction(Intent.ACTION_TIME_TICK);
            filter.addAction(Intent.ACTION_SCREEN_ON);
            filter.addAction(Intent.ACTION_USER_PRESENT);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(skyTickerReceiver, filter, Context.RECEIVER_EXPORTED);
            } else {
                registerReceiver(skyTickerReceiver, filter);
            }
        } catch (Exception ignored) {
        }
    }
}
