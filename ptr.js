/* سحب الشاشة لتحت = تحديث (زي تويتر) — بيشتغل في شاشات القوايم بس، مش في الفورمات */
(function () {
  var APP = window.APP;
  if (!APP || !APP.reload || !APP.route) return;
  var OK = /^#\/(home|items|ext|docs|settings|equip|search)(\/|$)/;
  var TH = 28;        // تحديث بسحبة قصيرة
  var MAX = 42;       // أقصى حركة للمؤشر فقط
  var app = document.getElementById('app');
  if (!app) return;

  var ind = document.createElement('div');
  ind.id = 'ptr';
  ind.innerHTML = '<div class="ptrb">' +
    '<svg class="ptra" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4.6v13"/><path d="M6.2 12.4L12 18.2l5.8-5.8"/></svg>' +
    '<svg class="ptrs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.6" stroke-opacity=".22"/><path d="M12 3.4a8.6 8.6 0 0 1 8.6 8.6"/></svg>' +
    '</div><div class="ptrt">اسحب لتحت للتحديث</div>';
  document.body.appendChild(ind);
  var arw = ind.querySelector('.ptra');
  var txt = ind.querySelector('.ptrt');

  var on = false, busy = false, y0 = 0, x0 = 0, dist = 0, raf = 0, pend = 0;

  function paint(d) {
    dist = d;
    // لا نحرك محتوى الصفحة بالكامل. نحرك المؤشر الصغير فقط لتجنب ثقل الشاشة.
    ind.style.transform = 'translate3d(0,' + (d ? Math.min(d, TH + 5) : 0) + 'px)';
    ind.style.opacity = d ? Math.min(1, d / (TH * 0.55)) : 0;
    var pass = d >= TH;
    arw.style.transform = 'rotate(' + (pass ? 180 : Math.max(0, Math.min(180, d / TH * 170))) + 'deg)';
    txt.textContent = pass ? 'سيب عشان يحدّث' : 'اسحب لتحت للتحديث';
    ind.classList.toggle('pass', pass);
  }
  function release(anim) {
    paint(0);
    ind.classList.remove('pass');
  }
  function begin() {
    on = true; busy = true;
    app.classList.remove('ptr-anim');
    ind.classList.add('run');
    ind.style.transform = 'translate3d(0,' + TH + 'px)';
    ind.style.opacity = 1;
    txt.textContent = 'بيحدّث…';
    arw.style.transform = '';
    var done = false;
    // المؤشر بيتشال بعد ٢.٥ ثانية على الأكثر — ميقعدش يلف دقيقة والمستخدم مستني
    var stopSpin = function () { ind.classList.remove('run'); paint(0); };
    var guard = setTimeout(stopSpin, 2500);
    var fin = function (msg) {
      if (done) return; done = true;
      clearTimeout(guard); stopSpin(); busy = false;
      try { APP.toast(msg, 3500); } catch (x) { }
    };
    var hard = setTimeout(function () { fin('خد وقت — جرّب تاني بعد شوية'); }, 15000);
    Promise.resolve()
      .then(function () { return APP.reload(true); })
      // لو مفيش حاجة اتغيرت على السيرفر، مفيش إعادة رسم: الشاشة تفضل زي ما هي
      .then(function (changed) {
        if (changed === false) return 'مفيش جديد — البيانات زي ما هي';
        return Promise.resolve().then(function () { return APP.route(); }).then(function () { return 'اتحدّث ✓'; });
      })
      .then(function (msg) { clearTimeout(hard); fin(msg); })
      .catch(function () { clearTimeout(hard); fin('مفيش نت، اللي على الجهاز زي ما هو'); });
  }

  document.addEventListener('touchstart', function (ev) {
    if (busy || ev.touches.length !== 1) { on = false; return; }
    if (!OK.test(location.hash || '#/home')) { on = false; return; }
    if ((window.scrollY || document.documentElement.scrollTop || 0) > 0) { on = false; return; }
    y0 = ev.touches[0].clientY; x0 = ev.touches[0].clientX;
    on = true; dist = 0; pend = 0;
  }, { passive: true });

  document.addEventListener('touchmove', function (ev) {
    if (!on || busy || ev.touches.length !== 1) return;
    var dy = ev.touches[0].clientY - y0;
    var dx = Math.abs(ev.touches[0].clientX - x0);
    if (dy <= 0 || dx > dy + 8) { if (dist) { release(true); } on = false; return; }
    if ((window.scrollY || 0) > 0) { release(true); on = false; return; }
    ev.preventDefault();
    var d = dy < MAX ? dy * 0.9 : MAX * 0.9 + (dy - MAX) * 0.16;
    if (d > MAX) d = MAX;
    pend = d;
    if (!raf) raf = requestAnimationFrame(function () { raf = 0; paint(pend); });
  }, { passive: false });

  function end() {
    if (!on) return;
    on = false;
    if (dist >= TH) { begin(); return; }
    release(true);
  }
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', function () { if (on) { on = false; release(true); } }, { passive: true });
})();
