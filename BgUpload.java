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
    public void queue(String name, String b64, String url, String key, String access, String refresh) {
        try {
            if (name == null || b64 == null || url == null) return;
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int n = sp.getInt("n", 0);
            JSONObject o = new JSONObject();
            o.put("name", name);
            o.put("b64", b64);
            o.put("url", url);
            o.put("key", key == null ? "" : key);
            o.put("access", access == null ? "" : access);
            o.put("refresh", refresh == null ? "" : refresh);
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

    /** إصدار الجسر. الصفحة بتستخدمه عشان تعرف إن النسخة دي بتاخد توكن الجلسة (6 باراميترات). */
    @JavascriptInterface
    public int ver() { return 2; }

    @JavascriptInterface
    public String status() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            JSONObject r = new JSONObject();
            r.put("pending", sp.getInt("pending", 0));
            r.put("pct", sp.getInt("pct", 0));
            r.put("err", lastErr(sp));
            return r.toString();
        } catch (Throwable t) {
            return "{\"pending\":0,\"pct\":0,\"err\":\"\"}";
        }
    }

    /** آخر سبب فشل مسجّل في الطابور (نص فاضي لو مفيش). */
    static String lastErr(SharedPreferences sp) {
        try {
            int n = sp.getInt("n", 0);
            for (int i = 1; i <= n; i++) {
                String v = sp.getString("q" + i, null);
                if (v == null) continue;
                String e = "";
                try { e = new JSONObject(v).optString("err", ""); } catch (Throwable t) { e = ""; }
                if (e != null && e.length() > 0) return e;
            }
        } catch (Throwable t) { }
        return "";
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

    /* نتيجة محاولة الرفع */
    private static final int UP_OK = 0;     // نجح
    private static final int UP_NET = 1;    // الشبكة مقطوعة / الطلب ما وصلش
    private static final int UP_HTTP = 2;   // السيرفر رد بكود مش 2xx
    private static final int UP_AUTH = 3;   // مشكلة توكن/جلسة والتجديد فشل كمان
    private static final int UP_DATA = 4;   // بيانات العنصر نفسها ناقصة

    /** آخر سبب فشل بيتسجل في العنصر نفسه (حقل err) عشان يبان لو حصل. */
    static void note(JSONObject o, String why) {
        try { if (o != null) o.put("err", why == null ? "" : why); } catch (Throwable t) { }
    }

    /** الانتظار قبل المحاولة الجاية:
     *  أول 5 محاولات 5 ثواني، لحد 10 محاولات 30 ثانية، وبعدها 5 دقايق بتتضاعف
     *  كل 5 محاولات لحد ساعة كحد أقصى. ومشكلة الجلسة بتستنى 5 دقايق على الأقل. */
    static int waitSec(int tries, boolean auth) {
        int w;
        if (tries <= 5) w = 5;
        else if (tries <= 10) w = 30;
        else {
            int step = (tries - 11) / 5;
            long v = 300L;
            for (int i = 0; i < step && v < 3600L; i++) v = v * 2L;
            w = (int) Math.min(3600L, v);
        }
        if (auth && w < 300) w = 300;
        return w;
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
                long now = System.currentTimeMillis();
                long soonest = -1;
                for (int i = 1; i <= n; i++) {
                    String v = sp.getString("q" + i, null);
                    if (v == null) continue;
                    long at = 0;
                    try { at = new JSONObject(v).optLong("at", 0); } catch (Throwable t) { at = 0; }
                    if (at <= now) { idx = i; raw = v; break; }   // جاهز دلوقتي — ياخد دوره
                    if (soonest < 0 || at < soonest) soonest = at;
                }
                if (idx < 0 || raw == null) {
                    // مفيش عنصر جاهز دلوقتي: لو الطابور فاضي نخرج،
                    // ولو فيه عناصر مستنية دورها بننام لحد أقرب ميعاد (بحد أقصى ساعة).
                    if (soonest < 0) return;
                    long sl = soonest - now;
                    if (sl < 1000L) sl = 1000L;
                    if (sl > 3600000L) sl = 3600000L;
                    try { Thread.sleep(sl); } catch (Throwable t) { }
                    continue;
                }
                int code = UP_NET;
                JSONObject o = null;
                try {
                    o = new JSONObject(raw);
                    code = send(c, o);
                } catch (Throwable t) { code = UP_NET; }
                if (o == null || code == UP_OK) {
                    BgUpload.drop(c, idx);   // نجح، أو عنصر تالف مش مقروء
                } else {
                    // فشل: العنصر بيفضل في الطابور للأبد — مفيش إسقاط خالص.
                    // بياخد ميعاد (at) بعيد، فباقي العناصر بتاخد دورها وهو مش بيعطلها،
                    // ولما كله يستنى بننام لحد أقرب ميعاد بدل ما نلف على الفاضي.
                    int tries = 0;
                    try { tries = o.optInt("try", 0) + 1; } catch (Throwable t) { }
                    int w = waitSec(tries, code == UP_AUTH);
                    try {
                        o.put("try", tries);
                        o.put("at", System.currentTimeMillis() + w * 1000L);
                        sp.edit().putString("q" + idx, o.toString()).apply();
                    } catch (Throwable t) { }
                }
            }
        }

        /** رفع واحد بجلسة المستخدم: بيجدّد التوكن الأول لو محتاج، ولو التجديد فشل بيرجع UP_AUTH
         *  والعنصر بيفضل في الطابور لحد ما يجي دور تاني. مفيش رفع بتوكن منتهي. */
        private int send(Context c, JSONObject o) {
            String name = "", base = "", key = "", access = "", refresh = "", b64 = "";
            try {
                name = o.getString("name");
                b64 = o.getString("b64");
                base = o.getString("url");
                key = o.optString("key", "");
                access = o.optString("access", "");
                refresh = o.optString("refresh", "");
            } catch (Throwable t) { BgUpload.note(o, "بيانات العنصر ناقصة"); return UP_DATA; }

            if (needRefresh(access)) {
                String[] nt = refreshToken(base, key, refresh);
                if (nt == null) { BgUpload.note(o, "الجلسة محتاجة تجديد والتجديد فشل"); return UP_AUTH; }   // نسيبها في الطابور ونجرب بعدين
                access = nt[0];
                if (nt[1] != null && nt[1].length() > 0) refresh = nt[1];
                try { o.put("access", access); o.put("refresh", refresh); } catch (Throwable t) { }
            }

            int code = upload(c, name, b64, base, key, access);
            if (code == 401 || code == 403) {
                // التوكن اتلغى أو انتهى والساعة باظت: تجديد واحد ومحاولة تانية
                String[] nt = refreshToken(base, key, refresh);
                if (nt == null) { BgUpload.note(o, "السيرفر رفض التوكن (" + code + ") والتجديد فشل"); return UP_AUTH; }
                access = nt[0];
                if (nt[1] != null && nt[1].length() > 0) refresh = nt[1];
                try { o.put("access", access); o.put("refresh", refresh); } catch (Throwable t) { }
                code = upload(c, name, b64, base, key, access);
            }
            if (code >= 200 && code < 300) return UP_OK;
            if (code == 401 || code == 403) { BgUpload.note(o, "السيرفر رفض التوكن (" + code + ")"); return UP_AUTH; }
            if (code == 0) { BgUpload.note(o, "الشبكة مقطوعة أو الطلب ما وصلش"); return UP_NET; }
            BgUpload.note(o, "السيرفر رد " + code);
            return UP_HTTP;
        }

        /** التوكن منتهي أو قرب ينتهي؟ (بنقرا exp من غير أي مكتبات) */
        private static boolean needRefresh(String jwt) {
            if (jwt == null || jwt.length() == 0) return true;
            try {
                String[] p = jwt.split("\\.");
                if (p.length < 2) return true;
                byte[] raw = Base64.decode(p[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
                JSONObject b = new JSONObject(new String(raw, "UTF-8"));
                long exp = b.optLong("exp", 0);
                if (exp <= 0) return true;
                return (exp * 1000L) < (System.currentTimeMillis() + 60000L);
            } catch (Throwable t) {
                return true;
            }
        }

        /** تجديد التوكن: POST /auth/v1/token?grant_type=refresh_token — بيرجع [access, refresh] أو null */
        private static String[] refreshToken(String base, String key, String rt) {
            HttpURLConnection con = null;
            try {
                if (base == null || base.length() == 0 || rt == null || rt.length() == 0) return null;
                URL u = new URL(base + "/auth/v1/token?grant_type=refresh_token");
                con = (HttpURLConnection) u.openConnection();
                con.setRequestMethod("POST");
                con.setDoOutput(true);
                con.setConnectTimeout(15000);
                con.setReadTimeout(20000);
                con.setRequestProperty("apikey", key == null ? "" : key);
                con.setRequestProperty("Content-Type", "application/json");
                JSONObject body = new JSONObject();
                body.put("refresh_token", rt);
                OutputStream os = con.getOutputStream();
                os.write(body.toString().getBytes("UTF-8"));
                os.flush();
                os.close();
                int code = con.getResponseCode();
                if (code < 200 || code >= 300) return null;
                java.io.InputStream is = con.getInputStream();
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int r;
                while ((r = is.read(buf)) > 0) bo.write(buf, 0, r);
                is.close();
                JSONObject j = new JSONObject(new String(bo.toByteArray(), "UTF-8"));
                String at = j.optString("access_token", "");
                if (at == null || at.length() == 0) return null;
                String nrt = j.optString("refresh_token", rt);
                return new String[]{at, nrt};
            } catch (Throwable t) {
                return null;
            } finally {
                try { if (con != null) con.disconnect(); } catch (Throwable t) { }
            }
        }

        /** الرفع الفعلي — بيرجع كود HTTP (0 لو حصل خطأ في الشبكة) */
        private int upload(Context c, String name, String b64, String base, String key, String access) {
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
                con.setRequestProperty("Authorization", "Bearer " + access);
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
                return con.getResponseCode();
            } catch (Throwable t) {
                return 0;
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
