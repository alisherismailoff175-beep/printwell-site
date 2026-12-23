/* ============================================================================
   PrintWell — главная 2026: меню, фильтр работ, форма расчёта и сцена
   «От листа до коробки» (GSAP ScrollTrigger, файлы лежат в js/vendor/, без CDN).

   Переводы здесь не хранятся: все тексты в словаре I18N в js/redesign.js
   (ключи hm.*), он же переключает язык. Сообщения формы читаются из скрытых
   элементов #t-… — их переводит тот же словарь.

   Сцена включается только если: нет «уменьшить движение», устройство не слабое,
   GSAP загрузился и браузер умеет 3D. Иначе остаётся обычная картинка коробки.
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
    goToForm('box', 'коробка с фольгой и тиснением, как на главной');
  });

  /* ----- блок «Отделка»: переключение видов и свет за курсором ----- */
  var finCard = document.getElementById('fin-card');
  var finTabs = document.getElementById('fin-tabs');
  var finStage = document.getElementById('fin-stage');
  finTabs.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    press(finTabs, b);
    var f = b.getAttribute('data-fin');
    finCard.setAttribute('data-fin', f);
    document.querySelectorAll('[data-fin-d]').forEach(function (p) { p.hidden = p.getAttribute('data-fin-d') !== f; });
  });
  document.getElementById('fin-want').addEventListener('click', function () {
    var b = finTabs.querySelector('[aria-pressed="true"]');
    goToForm('', 'отделка — ' + b.getAttribute('data-ru'));
  });
  // Свет двигается только там, где есть мышь и не просили «уменьшить движение».
  var mm = window.matchMedia;
  if (mm && mm('(hover: hover) and (pointer: fine)').matches && !mm('(prefers-reduced-motion: reduce)').matches) {
    finStage.parentNode.parentNode.classList.add('fin--live');
    var finRaf = 0, finXY = null;
    var finPaint = function () {
      finRaf = 0;
      var r = finCard.getBoundingClientRect();
      var x = Math.max(-0.3, Math.min(1.3, (finXY[0] - r.left) / r.width));
      var y = Math.max(-0.3, Math.min(1.3, (finXY[1] - r.top) / r.height));
      finCard.style.setProperty('--lx', (x * 100).toFixed(1) + '%');
      finCard.style.setProperty('--ly', (y * 100).toFixed(1) + '%');
      finCard.style.setProperty('--dx', ((x - 0.5) * 2).toFixed(3));
      finCard.style.setProperty('--dy', ((y - 0.5) * 2).toFixed(3));
    };
    finStage.addEventListener('pointermove', function (e) {
      finXY = [e.clientX, e.clientY];
      if (!finRaf) finRaf = requestAnimationFrame(finPaint);
    });
    finStage.addEventListener('pointerleave', function () {
      ['--lx', '--ly', '--dx', '--dy'].forEach(function (k) { finCard.style.removeProperty(k); });
    });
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
  var rig = document.getElementById('rig');
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nav = navigator;
  var phone = window.matchMedia && matchMedia('(pointer: coarse)').matches; // «слабым» считаем только телефон или планшет
  var weak = phone && ((nav.deviceMemory && nav.deviceMemory <= 2) ||
             (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) ||
             (nav.connection && nav.connection.saveData));
  var can3d = window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d') && CSS.supports('mix-blend-mode', 'multiply');
  var forced = params.get('story');
  var able = !!(gsap && ST && can3d);
  var play = document.getElementById('story-play');
  if (able && forced !== 'static' && (forced === 'live' || (!reduce && !weak))) startScene();
  else if (able) {
    // Картинка вместо анимации, но посетитель может включить её сам.
    play.hidden = false;
    play.addEventListener('click', function () {
      play.hidden = true;
      startScene();
      window.scrollTo(0, 0);
    });
  }

  function startScene() {

  // Оформление коробки одно на весь лист; в каждой грани — «окно» на свой участок.
  var tpl = document.getElementById('art-tpl');
  scene.querySelectorAll('.face').forEach(function (face) {
    var inner = document.createElement('div');
    inner.className = 'art__in';
    inner.style.left = -face.getAttribute('data-x') + 'px';
    inner.style.top = -face.getAttribute('data-y') + 'px';
    inner.appendChild(tpl.content.cloneNode(true));
    face.querySelector('.art').appendChild(inner);
  });

  function fit() { scene.style.setProperty('--s', (scene.clientWidth / 760).toFixed(4)); }
  story.classList.add('story--live');
  fit();
  if (window.ResizeObserver) new ResizeObserver(fit).observe(scene); else window.addEventListener('resize', fit);

  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });

  var small = window.innerWidth <= 900;
  gsap.set(rig, { rotationX: 54, rotationZ: -16, scale: small ? 0.86 : 0.92, '--glint': '-25%', '--uvx': '-20%' });

  var rail = story.querySelectorAll('.rail li');
  var caps = story.querySelectorAll('.cap');
  var stage = 0;
  var MARKS = [0.5, 3.0, 4.9, 6.55];           // границы этапов на шкале времени
  var END = 8.3;

  function sync(tl) {
    var t = tl.time();
    var s = 0;
    for (var i = 0; i < MARKS.length; i++) if (t >= MARKS[i]) s = i + 1;
    if (s !== stage) {
      stage = s;
      rail.forEach(function (li, i) { li.classList.toggle('is-on', i === s); });
      caps.forEach(function (c, i) { c.classList.toggle('is-on', i === s); });
    }
    story.classList.toggle('is-end', t >= END);
    story.classList.toggle('is-moving', t > 0.15);
  }

  var tl = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: function () { sync(tl); }, // у самой анимации: она догоняет прокрутку с задержкой
    scrollTrigger: {
      trigger: story,
      start: function () { return 'top ' + document.querySelector('.hd').offsetHeight; },
      end: '+=430%',
      pin: story.querySelector('.story__pin'),
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true
    }
  });

  tl
    // 1. лист лежит на столе
    .to(rig, { rotationZ: -9, duration: 3 }, 0)
    // 2. четыре краски ложатся по очереди и встают в приводку
    .to(rig, { '--c': 1, '--cx': '0px', duration: 0.6 }, 0.5)
    .to(rig, { '--m': 1, '--mx': '0px', duration: 0.6 }, 1.1)
    .to(rig, { '--y': 1, '--yx': '0px', duration: 0.6 }, 1.7)
    .to(rig, { '--k': 1, '--kx': '0px', duration: 0.6 }, 2.3)
    // 3. отделка: фольга с бликом, тиснение, выборочный лак
    .to(rig, { '--foil': 1, duration: 0.3 }, 3.0)
    .to(rig, { '--glint': '125%', duration: 0.9 }, 3.0)
    .to(rig, { '--emb': 1, duration: 0.5 }, 3.7)
    .to(rig, { '--uv': 1, duration: 0.25 }, 4.2)
    .to(rig, { '--uvx': '120%', duration: 0.75 }, 4.2)
    // 4. вырубка: контур, линии сгиба, облой уходит
    .to(rig, { rotationX: 36, rotationZ: -4, duration: 1 }, 4.9)
    .to(rig, { '--cut': 0, duration: 0.75 }, 4.95)
    .to(rig, { '--crease': 1, duration: 0.3 }, 5.5)
    .to(scene.querySelector('.sheet'), { opacity: 0, z: -180, y: 70, duration: 0.7, ease: 'power1.in' }, 5.9)
    .to(rig, { '--die': 0, duration: 0.4 }, 6.2)
    // 5. развёртка складывается в коробку
    .to(rig, { rotationX: -14, rotationZ: 0, rotationY: -34, x: 80, y: 14, scale: small ? 2.1 : 1.65, duration: 1.9, ease: 'power1.inOut' }, 6.55)
    .to(rig, { '--fold': 1, duration: 1.6 }, 6.7)
    .to('.f-left', { rotationY: -90, duration: 0.7, ease: 'power1.inOut' }, 6.7)
    .to('.f-right', { rotationY: 90, duration: 0.7, ease: 'power1.inOut' }, 6.9)
    .to('.f-back', { rotationY: 90, duration: 0.7, ease: 'power1.inOut' }, 7.25)
    .to('.f-bottom', { rotationX: -90, duration: 0.55, ease: 'power1.inOut' }, 7.55)
    .to('.f-top', { rotationX: 90, duration: 0.6, ease: 'power1.inOut' }, 7.85)
    .to(scene, { '--sh': 1, duration: 0.6 }, 7.9)
    // готовая коробка: лёгкий доворот и ещё один блик по фольге
    .to(rig, { rotationY: -27, '--glint': '-25%', duration: 1.3 }, 8.45)
    .to({}, { duration: 0.35 });

  sync(tl);

  // Высота страницы меняется после загрузки шрифтов/картинок и при смене языка.
  window.addEventListener('load', function () { ST.refresh(); });
  if (window.MutationObserver) {
    new MutationObserver(function () { ST.refresh(); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  }
  }
})();
