/* ============================================================================
   PrintWell — главная 2026: меню, фильтр работ, форма расчёта и сцена
   «От листа до коробки» (3D-коробка из js/box3d.js + GSAP ScrollTrigger из js/vendor/, без CDN).

   Переводы здесь не хранятся: все тексты в словаре I18N в js/redesign.js
   (ключи hm.*), он же переключает язык. Сообщения формы читаются из скрытых
   элементов #t-… — их переводит тот же словарь.

   Сцена включается только если: нет «уменьшить движение», устройство не слабое,
   GSAP загрузился. Иначе остаётся обычная картинка коробки.
   Проверка вручную: ?story=static — показать запасной вариант.
   ============================================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var params;
  try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return null; } }; }

  function press(group, btn) {
    group.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
  }
  function text(id) { var el = document.getElementById(id); return el ? el.textContent : ''; }

  /* ----- мобильное меню ----- */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('menu');
  function toggleMenu(open) {
    menu.hidden = !open;
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', function () { toggleMenu(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) toggleMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { toggleMenu(false); burger.focus(); } });
  window.addEventListener('resize', function () { if (window.innerWidth > 980 && !menu.hidden) toggleMenu(false); });

  /* ----- работы: фильтр и веер образцов ----- */
  var works = [].slice.call(document.querySelectorAll('.work'));
  var fanList = document.getElementById('works-list');
  var fanWide = window.matchMedia('(min-width: 1000px)');
  var fanTop = null;

  function shown() { return works.filter(function (w) { return !w.hidden; }); }
  // Верхний образец лежит прямо, остальные расходятся веером в обе стороны.
  function layFan() {
    var fan = fanWide.matches;
    fanList.classList.toggle('works--fan', fan);
    var list = shown();
    if (!fan) { works.forEach(function (w) { w.style.transform = ''; w.style.zIndex = ''; }); return; }
    if (list.indexOf(fanTop) < 0) fanTop = list[Math.floor((list.length - 1) / 2)];
    var top = list.indexOf(fanTop);
    var far = Math.max(top, list.length - 1 - top);
    var room = fanList.clientWidth / 2 - 175;
    var step = far > 1 ? Math.min(92, (room - 150) / (far - 1)) : 0;
    list.forEach(function (w, i) {
      var d = i - top, n = Math.abs(d), side = d < 0 ? -1 : 1;
      var x = n ? side * (150 + (n - 1) * step) : 0;
      w.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (n ? 14 + n * 5 : -14) + 'px) rotate(' + (side * Math.min(n * 2.6, 13)).toFixed(1) + 'deg)' + (n ? ' scale(.94)' : '');
      w.style.zIndex = 50 - n;
      w.classList.toggle('is-top', !n);
    });
    document.getElementById('fan-count').textContent = (top + 1) + ' / ' + list.length;
  }
  function stepFan(by) {
    var list = shown();
    fanTop = list[(list.indexOf(fanTop) + by + list.length) % list.length];
    layFan();
  }
  document.getElementById('fan-prev').addEventListener('click', function () { stepFan(-1); });
  document.getElementById('fan-next').addEventListener('click', function () { stepFan(1); });
  layFan();
  window.addEventListener('resize', layFan);

  document.querySelectorAll('[data-filter]').forEach(function (b) {
    b.addEventListener('click', function () {
      press(b.parentNode, b);
      var f = b.getAttribute('data-filter');
      works.forEach(function (w) { w.hidden = f !== 'all' && w.getAttribute('data-cat') !== f; });
      fanTop = null; // после фильтра снова сверху средний образец
      layFan();
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  });

  /* ----- форма расчёта → /api/lead (AmoCRM + Telegram + почта, как раньше) ----- */
  var form = document.getElementById('lead-form');
  var chips = document.getElementById('prod-chips');
  var note = document.getElementById('f-note');
  var nameEl = document.getElementById('f-name');
  var phoneEl = document.getElementById('f-phone');
  var errEl = document.getElementById('form-err');
  var btn = document.getElementById('form-btn');
  var done = document.getElementById('form-done');
  var wanted = '';

  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) press(chips, b);
  });

  function goToForm(product, like) {
    var chip = chips.querySelector('[data-p="' + product + '"]');
    if (chip) press(chips, chip);
    wanted = like;
    document.getElementById('calc').scrollIntoView();
    nameEl.focus({ preventScroll: true });
  }
  // «Хочу такую же» под образцом: номер уходит в заявку. Клик по образцу в веере достаёт его наверх.
  fanList.addEventListener('click', function (e) {
    var card = e.target.closest('.work'); if (!card) return;
    if (e.target.closest('.work__btn')) {
      goToForm(card.getAttribute('data-product'), 'образец №' + card.getAttribute('data-num') + ', ' + card.getAttribute('data-ru'));
    } else if (fanWide.matches) { fanTop = card; layFan(); }
  });
  // «Хочу такую же» под коробкой
  document.getElementById('story-want').addEventListener('click', function () {
    goToForm('box', 'коробка с фольгой, конгревом и лаком, как на главной');
  });

  /* ----- AI-помощник: подпись на кнопке чата и готовые вопросы -----
     Сам чат живёт в js/chat-widget.js и подключается позже этого файла. */
  document.addEventListener('DOMContentLoaded', function () {
    var chat = window.PrintWellChat, fab = document.querySelector('.pw-chat__fab');
    if (!chat || !fab) return;
    fab.appendChild(document.getElementById('ai-label')); // перевод подписи делает redesign.js
    fab.classList.add('has-label');
    document.getElementById('ai-open').addEventListener('click', chat.open);
    document.querySelectorAll('.ai__q').forEach(function (q) {
      q.addEventListener('click', function () { chat.open(); chat.sendToAI(q.textContent); });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      fab.classList.toggle('is-short', es[es.length - 1].isIntersecting);
    }).observe(document.getElementById('story'));
  });

  /* ----- логотипы клиентов: загружаем всю бегущую строку, когда она рядом с экраном ----- */
  var clients = document.getElementById('clients');
  function loadLogos() { clients.querySelectorAll('img').forEach(function (i) { i.loading = 'eager'; }); }
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es, io) {
    if (es[0].isIntersecting) { io.disconnect(); loadLogos(); }
  }, { rootMargin: '800px' }).observe(clients); else loadLogos();

  /* ----- холст с 3D-коробкой: подбирает чёткость под видеокарту -----
     В движении рисуем так же чётко, как в покое. Чуть снижаем разрешение,
     только если устройство совсем не успевает. */
  function board(canvas, paint) {
    var dpr = window.devicePixelRatio || 1;
    var full = Math.min(dpr, window.innerWidth <= 900 ? 3 : 2); // у телефонов экран плотнее
    var least = window.innerWidth <= 900 ? full * 0.85 : Math.max(1, full * 0.7); // разница в движении не должна быть заметна
    var low = full, last = 0, slow = 0, timer = 0;
    var api = {
      box: null,
      size: function (q) {
        var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
        q = Math.min(q, Math.sqrt(6e6 / (w * h)));
        w = Math.round(w * q); h = Math.round(h * q);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      },
      move: function () {
        var now = performance.now(), dt = now - last; last = now;
        // 30 кадров в секунду — не признак слабости: айфон сам так ограничивает страницы при экономии заряда
        if (dt < 200) { slow = slow * 0.9 + dt * 0.1; if (slow > 45 && low > least) { low = Math.max(least, low * 0.85); slow = 16; } }
        api.size(low); paint();
        clearTimeout(timer); if (low < full) timer = setTimeout(api.rest, 220);
      },
      rest: function () { api.size(full); paint(); last = 0; }
    };
    return api;
  }
  var box3d = window.PWBox && window.PW_MESH;

  /* ----- блок «Отделка»: живая коробка, свет и поворот идут за курсором ----- */
  var finFig = document.getElementById('fin-stage');
  var finImg = document.getElementById('fin-img');
  var finCanvas = document.getElementById('fin-canvas');
  var finTabs = document.getElementById('fin-tabs');
  var finKind = 'foil', finBoard = null, finDraw = null;
  finTabs.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    press(finTabs, b);
    finKind = b.getAttribute('data-fin');
    finImg.src = './img/finish/' + finKind + '.webp';
    if (finDraw) finDraw();
    document.querySelectorAll('[data-fin-d]').forEach(function (p) { p.hidden = p.getAttribute('data-fin-d') !== finKind; });
  });
  document.getElementById('fin-want').addEventListener('click', function () {
    var b = finTabs.querySelector('[aria-pressed="true"]');
    goToForm('', 'отделка — ' + b.getAttribute('data-ru'));
  });
  function startFinish() {
    var pos = { l: 0, t: 0 }, aim = null, seen = false, busy = false, t0 = performance.now();
    var bd = finBoard = board(finCanvas, function () { bd.box.show(finKind, pos.l, pos.t); });
    bd.box = window.PWBox(finCanvas, { small: window.innerWidth <= 900 });
    if (!bd.box) return;
    function tick() {
      if (!seen) { busy = false; return; }
      var t = (performance.now() - t0) / 1000;
      var g = aim || { l: Math.sin(t * 0.7) * 0.75, t: Math.sin(t * 0.7 + 0.6) * 0.55 }; // сам покачивается, пока не трогают
      pos.l += (g.l - pos.l) * 0.09; pos.t += (g.t - pos.t) * 0.09;
      bd.move();
      requestAnimationFrame(tick);
    }
    bd.box.ready.then(function () {
      finDraw = function () { if (!busy) bd.rest(); };
      bd.rest(); finFig.classList.add('is-3d');
      document.getElementById('finish').classList.add('fin--live');
      new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; if (seen && !busy) { busy = true; tick(); } }).observe(finCanvas);
    }, function () {});
    var follow = function (e) {
      var r = finCanvas.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
      aim = { l: x, t: x };
    };
    var free = function () { aim = null; };
    finCanvas.addEventListener('pointermove', follow); finCanvas.addEventListener('pointerdown', follow);
    finCanvas.addEventListener('pointerleave', free); finCanvas.addEventListener('pointercancel', free);
    finCanvas.addEventListener('webglcontextlost', function () { seen = false; finFig.classList.remove('is-3d'); });
  }

  function fail(el, id) {
    errEl.textContent = text(id); errEl.hidden = false;
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;
    nameEl.removeAttribute('aria-invalid'); phoneEl.removeAttribute('aria-invalid');
    var name = nameEl.value.trim();
    var phone = phoneEl.value.trim();
    if (!name) return fail(nameEl, 't-err-name');
    if (phone.replace(/\D/g, '').length < 9) return fail(phoneEl, 't-err-phone');

    var chip = chips.querySelector('[aria-pressed="true"]');
    var comment = ['Тираж: ' + document.getElementById('f-qty').value];
    if (wanted) comment.push('Как в работе: ' + wanted);
    if (note.value.trim()) comment.push(note.value.trim());
    comment.push('Язык сайта: ' + (root.lang || 'ru').toUpperCase());

    var label = btn.textContent;
    btn.disabled = true; btn.textContent = text('t-sending');
    fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name, phone: phone, product: chip ? chip.getAttribute('data-ru') : '', comment: comment.join('. ') })
    }).then(function (r) {
      if (!r.ok) throw new Error('status ' + r.status);
      form.hidden = true; done.hidden = false; done.focus();
    }).catch(function () {
      btn.disabled = false; btn.textContent = label;
      fail(null, 't-err-send');
    });
  });

  /* ==========================================================================
     СЦЕНА «ОТ ЛИСТА ДО КОРОБКИ»
     ========================================================================== */
  var story = document.getElementById('story');
  var scene = document.getElementById('scene');
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nav = navigator;
  var phone = window.matchMedia && matchMedia('(pointer: coarse)').matches; // «слабым» считаем только телефон или планшет
  var weak = phone && ((nav.deviceMemory && nav.deviceMemory <= 2) ||
             (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) ||
             (nav.connection && nav.connection.saveData));
  var forced = params.get('story');
  var able = !!(gsap && ST && box3d && window.WebGL2RenderingContext);
  var play = document.getElementById('story-play');
  var live = able && forced !== 'static' && (forced === 'live' || (!reduce && !weak));
  if (live) startScene();
  else if (able) {
    // Картинка вместо анимации, но посетитель может включить её сам.
    play.hidden = false;
    play.addEventListener('click', function () {
      play.hidden = true;
      if (startScene()) window.scrollTo(0, 0);
    });
  }
  // Второй 3D-холст готовим, только когда посетитель подходит к блоку «Отделка».
  if (live && window.IntersectionObserver) {
    var near = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) { near.disconnect(); startFinish(); }
    }, { rootMargin: '60% 0px' });
    near.observe(finFig);
  }

  function startScene() {
  var stageEl = story.querySelector('.story__stage');
  var pin = story.querySelector('.story__pin');
  var head = { p: 0 };       // доля прокрутки 0…1
  var f = 0;                 // место в истории, 0…PWBox.END (хронометраж в js/box3d.js)
  // Сколько прокрутки достаётся каждому этапу.
  var pace = window.PWBox.curve([0, 0.235, 0.325, 0.465, 0.59, 0.72, 0.835, 1], [0, 42, 58, 83, 109, 139, 166, 199], true);
  var loaded = false, asked = false;

  var bd = board(scene, function () { bd.box.draw(f); });
  bd.box = window.PWBox(scene, { small: window.innerWidth <= 900 });
  if (!bd.box) return false;
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  story.classList.add('story--live');

  function place() { // холст во весь экран, коробка — в правой части (на телефоне под заголовком)
    var p = pin.getBoundingClientRect(), s = stageEl.getBoundingClientRect();
    if (window.innerWidth <= 900) {
      var pad = s.height * 0.08;
      scene.style.top = (s.top - p.top - pad) + 'px'; scene.style.height = (s.height + pad * 2) + 'px';
      bd.box.setFocus(0, 0, 1);
    } else {
      scene.style.top = ''; scene.style.height = '';
      bd.box.setFocus((s.left + s.width / 2 - p.left) / p.width * 2 - 1, 1 - (s.top + s.height / 2 - p.top) / p.height * 2, s.width / p.width);
    }
    if (loaded) bd.rest();
  }
  function draw() { // не чаще одного раза за кадр экрана
    if (asked || !loaded) return; asked = true;
    requestAnimationFrame(function () { asked = false; bd.move(); });
  }
  bd.box.ready.then(function () { loaded = true; place(); scene.classList.add('is-in'); }, function () { story.classList.add('story--flat'); });
  scene.addEventListener('webglcontextlost', function () { story.classList.add('story--flat'); });
  window.addEventListener('resize', place);

  var rail = story.querySelectorAll('.rail li');
  var caps = story.querySelectorAll('.cap');
  var stage = 0;
  var MARKS = [5, 42.5, 58, 83, 111, 139, 160]; // печать, ламинация, фольга, конгрев, лак, вырубка, коробка
  var END = 191;

  function sync() {
    f = pace(head.p);
    draw();
    var s = 0;
    for (var i = 0; i < MARKS.length; i++) if (f >= MARKS[i]) s = i + 1;
    if (s !== stage) {
      stage = s;
      rail.forEach(function (li, i) { li.classList.toggle('is-on', i === s); });
      caps.forEach(function (c, i) { c.classList.toggle('is-on', i === s); });
    }
    story.classList.toggle('is-end', f >= END);
    story.classList.toggle('is-moving', f > 1);
  }

  var tl = gsap.timeline({
    onUpdate: sync, // у самой анимации: она догоняет прокрутку с задержкой
    scrollTrigger: {
      trigger: story,
      start: function () { return 'top ' + document.querySelector('.hd').offsetHeight; },
      end: '+=1020%',
      pin: pin,
      scrub: 1,
      anticipatePin: 1,
      invalidateOnRefresh: true
    }
  });
  tl.to(head, { p: 1, duration: 1, ease: 'none' }).to({}, { duration: 0.06 });
  sync();

  // Высота страницы меняется после загрузки шрифтов/картинок и при смене языка.
  window.addEventListener('load', function () { ST.refresh(); });
  if (window.MutationObserver) {
    new MutationObserver(function () { ST.refresh(); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  }
  return true;
  }
})();
