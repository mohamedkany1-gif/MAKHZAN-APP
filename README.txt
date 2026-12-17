MAKHZAN v424 — الرفع في الخلفية + سجل الأخطاء + منع تكرار الأذون + سلوك قطع النت

الملفات اللي تترفع على GitHub (في جذر الريبو زي ما هي):
  BgUpload.java
  data.js
  app.js
  sw.js
  notif_logo.png
  notif_logo_stat.png

وملف الوركفلو: github/build-apk.yml
  ده بيروح في المسار .github/workflows/build-apk.yml (مش في الروت)
  من محرر GitHub: افتح .github/workflows/build-apk.yml وامسح اللي جواه والصق اللي في الملف ده.

مهم: لو فيه في الريبو ملفات قديمة اسمها notif_k.png أو notif_k_stat.png امسحها — الأيقونات بقت notif_logo.png و notif_logo_stat.png.

بعد الرفع:
  1) استنى نشر الموقع (Actions -> Pages).
  2) Actions -> Build MAKHZAN APK -> Run workflow.
  3) نزّل MAKHZAN.apk من الـRelease وثبّته فوق القديم.
  4) أول ما تفتح البرنامج هيطلب صلاحية الإشعارات — وافق عليها.

ملاحظات:
  - الإشعار بيظهر لوحده أول ما الرفع يبدأ، وبيشيل نفسه بعد ~ثانيتين.
  - السحب يمين أو شمال بيشيله فورًا، والرفع مكمّل.
  - زرار «إيقاف» بيوقف الرفع الحالي والصور تفضل مستنية ترفع بعدين.
  - مفيش أي كارت أو شريط جوه التطبيق.
