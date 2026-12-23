/* =========================================================================
   PrintWell — плавающий AI-чат виджет (каркас под будущий AI)
   - Плавающая кнопка + окно чата (тёмная тема).
   - 4 быстрые кнопки (заявка, услуги, Telegram, Instagram).
   - 3 языка (RU/UZ/EN). Язык берём из той же системы, что и redesign.js:
     ключ localStorage 'pw-lang' + атрибут <html lang>. Реагируем на смену
     языка через MutationObserver, не трогая redesign.js.
   - sendToAI(msg) — запрос к /api/chat; варианты [[а|б]] в ответе становятся кнопками.
   ========================================================================= */
(function () {
  'use strict';

  if (window.__pwChatInit) return;
  window.__pwChatInit = true;

  var SUPPORTED = ['ru', 'uz', 'en'];
  var DEFAULT_LANG = 'ru';
  var LANG_KEY = 'pw-lang';

  var history = []; // весь диалог, уходит с каждым запросом
  var busy = false;

  /* ----- Словарь строк виджета ----- */
  var I18N = {
    ru: {
      title: 'PrintWell Ассистент',
      status: 'Онлайн',
      greeting: 'Здравствуйте! Что хотите напечатать? Выберите вариант или напишите своими словами.',
      start: 'Коробки|Пакеты|Бирки и этикетки|Календари и блокноты|Каталоги и визитки|Нужен совет',
      q_request: 'Рассчитать заказ',
      q_services: 'Каталог услуг',
      q_telegram: 'Написать в Telegram',
      q_instagram: 'Instagram',
      placeholder: 'Напишите сообщение…',
      open: 'Открыть чат',
      close: 'Закрыть чат',
      send: 'Отправить',
      stub: 'Спасибо за сообщение! Менеджер скоро ответит. Для быстрого ответа напишите нам в Telegram.',
      error: 'Не удалось получить ответ. Попробуйте ещё раз или напишите нам в Telegram.'
    },
    uz: {
      title: 'PrintWell Yordamchisi',
      status: 'Onlayn',
      greeting: 'Assalomu alaykum! Nima chop ettirmoqchisiz? Variantni tanlang yoki oʻz soʻzlaringiz bilan yozing.',
      start: 'Qutilar|Paketlar|Yorliq va etiketkalar|Kalendar va bloknotlar|Katalog va vizitkalar|Maslahat kerak',
      q_request: 'Buyurtmani hisoblash',
      q_services: 'Xizmatlar katalogi',
      q_telegram: 'Telegramga yozish',
      q_instagram: 'Instagram',
      placeholder: 'Xabar yozing…',
      open: 'Chatni ochish',
      close: 'Chatni yopish',
      send: 'Yuborish',
      stub: 'Xabaringiz uchun rahmat! Menejer tez orada javob beradi. Tezkor javob uchun Telegramga yozing.',
      error: 'Javob olib bo‘lmadi. Qayta urinib ko‘ring yoki Telegramga yozing.'
    },
    en: {
      title: 'PrintWell Assistant',
      status: 'Online',
      greeting: 'Hello! What would you like to print? Pick an option or type your own.',
      start: 'Boxes|Bags|Tags and labels|Calendars and notebooks|Catalogues and cards|I need advice',
      q_request: 'Calculate an order',
      q_services: 'Services catalogue',
      q_telegram: 'Message on Telegram',
      q_instagram: 'Instagram',
      placeholder: 'Type a message…',
      open: 'Open chat',
      close: 'Close chat',
      send: 'Send',
      stub: 'Thanks for your message! A manager will reply shortly. For a quick reply, message us on Telegram.',
      error: 'Could not get a reply. Please try again or message us on Telegram.'
    }
  };

  function getLang() {
    var lang;
    try {
      lang = window.localStorage.getItem(LANG_KEY);
    } catch (e) {
      lang = null;
    }
    if (SUPPORTED.indexOf(lang) === -1) {
      lang = document.documentElement.getAttribute('lang');
    }
    return SUPPORTED.indexOf(lang) !== -1 ? lang : DEFAULT_LANG;
  }

  function t(key) {
    var dict = I18N[getLang()] || I18N[DEFAULT_LANG];
    return dict[key] != null ? dict[key] : I18N[DEFAULT_LANG][key];
  }

  /* ----- SVG-иконки ----- */
  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_CALC = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2" stroke="currentColor" stroke-width="2"/><path d="M8 6h8M8 10h2M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_GRID = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/><rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" stroke-width="2"/></svg>';
  var ICON_TG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.94 4.6 18.9 19.2c-.23 1.02-.84 1.27-1.7.79l-4.7-3.46-2.27 2.18c-.25.25-.46.46-.94.46l.33-4.78 8.7-7.86c.38-.34-.08-.53-.59-.19L6.97 13.4l-4.64-1.45c-1.01-.32-1.03-1.01.21-1.5l18.14-6.99c.84-.31 1.58.2 1.26 1.64z"/></svg>';
  var ICON_IG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>';

  /* ----- Сборка DOM ----- */
  var root = document.createElement('div');
  root.className = 'pw-chat';

  root.innerHTML =
    '<button class="pw-chat__fab" type="button" data-pw-open data-pw-i18n-aria="open">' + ICON_CHAT + '</button>' +
    '<div class="pw-chat__panel" role="dialog" aria-modal="false" data-pw-i18n-aria-label="title">' +
      '<div class="pw-chat__header">' +
        '<span class="pw-chat__avatar">' + ICON_CHAT + '</span>' +
        '<span class="pw-chat__heading">' +
          '<span class="pw-chat__title" data-pw-i18n="title">PrintWell Ассистент</span>' +
          '<span class="pw-chat__status" data-pw-i18n="status">Онлайн</span>' +
        '</span>' +
        '<button class="pw-chat__close" type="button" data-pw-close data-pw-i18n-aria="close">&times;</button>' +
      '</div>' +
      '<div class="pw-chat__body">' +
        '<div class="pw-chat__messages" data-pw-messages>' +
          '<div class="pw-chat__msg pw-chat__msg--bot" data-pw-i18n="greeting"></div>' +
        '</div>' +
        '<div class="pw-chat__options" data-pw-options></div>' +
        '<div class="pw-chat__quick">' +
          '<a class="pw-chat__quick-btn" data-pw-calc href="./request.html">' + ICON_CALC + '<span data-pw-i18n="q_request">Рассчитать заказ</span></a>' +
          '<a class="pw-chat__quick-btn" href="./services.html">' + ICON_GRID + '<span data-pw-i18n="q_services">Каталог услуг</span></a>' +
          '<a class="pw-chat__quick-btn" href="https://t.me/printwell_sales_alisher" target="_blank" rel="noopener">' + ICON_TG + '<span data-pw-i18n="q_telegram">Написать в Telegram</span></a>' +
          '<a class="pw-chat__quick-btn" href="https://www.instagram.com/printwell.uz/" target="_blank" rel="noopener">' + ICON_IG + '<span data-pw-i18n="q_instagram">Instagram</span></a>' +
        '</div>' +
      '</div>' +
      '<form class="pw-chat__inputbar" data-pw-form>' +
        '<input class="pw-chat__input" type="text" autocomplete="off" data-pw-input data-pw-i18n-ph="placeholder">' +
        '<button class="pw-chat__send" type="submit" data-pw-send><span data-pw-i18n="send"></span></button>' +
      '</form>' +
    '</div>';

  /* ----- Применение перевода ----- */
  function applyI18n() {
    root.querySelectorAll('[data-pw-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-pw-i18n'));
    });
    root.querySelectorAll('[data-pw-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-pw-i18n-aria')));
    });
    root.querySelectorAll('[data-pw-i18n-aria-label]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-pw-i18n-aria-label')));
    });
    root.querySelectorAll('[data-pw-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-pw-i18n-ph')));
    });
    if (!root.classList.contains('pw-chat--talk') && !history.length) showOptions(t('start').split('|'));
  }

  /* ----- Готовые варианты ответа: нажал — отправилось ----- */
  function showOptions(list) {
    var box = root.querySelector('[data-pw-options]');
    box.textContent = '';
    list.forEach(function (label) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pw-chat__option'; b.textContent = label;
      b.addEventListener('click', function () { sendToAI(label); });
      box.appendChild(b);
    });
  }
  // Ответ помощника может заканчиваться строкой [[вариант|вариант]] — вынимаем её в кнопки
  function takeOptions(reply) {
    var list = [];
    var text = reply.replace(/\[\[([^\]]*)\]\]?/g, function (m, inner) {
      list = inner.split('|').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
      return '';
    }).replace(/\[\[[^\]]*$/, '').trim();
    return { text: text, list: list };
  }

  /* ----- Телефон: окно чата всегда над клавиатурой, строка ввода и «Отправить» видны ----- */
  var vv = window.visualViewport;
  function fitPanel() {
    var panel = root.querySelector('.pw-chat__panel');
    var on = vv && root.classList.contains('pw-chat--open') && window.innerWidth <= 768;
    panel.style.top = on ? vv.offsetTop + 'px' : '';
    panel.style.height = on ? vv.height + 'px' : '';
    panel.style.bottom = on ? 'auto' : '';
    if (on) { var body = root.querySelector('.pw-chat__body'); body.scrollTop = body.scrollHeight; }
  }
  if (vv) { vv.addEventListener('resize', fitPanel); vv.addEventListener('scroll', fitPanel); }
  // Сами ставим курсор только там, где есть мышка: на телефоне выскочит клавиатура и закроет варианты
  function focusInput() {
    if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    var input = root.querySelector('[data-pw-input]');
    if (input) input.focus();
  }

  /* ----- Открытие / закрытие ----- */
  function open() {
    root.classList.add('pw-chat--open');
    fitPanel();
    focusInput();
  }
  function close() {
    root.classList.remove('pw-chat--open');
    fitPanel();
  }

  /* ----- Ответ помощника: убираем служебные значки (**, ##, ---, |), жирное делаем жирным.
     Только текстовые узлы, без innerHTML — вставить чужой код через ответ нельзя. ----- */
  function renderReply(box, text) {
    text.replace(/\r/g, '').split('\n').filter(function (l) {
      return !/^\s*([-*_]{3,}|\|?[\s:|-]*-{3,}[\s:|-]*)\s*$/.test(l);
    }).join('\n').replace(/^\s*#{1,6}\s+/gm, '').replace(/^\s*[-*•]\s+/gm, '• ')
      .replace(/^\s*\|(.*)\|\s*$/gm, function (m, row) { return '• ' + row.split('|').map(function (x) { return x.trim(); }).join(' — '); })
      .replace(/\n{3,}/g, '\n\n').trim().split('**').forEach(function (part, i, all) {
        var bold = i % 2 && i < all.length - 1;
        var el = bold ? document.createElement('strong') : document.createTextNode('');
        el.textContent = part; box.appendChild(el);
      });
  }

  /* ----- Лента сообщений (новое сообщение прокручиваем в видимую часть) ----- */
  function appendMessage(text, who) {
    var box = root.querySelector('[data-pw-messages]');
    if (!box) return;
    var msg = document.createElement('div');
    msg.className = 'pw-chat__msg pw-chat__msg--' + (who === 'user' ? 'user' : 'bot');
    if (who === 'user') msg.textContent = text; else renderReply(msg, text);
    box.appendChild(msg);
    box.parentNode.scrollTop = box.parentNode.scrollHeight;
  }

  /* ----- Индикатор набора текста (typing) — без правки CSS -----
     Временный bot-бабл с анимацией точек. Возвращает функцию удаления. */
  function showTyping() {
    var box = root.querySelector('[data-pw-messages]');
    if (!box) return function () {};
    var bubble = document.createElement('div');
    bubble.className = 'pw-chat__msg pw-chat__msg--bot pw-chat__msg--typing';
    bubble.textContent = '·';
    box.appendChild(bubble);
    box.parentNode.scrollTop = box.parentNode.scrollHeight;
    var step = 0;
    var timer = window.setInterval(function () {
      step = (step + 1) % 3;
      bubble.textContent = new Array(step + 2).join('·'); // ·, ··, ···
    }, 350);
    return function () {
      window.clearInterval(timer);
      if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
    };
  }

  /* ----- Блокировка ввода/кнопки на время запроса ----- */
  function setBusy(state) {
    busy = state;
    var send = root.querySelector('[data-pw-send]');
    var input = root.querySelector('[data-pw-input]');
    if (send) send.disabled = state;
    if (input) input.disabled = state;
  }

  /* -------------------------------------------------------------------------
     sendToAI(message) — реальный вызов /api/chat (Claude API).
     Показывает сообщение пользователя, копит историю, шлёт её на сервер,
     добавляет ответ бота. При ошибке — понятное сообщение, не "error".
     ------------------------------------------------------------------------- */
  function sendToAI(message) {
    if (busy) return;
    root.classList.add('pw-chat--talk'); // разговор начался: большие ссылки больше не занимают место
    showOptions([]);
    appendMessage(message, 'user');
    history.push({ role: 'user', content: message });

    setBusy(true);
    var removeTyping = showTyping();

    return fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, history: history.slice(0, -1) })
    })
      .then(function (response) {
        if (!response.ok) throw new Error('API error');
        return response.json();
      })
      .then(function (data) {
        var reply = data && data.reply ? data.reply : '';
        removeTyping();
        if (reply) {
          var parts = takeOptions(reply);
          showOptions(parts.list);
          appendMessage(parts.text || reply, 'bot');
          history.push({ role: 'assistant', content: reply });
        } else {
          throw new Error('empty reply');
        }
      })
      .catch(function () {
        removeTyping();
        history.pop(); // вопрос без ответа в историю не кладём
        root.classList.remove('pw-chat--talk'); // снова показываем Telegram и форму
        appendMessage(t('error'), 'bot');
      })
      .then(function () {
        setBusy(false);
        focusInput();
      });
  }

  /* ----- Привязка событий ----- */
  function bind() {
    root.querySelector('[data-pw-open]').addEventListener('click', open);
    root.querySelector('[data-pw-close]').addEventListener('click', close);

    root.querySelector('[data-pw-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = root.querySelector('[data-pw-input]');
      var value = input ? input.value.trim() : '';
      if (!value) return;
      input.value = '';
      sendToAI(value);
    });

    // На главной форма расчёта прямо на странице: закрываем чат и показываем её
    if (document.getElementById('calc')) {
      var calc = root.querySelector('[data-pw-calc]');
      calc.setAttribute('href', '#calc');
      calc.addEventListener('click', close);
    }

    // Закрытие по Escape
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root.classList.contains('pw-chat--open')) close();
    });

    // Реакция на смену языка (redesign.js меняет <html lang>)
    if (window.MutationObserver) {
      var mo = new MutationObserver(applyI18n);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
  }

  document.body.appendChild(root);
  applyI18n();
  bind();

  /* Экспорт для будущей интеграции / отладки */
  window.PrintWellChat = {
    open: open,
    close: close,
    sendToAI: sendToAI,
    refreshI18n: applyI18n
  };
})();
