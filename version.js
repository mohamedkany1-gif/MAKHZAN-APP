// version.js — v656
// رقم النسخة في مكان واحد. لازم يطابق:
//   • config.js  → BUILD
//   • app.js     → window.APP_VER
//   • version.json (نفس الملف ده، بيتقرأ من صفحة الفحص والمونيتور)
// لو اختلفوا، اختبار tests/version.test.mjs بيفشل قبل أي نشر.
(function () {
  var V = {
    version: '7.0.1',   // سيمانتيك: major.minor.patch
    build: 'v656',      // نفس BUILD في config.js — التطبيق بيقارن بيه عشان يحدّث نفسه
    api: 1,             // رقم تعاقد الـAPI/المخطط اللي التطبيق ده بيفهمه (شوف db/migrations)
    date: '2027-01-01'
  };
  V.check = function (remote) {
    try {
      if (!remote || typeof remote !== 'object') return { ok: false, buildOk: false, apiOk: false, why: 'مفيش ملف نسخة' };
      var buildOk = !remote.build || remote.build === V.build;
      var apiOk = remote.api == null || +remote.api === +V.api;
      return { ok: buildOk && apiOk, buildOk: buildOk, apiOk: apiOk, local: V, remote: remote };
    } catch (e) { return { ok: false, buildOk: false, apiOk: false, why: String(e) }; }
  };
  window.MZVER = V;
})();
