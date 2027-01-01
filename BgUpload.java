package PKGPLACEHOLDER;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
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

    /** v3: عملية جديدة دخلت الطابور — الخدمة لو نايمة تستنى دورها تصحى فورًا. */
    static volatile boolean WAKE = false;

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
                    .putLong("pause", 0)
                    .commit();
            // v442: pending بيتحسب من العناصر الموجودة فعلًا — مفيش عدّاد بيفضل معلّق
            sp.edit().putInt("pending", recount(sp)).apply();
            WAKE = true;
            Intent i = new Intent(ctx, Svc.class);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
        } catch (Throwable t) { }
    }

    /** v442: الصفحة بتقول للجسر الجلسة الحقيقية اللي مسجّلة دلوقتي،
     *  فالطابور بيرفع بالتوكن الشغال مش بتوكن قديم محفوظ مع الصورة. */
    @JavascriptInterface
    public void setSession(String access, String refresh) {
        try {
            if (access == null || access.length() == 0) return;
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            sp.edit()
                    .putString("sacc", access)
                    .putString("sref", refresh == null ? "" : refresh)
                    .putLong("sts", System.currentTimeMillis())
                    .apply();
        } catch (Throwable t) { }
    }

    /** إصدار الجسر. الصفحة بتستخدمه عشان تعرف إن النسخة دي بتاخد توكن الجلسة (6 باراميترات). */
    @JavascriptInterface
    public int ver() { return 3; }

    /** v3: عنصر من طابور الصفحة (صف جدول / طلب REST) — نفس الطابور ونفس الخدمة، فبيترفع والتطبيق مقفول.
     *  json فيه: m (method) · p (path جوه السيرفر) · b (body) · pr (Prefer) · seq · url · key · access · refresh.
     *  بيرجّع true بس لو الكتابة على القرص تمّت (commit) — الصفحة ما بتشيلش العملية من طابورها غير كده. */
    @JavascriptInterface
    public boolean req(String json) {
        try {
            if (json == null || json.length() == 0) return false;
            JSONObject o = new JSONObject(json);
            String m = o.optString("m", "").toUpperCase();
            String p = o.optString("p", "");
            if (m.length() == 0 || p.length() == 0) return false;
            o.put("m", m);
            o.put("try", 0);
            o.put("at", 0);
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            int n = sp.getInt("n", 0) + 1;
            boolean ok = sp.edit().putString("q" + n, o.toString()).putInt("n", n).putLong("pause", 0).commit();
            if (!ok) return false;
            sp.edit().putInt("pending", recount(sp)).apply();
            WAKE = true;
            Intent i = new Intent(ctx, Svc.class);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
            return true;
        } catch (Throwable t) { return false; }
    }

    /** العمليات اللي السيرفر قبلها (seq) — القراءة بتمسح، فالصفحة تاخدها مرة واحدة. */
    @JavascriptInterface
    public String acked() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            String v = sp.getString("ackq", "[]");
            sp.edit().remove("ackq").apply();
            return (v == null || v.length() == 0) ? "[]" : v;
        } catch (Throwable t) { return "[]"; }
    }

    /** العمليات اللي فشلت فشل نهائي (السيرفر رفضها): [{s:seq, e:السبب}] — القراءة بتمسح. */
    @JavascriptInterface
    public String bads() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            String v = sp.getString("badq", "[]");
            sp.edit().remove("badq").apply();
            return (v == null || v.length() == 0) ? "[]" : v;
        } catch (Throwable t) { return "[]"; }
    }

    /** seq بتاع العملية اللي السيرفر قبلها (بيتسجل للصفحة عشان تشيلها من السجل). */
    static void ackRow(Context c, JSONObject o) {
        try {
            if (o == null) return;
            String sq = o.optString("seq", "");
            if (sq == null || sq.length() == 0) return;
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            JSONArray a;
            try { a = new JSONArray(sp.getString("ackq", "[]")); } catch (Throwable t) { a = new JSONArray(); }
            a.put(sq);
            while (a.length() > 300) { try { a.remove(0); } catch (Throwable t) { break; } }
            sp.edit().putString("ackq", a.toString()).commit();
        } catch (Throwable t) { }
    }

    /** العملية فشلت نهائي: بتتسجل بالـseq والسبب عشان الصفحة ترجّعها لطابورها وتقول لمحمد. */
    static void badRow(Context c, JSONObject o, String why) {
        try {
            if (o == null) return;
            String sq = o.optString("seq", "");
            if (sq == null || sq.length() == 0) return;
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            JSONArray a;
            try { a = new JSONArray(sp.getString("badq", "[]")); } catch (Throwable t) { a = new JSONArray(); }
            JSONObject b = new JSONObject();
            b.put("s", sq);
            b.put("e", why == null ? "" : why);
            b.put("t", o.optString("t", ""));
            a.put(b);
            while (a.length() > 200) { try { a.remove(0); } catch (Throwable t) { break; } }
            sp.edit().putString("badq", a.toString()).commit();
        } catch (Throwable t) { }
    }

    /** لو فيه صور مستنية من مرة فاتت، بنشغّل الخدمة تكمّلها أول ما التطبيق يفتح. */
    @JavascriptInterface
    public void kick() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            // v442: pending يتحسب من الطابور الحقيقي، ولو مفيش عنصر جاهز دلوقتي مفيش خدمة ولا إشعار
            int p = recount(sp);
            sp.edit().putInt("pending", p).apply();
            if (p <= 0) return;
            // v3: لو كله في استنى دور، الخدمة بتقوم وتستنى الميعاد جوه (بدل ما الرفع يقف لحد ما التطبيق يفتح تاني)
            WAKE = true;
            sp.edit().putLong("pause", 0).apply();
            Intent i = new Intent(ctx, Svc.class);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
        } catch (Throwable t) { }
    }

    @JavascriptInterface
    public String status() {
        try {
            SharedPreferences sp = ctx.getSharedPreferences("upq", Context.MODE_PRIVATE);
            JSONObject r = new JSONObject();
            r.put("pending", recount(sp));
            r.put("pct", sp.getInt("pct", 0));
            r.put("err", lastErr(sp));
            r.put("failed", failedCount(sp));
            r.put("why", sp.getString("lastgive", ""));
            return r.toString();
        } catch (Throwable t) {
            return "{\"pending\":0,\"pct\":0,\"err\":\"\",\"failed\":0}";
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
        Nof.progress(c, v);
    }

    static void drop(Context c, int idx) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            sp.edit().remove("q" + idx).putInt("pct", 0).commit();
            sp.edit().putInt("pending", recount(sp)).apply();
        } catch (Throwable t) { }
    }

    /** v442: عدد العناصر الفعلية في الطابور — هو مصدر الحقيقة للـpending. */
    static int recount(SharedPreferences sp) {
        int c = 0;
        try {
            int n = sp.getInt("n", 0);
            for (int i = 1; i <= n; i++) {
                try { if (sp.getString("q" + i, null) != null) c++; } catch (Throwable t) { }
            }
        } catch (Throwable t) { }
        return c;
    }

    /** فيه عنصر جاهز للرفع دلوقتي (مش في استنى دور)؟ */
    static boolean hasRunnable(SharedPreferences sp) {
        try {
            long now = System.currentTimeMillis();
            int n = sp.getInt("n", 0);
            for (int i = 1; i <= n; i++) {
                String v = sp.getString("q" + i, null);
                if (v == null) continue;
                long at = 0;
                try { at = new JSONObject(v).optLong("at", 0); } catch (Throwable t) { at = 0; }
                if (at <= now) return true;
            }
        } catch (Throwable t) { }
        return false;
    }

    /** صورة فشلت 5 مرات: بتتشال من الطابور واسمها بيتسجل في «failed» — مش بتترفع تاني،
     *  ومفيش أي حاجة بتتمسح من الموبايل. */
    static void giveUp(Context c, int idx, String name, String why) {
        try {
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            String nm = name == null ? "" : name;
            if (nm.length() > 0) {
                JSONArray a = null;
                try { a = new JSONArray(sp.getString("failed", "[]")); } catch (Throwable t) { a = new JSONArray(); }
                boolean has = false;
                for (int i = 0; i < a.length(); i++) { try { if (nm.equals(a.optString(i, ""))) { has = true; break; } } catch (Throwable t) { } }
                if (!has) a.put(nm);
                while (a.length() > 200) { try { a.remove(0); } catch (Throwable t) { break; } }
                sp.edit().putString("failed", a.toString()).apply();
            }
            sp.edit().putString("lastgive", (why == null ? "" : why)).apply();
            sp.edit().remove("q" + idx).putInt("pct", 0).commit();
            sp.edit().putInt("pending", recount(sp)).apply();
        } catch (Throwable t) { }
    }

    /** التوكن الجديد بيتكتب في الجلسة المحفوظة كمان عشان باقي العناصر تستخدمه. */
    static void saveSession(Context c, String access, String refresh) {
        try {
            if (access == null || access.length() == 0) return;
            SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
            sp.edit().putString("sacc", access)
                    .putString("sref", refresh == null ? "" : refresh)
                    .putLong("sts", System.currentTimeMillis()).apply();
        } catch (Throwable t) { }
    }

    static int failedCount(SharedPreferences sp) {
        try {
            JSONArray a = new JSONArray(sp.getString("failed", "[]"));
            return a.length();
        } catch (Throwable t) { return 0; }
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

    /** إشعار السيستم: بينزل أول ما الرفع يبدأ، بيشيل نفسه لوحده بعد ~ثانيتين،
     *  ولو سحبه بصباعه (يمين أو شمال) بيتشال فورًا — وفي الحالتين الرفع مكمّل في الخلفية.
     *  مفيش أي حاجة بتتعرض جوه التطبيق نفسه. */
    public static class Nof {

        static final int ID = 4411;
        static final String CH = "makhzan_up2";   // قناة جديدة: القناة القديمة كانت هادية ومش بتطلع فوق الشاشة
        static final long SHOW_MS = 2000L;        // قد إيه الإشعار بيفضل ظاهر قبل ما يشيل نفسه

        private static volatile long until = 0L;
        private static volatile int idx = 1, tot = 1;
        private static Bitmap large = null;
        private static int lastPct = -1;

        public static void setIdx(int i, int n) {
            idx = Math.max(1, i);
            tot = Math.max(idx, n);
        }

        static int res(Context c, String name) {
            try { return c.getResources().getIdentifier(name, "drawable", c.getPackageName()); } catch (Throwable t) { return 0; }
        }

        static NotificationManager nm(Context c) {
            try { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); } catch (Throwable t) { return null; }
        }

        static void chan(Context c) {
            if (Build.VERSION.SDK_INT < 26) return;
            try {
                NotificationManager m = nm(c);
                if (m == null || m.getNotificationChannel(CH) != null) return;
                NotificationChannel ch = new NotificationChannel(CH, "رفع الصور في الخلفية", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("إشعار بيبان لحظة رفع الصور وبعدها بيشيل نفسه");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
                m.createNotificationChannel(ch);
            } catch (Throwable t) { }
        }

        /** "فاضل صورتين" — بصيغة عربية سليمة حسب العدد الباقي. */
        static String left(int n) {
            if (n <= 0) return "آخر صورة";
            if (n == 1) return "فاضل صورة واحدة";
            if (n == 2) return "فاضل صورتين";
            if (n <= 10) return "فاضل " + n + " صور";
            return "فاضل " + n + " صورة";
        }

        public static Notification build(Context c, int i, int n, int pct) {
            chan(c);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(c, CH) : new Notification.Builder(c);
            int sm = res(c, "ic_stat_logo");
            b.setSmallIcon(sm != 0 ? sm : android.R.drawable.stat_sys_upload);
            try {
                if (large == null) {
                    int lg = res(c, "ic_notif_logo");
                    if (lg != 0) large = BitmapFactory.decodeResource(c.getResources(), lg);
                }
                if (large != null) b.setLargeIcon(large);
            } catch (Throwable t) { }
            int done = Math.max(0, i - 1);
            int all = Math.max(1, n);
            String main = "بيتم الرفع في الخلفية · " + Math.max(1, i) + " من " + all;
            String sub = left(all - done - 1);
            // «فاضل صورتين» على نفس السطر وبخط أصغر شوية
            String line = main + " · " + sub;
            android.text.SpannableString sp = new android.text.SpannableString(line);
            try {
                sp.setSpan(new android.text.style.RelativeSizeSpan(0.82f),
                        line.length() - sub.length(), line.length(),
                        android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            } catch (Throwable t) { }
            b.setContentTitle("MAKHZAN")
                    .setContentText(sp)
                    .setStyle(new Notification.BigTextStyle().bigText(sp))
                    .setProgress(100, Math.max(0, Math.min(100, pct)), false)
                    .setOngoing(false)
                    .setAutoCancel(true)
                    .setOnlyAlertOnce(true)
                    .setShowWhen(false)
                    .setCategory(Notification.CATEGORY_PROGRESS)
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setPriority(Notification.PRIORITY_HIGH)
                    .setColor(0xFFF59E0B);
            // الإشعار يطلع فورًا مش بعد ١٠ ثواني (أندرويد ١٢ بيأخّره افتراضيًا)
            if (Build.VERSION.SDK_INT >= 31) {
                try { b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE); } catch (Throwable t) { }
            }
            // فتح التطبيق
            try {
                Intent o = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                if (o != null) {
                    o.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                    PendingIntent pa = PendingIntent.getActivity(c, 11, o,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    b.setContentIntent(pa);
                    b.addAction(0, "فتح التطبيق", pa);
                }
            } catch (Throwable t) { }
            // إيقاف
            try {
                Intent s = new Intent(c, Svc.class);
                s.setAction(Svc.ACT_STOP);
                b.addAction(0, "إيقاف", PendingIntent.getService(c, 12, s,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            } catch (Throwable t) { }
            // السحب = الإشعار بيتشال، والرفع مكمّل
            try {
                Intent d = new Intent(c, Svc.class);
                d.setAction(Svc.ACT_SWIPE);
                b.setDeleteIntent(PendingIntent.getService(c, 13, d,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            } catch (Throwable t) { }
            return b.build();
        }

        /** يظهر (أو يحدّث) الإشعار، ويعلّم إنه لازم يشيل نفسه بعد ثانيتين. */
        static void show(Context c, int i, int n, int pct) {
            setIdx(i, n);
            lastPct = -1;
            until = System.currentTimeMillis() + SHOW_MS;
            try { NotificationManager m = nm(c); if (m != null) m.notify(ID, build(c, idx, tot, pct)); } catch (Throwable t) { }
        }

        /** تحديث شريط التقدّم — بس لو الإشعار لسه ظاهر (بعد ما يشيل نفسه مبنرجّعوش). */
        static void progress(Context c, int pct) {
            if (System.currentTimeMillis() > until) return;
            int q = (pct / 5) * 5;
            if (q == lastPct && pct != 100) return;
            lastPct = q;
            try { NotificationManager m = nm(c); if (m != null) m.notify(ID, build(c, idx, tot, pct)); } catch (Throwable t) { }
        }

        static void hide(Context c) {
            until = 0L;
            try { NotificationManager m = nm(c); if (m != null) m.cancel(ID); } catch (Throwable t) { }
        }
    }

    public static class Svc extends Service {

        static final String ACT_STOP = "mz.stop";
        static final String ACT_SWIPE = "mz.swipe";

        private static volatile boolean running = false;
        private Handler H;
        private Runnable hideTask;
        private PowerManager.WakeLock wl;

        @Override
        public IBinder onBind(Intent i) { return null; }

        @Override
        public int onStartCommand(Intent intent, int flags, int startId) {
            String act = intent == null ? null : intent.getAction();
            if (ACT_STOP.equals(act)) {
                // زرار «إيقاف»: الرفع يقف، والصور تفضل في الطابور ترفع بعدين — مفيش صورة بتضيع
                try { pause(this); } catch (Throwable t) { }
                hideNof();
                try { stopSelf(); } catch (Throwable t) { }
                return START_NOT_STICKY;
            }
            if (ACT_SWIPE.equals(act)) {
                // سحب الإشعار: بيتشال، والخدمة والرفع مكمّلين
                Nof.hide(this);
                return START_STICKY;
            }
            startFg();
            if (!running) {
                running = true;
                Thread th = new Thread(new Runnable() {
                    @Override
                    public void run() {
                        try { drain(); } catch (Throwable t) { }
                        running = false;
                        try { hideNof(); } catch (Throwable t) { }
                        try { stopSelf(); } catch (Throwable t) { }
                    }
                });
                th.setPriority(Thread.MIN_PRIORITY);
                th.start();
            }
            return START_STICKY;
        }

        /** الإشعار بينزل مع بداية الرفع، وبعد ثانيتين بيشيل نفسه والخدمة تكمّل كخدمة عادية. */
        private void startFg() {
            try {
                Nof.chan(this);
                try {
                    SharedPreferences sp = getSharedPreferences("upq", Context.MODE_PRIVATE);
                    Nof.setIdx(1, Math.max(1, sp.getInt("pending", 1)));
                } catch (Throwable t) { }
                startForeground(Nof.ID, Nof.build(this, Nof.idx, Nof.tot, 0));
                Nof.until = System.currentTimeMillis() + Nof.SHOW_MS;
            } catch (Throwable t) { }
            try {
                if (H == null) H = new Handler(Looper.getMainLooper());
                if (hideTask != null) H.removeCallbacks(hideTask);
                hideTask = new Runnable() {
                    @Override
                    public void run() {
                        Nof.hide(Svc.this);
                        try {
                            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
                            else stopForeground(true);
                        } catch (Throwable t) { }
                    }
                };
                H.postDelayed(hideTask, Nof.SHOW_MS);
            } catch (Throwable t) { }
        }

        private void hideNof() {
            try { if (H != null && hideTask != null) H.removeCallbacks(hideTask); } catch (Throwable t) { }
            Nof.hide(this);
            try {
                if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
                else stopForeground(true);
            } catch (Throwable t) { }
        }

        static void pause(Context c) {
            try { c.getSharedPreferences("upq", Context.MODE_PRIVATE).edit().putLong("pause", System.currentTimeMillis()).apply(); } catch (Throwable t) { }
        }

        static boolean paused(SharedPreferences sp) {
            try { return sp.getLong("pause", 0) > 0; } catch (Throwable t) { return false; }
        }

        private void drain() {
            Context c = getApplicationContext();
            int done = 0;
            // الشاشة ممكن تكون مقفولة: بنخلي المعالج صاحي لحد ما الطابور يخلص
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "makhzan:upload");
                    wl.setReferenceCounted(false);
                    wl.acquire(30 * 60 * 1000L);
                }
            } catch (Throwable t) { }
            try {
                int idle = 0;
                for (int guard = 0; guard < 200; guard++) {
                    SharedPreferences sp = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
                    if (paused(sp)) return;   // اتوقف من الإشعار — الصور مستنية في الطابور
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
                        // v3: صف مستني دوره = اللي بعده ما يسبقهوش (الرفع لازم يسبق الحذف/التعديل)
                        try { if (new JSONObject(v).has("m")) break; } catch (Throwable t) { }
                    }
                    if (idx < 0 || raw == null) {
                        // v3: فيه عناصر مستنية دور؟ الخدمة تفضل صاحية وتستنى الميعاد (مش تقف)
                        // عشان الرفع يكمّل والتطبيق مقفول. بحد أقصى ٦ مرات × ١٠ دقايق.
                        if (soonest > 0 && idle < 60) {
                            idle++;
                            WAKE = false;
                            long end = System.currentTimeMillis() + Math.min(600000L, Math.max(3000L, soonest - System.currentTimeMillis()));
                            while (System.currentTimeMillis() < end && !WAKE) {
                                try { Thread.sleep(Math.min(1000L, Math.max(1L, end - System.currentTimeMillis()))); } catch (Throwable t) { break; }
                            }
                            continue;
                        }
                        // v442: مفيش عنصر جاهز دلوقتي — الخدمة بتقف (والإشعار معاها)،
                        // واللي في استنى دور بيرجع مع أول queue() أو kick().
                        return;
                    }
                    Nof.setIdx(done + 1, done + Math.max(1, sp.getInt("pending", 0)));
                    int code = UP_NET;
                    JSONObject o = null;
                    try {
                        o = new JSONObject(raw);
                        code = send(c, o);
                    } catch (Throwable t) { code = UP_NET; }
                    if (o == null || code == UP_OK) {
                        ackRow(c, o);            // v3: الصفحة تعرف إن العملية اتأكدت على السيرفر
                        BgUpload.drop(c, idx);   // نجح، أو عنصر تالف مش مقروء
                        done = done + 1;
                    } else {
                        // فشل: العنصر بياخد ميعاد جاي، وبعد 5 محاولات بيتشال خلاص
                        // (اسمه بيتسجل في «failed» ومش بيتجرّب تاني — ومفيش حاجة بتتمسح من الموبايل).
                        int tries = 0;
                        try { tries = o.optInt("try", 0) + 1; } catch (Throwable t) { }
                        boolean perm = false;
                        try { perm = o.optBoolean("perm", false); } catch (Throwable t) { perm = false; }
                        if (perm) {
                            String nm = "", wy = "";
                            try { nm = o.optString("name", ""); } catch (Throwable t) { nm = ""; }
                            try { wy = o.optString("err", ""); } catch (Throwable t) { wy = ""; }
                            badRow(c, o, wy);    // v3: العملية ترجع لطابور الصفحة بالسبب
                            giveUp(c, idx, nm, wy);
                            done = done + 1;
                        } else {
                            int w = waitSec(tries, code == UP_AUTH);
                            try {
                                o.put("try", tries);
                                o.put("at", System.currentTimeMillis() + w * 1000L);
                                sp.edit().putString("q" + idx, o.toString()).apply();
                            } catch (Throwable t) { }
                        }
                    }
                }
            } finally {
                try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable t) { }
            }
        }

        /** رفع واحد بجلسة المستخدم: بيجدّد التوكن الأول لو محتاج، ولو التجديد فشل بيرجع UP_AUTH
         *  والعنصر بيفضل في الطابور لحد ما يجي دور تاني. مفيش رفع بتوكن منتهي. */
        private int send(Context c, JSONObject o) {
            String name = "", base = "", key = "", access = "", refresh = "", b64 = "";
            // v3: العنصر ممكن يكون طلب REST لصف جدول، مش صورة
            boolean isReq = false;
            try { isReq = o.has("m") && o.optString("p", "").length() > 0; } catch (Throwable t) { isReq = false; }
            try {
                base = o.getString("url");
                key = o.optString("key", "");
                access = o.optString("access", "");
                refresh = o.optString("refresh", "");
                if (!isReq) { name = o.getString("name"); b64 = o.getString("b64"); }
            } catch (Throwable t) { BgUpload.note(o, "بيانات العنصر ناقصة"); try { o.put("perm", true); } catch (Throwable t2) { } return UP_DATA; }

            // v442: الجلسة الحقيقية المسجّلة في الجهاز هي الأصل — توكن العنصر fallback بس
            try {
                SharedPreferences sp0 = c.getSharedPreferences("upq", Context.MODE_PRIVATE);
                String sa = sp0.getString("sacc", "");
                String sr = sp0.getString("sref", "");
                if (sa != null && sa.length() > 0) {
                    access = sa;
                    if (sr != null && sr.length() > 0) refresh = sr;
                }
            } catch (Throwable t) { }

            if (needRefresh(access)) {
                String[] nt = refreshToken(base, key, refresh);
                if (nt == null) { BgUpload.note(o, "الجلسة محتاجة تجديد والتجديد فشل"); return UP_AUTH; }   // نسيبها في الطابور ونجرب بعدين
                access = nt[0];
                if (nt[1] != null && nt[1].length() > 0) refresh = nt[1];
                saveSession(c, access, refresh);
                try { o.put("access", access); o.put("refresh", refresh); } catch (Throwable t) { }
            }

            int code = isReq ? http(c, o, access) : upload(c, name, b64, base, key, access);
            if (code == 401 || code == 403) {
                // التوكن اتلغى أو انتهى والساعة باظت: تجديد واحد ومحاولة تانية
                String[] nt = refreshToken(base, key, refresh);
                if (nt == null) { BgUpload.note(o, "السيرفر رفض التوكن (" + code + ") والتجديد فشل"); return UP_AUTH; }
                access = nt[0];
                if (nt[1] != null && nt[1].length() > 0) refresh = nt[1];
                saveSession(c, access, refresh);
                try { o.put("access", access); o.put("refresh", refresh); } catch (Throwable t) { }
                code = isReq ? http(c, o, access) : upload(c, name, b64, base, key, access);
            }
            if (code >= 200 && code < 300) return UP_OK;
            if (code == 401 || code == 403) {
                // اتجدد التوكن وجرّبنا تاني وبرضه مرفوض → الرفض هنا دائم (صلاحية/مسار)
                BgUpload.note(o, "السيرفر رفض التوكن (" + code + ") بعد التجديد");
                try { o.put("perm", true); } catch (Throwable t) { }
                return UP_AUTH;
            }
            if (code == 0) { BgUpload.note(o, "الشبكة مقطوعة أو الطلب ما وصلش"); return UP_NET; }
            if (code == 400 || code == 404 || code == 409 || code == 413 || code == 415 || code == 422) {
                BgUpload.note(o, "السيرفر رد " + code);
                try { o.put("perm", true); } catch (Throwable t) { }
                return UP_HTTP;
            }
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

        /** v3: طلب REST واحد (صف جدول) بنفس التوكن — بيرجع كود HTTP (0 لو الشبكة فشلت). */
        private int http(Context c, JSONObject o, String access) {
            HttpURLConnection con = null;
            try {
                String m = o.getString("m");
                String p = o.getString("p");
                String body = o.optString("b", "");
                String pr = o.optString("pr", "");
                String base = o.getString("url");
                String key = o.optString("key", "");
                String u = base + "/" + p.replaceAll("^/+", "");
                con = (HttpURLConnection) new URL(u).openConnection();
                con.setRequestMethod(m);
                con.setConnectTimeout(20000);
                con.setReadTimeout(60000);
                con.setRequestProperty("apikey", key == null ? "" : key);
                con.setRequestProperty("Authorization", "Bearer " + access);
                con.setRequestProperty("Content-Type", "application/json");
                if (pr != null && pr.length() > 0) con.setRequestProperty("Prefer", pr);
                if (body != null && body.length() > 0 && !"GET".equals(m) && !"DELETE".equals(m)) {
                    byte[] bytes = body.getBytes("UTF-8");
                    con.setDoOutput(true);
                    con.setFixedLengthStreamingMode(bytes.length);
                    OutputStream os = con.getOutputStream();
                    os.write(bytes);
                    os.flush();
                    os.close();
                }
                int code = con.getResponseCode();
                try {
                    java.io.InputStream es = (code >= 400) ? con.getErrorStream() : con.getInputStream();
                    if (es != null) {
                        byte[] buf = new byte[2048];
                        while (es.read(buf) > 0) { }
                        es.close();
                    }
                } catch (Throwable t) { }
                return code;
            } catch (Throwable t) {
                return 0;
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

