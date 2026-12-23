/* ============================================================================
   PrintWell — главная 2026: меню, фильтр работ, форма расчёта и сцена
   «От листа до коробки» (кадры 3D-рендера + GSAP ScrollTrigger, файлы лежат в js/vendor/, без CDN).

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
    goToForm('box', 'коробка с фольгой и тиснением, как на главной');
  });

  /* ----- блок «Отделка»: 3D-рендеры, на каждый вид 9 положений света ----- */
  var finImg = document.getElementById('fin-img');
  var finTabs = document.getElementById('fin-tabs');
  var finKind = 'foil', finLight = 4, finCache = {};
  function finSrc(k, i) { return './img/finish/' + k + '-' + i + '.webp'; }
  function finLoad(k) { // заранее загружаем все положения света выбранного вида
    if (finCache[k]) return;
    finCache[k] = [];
    for (var i = 0; i < 9; i++) { var im = new Image(); im.src = finSrc(k, i); finCache[k].push(im); }
  }
  function finShow() { finImg.src = finSrc(finKind, finLight); }
  finTabs.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    press(finTabs, b);
    finKind = b.getAttribute('data-fin');
    finShow();
    if (finMoves) finLoad(finKind);
    document.querySelectorAll('[data-fin-d]').forEach(function (p) { p.hidden = p.getAttribute('data-fin-d') !== finKind; });
  });
  document.getElementById('fin-want').addEventListener('click', function () {
    var b = finTabs.querySelector('[aria-pressed="true"]');
    goToForm('', 'отделка — ' + b.getAttribute('data-ru'));
  });
  // Свет идёт за курсором (на телефоне — за пальцем), если не просили «уменьшить движение».
  var finMoves = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (finMoves) {
    document.getElementById('finish').classList.add('fin--live');
    var finMove = function (e) {
      finLoad(finKind);
      var r = finImg.getBoundingClientRect();
      var i = Math.max(0, Math.min(8, Math.floor((e.clientX - r.left) / r.width * 9)));
      if (i !== finLight && finCache[finKind][i].naturalWidth) { finLight = i; finShow(); }
    };
    finImg.addEventListener('pointerenter', finMove);
    finImg.addEventListener('pointermove', finMove);
    finImg.addEventListener('pointerleave', function () { finLight = 4; finShow(); });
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
  var able = !!(gsap && ST && scene.getContext);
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
  gsap.registerPlugin(ST);
  ST.config({ ignoreMobileResize: true });
  story.classList.add('story--live');

  // Кадры 3D-рендера: img/story/d — 120 шт. для компьютера, img/story/m — 60 шт. поменьше для телефона.
  var small = window.innerWidth <= 900;
  var COUNT = small ? 60 : 120;
  var dir = './img/story/' + (small ? 'm/' : 'd/');
  if (small) { scene.width = 720; scene.height = 576; }
  var ctx = scene.getContext('2d');
  var frames = [];
  var head = { f: 0 };       // текущее место в анимации, 0…COUNT-1
  var drawn = '';

  function nearest(i) {      // ближайший уже загруженный кадр
    for (var d = 0; d < COUNT; d++) {
      if (frames[i - d]) return i - d;
      if (frames[i + d]) return i + d;
    }
    return -1;
  }
  function draw() {
    var a = Math.floor(head.f), mix = head.f - a;
    var i = nearest(a); if (i < 0) return;
    var next = i === a && frames[a + 1] && mix > 0.04 ? Math.round(mix * 10) / 10 : 0;
    var key = i + ':' + next; if (key === drawn) return;
    drawn = key;
    ctx.globalAlpha = 1; ctx.drawImage(frames[i], 0, 0, scene.width, scene.height);
    if (next) { ctx.globalAlpha = next; ctx.drawImage(frames[a + 1], 0, 0, scene.width, scene.height); }
  }
  function load(i) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        var ready = function () { frames[i] = im; drawn = ''; draw(); ok(); };
        if (im.decode) im.decode().then(ready, ready); else ready();
      };
      im.onerror = ok;
      im.src = dir + ('00' + i).slice(-3) + '.webp';
    });
  }
  // Сначала первый кадр, затем каждый 16-й, 8-й… — прокрутка работает сразу, плавность добавляется по ходу.
  var order = [], seen = {};
  [16, 8, 4, 2, 1].forEach(function (step) {
    for (var i = 0; i < COUNT; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
  });
  load(order.shift()).then(function () {
    var worker = function () { var i = order.shift(); return i === undefined ? null : load(i).then(worker); };
    for (var n = 0; n < 6; n++) worker();
  });

  var rail = story.querySelectorAll('.rail li');
  var caps = story.querySelectorAll('.cap');
  var stage = 0;
  var K = (COUNT - 1) / 119;                       // хронометраж задан по 120 кадрам
  var MARKS = [6 * K, 37 * K, 60 * K, 80 * K];     // печать, отделка, вырубка, коробка
  var END = 111 * K;

  function sync() {
    draw();
    var s = 0;
    for (var i = 0; i < MARKS.length; i++) if (head.f >= MARKS[i]) s = i + 1;
    if (s !== stage) {
      stage = s;
      rail.forEach(function (li, i) { li.classList.toggle('is-on', i === s); });
      caps.forEach(function (c, i) { c.classList.toggle('is-on', i === s); });
    }
    story.classList.toggle('is-end', head.f >= END);
    story.classList.toggle('is-moving', head.f > 1);
  }

  var tl = gsap.timeline({
    onUpdate: sync, // у самой анимации: она догоняет прокрутку с задержкой
    scrollTrigger: {
      trigger: story,
      start: function () { return 'top ' + document.querySelector('.hd').offsetHeight; },
      end: '+=520%',
      pin: story.querySelector('.story__pin'),
      scrub: 0.5,
      anticipatePin: 1,
      invalidateOnRefresh: true
    }
  });
  tl.to(head, { f: COUNT - 1, duration: 1, ease: 'none' }).to({}, { duration: 0.06 });
  sync();

  // Высота страницы меняется после загрузки шрифтов/картинок и при смене языка.
  window.addEventListener('load', function () { ST.refresh(); });
  if (window.MutationObserver) {
    new MutationObserver(function () { ST.refresh(); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  }
  }
})();
