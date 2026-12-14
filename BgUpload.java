package PKGPLACEHOLDER;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.IBinder;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * رفع الصور في الخلفية من غير أي مكتبات زيادة.
 * الصفحة بتبعت الصورة هنا، والخدمة (Svc) بترفعها في Thread لوحده،
 * فبتكمّل حتى لو المستخدم خرج من التطبيق أو النت قطع (بترجع تاني لوحدها).
 */
public class BgUpload {

    private final Context ctx;

    public BgUpload(Context c) { this.ctx = c.getApplicationContext(); }

    @JavascriptInterface
    public void queue(String name, String b64, String url, String key) {
        try {
            if (name == null || b64 == null || url == null) return;
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int n = sp.getInt("n", 0);
            JSONObject o = new JSONObject();
            o.put("name", name);
            o.put("b64", b64);
            o.put("url", url);
            o.put("key", key == null ? "" : key);
            o.put("try", 0);
            n = n + 1;
            sp.edit()
                    .putString("q" + n, o.toString())
                    .putInt("n", n)
                    .putInt("pending", sp.getInt("pending", 0) + 1)
                    .apply();
            Intent i = new Intent(ctx, Svc.class);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
        } catch (Throwable t) { }
    }

    @JavascriptInterface
    public String status() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            return "{\"pending\":" + sp.getInt("pending", 0) + ",\"pct\":" + sp.getInt("pct", 0) + "}";
        } catch (Throwable t) {
            return "{\"pending\":0,\"pct\":0}";
        }
    }

    static void pct(Context c, int v) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            sp.edit().putInt("pct", Math.max(0, Math.min(100, v))).apply();
        } catch (Throwable t) { }
    }

    static void drop(Context c, int idx) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int p = sp.getInt("pending", 0) - 1;
            sp.edit().remove("q" + idx).putInt("pending", Math.max(0, p)).putInt("pct", 0).apply();
        } catch (Throwable t) { }
    }

    public static class Svc extends Service {

        @Override
        public IBinder onBind(Intent i) { return null; }

        @Override
        public int onStartCommand(Intent intent, int flags, int startId) {
            try { startFg(); } catch (Throwable t) { }
            Thread th = new Thread(new Runnable() {
                @Override
                public void run() {
                    try { drain(); } catch (Throwable t) { }
                    try { stopSelf(); } catch (Throwable t) { }
                }
            });
            th.setPriority(Thread.MIN_PRIORITY);
            th.start();
            return START_STICKY;
        }

        private void startFg() {
            String ch = "makhzan_up";
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.getNotificationChannel(ch) == null) {
                    NotificationChannel c = new NotificationChannel(ch, "رفع الصور", NotificationManager.IMPORTANCE_LOW);
                    c.setShowBadge(false);
                    nm.createNotificationChannel(c);
                }
            }
            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(this, ch)
                    : new Notification.Builder(this);
            b.setContentTitle("MAKHZAN")
                    .setContentText("بيترفع الصور في الخلفية…")
                    .setSmallIcon(android.R.drawable.stat_sys_upload)
                    .setOngoing(true);
            startForeground(4411, b.build());
        }

        private void drain() {
            Context c = getApplicationContext();
            for (int guard = 0; guard < 200; guard++) {
                SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
                int n = sp.getInt("n", 0);
                int idx = -1;
                String raw = null;
                for (int i = 1; i <= n; i++) {
                    String v = sp.getString("q" + i, null);
                    if (v != null) { idx = i; raw = v; break; }
                }
                if (idx < 0 || raw == null) return;
                boolean ok = false;
                try {
                    JSONObject o = new JSONObject(raw);
                    ok = send(c, o.getString("name"), o.getString("b64"), o.getString("url"), o.getString("key"));
                } catch (Throwable t) { ok = false; }
                if (ok) {
                    BgUpload.drop(c, idx);
                } else {
                    int tries = 0;
                    try { tries = new JSONObject(raw).optInt("try", 0) + 1; } catch (Throwable t) { }
                    if (tries >= 6) {
                        BgUpload.drop(c, idx);
                    } else {
                        try {
                            JSONObject o = new JSONObject(raw);
                            o.put("try", tries);
                            sp.edit().putString("q" + idx, o.toString()).apply();
                        } catch (Throwable t) { }
                        try { Thread.sleep(5000); } catch (Throwable t) { }
                    }
                }
            }
        }

        private boolean send(Context c, String name, String b64, String base, String key) {
            HttpURLConnection con = null;
            try {
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                String u = base + "/storage/v1/object/equip-img/" + name;
                con = (HttpURLConnection) new URL(u).openConnection();
                con.setRequestMethod("POST");
                con.setDoOutput(true);
                con.setFixedLengthStreamingMode(bytes.length);
                con.setConnectTimeout(20000);
                con.setReadTimeout(60000);
                con.setRequestProperty("apikey", key);
                con.setRequestProperty("Authorization", "Bearer " + key);
                con.setRequestProperty("Content-Type", name != null && name.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg");
                con.setRequestProperty("x-upsert", "true");
                OutputStream os = con.getOutputStream();
                int chunk = 32768;
                int sent = 0;
                while (sent < bytes.length) {
                    int k = Math.min(chunk, bytes.length - sent);
                    os.write(bytes, sent, k);
                    sent += k;
                    BgUpload.pct(c, (int) ((sent * 100L) / Math.max(1, bytes.length)));
                }
                os.flush();
                os.close();
                int code = con.getResponseCode();
                return code >= 200 && code < 300;
            } catch (Throwable t) {
                return false;
            } finally {
                try { if (con != null) con.disconnect(); } catch (Throwable t) { }
            }
        }
    }

    /** تخزين آمن للتوكن: مفتاح AES جوه Android Keystore، والقيمة مشفّرة في SharedPreferences */
    public static class Sec {
        private final Context ctx;
        public Sec(Context c) { this.ctx = c.getApplicationContext(); }

        private android.security.keystore.KeyGenParameterSpec spec() throws Throwable {
            return new android.security.keystore.KeyGenParameterSpec.Builder("mz_sec",
                    android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build();
        }

        private javax.crypto.SecretKey key() throws Throwable {
            java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (!ks.containsAlias("mz_sec")) {
                javax.crypto.KeyGenerator kg = javax.crypto.KeyGenerator.getInstance(
                        android.security.keystore.KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
                kg.init(spec());
                kg.generateKey();
            }
            return ((java.security.KeyStore.SecretKeyEntry) ks.getEntry("mz_sec", null)).getSecretKey();
        }

        @JavascriptInterface
        public boolean ready() { try { return Build.VERSION.SDK_INT >= 23; } catch (Throwable t) { return false; } }

        @JavascriptInterface
        public String get(String k) {
            try {
                SharedPreferences sp = ctx.getSharedPreferences("mzsec", Context.MODE_PRIVATE);
                String v = sp.getString(k, null);
                if (v == null) return null;
                int i = v.indexOf(':');
                if (i < 0) return null;
                byte[] iv = Base64.decode(v.substring(0, i), Base64.DEFAULT);
                byte[] ct = Base64.decode(v.substring(i + 1), Base64.DEFAULT);
                javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                c.init(javax.crypto.Cipher.DECRYPT_MODE, key(), new javax.crypto.spec.GCMParameterSpec(128, iv));
                return new String(c.doFinal(ct), "UTF-8");
            } catch (Throwable t) { return null; }
        }

        @JavascriptInterface
        public boolean set(String k, String v) {
            try {
                if (v == null) { del(k); return true; }
                javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                c.init(javax.crypto.Cipher.ENCRYPT_MODE, key());
                byte[] ct = c.doFinal(v.getBytes("UTF-8"));
                String out = Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
                ctx.getSharedPreferences("mzsec", Context.MODE_PRIVATE).edit().putString(k, out).apply();
                return true;
            } catch (Throwable t) { return false; }
        }

        @JavascriptInterface
        public void del(String k) {
            try { ctx.getSharedPreferences("mzsec", Context.MODE_PRIVATE).edit().remove(k).apply(); } catch (Throwable t) { }
        }
    }
}
