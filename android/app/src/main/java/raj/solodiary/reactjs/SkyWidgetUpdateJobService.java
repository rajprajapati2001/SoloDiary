package raj.solodiary.reactjs;

import android.app.job.JobParameters;
import android.app.job.JobService;

public class SkyWidgetUpdateJobService extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        try {
            SoloDiaryWidgetProvider.updateAllWidgets(getApplicationContext());
        } catch (Exception ignored) {
        }
        jobFinished(params, false);
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
