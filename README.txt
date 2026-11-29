مخزني - Sigma Store - phase 1
1) Make a Supabase project. Run sql/01_tables.sql, then 02, then 03 (optional, needs pg_cron). Each ends with a verify SELECT.
2) Put SUPABASE_URL and SUPABASE_ANON_KEY in config.js.
3) Host the folder on any static host (Netlify/Cloudflare Pages/GitHub Pages) over https. Open on phone, Add to Home Screen.
4) Create the single user in Supabase Auth, then disable public signups.
Empty config.js = demo mode (data in the phone browser only).

--- خطة المرحلة 3 (مش في الـ ZIP الحالي) ---
تمييز الصور بالمقارنة مع المخزن: يقرا PN/رقم الرف لو واضح، يقارنه بالمخزن ويعرض "مطابق"،
ويعرض نسبة ثقة %، وأي حاجة أقل من حد معين تتطلب تأكيدك. محتاج API رؤية (مفتاح + إنترنت).
الخانات غير المقروءة تفضل فاضية، ولا يتم تخمين المقاس أو الضغط أو SCH.

--- تمييز الصور (اختياري) ---
إعدادات ← "تمييز الصور": الصق مفتاح Google Gemini (API key) من aistudio.google.com. المفتاح بيتحفظ على الموبايل بس.
من غير مفتاح كل حاجة شغالة، وصفحة "تمييز صورة" بتطابق بالكتابة اليدوية.
التعلّم: تصحيحاتك وروابط الأصناف المؤكدة بتتحفظ في الإعدادات (داخل النسخ الاحتياطي) وبتتستخدم الأول.

FLAT VERSION: every file is in one folder (no sub-folders) so it can be uploaded from a phone browser in one go. Put ALL files in the repo root. The sql/ folder is not included.
