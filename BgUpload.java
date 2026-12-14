package PKGPLACEHOLDER;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;

/**
 * رفع الصور في الخلفية: الصفحة بتبعت الصورة هنا، والرفع بيكمل مع النظام
 * حتى لو المستخدم خرج من التطبيق. فيه إعادة محاولة لو النت قطع.
 */
public class BgUpload {

    private final Context ctx;

    public BgUpload(Context c) { this.ctx = c.getApplicationContext(); }

    @JavascriptInterface
    public void queue(String name, String b64, String url, String key) {
        try {
            if (name == null || b64 == null || url == null) return;
            inc(ctx, 1);
            Data d = new Data.Builder()
                    .putString("name", name)
                    .putString("b64", b64)
                    .putString("url", url)
                    .putString("key", key == null ? "" : key)
                    .build();
            Constraints cs = new Constraints.Builder()
                    .setRequiredNetworkType(NetworkType.CONNECTED)
                    .build();
            OneTimeWorkRequest r = new OneTimeWorkRequest.Builder(UpWorker.class)
                    .setInputData(d)
                    .setConstraints(cs)
                    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 20, TimeUnit.SECONDS)
                    .build();
            WorkManager.getInstance(ctx).enqueue(r);
        } catch (Throwable t) { }
    }

    @JavascriptInterface
    public String status() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int p = sp.getInt("pending", 0);
            int pc = sp.getInt("pct", 0);
            return "{\"pending\":" + p + ",\"pct\":" + pc + "}";
        } catch (Throwable t) {
            return "{\"pending\":0,\"pct\":0}";
        }
    }

    static synchronized void inc(Context c, int d) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int p = Math.max(0, sp.getInt("pending", 0) + d);
            sp.edit().putInt("pending", p).putInt("pct", p > 0 ? sp.getInt("pct", 0) : 0).apply();
        } catch (Throwable t) { }
    }

    static synchronized void done(Context c) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int p = Math.max(0, sp.getInt("pending", 0) - 1);
            sp.edit().putInt("pending", p).putInt("pct", p > 0 ? sp.getInt("pct", 0) : 0).apply();
        } catch (Throwable t) { }
    }

    static synchronized void pct(Context c, int v) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            sp.edit().putInt("pct", Math.max(0, Math.min(100, v))).apply();
        } catch (Throwable t) { }
    }
}

class UpWorker extends Worker {

    UpWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        String name = getInputData().getString("name");
        String b64 = getInputData().getString("b64");
        String base = getInputData().getString("url");
        String key = getInputData().getString("key");
        int code = 0;
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            String u = base + "/storage/v1/object/equip-img/" + name;
            HttpURLConnection con = (HttpURLConnection) new URL(u).openConnection();
            con.setRequestMethod("POST");
            con.setDoOutput(true);
            con.setFixedLengthStreamingMode(bytes.length);
            con.setConnectTimeout(20000);
            con.setReadTimeout(60000);
            con.setRequestProperty("apikey", key);
            con.setRequestProperty("Authorization", "Bearer " + key);
            con.setRequestProperty("Content-Type", "image/jpeg");
            con.setRequestProperty("x-upsert", "true");
            OutputStream os = con.getOutputStream();
            int chunk = 32768;
            int sent = 0;
            while (sent < bytes.length) {
                int n = Math.min(chunk, bytes.length - sent);
                os.write(bytes, sent, n);
                sent += n;
                BgUpload.pct(c, (int) ((sent * 100L) / Math.max(1, bytes.length)));
            }
            os.flush();
            os.close();
            code = con.getResponseCode();
            con.disconnect();
        } catch (Throwable t) {
            return Result.retry();
        }
        if (code >= 200 && code < 300) {
            BgUpload.done(c);
            return Result.success();
        }
        if (code >= 500 || code == 429) return Result.retry();
        BgUpload.done(c);
        return Result.failure();
    }
              }
