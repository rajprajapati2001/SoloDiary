package raj.solodiary.reactjs;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Binder;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class SoloDiaryWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new SoloDiaryViewsFactory(this.getApplicationContext());
    }

    public static class SoloDiaryViewsFactory implements RemoteViewsService.RemoteViewsFactory {
        private final Context context;
        private final List<JSONObject> items = new ArrayList<>();
        private boolean isDark = true;
        private int transparency = 35;

        public SoloDiaryViewsFactory(Context context) {
            this.context = context;
        }

        @Override
        public void onCreate() {
            final long identityToken = Binder.clearCallingIdentity();
            try {
                loadData();
            } finally {
                Binder.restoreCallingIdentity(identityToken);
            }
        }

        @Override
        public void onDataSetChanged() {
            final long identityToken = Binder.clearCallingIdentity();
            try {
                loadData();
            } finally {
                Binder.restoreCallingIdentity(identityToken);
            }
        }

        private void loadData() {
            items.clear();
            try {
                SharedPreferences prefs = context.getSharedPreferences(WidgetThemeHelper.PREFS_NAME, Context.MODE_PRIVATE);
                isDark = SoloDiaryWidgetProvider.shouldUseDarkPalette(context, prefs);
                transparency = Math.max(0, Math.min(90, prefs.getInt(SoloDiaryWidgetProvider.KEY_WIDGET_BG_TRANSPARENCY, 35)));
                String json = prefs.getString(DailyActivitiesWidgetProvider.KEY_ACTIVITIES_LIST_JSON, "[]");
                if (json != null && !json.trim().isEmpty()) {
                    JSONArray array = new JSONArray(json);
                    for (int i = 0; i < array.length(); i++) {
                        JSONObject obj = array.optJSONObject(i);
                        if (obj != null) {
                            items.add(obj);
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        @Override
        public void onDestroy() {
            items.clear();
        }

        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) return null;

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_solodiary_item);
            try {
                JSONObject item = items.get(position);
                if (item == null) return null;

                views.setInt(R.id.solodiary_item_root, "setBackgroundResource",
                        WidgetThemeHelper.getItemBgForTransparency(isDark, transparency));

                String timeText = item.optString("timeText", "00:00");
                String name = item.optString("name", "").trim();
                if (name.isEmpty()) {
                    name = item.optString("code", "Activity").trim();
                }
                double debit = item.optDouble("debit", 0);
                double credit = item.optDouble("credit", 0);
                String debitText = item.optString("debitText", "").trim();
                String creditText = item.optString("creditText", "").trim();
                String pointsText = item.optString("pointsText", "+0 pts").trim();
                String description = item.optString("description", "").trim();
                String attachment = item.optString("attachment", "").trim();
                boolean isGoal = item.optBoolean("isGoal", false);

                views.setTextViewText(R.id.solodiary_item_time, timeText);
                views.setTextColor(R.id.solodiary_item_time, isDark ? 0xFFCBD5E1 : 0xFF334155);
                views.setTextViewText(R.id.solodiary_item_activity, name);
                views.setTextColor(R.id.solodiary_item_debit, isDark ? 0xFFF87171 : 0xFFDC2626);
                views.setTextColor(R.id.solodiary_item_credit, isDark ? 0xFF34D399 : 0xFF059669);
                views.setTextColor(R.id.solodiary_item_description, isDark ? 0xFFE2E8F0 : 0xFF334155);

                if (isGoal) {
                    int green = isDark ? 0xFF34D399 : 0xFF059669;
                    views.setTextColor(R.id.solodiary_item_activity, green);
                    views.setTextColor(R.id.solodiary_item_points, green);
                } else {
                    views.setTextColor(R.id.solodiary_item_activity, isDark ? 0xFFFFFFFF : 0xFF0F172A);
                    views.setTextColor(R.id.solodiary_item_points, isDark ? 0xFF38BDF8 : 0xFF1D4ED8);
                }

                if (debit > 0 && !debitText.isEmpty()) {
                    views.setTextViewText(R.id.solodiary_item_debit, debitText);
                    views.setViewVisibility(R.id.solodiary_item_debit, View.VISIBLE);
                } else {
                    views.setViewVisibility(R.id.solodiary_item_debit, View.GONE);
                }

                if (credit > 0 && !creditText.isEmpty()) {
                    views.setTextViewText(R.id.solodiary_item_credit, creditText);
                    views.setViewVisibility(R.id.solodiary_item_credit, View.VISIBLE);
                } else {
                    views.setViewVisibility(R.id.solodiary_item_credit, View.GONE);
                }

                views.setTextViewText(R.id.solodiary_item_points, pointsText);

                Intent rowFillIntent = new Intent();
                rowFillIntent.putExtra("widget_target", "daily_activity_item");
                rowFillIntent.putExtra("entry_id", item.optString("id", ""));
                rowFillIntent.putExtra("date", item.optString("date", ""));
                views.setOnClickFillInIntent(R.id.solodiary_item_root, rowFillIntent);
                views.setOnClickFillInIntent(R.id.solodiary_item_row1, rowFillIntent);
                views.setOnClickFillInIntent(R.id.solodiary_item_description, rowFillIntent);

                boolean hasDesc = !description.isEmpty();
                boolean hasAttachment = !attachment.isEmpty();

                if (hasDesc || hasAttachment) {
                    views.setViewVisibility(R.id.solodiary_item_second_row, View.VISIBLE);
                    if (hasDesc) {
                        views.setTextViewText(R.id.solodiary_item_description, description);
                        views.setViewVisibility(R.id.solodiary_item_description, View.VISIBLE);
                    } else {
                        views.setTextViewText(R.id.solodiary_item_description, "");
                        views.setViewVisibility(R.id.solodiary_item_description, View.INVISIBLE);
                    }

                    if (hasAttachment) {
                        views.setInt(R.id.solodiary_item_attachment, "setBackgroundResource",
                                isDark ? R.drawable.widget_attachment_chip_bg : R.drawable.widget_attachment_chip_bg_light);
                        views.setViewVisibility(R.id.solodiary_item_attachment, View.VISIBLE);

                        Intent urlFillIntent = new Intent();
                        urlFillIntent.putExtra("widget_target", "open_attachment_url");
                        urlFillIntent.putExtra("attachment_url", attachment);
                        views.setOnClickFillInIntent(R.id.solodiary_item_attachment, urlFillIntent);
                    } else {
                        views.setViewVisibility(R.id.solodiary_item_attachment, View.GONE);
                        views.setOnClickFillInIntent(R.id.solodiary_item_attachment, rowFillIntent);
                    }
                } else {
                    views.setViewVisibility(R.id.solodiary_item_second_row, View.GONE);
                    views.setOnClickFillInIntent(R.id.solodiary_item_attachment, rowFillIntent);
                }
            } catch (Exception ignored) {
            }

            return views;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            return position;
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
