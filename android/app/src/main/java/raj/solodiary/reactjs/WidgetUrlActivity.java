package raj.solodiary.reactjs;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

public class WidgetUrlActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleIntent(getIntent());
        finish();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIntent(intent);
        finish();
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;

        String target = intent.getStringExtra("widget_target");
        if ("open_attachment_url".equals(target)) {
            String rawUrl = intent.getStringExtra("attachment_url");
            if (rawUrl != null) {
                String trimmed = rawUrl.trim();
                if (!trimmed.isEmpty()) {
                    if (!trimmed.contains("://") && !trimmed.startsWith("mailto:") && !trimmed.startsWith("tel:")) {
                        trimmed = "https://" + trimmed;
                    }
                    try {
                        Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(trimmed));
                        browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(browserIntent);
                        return;
                    } catch (Exception ignored) {
                        // Fall through if no handler exists
                    }
                }
            }
        }

        // Default: forward row click to MainActivity to open and scroll to activity
        try {
            Intent mainIntent = new Intent(this, MainActivity.class);
            mainIntent.setAction("raj.solodiary.action.WIDGET_NAV");
            String entryId = intent.getStringExtra("entry_id");
            String date = intent.getStringExtra("date");
            mainIntent.setData(Uri.parse("solodiary://widget/daily_activity_item/" + (entryId != null ? entryId : "")));
            mainIntent.putExtra("widget_target", (target != null && !target.isEmpty() && !"open_attachment_url".equals(target)) ? target : "daily_activity_item");
            if (entryId != null) mainIntent.putExtra("entry_id", entryId);
            if (date != null) mainIntent.putExtra("date", date);
            mainIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(mainIntent);
        } catch (Exception ignored) {
        }
    }
}
