/* PrintWell — общее для всех страниц: мобильное меню, кнопка AI-помощника, строка логотипов. */
(function () {
  'use strict';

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

  /* ----- AI-помощник: подпись на кнопке чата и готовые вопросы -----
     Сам чат живёт в js/chat-widget.js и подключается позже этого файла. */
  document.addEventListener('DOMContentLoaded', function () {
    var chat = window.PrintWellChat, fab = document.querySelector('.pw-chat__fab');
    if (!chat || !fab) return;
    fab.appendChild(document.getElementById('ai-label')); // перевод подписи делает redesign.js
    fab.classList.add('has-label');
    var openBtn = document.getElementById('ai-open'); // блок с вопросами есть только на главной
    if (openBtn) openBtn.addEventListener('click', chat.open);
    document.querySelectorAll('.ai__q').forEach(function (q) {
      q.addEventListener('click', function () { chat.open(); chat.sendToAI(q.textContent); });
    });
    var story = document.getElementById('story');
    if (story && 'IntersectionObserver' in window) new IntersectionObserver(function (es) {
      fab.classList.toggle('is-short', es[es.length - 1].isIntersecting);
    }).observe(story);
    // на внутренних страницах с телефона подпись видна сверху, потом остаётся только значок
    if (!story) window.addEventListener('scroll', function () { fab.classList.toggle('is-short', window.scrollY > 240); }, { passive: true });
  });

  /* ----- логотипы клиентов: загружаем всю бегущую строку, когда она рядом с экраном ----- */
  var clients = document.getElementById('clients');
  function loadLogos() { clients.querySelectorAll('img').forEach(function (i) { i.loading = 'eager'; }); }
  if (clients) { if ('IntersectionObserver' in window) new IntersectionObserver(function (es, io) {
    if (es[0].isIntersecting) { io.disconnect(); loadLogos(); }
  }, { rootMargin: '800px' }).observe(clients); else loadLogos(); }
})();
