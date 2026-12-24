/* ============================================================================
   PrintWell — REDESIGN SCRIPT (index-new.html) · v1.1
   ----------------------------------------------------------------------------
   Vanilla JS, без библиотек и CDN. Содержит:
     1. Логику мобильного сайдбара (повтор из app.js, БЕЗ видео и аккордеона).
     2. HERO: пословную разбивку H1 + запуск анимаций появления.
     3. Переиспользуемую систему скролл-анимаций (.reveal, .count-up)
        на IntersectionObserver.
   ============================================================================ */
(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  var isMobile = window.matchMedia('(max-width: 768px)').matches;

  /* =========================================================================
     0. МУЛЬТИЯЗЫЧНОСТЬ (RU / UZ / EN)
     ------------------------------------------------------------------------
     Инлайн-словарь I18N (никаких внешних fetch). Ключи совпадают с data-i18n
     в разметке index-new.html. UZ — узбекская латиница, EN — профессиональный
     английский. Переводы секций (marquee/services/about) объединены сюда же.

     Механизм:
       - [data-i18n="key"]          -> подставляется textContent.
       - [data-i18n-attr="attr:key,attr2:key2"] -> подставляются атрибуты.
       - [data-i18n-aria-label="key"] -> подставляется атрибут aria-label
         (поддержка «атрибутного варианта», уже встречается в about-секции).
       - hero.title обрабатывается особо: после смены текста заново вызывается
         window.PrintWellRedesign.refreshHeroTitle() — пословная пересборка H1.
     ========================================================================= */
  var I18N = {
    ru: {
      /* --- HOME 2026 (hm.*) --- */
      'hm.skip': 'Перейти к расчёту заказа',
      'hm.nav.services': 'Услуги',
      'hm.nav.works': 'Работы',
      'hm.nav.about': 'О компании',
      'hm.nav.contacts': 'Контакты',
      'hm.cta.short': 'Расчёт заказа',
      'hm.cta.main': 'Запросить расчёт',
      'hm.st.title': 'От листа до коробки',
      'hm.st.lead': 'Печатаем, отделываем фольгой и тиснением, вырубаем и собираем упаковку на своём производстве в Ташкенте.',
      'hm.st.hint': 'Прокрутите вниз',
      'hm.st.hint2': 'и лист станет коробкой',
      'hm.st.alt': 'Готовая коробка PrintWell с фольгированным логотипом',
      'hm.st.r1': 'Лист',
      'hm.st.r2': 'Печать',
      'hm.st.1t': 'Белый лист картона',
      'hm.st.1d': 'Всё начинается с листа. Картон подбираем под вес и характер вашего продукта.',
      'hm.st.r3': 'Ламинация',
      'hm.st.r4': 'Фольга',
      'hm.st.r6': 'Лак',
      'hm.st.r7': 'Вырубка',
      'hm.st.r8': 'Коробка',
      'hm.st.2t': 'Четыре краски по очереди',
      'hm.st.2d': 'Лист проходит через валики станка: в каждой секции ложится своя краска — чёрная, голубая, пурпурная, жёлтая.',
      'hm.st.3t': 'Матовая ламинация',
      'hm.st.3d': 'Горячий вал прижимает к листу тонкую матовую плёнку. Блеск уходит, поверхность становится бархатистой.',
      'hm.st.4t': 'Первый удар: золотая фольга',
      'hm.st.4d': 'Нагретое латунное клише бьёт через золотую фольгу. Она остаётся только под рисунком, лист пока плоский.',
      'hm.st.r5': 'Конгрев',
      'hm.st.5t': 'Второй удар: конгрев',
      'hm.st.5d': 'Второе клише бьёт точно по золоту, снизу лист встречает контрматрица. Логотип выдавливается вверх.',
      'hm.st.6t': 'Выборочный лак',
      'hm.st.6d': 'Ракель продавливает лак через сетку только там, где открыт узор. На матовом он блестит под светом.',
      'hm.st.7t': 'Вырубка штанцформой',
      'hm.st.7d': 'Штамп вырезает развёртку коробки и продавливает линии сгиба.',
      'hm.st.8t': 'Готовая коробка',
      'hm.st.8d': 'Развёртка складывается и склеивается. Такую же сделаем для вашего продукта.',
      'hm.st.want': 'Хочу такую же',
      'hm.trust': 'Нам доверяют',
      'hm.st.play': 'Показать анимацию',
      'hm.fin.title': 'Отделка, которую видно на свету',
      'hm.fin.lead': 'Выберите вид отделки и посмотрите, как она ведёт себя на свету.',
      'hm.fin.hint': 'Поводите курсором по коробке: она поворачивается, а свет движется.',
      'hm.fin.alt': 'Образец отделки крупным планом: логотип PrintWell на синем картоне',
      'hm.fin.t1': 'Тиснение фольгой',
      'hm.fin.t2': 'Конгрев',
      'hm.fin.t3': 'Выборочный лак',
      'hm.fin.t4': 'Всё вместе',
      'hm.fin.d1': 'Горячее клише переносит на картон золотую фольгу. Она ровная и зеркальная, бликует при каждом движении.',
      'hm.fin.d2': 'Рельефное тиснение: напечатанный логотип выдавлен вверх и чувствуется пальцами. Без фольги, работают свет и тень.',
      'hm.fin.d3': 'Глянцевый лак лежит только на узоре. На матовой ламинации он проявляется под светом.',
      'hm.fin.d4': 'Золотая фольга и конгрев на логотипе, выборочный лак на узоре. Всё на одной коробке.',
      'hm.fin.want': 'Хочу такую отделку',
      'hm.fin.note': '3D-визуализация отделки',
      'hm.svc.title': 'Что мы печатаем',
      'hm.svc.1': 'Картонная упаковка',
      'hm.svc.1d': 'Гофрокартон, мелованный картон, микрогофра. Любые формы и тиражи под ваш продукт.',
      'hm.svc.2': 'Премиум-отделка',
      'hm.svc.2d': 'Фольгирование, конгревное тиснение и выборочный УФ-лак.',
      'hm.svc.3': 'Ярлыки и бирки',
      'hm.svc.3d': 'Бумажные ярлыки и бирки для одежды с фольгой, тиснением и высечкой.',
      'hm.svc.4': 'Полиграфия',
      'hm.svc.4d': 'Визитки, каталоги, брошюры, листовки. Офсетная и цифровая печать.',
      'hm.svc.more': 'Все услуги',
      'hm.works.title': 'Готовые тиражи',
      'hm.works.lead': 'Возьмите образец из стопки и нажмите «Хочу такую же». Номер образца попадёт в заявку, и менеджер сразу поймёт, о чём речь.',
      'hm.f.all': 'Все',
      'hm.f.box': 'Упаковка',
      'hm.f.bag': 'Пакеты',
      'hm.f.label': 'Бирки',
      'hm.f.cal': 'Календари и блокноты',
      'hm.f.cat': 'Каталоги и папки',
      'hm.w.want': 'Хочу такую же',
      'hm.w.sample': 'Образец',
      'hm.w.prev': 'Предыдущий образец',
      'hm.w.next': 'Следующий образец',
      'hm.w.1': 'Настольные календари',
      'hm.w.2': 'Бумажные пакеты с ручками',
      'hm.w.4': 'Блокноты на пружине',
      'hm.w.7': 'Каталоги и брошюры',
      'hm.w.11': 'Фирменный набор: пакеты, коробки, буклет',
      'hm.w.15': 'Праздничная коробка с ручкой',
      'hm.w.16': 'Бирки для одежды',
      'hm.w.17': 'Коробки для продуктов, косметики и медицины',
      'hm.works.note': 'Часть изображений обработана на основе реальных образцов, папки и блокноты показаны в 3D.',
      'hm.w.12': 'Пакет с фольгой и тиснением',
      'hm.w.13': 'Коробочка для жевательной резинки',
      'hm.w.14': 'Календари для банков',
      'hm.w.10': 'Папки и меню',
      'hm.nav.equip': 'Оборудование',
      'hm.eq.title': 'Своё оборудование',
      'hm.eq.lead': 'Печатаем, отделываем и собираем в своём цехе в Ташкенте. Весь путь коробки проходит в одном месте.',
      'hm.eq.h': 'Офсетная печать и лакирование в одной машине',
      'hm.eq.n3': 'Тигельный пресс',
      'hm.eq.n4': 'Кашировальная машина',
      'hm.eq.1': 'Точная резка бумаги и картона',
      'hm.eq.2': 'Вырубка, биговка, конгрев',
      'hm.eq.3': 'Фольга и тиснение',
      'hm.eq.4': 'Склейка слоёв для плотных коробок',
      'hm.eq.5': 'Пружина для календарей и блокнотов',
      'hm.eq.6': 'Складывание и склейка коробок',
      'hm.eq.7': 'Цифровая печать',
      'hm.eq.8': 'Матовая и глянцевая ламинация',
      'hm.eq.9': 'Выборочный УФ-лак',
      'hm.eq.10': 'Фальцовка буклетов и инструкций',
      'hm.w.18': 'Коробки для лекарств',
      'hm.steps.title': 'Что будет после заявки',
      'hm.s.1': 'Расчёт',
      'hm.s.1d': 'Менеджер уточнит детали и пришлёт цену и срок в течение 24 часов.',
      'hm.s.2': 'Макет',
      'hm.s.2d': 'Проверим ваш макет или разработаем дизайн и согласуем его с вами.',
      'hm.s.3': 'Печать и отделка',
      'hm.s.3d': 'Печатаем, режем, тиснём и собираем на своём производстве в Ташкенте.',
      'hm.s.4': 'Доставка',
      'hm.s.4d': 'Привезём готовый тираж. Доставляем по всему Узбекистану.',
      'hm.ai.title': 'Спросите AI-помощника',
      'hm.ai.lead': 'Подскажет материал и отделку, ответит на вопросы и передаст заявку менеджеру.',
      'hm.ai.open': 'Открыть чат',
      'hm.ai.try': 'Например:',
      'hm.ai.q1': 'Какая упаковка подойдёт для косметики?',
      'hm.ai.q2': 'Чем конгрев отличается от фольги?',
      'hm.ai.q3': 'Что нужно для расчёта заказа?',
      'hm.ai.label': 'AI-помощник',
      'hm.calc.title': 'Запросите расчёт заказа',
      'hm.calc.lead': 'Четыре поля. Точные размеры и макет обсудим с менеджером.',
      'hm.form.what': 'Что нужно напечатать?',
      'hm.p.box': 'Коробки',
      'hm.p.bag': 'Пакеты',
      'hm.p.label': 'Этикетки и ярлыки',
      'hm.p.cat': 'Каталоги',
      'hm.p.cal': 'Календари и блокноты',
      'hm.p.other': 'Другое',
      'hm.form.qty': 'Тираж',
      'hm.q.1': '100–500 шт.',
      'hm.q.2': '500–1 000 шт.',
      'hm.q.3': '1 000–5 000 шт.',
      'hm.q.4': 'больше 5 000 шт.',
      'hm.q.5': 'пока не знаю',
      'hm.form.name': 'Ваше имя',
      'hm.form.phone': 'Телефон',
      'hm.form.note': 'Комментарий (необязательно)',
      'hm.form.send': 'Получить расчёт',
      'hm.form.sending': 'Отправляем…',
      'hm.form.promise': 'Менеджер ответит в течение 24 часов.',
      'hm.err.name': 'Напишите ваше имя.',
      'hm.err.phone': 'Напишите номер телефона полностью.',
      'hm.err.send': 'Заявка не отправилась. Позвоните: +998 90 903 55 52 или напишите в Telegram.',
      'hm.done.title': 'Заявка отправлена',
      'hm.done.text': 'Менеджер свяжется с вами в течение 24 часов. Если нужно быстрее, позвоните или напишите в Telegram.',
      'hm.done.tg': 'Написать в Telegram',
      'hm.c.phone': 'Телефон',
      'hm.c.addr': 'Адрес производства',
      'hm.c.addrv': 'Ташкент, ул. Катартал, 1',
      'hm.ft.about': 'Типография полного цикла в Ташкенте: упаковка из картона и полиграфия для бизнеса.',
      'hm.ft.nav': 'Разделы',
      'hm.ft.partners': 'Клиенты',
      'hm.ft.privacy': 'Политика конфиденциальности',
      /* --- HERO --- */
      'hero.badge': 'ТОП-10 типографий Узбекистана · 20 лет на рынке',
      'hero.title': 'Упаковка, которая продаёт ваш продукт',
      'hero.subtitle': 'Фольгирование · Тиснение · Премиум-картон · Полный цикл',
      'hero.cta': 'Рассчитать заказ',
      'hero.stat1.label': 'лет на рынке',
      'hero.stat2.label': 'выполненных заказов',
      'hero.stat3.label': 'постоянных клиентов',
      'hero.sectionAria': 'PrintWell — главный экран',
      'hero.imgAlt': 'Премиальная упаковка и полиграфия PrintWell: фольгирование, тиснение, премиум-картон',

      /* --- NAV / SIDEBAR --- */
      'nav.menu': 'Меню',
      'nav.about': 'О нас',
      'nav.services': 'Наши услуги',
      'nav.projects': 'Наши проекты',
      'nav.partners': 'Наши партнеры',
      'nav.contacts': 'Контакты',

      /* --- FOOTER --- */
      'footer.tagline': 'Работайте с сильной командой, обладающей ценностями.',
      'footer.about': 'В PrintWell мы подходим к каждому проекту с ответственностью, честностью и качеством. Наша команда — это специалисты, которые искренне любят свою работу, надежные и преданные.',
      'footer.work': 'Наша работа',
      'footer.privacy': 'Политика конфиденциальности 2025',
      'footer.dev': 'Разработано агентством SIDQ',

      /* --- MARQUEE --- */
      'marquee.title': 'Нам доверяют',

      /* --- SERVICES --- */
      'services.eyebrow': 'Что мы делаем',
      'services.title': 'Полный цикл полиграфии — от дизайна до доставки',
      'services.card1.title': 'Картонная упаковка',
      'services.card1.desc': 'Гофрокартон, мелованный картон, микрогофра. Любые формы, тиражи и отделки под ваш продукт.',
      'services.card2.title': 'Премиум-отделка',
      'services.card2.badge': 'Только у нас',
      'services.card2.desc': 'Фольгирование, конгревное тиснение и Spot UV — эксклюзивные технологии постпресса в Ташкенте.',
      'services.card3.title': 'Ярлыки и бирки',
      'services.card3.badge': 'Новинка',
      'services.card3.desc': 'Бумажные ярлыки и бирки для одежды с фольгой, тиснением и высечкой под ваш бренд.',
      'services.card4.title': 'Полиграфия',
      'services.card4.desc': 'Визитки, каталоги, брошюры, листовки — офсетная и цифровая печать любых тиражей.',

      /* --- ABOUT --- */
      'about.eyebrow': 'О нас',
      'about.title': 'О нас. 20 лет делаем упаковку, которой доверяют',
      'about.title.line1': '20 лет делаем',
      'about.title.line2': 'упаковку, которой доверяют',
      'about.b1.heading': 'С 2005 года: от Poligraf Group до PrintWell',
      'about.b1.text': '20 лет печатаем для лидеров рынка — и с каждым годом становимся сильнее.',
      'about.b2.heading': '150+ специалистов и европейское оборудование',
      'about.b2.text': 'Производственный парк уровня ведущих европейских типографий — прямо в Ташкенте.',
      'about.b3.heading': 'Chevrolet, Huawei, SQB доверяют нам',
      'about.b3.text': 'Упаковка продуктов мировых брендов — наш ежедневный стандарт качества.',

      /* --- SERVICES PAGE (services.html) --- */
      'svc.crumb.home': 'Главная',
      'svc.crumb.current': 'Услуги',
      'svc.hero.title': 'Наши услуги',
      'svc.hero.subtitle': 'Полный цикл — от разработки дизайна до готовой продукции',
      'svc.tab.all': 'Все',
      'svc.tab.packaging': 'Упаковка',
      'svc.tab.print': 'Полиграфия',
      'svc.tab.premium': 'Премиум-отделка',
      'svc.tab.merch': 'Мерч',
      'svc.cat.packaging': 'Упаковка',
      'svc.cat.print': 'Полиграфия',
      'svc.cat.premium': 'Премиум',
      'svc.cat.merch': 'Мерч',
      'svc.price': 'Запросить цену',
      'svc.card1.title': 'Картонные коробки',
      'svc.card1.desc': 'Гофрокартон, мелованный картон и микрогофра. Любые размеры и высечка под продукт — от пробной партии до крупного тиража.',
      'svc.card2.title': 'Бумажные пакеты',
      'svc.card2.desc': 'Брендированные пакеты с ручками, глянцевой или матовой ламинацией. Для ритейла, подарочных наборов и фирменного мерча.',
      'svc.card3.title': 'Ярлыки и этикетки для текстиля',
      'svc.card3.desc': 'Навесные ярлыки и бирки для одежды: плотный картон, тиснение фольгой, фигурная высечка и люверсы под ваш бренд.',
      'svc.card4.title': 'Этикетки',
      'svc.card4.desc': 'Самоклеящиеся этикетки для продуктов, флаконов и тары. Влагостойкие материалы, точная цветопередача, любые формы.',
      'svc.card5.title': 'Блокноты, папки и кубарики',
      'svc.card5.desc': 'Корпоративные блокноты, ежедневники и папки с логотипом. Твёрдый переплёт, тиснение, фирменные цвета.',
      'svc.card6.title': 'Каталоги и брошюры',
      'svc.card6.desc': 'Каталоги, брошюры и буклеты на скрепке или КБС. Офсетная печать, плотная бумага, премиальная отделка обложки.',
      'svc.card7.title': 'Визитные карточки',
      'svc.card7.desc': 'Визитки от 100 штук: дизайнерская бумага, фольга, тиснение, Spot UV и скруглённые углы — в любой комбинации.',
      'svc.card8.title': 'Нанесение логотипа на мерч',
      'svc.card8.desc': 'Логотип на ручки, термосы, кружки и блокноты. Тампопечать, УФ-печать и гравировка для брендированных подарков.',
      'svc.card9.title': 'Премиум-отделка',
      'svc.note': 'Визитки и блокноты показаны в 3D.',
      'svc.card9.desc': 'Фольгирование, конгревное тиснение, Spot UV, ламинация и высечка. Эксклюзивные технологии постпресса в Ташкенте.',
      'svc.adv.heading': 'Почему PrintWell',
      'svc.adv1.title': 'Собственное производство',
      'svc.adv1.text': 'Не перекупщики: весь цикл — печать, постпресс и сборка — на нашем производстве в Ташкенте.',
      'svc.adv2.title': 'Премиум-отделка',
      'svc.adv2.text': 'Фольга, конгревное тиснение и Spot UV, которых нет у конкурентов в Узбекистане.',
      'svc.adv3.title': 'Сроки и тиражи',
      'svc.adv3.text': 'От 100 до 100 000 экземпляров — выдерживаем срок даже на срочных заказах.',
      'svc.cta.title': 'Не нашли нужную услугу? Мы делаем любую полиграфию под заказ',
      'svc.cta.btn': 'Обсудить проект',

      /* --- ABOUT PAGE (about.html) --- */
      'ab.crumb.home': 'Главная',
      'ab.crumb.current': 'О нас',
      'ab.hero.title': 'О компании',
      'ab.hero.subtitle': '20 лет создаём упаковку для лидеров рынка Узбекистана',
      'ab.history.eyebrow': 'Наша история',
      'ab.history.p1': 'Начинали как небольшая типография, а сегодня входим в ТОП-10 типографий Узбекистана.',
      'ab.history.p2': 'Полный цикл: от разработки дизайна до доставки готовой продукции — всё под одной крышей в Ташкенте.',
      'ab.stat.years': 'лет на рынке',
      'ab.stat.clients': 'постоянных клиентов',
      'ab.stat.orders': 'выполненных заказов',
      'ab.stat.specialists': 'специалистов в команде',
      'ab.values.title': 'Наши ценности',
      'ab.val1.title': 'Качество',
      'ab.val1.text': 'Европейские стандарты печати и отделки на каждом тираже.',
      'ab.val2.title': 'Инновации',
      'ab.val2.text': 'AI-дизайн и современное оборудование для нестандартных задач.',
      'ab.val3.title': 'Надёжность',
      'ab.val3.text': 'Соблюдение сроков и тиражей — от 100 до 100 000 экземпляров.',
      'ab.team.title': 'Наша команда',
      'ab.team1.title': 'Производство',
      'ab.team1.text': 'Печать, резка и постпресс на собственном оборудовании.',
      'ab.team2.title': 'Дизайн',
      'ab.team2.text': 'Разработка макетов, брендинга и подготовка к печати.',
      'ab.team3.title': 'Логистика',
      'ab.team3.text': 'Доставка готовой продукции по всему Узбекистану.',
      'ab.cta.title': 'Готовы обсудить ваш проект?',
      'ab.cta.btn': 'Оставить заявку',

      /* --- PROJECTS PAGE (projects.html) --- */
      'prj.crumb.home': 'Главная',
      'prj.crumb.current': 'Наши работы',
      'prj.hero.title': 'Наши работы',
      'prj.hero.subtitle': 'Реализованные проекты для ведущих компаний Узбекистана',
      'prj.p1.title': 'Упаковка для фармацевтики',
      'prj.p2.title': 'Каталоги и брошюры',
      'prj.p3.title': 'Ярлыки для fashion-бренда',
      'prj.p4.title': 'Фольгирование коробок для косметики',
      'prj.p5.title': 'Визитные карточки с премиум-отделкой',
      'prj.p6.title': 'Мерч с логотипом для корпоратива',
      'prj.p7.title': 'Упаковка для кондитерской',
      'prj.p8.title': 'Блокноты, папки и кубарики',
      'prj.p9.title': 'Тиснение и ламинация на картонной упаковке',
      'prj.p10.title': 'Этикетки для продуктового бренда',
      'prj.p11.title': 'Термосы и кружки с логотипом',
      'prj.p12.title': 'Жёсткие коробки с магнитным замком',
      'prj.cta.title': 'Хотите такой же результат?',

      /* --- REQUEST PAGE (request.html) --- */
      'req.crumb.home': 'Главная',
      'req.crumb.current': 'Заявка',
      'req.hero.title': 'Оставить заявку',
      'req.hero.subtitle': 'Рассчитаем стоимость за 24 часа',
      'req.form.title': 'Расскажите о вашем заказе',
      'req.form.subtitle': 'Поля со звёздочкой обязательны',
      'req.f.name': 'Имя',
      'req.f.company': 'Компания',
      'req.f.phone': 'Телефон',
      'req.f.email': 'Email',
      'req.f.product': 'Тип продукции',
      'req.f.qty': 'Тираж',
      'req.f.qtyPlaceholder': 'например: 1000 шт',
      'req.f.message': 'Сообщение',
      'req.f.submit': 'Отправить заявку',
      'req.opt.boxes': 'Картонные коробки',
      'req.opt.bags': 'Бумажные пакеты',
      'req.opt.tags': 'Ярлыки и этикетки',
      'req.opt.notebooks': 'Блокноты, папки и кубарики',
      'req.opt.catalog': 'Каталоги и брошюры',
      'req.opt.cards': 'Визитки',
      'req.opt.merch': 'Мерч с логотипом',
      'req.opt.premium': 'Премиум-отделка',
      'req.opt.other': 'Другое',
      'req.success.title': 'Спасибо! Мы свяжемся с вами в течение 24 часов',
      'req.success.btn': 'Вернуться на главную',
      'req.c.telegram': 'Telegram',
      'req.c.telegramVal': 'Написать в Telegram',
      'req.c.instagram': 'Instagram',
      'req.c.instagramVal': 'Написать в Instagram',
      'req.c.phone': 'Телефон и адрес',
      'req.c.address': 'Qatartol koʻchasi 1, Ташкент',

      /* --- PARTNERS PAGE (partners.html) --- */
      'prt.crumb.home': 'Главная',
      'prt.crumb.current': 'Наши клиенты',
      'prt.hero.title': 'Наши клиенты',
      'prt.hero.subtitle': 'Компании которые доверяют PrintWell',
      'prt.grid.title': 'Среди наших клиентов',
      'prt.quote.pre': 'Среди наших клиентов — ',
      'prt.quote.post': ' и более 250 компаний Узбекистана',
      'prt.cta.title': 'Станьте нашим клиентом',
      'prt.cta.btn': 'Оставить заявку'
    },

    uz: {
      /* --- HOME 2026 (hm.*) --- */
      'hm.skip': 'Buyurtma hisobiga o\'tish',
      'hm.nav.services': 'Xizmatlar',
      'hm.nav.works': 'Ishlarimiz',
      'hm.nav.about': 'Kompaniya haqida',
      'hm.nav.contacts': 'Aloqa',
      'hm.cta.short': 'Narxni hisoblash',
      'hm.cta.main': 'Narxni so\'rash',
      'hm.st.title': 'Varaqdan qutigacha',
      'hm.st.lead': 'Toshkentdagi o\'z ishlab chiqarishimizda qadoqni chop etamiz, folga va bo\'rtma bilan bezaymiz, kesamiz va yig\'amiz.',
      'hm.st.hint': 'Pastga aylantiring',
      'hm.st.hint2': 'va varaq qutiga aylanadi',
      'hm.st.alt': 'Folga logotipli tayyor PrintWell qutisi',
      'hm.st.r1': 'Varaq',
      'hm.st.r2': 'Bosma',
      'hm.st.1t': 'Oq karton varag\'i',
      'hm.st.1d': 'Hammasi varaqdan boshlanadi. Kartonni mahsulotingiz og\'irligi va xususiyatiga qarab tanlaymiz.',
      'hm.st.r3': 'Laminatsiya',
      'hm.st.r4': 'Folga',
      'hm.st.r6': 'Lak',
      'hm.st.r7': 'Kesish',
      'hm.st.r8': 'Quti',
      'hm.st.2t': 'Toʻrt boʻyoq navbat bilan',
      'hm.st.2d': 'Varaq dastgoh valiklaridan oʻtadi: har bir seksiyada oʻz boʻyogʻi tushadi — qora, havorang, qirmizi, sariq.',
      'hm.st.3t': 'Mat laminatsiya',
      'hm.st.3d': 'Qizdirilgan val varaqqa yupqa mat plyonkani bosadi. Yaltirash yoʻqoladi, sirt baxmaldek boʻladi.',
      'hm.st.4t': 'Birinchi zarb: oltin folga',
      'hm.st.4d': 'Qizdirilgan latun klishe oltin folga orqali zarb beradi. Folga faqat naqsh ostida qoladi, varaq hozircha tekis.',
      'hm.st.r5': 'Kongrev',
      'hm.st.5t': 'Ikkinchi zarb: kongrev',
      'hm.st.5d': 'Ikkinchi klishe aynan oltin ustiga zarb beradi, pastdan varaqni kontrmatritsa kutib oladi. Logotip yuqoriga boʻrtib chiqadi.',
      'hm.st.6t': 'Tanlab laklash',
      'hm.st.6d': 'Rakel lakni toʻr orqali faqat naqsh ochiq joylardan oʻtkazadi. Mat sirtda u yorugʻlikda yaltiraydi.',
      'hm.st.7t': 'Shtans-forma bilan kesish',
      'hm.st.7d': 'Shtamp quti yoyilmasini kesib oladi va bukish chiziqlarini bosadi.',
      'hm.st.8t': 'Tayyor quti',
      'hm.st.8d': 'Yoyilma buklanadi va yelimlanadi. Mahsulotingiz uchun ham xuddi shundayini tayyorlaymiz.',
      'hm.st.want': 'Menga ham shunday kerak',
      'hm.trust': 'Bizga ishonishadi',
      'hm.st.play': 'Animatsiyani koʻrsatish',
      'hm.fin.title': 'Yorugʻlikda koʻrinadigan bezak',
      'hm.fin.lead': 'Bezak turini tanlang va u yorugʻlikda qanday koʻrinishini koʻring.',
      'hm.fin.hint': 'Kursorni quti ustida yurgizing: quti buriladi, yorugʻlik esa harakatlanadi.',
      'hm.fin.alt': 'Bezak namunasi yaqindan: koʻk kartondagi PrintWell logotipi',
      'hm.fin.t1': 'Folga bosma',
      'hm.fin.t2': 'Kongrev',
      'hm.fin.t3': 'Tanlab UV-lak',
      'hm.fin.t4': 'Hammasi birga',
      'hm.fin.d1': 'Qizdirilgan klishe kartonga oltin folgani koʻchiradi. U tekis va koʻzgudek, har bir harakatda jilolanadi.',
      'hm.fin.d2': 'Relyefli bosma: bosilgan logotip yuqoriga boʻrttirilgan va barmoq bilan seziladi. Folgasiz, yorugʻlik va soya hisobiga.',
      'hm.fin.d3': 'Yaltiroq lak faqat naqsh ustida. Mat laminatsiyada u yorugʻlik ostida koʻrinadi.',
      'hm.fin.d4': 'Logotipda oltin folga va kongrev, naqshda tanlab laklash. Hammasi bitta qutida.',
      'hm.fin.want': 'Shunday bezak xohlayman',
      'hm.fin.note': 'Bezakning 3D-vizualizatsiyasi',
      'hm.svc.title': 'Nimalarni chop etamiz',
      'hm.svc.1': 'Karton qadoq',
      'hm.svc.1d': 'Gofrokarton, bo\'rlangan karton, mikrogofra. Mahsulotingizga mos har qanday shakl va tiraj.',
      'hm.svc.2': 'Premium bezak',
      'hm.svc.2d': 'Folga bosish, kongrev bo\'rtma va tanlab UF-laklash.',
      'hm.svc.3': 'Yorliq va birkalar',
      'hm.svc.3d': 'Kiyim uchun folga, bo\'rtma va kesimli qog\'oz yorliq va birkalar.',
      'hm.svc.4': 'Poligrafiya',
      'hm.svc.4d': 'Vizitkalar, kataloglar, broshyuralar, varaqalar. Ofset va raqamli bosma.',
      'hm.svc.more': 'Barcha xizmatlar',
      'hm.works.title': 'Tayyor tirajlar',
      'hm.works.lead': 'Toʻplamdan namunani tanlang va «Xuddi shunday kerak» tugmasini bosing. Namuna raqami arizaga yoziladi va menejer nima haqida ekanini darrov tushunadi.',
      'hm.f.all': 'Hammasi',
      'hm.f.box': 'Qadoq',
      'hm.f.bag': 'Paketlar',
      'hm.f.label': 'Birkalar',
      'hm.f.cal': 'Kalendar va bloknotlar',
      'hm.f.cat': 'Kataloglar va papkalar',
      'hm.w.want': 'Xuddi shunday kerak',
      'hm.w.sample': 'Namuna',
      'hm.w.prev': 'Oldingi namuna',
      'hm.w.next': 'Keyingi namuna',
      'hm.w.1': 'Stol kalendarlari',
      'hm.w.2': 'Tutqichli qog\'oz paketlar',
      'hm.w.4': 'Prujinali bloknotlar',
      'hm.w.7': 'Kataloglar va broshyuralar',
      'hm.w.11': 'Brend toʻplami: paketlar, qutilar, buklet',
      'hm.w.15': 'Tutqichli bayram qutisi',
      'hm.w.16': 'Kiyim birkalari',
      'hm.w.17': 'Oziq-ovqat, kosmetika va tibbiyot uchun qutilar',
      'hm.works.note': 'Ayrim tasvirlar asl namunalar asosida qayta ishlangan, papkalar va bloknotlar 3D koʻrinishda.',
      'hm.w.12': 'Folga va boʻrtma bosmali paket',
      'hm.w.13': 'Saqich qutichasi',
      'hm.w.14': 'Banklar uchun kalendarlar',
      'hm.w.10': 'Papkalar va menyular',
      'hm.nav.equip': 'Uskunalar',
      'hm.eq.title': 'Oʻz uskunalarimiz',
      'hm.eq.lead': 'Toshkentdagi oʻz seximizda bosamiz, bezaymiz va yigʻamiz. Quti butun yoʻlni bir joyda bosib oʻtadi.',
      'hm.eq.h': 'Bitta mashinada ofset bosma va laklash',
      'hm.eq.n3': 'Tigel pressi',
      'hm.eq.n4': 'Kashirlash uskunasi',
      'hm.eq.1': 'Qogʻoz va kartonni aniq kesish',
      'hm.eq.2': 'Shaklli kesish, bigovka, kongrev',
      'hm.eq.3': 'Folga va boʻrtma bosma',
      'hm.eq.4': 'Qalin qutilar uchun qatlamlarni yelimlash',
      'hm.eq.5': 'Kalendar va bloknotlar uchun prujina',
      'hm.eq.6': 'Qutilarni buklash va yelimlash',
      'hm.eq.7': 'Raqamli bosma',
      'hm.eq.8': 'Mat va yaltiroq laminatsiya',
      'hm.eq.9': 'Tanlab UV-laklash',
      'hm.eq.10': 'Buklet va yoʻriqnomalarni buklash',
      'hm.w.18': 'Dori qutilari',
      'hm.steps.title': 'Arizadan keyin nima bo\'ladi',
      'hm.s.1': 'Hisob-kitob',
      'hm.s.1d': 'Menejer tafsilotlarni aniqlab, 24 soat ichida narx va muddatni yuboradi.',
      'hm.s.2': 'Maket',
      'hm.s.2d': 'Maketingizni tekshiramiz yoki dizayn ishlab chiqib, siz bilan kelishamiz.',
      'hm.s.3': 'Bosma va bezak',
      'hm.s.3d': 'Toshkentdagi o\'z ishlab chiqarishimizda chop etamiz, kesamiz, bosamiz va yig\'amiz.',
      'hm.s.4': 'Yetkazib berish',
      'hm.s.4d': 'Tayyor tirajni olib kelamiz. O\'zbekiston bo\'ylab yetkazamiz.',
      'hm.ai.title': 'AI yordamchidan soʻrang',
      'hm.ai.lead': 'Material va bezakni tanlashga yordam beradi, savollarga javob beradi va arizangizni menejerga yetkazadi.',
      'hm.ai.open': 'Chatni ochish',
      'hm.ai.try': 'Masalan:',
      'hm.ai.q1': 'Kosmetika uchun qanday qadoq mos keladi?',
      'hm.ai.q2': 'Kongrev folgadan nimasi bilan farq qiladi?',
      'hm.ai.q3': 'Buyurtmani hisoblash uchun nima kerak?',
      'hm.ai.label': 'AI yordamchi',
      'hm.calc.title': 'Buyurtma narxini so\'rang',
      'hm.calc.lead': 'To\'rtta maydon. Aniq o\'lcham va maketni menejer bilan muhokama qilamiz.',
      'hm.form.what': 'Nimani chop etish kerak?',
      'hm.p.box': 'Qutilar',
      'hm.p.bag': 'Paketlar',
      'hm.p.label': 'Etiketka va yorliqlar',
      'hm.p.cat': 'Kataloglar',
      'hm.p.cal': 'Kalendar va bloknotlar',
      'hm.p.other': 'Boshqa',
      'hm.form.qty': 'Tiraj',
      'hm.q.1': '100–500 dona',
      'hm.q.2': '500–1 000 dona',
      'hm.q.3': '1 000–5 000 dona',
      'hm.q.4': '5 000 donadan ko\'p',
      'hm.q.5': 'hali bilmayman',
      'hm.form.name': 'Ismingiz',
      'hm.form.phone': 'Telefon',
      'hm.form.note': 'Izoh (ixtiyoriy)',
      'hm.form.send': 'Narxni olish',
      'hm.form.sending': 'Yuborilmoqda…',
      'hm.form.promise': 'Menejer 24 soat ichida javob beradi.',
      'hm.err.name': 'Ismingizni yozing.',
      'hm.err.phone': 'Telefon raqamini to\'liq yozing.',
      'hm.err.send': 'Ariza yuborilmadi. Qo\'ng\'iroq qiling: +998 90 903 55 52 yoki Telegramga yozing.',
      'hm.done.title': 'Ariza yuborildi',
      'hm.done.text': 'Menejer 24 soat ichida siz bilan bog\'lanadi. Tezroq kerak bo\'lsa, qo\'ng\'iroq qiling yoki Telegramga yozing.',
      'hm.done.tg': 'Telegramga yozish',
      'hm.c.phone': 'Telefon',
      'hm.c.addr': 'Ishlab chiqarish manzili',
      'hm.c.addrv': 'Toshkent, Qatortol ko\'chasi, 1',
      'hm.ft.about': 'Toshkentdagi to\'liq siklli bosmaxona: biznes uchun karton qadoq va poligrafiya.',
      'hm.ft.nav': 'Bo\'limlar',
      'hm.ft.partners': 'Mijozlar',
      'hm.ft.privacy': 'Maxfiylik siyosati',
      /* --- HERO --- */
      'hero.badge': 'Oʻzbekistonning TOP-10 bosmaxonasi · bozorda 20 yil',
      'hero.title': 'Mahsulotingizni sotadigan qadoqlash',
      'hero.subtitle': 'Folga bosish · Tiqinlash · Premium karton · Toʻliq tsikl',
      'hero.cta': 'Buyurtmani hisoblash',
      'hero.stat1.label': 'yil bozorda',
      'hero.stat2.label': 'bajarilgan buyurtma',
      'hero.stat3.label': 'doimiy mijozlar',
      'hero.sectionAria': 'PrintWell — bosh ekran',
      'hero.imgAlt': 'PrintWell premium qadoqlash va matbaachilik: folga bosish, tiqinlash, premium karton',

      /* --- NAV / SIDEBAR --- */
      'nav.menu': 'Menyu',
      'nav.about': 'Biz haqimizda',
      'nav.services': 'Xizmatlarimiz',
      'nav.projects': 'Loyihalarimiz',
      'nav.partners': 'Hamkorlarimiz',
      'nav.contacts': 'Aloqa',

      /* --- FOOTER --- */
      'footer.tagline': 'Qadriyatlarga ega kuchli jamoa bilan ishlang.',
      'footer.about': 'PrintWell\'da biz har bir loyihaga masʼuliyat, halollik va sifat bilan yondashamiz. Bizning jamoamiz — oʻz ishini chin dildan sevadigan, ishonchli va sodiq mutaxassislardir.',
      'footer.work': 'Bizning ishlarimiz',
      'footer.privacy': 'Maxfiylik siyosati 2025',
      'footer.dev': 'SIDQ agentligi tomonidan ishlab chiqilgan',

      /* --- MARQUEE --- */
      'marquee.title': 'Bizga ishonadi',

      /* --- SERVICES --- */
      'services.eyebrow': 'Biz nima qilamiz',
      'services.title': 'Toʻliq tsiklli bosmaxona — dizayndan yetkazib berishgacha',
      'services.card1.title': 'Karton qadoqlash',
      'services.card1.desc': 'Gofrokarton, koʻzgu karton, mikrogofra. Mahsulotingiz uchun istalgan shakl, nashr va bezak.',
      'services.card2.title': 'Premium bezash',
      'services.card2.badge': 'Faqat bizda',
      'services.card2.desc': 'Folga bosish, kongreve tiqinlash va Spot UV — Toshkentdagi eksklyuziv postpress texnologiyalari.',
      'services.card3.title': 'Yorliq va birkalar',
      'services.card3.badge': 'Yangilik',
      'services.card3.desc': 'Kiyim uchun qogʻoz yorliq va birkalar: folga, tiqinlash va shtans — brendingiz uchun.',
      'services.card4.title': 'Matbaachilik',
      'services.card4.desc': 'Vizitka, katalog, broshyura, varaqalar — ofset va raqamli bosma, istalgan nashr.',

      /* --- ABOUT --- */
      'about.eyebrow': 'Biz haqimizda',
      'about.title': 'Biz haqimizda. 20 yil davomida ishonchli qadoqlash yaratamiz',
      'about.title.line1': '20 yil davomida',
      'about.title.line2': 'ishonchli qadoqlash yaratamiz',
      'about.b1.heading': '2005 yildan: Poligraf Group\'dan PrintWell\'gacha',
      'about.b1.text': '20 yil davomida bozor yetakchilari uchun bosib kelmoqdamiz — va yildan-yilga kuchayib bormoqdamiz.',
      'about.b2.heading': '150+ mutaxassis va Yevropa darajasidagi uskunalar',
      'about.b2.text': 'Yetakchi Yevropa bosmaxonalari darajasidagi ishlab chiqarish parki — Toshkentning oʻzida.',
      'about.b3.heading': 'Chevrolet, Huawei, SQB bizga ishonadi',
      'about.b3.text': 'Jahon brendlari mahsulotlari uchun qadoqlash — bizning kundalik sifat standartimiz.',

      /* --- SERVICES PAGE (services.html) --- */
      'svc.crumb.home': 'Bosh sahifa',
      'svc.crumb.current': 'Xizmatlar',
      'svc.hero.title': 'Xizmatlarimiz',
      'svc.hero.subtitle': 'Toʻliq tsikl — dizayn ishlab chiqishdan tayyor mahsulotgacha',
      'svc.tab.all': 'Hammasi',
      'svc.tab.packaging': 'Qadoqlash',
      'svc.tab.print': 'Matbaachilik',
      'svc.tab.premium': 'Premium bezash',
      'svc.tab.merch': 'Merch',
      'svc.cat.packaging': 'Qadoqlash',
      'svc.cat.print': 'Matbaachilik',
      'svc.cat.premium': 'Premium',
      'svc.cat.merch': 'Merch',
      'svc.price': 'Narxni soʻrash',
      'svc.card1.title': 'Karton qutilar',
      'svc.card1.desc': 'Gofrokarton, koʻzgu karton va mikrogofra. Mahsulot uchun istalgan oʻlcham va shtans — sinov partiyasidan yirik nashrgacha.',
      'svc.card2.title': 'Qogʻoz paketlar',
      'svc.card2.desc': 'Tutqichli brendli paketlar, yaltiroq yoki mat laminatsiya. Riteyl, sovgʻa toʻplamlari va firma merchi uchun.',
      'svc.card3.title': 'Toʻqimachilik uchun yorliq va etiketkalar',
      'svc.card3.desc': 'Kiyim uchun osma yorliq va birkalar: zich karton, folga bosish, figurali shtans va lyuverslar — brendingiz uchun.',
      'svc.card4.title': 'Etiketkalar',
      'svc.card4.desc': 'Mahsulot, flakon va idishlar uchun yopishqoq etiketkalar. Namga chidamli materiallar, aniq rang, istalgan shakl.',
      'svc.card5.title': 'Bloknotlar, papkalar va kubariklar',
      'svc.card5.desc': 'Logotipli korporativ bloknotlar, kundaliklar va papkalar. Qattiq muqova, tiqinlash, firma ranglari.',
      'svc.card6.title': 'Katalog va broshyuralar',
      'svc.card6.desc': 'Qisqichli yoki KBS kataloglar, broshyura va bukletlar. Ofset bosma, zich qogʻoz, premium muqova bezagi.',
      'svc.card7.title': 'Vizit kartalari',
      'svc.card7.desc': '100 donadan vizitkalar: dizaynerlik qogʻozi, folga, tiqinlash, Spot UV va yumaloq burchaklar — istalgan uygʻunlikda.',
      'svc.card8.title': 'Merchga logotip tushirish',
      'svc.card8.desc': 'Ruchka, termos, krujka va bloknotlarga logotip. Tampon bosma, UV bosma va gravyura — brendli sovgʻalar uchun.',
      'svc.card9.title': 'Premium bezash',
      'svc.note': 'Vizitkalar va bloknotlar 3D koʻrinishda.',
      'svc.card9.desc': 'Folga bosish, kongreve tiqinlash, Spot UV, laminatsiya va shtans. Toshkentdagi eksklyuziv postpress texnologiyalari.',
      'svc.adv.heading': 'Nega PrintWell',
      'svc.adv1.title': 'Oʻz ishlab chiqarishimiz',
      'svc.adv1.text': 'Qayta sotuvchilar emas: butun tsikl — bosma, postpress va yigʻish — Toshkentdagi oʻz ishlab chiqarishimizda.',
      'svc.adv2.title': 'Premium bezash',
      'svc.adv2.text': 'Raqobatchilarda yoʻq folga, kongreve tiqinlash va Spot UV — Oʻzbekistonda faqat bizda.',
      'svc.adv3.title': 'Muddat va nashrlar',
      'svc.adv3.text': '100 dan 100 000 nusxagacha — shoshilinch buyurtmalarda ham muddatga rioya qilamiz.',
      'svc.cta.title': 'Kerakli xizmatni topmadingizmi? Biz istalgan matbaa mahsulotini buyurtmaga tayyorlaymiz',
      'svc.cta.btn': 'Loyihani muhokama qilish',

      /* --- ABOUT PAGE (about.html) --- */
      'ab.crumb.home': 'Bosh sahifa',
      'ab.crumb.current': 'Biz haqimizda',
      'ab.hero.title': 'Kompaniya haqida',
      'ab.hero.subtitle': '20 yildan beri Oʻzbekiston bozori yetakchilari uchun qadoqlash yaratamiz',
      'ab.history.eyebrow': 'Bizning tariximiz',
      'ab.history.p1': 'Kichik bosmaxona sifatida boshlagan edik, bugun esa Oʻzbekistonning TOP-10 bosmaxonasi qatoridamiz.',
      'ab.history.p2': 'Toʻliq tsikl: dizayn ishlab chiqishdan tayyor mahsulotni yetkazib berishgacha — barchasi Toshkentda bir tom ostida.',
      'ab.stat.years': 'yil bozorda',
      'ab.stat.clients': 'doimiy mijozlar',
      'ab.stat.orders': 'bajarilgan buyurtmalar',
      'ab.stat.specialists': 'jamoadagi mutaxassislar',
      'ab.values.title': 'Bizning qadriyatlarimiz',
      'ab.val1.title': 'Sifat',
      'ab.val1.text': 'Har bir nashrda Yevropa darajasidagi bosma va bezash standartlari.',
      'ab.val2.title': 'Innovatsiyalar',
      'ab.val2.text': 'AI-dizayn va nostandart vazifalar uchun zamonaviy uskunalar.',
      'ab.val3.title': 'Ishonchlilik',
      'ab.val3.text': 'Muddat va nashrlarga rioya — 100 dan 100 000 nusxagacha.',
      'ab.team.title': 'Bizning jamoamiz',
      'ab.team1.title': 'Ishlab chiqarish',
      'ab.team1.text': 'Bosma, kesish va postpress oʻz uskunalarimizda.',
      'ab.team2.title': 'Dizayn',
      'ab.team2.text': 'Maket, brending ishlab chiqish va bosmaga tayyorlash.',
      'ab.team3.title': 'Logistika',
      'ab.team3.text': 'Tayyor mahsulotni butun Oʻzbekiston boʻylab yetkazib berish.',
      'ab.cta.title': 'Loyihangizni muhokama qilishga tayyormisiz?',
      'ab.cta.btn': 'Buyurtma qoldirish',

      /* --- PROJECTS PAGE (projects.html) --- */
      'prj.crumb.home': 'Bosh sahifa',
      'prj.crumb.current': 'Bizning ishlarimiz',
      'prj.hero.title': 'Bizning ishlarimiz',
      'prj.hero.subtitle': 'Oʻzbekistonning yetakchi kompaniyalari uchun amalga oshirilgan loyihalar',
      'prj.p1.title': 'Farmatsevtika uchun qadoqlash',
      'prj.p2.title': 'Katalog va broshyuralar',
      'prj.p3.title': 'Fashion-brend uchun yorliqlar',
      'prj.p4.title': 'Kosmetika qutilari uchun folga bosish',
      'prj.p5.title': 'Premium bezashli vizit kartalari',
      'prj.p6.title': 'Korporativ tadbir uchun logotipli merch',
      'prj.p7.title': 'Qandolat sexi uchun qadoqlash',
      'prj.p8.title': 'Bloknot, papka va kubariklar',
      'prj.p9.title': 'Karton qadoqlashda tiqinlash va laminatsiya',
      'prj.p10.title': 'Oziq-ovqat brendi uchun etiketkalar',
      'prj.p11.title': 'Logotipli termos va krujkalar',
      'prj.p12.title': 'Magnitli qulfli qattiq qutilar',
      'prj.cta.title': 'Xuddi shunday natija xohlaysizmi?',

      /* --- REQUEST PAGE (request.html) --- */
      'req.crumb.home': 'Bosh sahifa',
      'req.crumb.current': 'Ariza',
      'req.hero.title': 'Ariza qoldirish',
      'req.hero.subtitle': 'Narxni 24 soat ichida hisoblab beramiz',
      'req.form.title': 'Buyurtmangiz haqida gapiring',
      'req.form.subtitle': 'Yulduzchali maydonlar majburiy',
      'req.f.name': 'Ism',
      'req.f.company': 'Kompaniya',
      'req.f.phone': 'Telefon',
      'req.f.email': 'Email',
      'req.f.product': 'Mahsulot turi',
      'req.f.qty': 'Nashr',
      'req.f.qtyPlaceholder': 'masalan: 1000 dona',
      'req.f.message': 'Xabar',
      'req.f.submit': 'Ariza yuborish',
      'req.opt.boxes': 'Karton qutilar',
      'req.opt.bags': 'Qogʻoz paketlar',
      'req.opt.tags': 'Yorliq va etiketkalar',
      'req.opt.notebooks': 'Bloknot, papka va kubariklar',
      'req.opt.catalog': 'Katalog va broshyuralar',
      'req.opt.cards': 'Vizitkalar',
      'req.opt.merch': 'Logotipli merch',
      'req.opt.premium': 'Premium bezash',
      'req.opt.other': 'Boshqa',
      'req.success.title': 'Rahmat! 24 soat ichida siz bilan bogʻlanamiz',
      'req.success.btn': 'Bosh sahifaga qaytish',
      'req.c.telegram': 'Telegram',
      'req.c.telegramVal': 'Telegramda yozish',
      'req.c.instagram': 'Instagram',
      'req.c.instagramVal': 'Instagramda yozish',
      'req.c.phone': 'Telefon va manzil',
      'req.c.address': 'Qatartol koʻchasi 1, Toshkent',

      /* --- PARTNERS PAGE (partners.html) --- */
      'prt.crumb.home': 'Bosh sahifa',
      'prt.crumb.current': 'Bizning mijozlar',
      'prt.hero.title': 'Bizning mijozlar',
      'prt.hero.subtitle': 'PrintWellʼga ishonadigan kompaniyalar',
      'prt.grid.title': 'Bizning mijozlar orasida',
      'prt.quote.pre': 'Mijozlarimiz orasida — ',
      'prt.quote.post': ' va Oʻzbekistonning 250 dan ortiq kompaniyasi',
      'prt.cta.title': 'Bizning mijozimizga aylaning',
      'prt.cta.btn': 'Ariza qoldirish'
    },

    en: {
      /* --- HOME 2026 (hm.*) --- */
      'hm.skip': 'Skip to the quote form',
      'hm.nav.services': 'Services',
      'hm.nav.works': 'Work',
      'hm.nav.about': 'About',
      'hm.nav.contacts': 'Contacts',
      'hm.cta.short': 'Get a quote',
      'hm.cta.main': 'Request a quote',
      'hm.st.title': 'From sheet to box',
      'hm.st.lead': 'We print, foil, emboss, die-cut and assemble packaging at our own plant in Tashkent.',
      'hm.st.hint': 'Scroll down',
      'hm.st.hint2': 'and the sheet becomes a box',
      'hm.st.alt': 'Finished PrintWell box with a foil logo',
      'hm.st.r1': 'Sheet',
      'hm.st.r2': 'Print',
      'hm.st.1t': 'A white sheet of board',
      'hm.st.1d': 'It all starts with a sheet. We choose the board to suit the weight and character of your product.',
      'hm.st.r3': 'Lamination',
      'hm.st.r4': 'Foil',
      'hm.st.r6': 'Varnish',
      'hm.st.r7': 'Die-cut',
      'hm.st.r8': 'Box',
      'hm.st.2t': 'Four inks, one after another',
      'hm.st.2d': 'The sheet runs through the press rollers, and each unit lays down its own ink: black, cyan, magenta, yellow.',
      'hm.st.3t': 'Matte lamination',
      'hm.st.3d': 'A heated roller presses a thin matte film onto the sheet. The shine goes and the surface turns velvety.',
      'hm.st.4t': 'First strike: gold foil',
      'hm.st.4d': 'A heated brass die strikes through gold foil. The foil stays only under the design, and the sheet is still flat.',
      'hm.st.r5': 'Embossing',
      'hm.st.5t': 'Second strike: raised embossing',
      'hm.st.5d': 'A second die strikes exactly over the gold while a counter-die supports the sheet from below. The logo is pushed up in relief.',
      'hm.st.6t': 'Spot varnish',
      'hm.st.6d': 'A squeegee pushes varnish through a screen only where the pattern is open. On the matte surface it shines in the light.',
      'hm.st.7t': 'Die-cutting',
      'hm.st.7d': 'The die cuts out the box blank and presses in the fold lines.',
      'hm.st.8t': 'The finished box',
      'hm.st.8d': 'The blank is folded and glued. We will make one just like it for your product.',
      'hm.st.want': 'I want one like this',
      'hm.trust': 'Trusted by',
      'hm.st.play': 'Play the animation',
      'hm.fin.title': 'Finishing you see in the light',
      'hm.fin.lead': 'Pick a finish and see how it behaves in the light.',
      'hm.fin.hint': 'Move the cursor over the box: it turns and the light moves.',
      'hm.fin.alt': 'Finishing sample close-up: PrintWell logo on blue board',
      'hm.fin.t1': 'Foil stamping',
      'hm.fin.t2': 'Raised embossing',
      'hm.fin.t3': 'Spot UV',
      'hm.fin.t4': 'All together',
      'hm.fin.d1': 'A hot die transfers gold foil onto the board. It is flat and mirror-like and glints with every move.',
      'hm.fin.d2': 'Raised embossing: the printed logo is pushed up and can be felt with your fingers. No foil, just light and shadow.',
      'hm.fin.d3': 'Gloss varnish sits only on the pattern. On the matte lamination it shows up under the light.',
      'hm.fin.d4': 'Gold foil and raised embossing on the logo, spot varnish on the pattern. All on one box.',
      'hm.fin.want': 'I want this finish',
      'hm.fin.note': '3D visualisation of the finish',
      'hm.svc.title': 'What we print',
      'hm.svc.1': 'Cardboard packaging',
      'hm.svc.1d': 'Corrugated board, coated board, micro-flute. Any shape and run length for your product.',
      'hm.svc.2': 'Premium finishing',
      'hm.svc.2d': 'Foil stamping, embossing and spot UV varnish.',
      'hm.svc.3': 'Tags and labels',
      'hm.svc.3d': 'Paper tags and labels for clothing with foil, embossing and die-cutting.',
      'hm.svc.4': 'Commercial print',
      'hm.svc.4d': 'Business cards, catalogues, brochures, leaflets. Offset and digital printing.',
      'hm.svc.more': 'All services',
      'hm.works.title': 'Finished print runs',
      'hm.works.lead': 'Pick a sample from the stack and press “I want one like this”. Its number goes into your request, so the manager knows exactly what you mean.',
      'hm.f.all': 'All',
      'hm.f.box': 'Packaging',
      'hm.f.bag': 'Bags',
      'hm.f.label': 'Tags',
      'hm.f.cal': 'Calendars and notebooks',
      'hm.f.cat': 'Catalogues and folders',
      'hm.w.want': 'I want one like this',
      'hm.w.sample': 'Sample',
      'hm.w.prev': 'Previous sample',
      'hm.w.next': 'Next sample',
      'hm.w.1': 'Desk calendars',
      'hm.w.2': 'Paper bags with handles',
      'hm.w.4': 'Spiral notebooks',
      'hm.w.7': 'Catalogues and brochures',
      'hm.w.11': 'Brand set: bags, boxes, booklet',
      'hm.w.15': 'Gift box with a handle',
      'hm.w.16': 'Clothing tags',
      'hm.w.17': 'Boxes for food, cosmetics and healthcare',
      'hm.works.note': 'Some images are retouched from real samples; the folders and notebooks are 3D renders.',
      'hm.w.12': 'Bag with foil and embossing',
      'hm.w.13': 'Chewing gum box',
      'hm.w.14': 'Calendars for banks',
      'hm.w.10': 'Folders and menus',
      'hm.nav.equip': 'Equipment',
      'hm.eq.title': 'Our own equipment',
      'hm.eq.lead': 'We print, finish and assemble at our own plant in Tashkent. The box goes all the way in one place.',
      'hm.eq.h': 'Offset printing and coating in one machine',
      'hm.eq.n3': 'Platen press',
      'hm.eq.n4': 'Laminating press for board',
      'hm.eq.1': 'Precise cutting of paper and board',
      'hm.eq.2': 'Die-cutting, creasing, embossing',
      'hm.eq.3': 'Foil and embossing',
      'hm.eq.4': 'Gluing layers for rigid boxes',
      'hm.eq.5': 'Wire binding for calendars and notebooks',
      'hm.eq.6': 'Folding and gluing boxes',
      'hm.eq.7': 'Digital printing',
      'hm.eq.8': 'Matte and gloss lamination',
      'hm.eq.9': 'Spot UV varnish',
      'hm.eq.10': 'Folding leaflets and instructions',
      'hm.w.18': 'Medicine boxes',
      'hm.steps.title': 'What happens after your request',
      'hm.s.1': 'Quote',
      'hm.s.1d': 'A manager checks the details and sends the price and lead time within 24 hours.',
      'hm.s.2': 'Artwork',
      'hm.s.2d': 'We check your artwork or create the design and agree it with you.',
      'hm.s.3': 'Printing and finishing',
      'hm.s.3d': 'We print, cut, stamp and assemble at our own plant in Tashkent.',
      'hm.s.4': 'Delivery',
      'hm.s.4d': 'We bring you the finished run. Delivery across Uzbekistan.',
      'hm.ai.title': 'Ask the AI assistant',
      'hm.ai.lead': 'Helps you choose the material and finish, answers questions and passes your request to a manager.',
      'hm.ai.open': 'Open the chat',
      'hm.ai.try': 'For example:',
      'hm.ai.q1': 'What packaging suits cosmetics?',
      'hm.ai.q2': 'How does embossing differ from foil?',
      'hm.ai.q3': 'What do you need to quote an order?',
      'hm.ai.label': 'AI assistant',
      'hm.calc.title': 'Request a quote',
      'hm.calc.lead': 'Four fields. Exact sizes and artwork are agreed with a manager.',
      'hm.form.what': 'What do you need printed?',
      'hm.p.box': 'Boxes',
      'hm.p.bag': 'Bags',
      'hm.p.label': 'Labels and tags',
      'hm.p.cat': 'Catalogues',
      'hm.p.cal': 'Calendars and notebooks',
      'hm.p.other': 'Other',
      'hm.form.qty': 'Quantity',
      'hm.q.1': '100–500 pcs',
      'hm.q.2': '500–1,000 pcs',
      'hm.q.3': '1,000–5,000 pcs',
      'hm.q.4': 'over 5,000 pcs',
      'hm.q.5': 'not sure yet',
      'hm.form.name': 'Your name',
      'hm.form.phone': 'Phone',
      'hm.form.note': 'Comment (optional)',
      'hm.form.send': 'Get a quote',
      'hm.form.sending': 'Sending…',
      'hm.form.promise': 'A manager replies within 24 hours.',
      'hm.err.name': 'Enter your name.',
      'hm.err.phone': 'Enter the full phone number.',
      'hm.err.send': 'The request was not sent. Call +998 90 903 55 52 or message us on Telegram.',
      'hm.done.title': 'Request sent',
      'hm.done.text': 'A manager will contact you within 24 hours. If you need it sooner, call or message us on Telegram.',
      'hm.done.tg': 'Message on Telegram',
      'hm.c.phone': 'Phone',
      'hm.c.addr': 'Production address',
      'hm.c.addrv': '1 Qatortol Street, Tashkent',
      'hm.ft.about': 'A full-cycle printing house in Tashkent: cardboard packaging and print for business.',
      'hm.ft.nav': 'Sections',
      'hm.ft.partners': 'Clients',
      'hm.ft.privacy': 'Privacy policy',
      /* --- HERO --- */
      'hero.badge': 'TOP-10 printing houses in Uzbekistan · 20 years on the market',
      'hero.title': 'Packaging that sells your product',
      'hero.subtitle': 'Foil stamping · Embossing · Premium cardboard · Full cycle',
      'hero.cta': 'Request a quote',
      'hero.stat1.label': 'years on the market',
      'hero.stat2.label': 'orders completed',
      'hero.stat3.label': 'returning clients',
      'hero.sectionAria': 'PrintWell — hero screen',
      'hero.imgAlt': 'PrintWell premium packaging and printing: foil stamping, embossing, premium cardboard',

      /* --- NAV / SIDEBAR --- */
      'nav.menu': 'Menu',
      'nav.about': 'About us',
      'nav.services': 'Our services',
      'nav.projects': 'Our projects',
      'nav.partners': 'Our partners',
      'nav.contacts': 'Contacts',

      /* --- FOOTER --- */
      'footer.tagline': 'Work with a strong team that lives by its values.',
      'footer.about': 'At PrintWell we approach every project with responsibility, honesty and quality. Our team is made up of specialists who genuinely love their work — reliable and dedicated.',
      'footer.work': 'Our work',
      'footer.privacy': 'Privacy Policy 2025',
      'footer.dev': 'Developed by SIDQ agency',

      /* --- MARQUEE --- */
      'marquee.title': 'Trusted by',

      /* --- SERVICES --- */
      'services.eyebrow': 'What we do',
      'services.title': 'Full-cycle printing — from design to delivery',
      'services.card1.title': 'Cardboard Packaging',
      'services.card1.desc': 'Corrugated board, coated board, micro-flute. Any shape, run length or finish for your product.',
      'services.card2.title': 'Premium Finishing',
      'services.card2.badge': 'Exclusive',
      'services.card2.desc': 'Hot foil stamping, embossing and Spot UV — postpress technologies exclusive to PrintWell in Tashkent.',
      'services.card3.title': 'Tags & labels',
      'services.card3.badge': 'New',
      'services.card3.desc': 'Paper tags & labels for clothing with foil, embossing and die-cutting for your brand.',
      'services.card4.title': 'Print Production',
      'services.card4.desc': 'Business cards, catalogues, brochures, flyers — offset and digital printing at any volume.',

      /* --- ABOUT --- */
      'about.eyebrow': 'About us',
      'about.title': 'About us. 20 years crafting packaging that earns trust',
      'about.title.line1': '20 years crafting',
      'about.title.line2': 'packaging that earns trust',
      'about.b1.heading': 'Since 2005: from Poligraf Group to PrintWell',
      'about.b1.text': 'Two decades printing for market leaders — and growing stronger every year.',
      'about.b2.heading': '150+ specialists & European-grade equipment',
      'about.b2.text': 'A production facility on par with leading European print houses — right here in Tashkent.',
      'about.b3.heading': 'Chevrolet, Huawei, SQB trust us',
      'about.b3.text': 'Packaging for global brand products is our everyday quality benchmark.',

      /* --- SERVICES PAGE (services.html) --- */
      'svc.crumb.home': 'Home',
      'svc.crumb.current': 'Services',
      'svc.hero.title': 'Our services',
      'svc.hero.subtitle': 'Full cycle — from design development to the finished product',
      'svc.tab.all': 'All',
      'svc.tab.packaging': 'Packaging',
      'svc.tab.print': 'Print',
      'svc.tab.premium': 'Premium finishing',
      'svc.tab.merch': 'Merch',
      'svc.cat.packaging': 'Packaging',
      'svc.cat.print': 'Print',
      'svc.cat.premium': 'Premium',
      'svc.cat.merch': 'Merch',
      'svc.price': 'Request a quote',
      'svc.card1.title': 'Cardboard boxes',
      'svc.card1.desc': 'Corrugated board, coated board and micro-flute. Any size and die-cut for your product — from a trial run to large volumes.',
      'svc.card2.title': 'Paper bags',
      'svc.card2.desc': 'Branded bags with handles, glossy or matte lamination. For retail, gift sets and corporate merch.',
      'svc.card3.title': 'Textile tags & labels',
      'svc.card3.desc': 'Hang tags and labels for clothing: thick cardstock, foil stamping, custom die-cut shapes and eyelets for your brand.',
      'svc.card4.title': 'Labels',
      'svc.card4.desc': 'Self-adhesive labels for products, bottles and containers. Water-resistant materials, accurate colour, any shape.',
      'svc.card5.title': 'Notebooks, folders & memo cubes',
      'svc.card5.desc': 'Corporate notebooks, planners and folders with your logo. Hardcover, embossing, brand colours.',
      'svc.card6.title': 'Catalogues & brochures',
      'svc.card6.desc': 'Saddle-stitched or perfect-bound catalogues, brochures and booklets. Offset print, heavy paper, premium cover finishing.',
      'svc.card7.title': 'Business cards',
      'svc.card7.desc': 'Business cards from 100 pcs: designer paper, foil, embossing, Spot UV and rounded corners — in any combination.',
      'svc.card8.title': 'Logo printing on merch',
      'svc.card8.desc': 'Logos on pens, thermoses, mugs and notebooks. Pad printing, UV printing and engraving for branded gifts.',
      'svc.card9.title': 'Premium finishing',
      'svc.note': 'Business cards and notebooks are 3D renders.',
      'svc.card9.desc': 'Foil stamping, blind embossing, Spot UV, lamination and die-cutting. Exclusive postpress technologies in Tashkent.',
      'svc.adv.heading': 'Why PrintWell',
      'svc.adv1.title': 'In-house production',
      'svc.adv1.text': 'No middlemen: the entire cycle — printing, postpress and assembly — runs at our own facility in Tashkent.',
      'svc.adv2.title': 'Premium finishing',
      'svc.adv2.text': 'Foil, blind embossing and Spot UV that competitors in Uzbekistan simply don\'t offer.',
      'svc.adv3.title': 'Deadlines & volumes',
      'svc.adv3.text': 'From 100 to 100,000 copies — we meet the deadline even on rush orders.',
      'svc.cta.title': 'Didn\'t find the service you need? We produce any print product to order',
      'svc.cta.btn': 'Discuss your project',

      /* --- ABOUT PAGE (about.html) --- */
      'ab.crumb.home': 'Home',
      'ab.crumb.current': 'About us',
      'ab.hero.title': 'About the company',
      'ab.hero.subtitle': 'For 20 years we\'ve created packaging for the market leaders of Uzbekistan',
      'ab.history.eyebrow': 'Our story',
      'ab.history.p1': 'We started as a small print shop and today we\'re among the TOP-10 printing houses in Uzbekistan.',
      'ab.history.p2': 'Full cycle: from design development to delivery of the finished product — all under one roof in Tashkent.',
      'ab.stat.years': 'years on the market',
      'ab.stat.clients': 'returning clients',
      'ab.stat.orders': 'orders completed',
      'ab.stat.specialists': 'specialists on the team',
      'ab.values.title': 'Our values',
      'ab.val1.title': 'Quality',
      'ab.val1.text': 'European print and finishing standards on every run.',
      'ab.val2.title': 'Innovation',
      'ab.val2.text': 'AI design and modern equipment for non-standard tasks.',
      'ab.val3.title': 'Reliability',
      'ab.val3.text': 'Meeting deadlines and volumes — from 100 to 100,000 copies.',
      'ab.team.title': 'Our team',
      'ab.team1.title': 'Production',
      'ab.team1.text': 'Printing, cutting and postpress on our own equipment.',
      'ab.team2.title': 'Design',
      'ab.team2.text': 'Layout and branding development and prepress.',
      'ab.team3.title': 'Logistics',
      'ab.team3.text': 'Delivery of the finished product across Uzbekistan.',
      'ab.cta.title': 'Ready to discuss your project?',
      'ab.cta.btn': 'Leave a request',

      /* --- PROJECTS PAGE (projects.html) --- */
      'prj.crumb.home': 'Home',
      'prj.crumb.current': 'Our work',
      'prj.hero.title': 'Our work',
      'prj.hero.subtitle': 'Completed projects for leading companies in Uzbekistan',
      'prj.p1.title': 'Packaging for pharmaceuticals',
      'prj.p2.title': 'Catalogues & brochures',
      'prj.p3.title': 'Tags for a fashion brand',
      'prj.p4.title': 'Foil stamping on cosmetics boxes',
      'prj.p5.title': 'Business cards with premium finishing',
      'prj.p6.title': 'Branded merch for a corporate event',
      'prj.p7.title': 'Packaging for a confectionery',
      'prj.p8.title': 'Notebooks, folders & cube pads',
      'prj.p9.title': 'Embossing & lamination on cardboard packaging',
      'prj.p10.title': 'Labels for a food brand',
      'prj.p11.title': 'Branded thermoses & mugs',
      'prj.p12.title': 'Rigid boxes with a magnetic closure',
      'prj.cta.title': 'Want the same result?',

      /* --- REQUEST PAGE (request.html) --- */
      'req.crumb.home': 'Home',
      'req.crumb.current': 'Request',
      'req.hero.title': 'Leave a request',
      'req.hero.subtitle': 'We\'ll calculate the cost within 24 hours',
      'req.form.title': 'Tell us about your order',
      'req.form.subtitle': 'Fields marked with an asterisk are required',
      'req.f.name': 'Name',
      'req.f.company': 'Company',
      'req.f.phone': 'Phone',
      'req.f.email': 'Email',
      'req.f.product': 'Product type',
      'req.f.qty': 'Quantity',
      'req.f.qtyPlaceholder': 'e.g. 1000 pcs',
      'req.f.message': 'Message',
      'req.f.submit': 'Send request',
      'req.opt.boxes': 'Cardboard boxes',
      'req.opt.bags': 'Paper bags',
      'req.opt.tags': 'Tags & labels',
      'req.opt.notebooks': 'Notebooks, folders & cube pads',
      'req.opt.catalog': 'Catalogues & brochures',
      'req.opt.cards': 'Business cards',
      'req.opt.merch': 'Branded merch',
      'req.opt.premium': 'Premium finishing',
      'req.opt.other': 'Other',
      'req.success.title': 'Thank you! We\'ll get in touch within 24 hours',
      'req.success.btn': 'Back to home',
      'req.c.telegram': 'Telegram',
      'req.c.telegramVal': 'Message on Telegram',
      'req.c.instagram': 'Instagram',
      'req.c.instagramVal': 'Message on Instagram',
      'req.c.phone': 'Phone & address',
      'req.c.address': 'Qatartol koʻchasi 1, Tashkent',

      /* --- PARTNERS PAGE (partners.html) --- */
      'prt.crumb.home': 'Home',
      'prt.crumb.current': 'Our clients',
      'prt.hero.title': 'Our clients',
      'prt.hero.subtitle': 'Companies that trust PrintWell',
      'prt.grid.title': 'Among our clients',
      'prt.quote.pre': 'Our clients include ',
      'prt.quote.post': ' and 250+ companies across Uzbekistan',
      'prt.cta.title': 'Become our client',
      'prt.cta.btn': 'Leave a request'
    }
  };

  var LANG_STORAGE_KEY = 'pw-lang';
  var SUPPORTED_LANGS = ['ru', 'uz', 'en'];
  var DEFAULT_LANG = 'ru';

  function getStoredLang() {
    var stored;
    try {
      stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    } catch (e) {
      stored = null;
    }
    return SUPPORTED_LANGS.indexOf(stored) !== -1 ? stored : DEFAULT_LANG;
  }

  function storeLang(lang) {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (e) {
      /* localStorage недоступен (приватный режим) — тихо игнорируем */
    }
  }

  function translate(lang, key) {
    var dict = I18N[lang] || I18N[DEFAULT_LANG];
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    // фолбэк на RU, если в выбранном языке ключа нет
    if (Object.prototype.hasOwnProperty.call(I18N[DEFAULT_LANG], key)) {
      return I18N[DEFAULT_LANG][key];
    }
    return null;
  }

  /* Подсветка активной кнопки в обоих переключателях */
  function updateLangButtons(lang) {
    // desktop-переключатель (rd-lang)
    document.querySelectorAll('.rd-lang__btn').forEach(function (btn) {
      var active = btn.getAttribute('data-lang') === lang;
      btn.classList.toggle('rd-lang__btn--active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    // мобильный сайдбар (lang__active)
    document.querySelectorAll('#mobile-sidebar [data-lang]').forEach(function (btn) {
      btn.classList.toggle('lang__active', btn.getAttribute('data-lang') === lang);
    });
  }

  function setLang(lang) {
    if (SUPPORTED_LANGS.indexOf(lang) === -1) lang = DEFAULT_LANG;

    // 1. Обычный текст [data-i18n]
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var value = translate(lang, key);
      if (value === null) return;

      if (key === 'hero.title') {
        // H1 хранит исходный текст для пословной анимации.
        // Кладём перевод в data-text и сбрасываем содержимое — пересборка ниже.
        el.setAttribute('data-text', value);
        el.textContent = value;
      } else {
        el.textContent = value;
      }
    });

    // 2. Произвольные атрибуты [data-i18n-attr="attr:key,attr2:key2"]
    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      var spec = el.getAttribute('data-i18n-attr');
      spec.split(',').forEach(function (pair) {
        var parts = pair.split(':');
        if (parts.length !== 2) return;
        var attr = parts[0].trim();
        var value = translate(lang, parts[1].trim());
        if (attr && value !== null) el.setAttribute(attr, value);
      });
    });

    // 3. Атрибутный вариант aria-label [data-i18n-aria-label="key"]
    document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      var value = translate(lang, el.getAttribute('data-i18n-aria-label'));
      if (value !== null) el.setAttribute('aria-label', value);
    });

    // 4. <html lang>
    document.documentElement.setAttribute('lang', lang);

    // 5. Сохранить выбор
    storeLang(lang);

    // 6. Подсветить активные кнопки
    updateLangButtons(lang);

    // 7. Пересобрать пословную анимацию H1 (не ломая её).
    // Вызываем splitHeroTitle напрямую (она в области видимости IIFE), а не
    // через window.PrintWellRedesign — на случай если init() сработал до
    // присвоения экспорта (defer + readyState !== 'loading').
    splitHeroTitle();
  }

  function initLangSwitchers() {
    // делегирование на все элементы с data-lang (desktop + мобильный сайдбар)
    document.querySelectorAll('[data-lang]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLang(btn.getAttribute('data-lang'));
      });
    });
  }

  /* =========================================================================
     1. МОБИЛЬНЫЙ САЙДБАР
     Повторяет логику public/js/app.js: toggle класса .open на сайдбаре и
     кнопке, body.sidebar-open, закрытие по Escape. Видео/аккордеон убраны.
     ========================================================================= */
  var hamburgerBtn = document.getElementById('hamburger-btn');
  var sidebar = document.getElementById('mobile-sidebar');

  function toggleSidebar() {
    if (!sidebar || !hamburgerBtn) return;
    var isOpen = sidebar.classList.contains('open');

    sidebar.classList.remove('invisible');
    if (isOpen) {
      sidebar.classList.remove('open');
      hamburgerBtn.classList.remove('open');
      document.body.classList.remove('sidebar-open');
    } else {
      sidebar.classList.add('open');
      hamburgerBtn.classList.add('open');
      document.body.classList.add('sidebar-open');
    }
  }

  if (hamburgerBtn) {
    hamburgerBtn.addEventListener('click', toggleSidebar);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('open')) {
      toggleSidebar();
    }
  });

  /* =========================================================================
     2. HERO — пословная разбивка H1
     Контейнер H1 имеет data-i18n="hero.title". Текст берём из его содержимого
     (или из data-text, если задан), разбиваем на слова и оборачиваем каждое в
     <span class="rd-hero__word">. Так перевод не ломает анимацию: при смене
     языка достаточно заменить текст и снова вызвать splitHeroTitle().
     ========================================================================= */
  function splitHeroTitle() {
    var title = document.querySelector('[data-rd-hero-title]');
    if (!title) return;

    var text = (title.getAttribute('data-text') || title.textContent || '').trim();
    if (!text) return;

    title.textContent = '';
    var words = text.split(/\s+/);

    words.forEach(function (word, i) {
      var outer = document.createElement('span');
      outer.className = 'rd-hero__word';
      // последнее слово делаем акцентным градиентом
      if (i === words.length - 1) {
        outer.classList.add('rd-hero__title-accent');
      }
      outer.textContent = word;
      outer.style.setProperty('--word-delay', (i * 120) + 'ms');
      title.appendChild(outer);

      // обычный пробел между словами (не ломает перенос)
      if (i < words.length - 1) {
        title.appendChild(document.createTextNode(' '));
      }
    });

    // запуск пословной анимации
    if (prefersReducedMotion) {
      // reduced motion: показываем сразу, без stagger
      title.querySelectorAll('.rd-hero__word').forEach(function (w) {
        w.style.opacity = '1';
        w.style.transform = 'none';
      });
    } else {
      // в следующий кадр добавляем .is-in (запускает keyframes с delay)
      requestAnimationFrame(function () {
        title.querySelectorAll('.rd-hero__word').forEach(function (w) {
          w.classList.add('is-in');
        });
      });
    }
  }

  /* =========================================================================
     3a. СЧЁТЧИКИ (.count-up) — набегание чисел
     data-target, data-suffix, data-duration (мс), data-group ("1" -> пробел
     как разделитель тысяч). easeOut.
     ========================================================================= */
  function formatNumber(value, grouped) {
    var rounded = Math.round(value);
    if (!grouped) return String(rounded);
    // пробел-разделитель тысяч: "20 000"
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function animateCount(el) {
    var target = parseFloat(el.getAttribute('data-target')) || 0;
    var suffix = el.getAttribute('data-suffix') || '';
    var duration = parseInt(el.getAttribute('data-duration'), 10) || 1800;
    var grouped = el.getAttribute('data-group') === '1';

    if (prefersReducedMotion) {
      el.textContent = formatNumber(target, grouped) + suffix;
      return;
    }

    var start = null;

    function easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    }

    function step(timestamp) {
      if (start === null) start = timestamp;
      var elapsed = timestamp - start;
      var progress = Math.min(elapsed / duration, 1);
      var current = target * easeOutCubic(progress);
      el.textContent = formatNumber(current, grouped) + suffix;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = formatNumber(target, grouped) + suffix;
      }
    }

    requestAnimationFrame(step);
  }

  /* =========================================================================
     3b. ПЕРЕИСПОЛЬЗУЕМАЯ СИСТЕМА СКРОЛЛ-АНИМАЦИЙ
     .reveal -> добавляем .is-visible при входе во вьюпорт (once).
     data-stagger на родителе -> прямым детям .reveal проставляем --stagger-i.
     .count-up -> запускаем animateCount при появлении.
     ========================================================================= */
  function setupStagger() {
    // на мобильных stagger выключен (CSS уже это учитывает, но обнулим индекс)
    var parents = document.querySelectorAll('[data-stagger]');
    parents.forEach(function (parent) {
      var children = parent.querySelectorAll(':scope > .reveal');
      children.forEach(function (child, i) {
        child.style.setProperty('--stagger-i', isMobile ? 0 : i);
      });
    });
  }

  function initScrollAnimations() {
    setupStagger();

    var revealEls = document.querySelectorAll('.reveal');
    var countEls = document.querySelectorAll('.count-up');

    // Фолбэк: нет IntersectionObserver -> показать всё сразу
    if (!('IntersectionObserver' in window) || prefersReducedMotion) {
      revealEls.forEach(function (el) {
        el.classList.add('is-visible');
      });
      countEls.forEach(function (el) {
        animateCount(el);
      });
      return;
    }

    var revealObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    revealEls.forEach(function (el) {
      revealObserver.observe(el);
    });

    var countObserver = new IntersectionObserver(
      function (entries, observer) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    countEls.forEach(function (el) {
      countObserver.observe(el);
    });
  }

  /* =========================================================================
     INIT
     ========================================================================= */
  function init() {
    // Применяем сохранённый язык. setLang сам вызовет refreshHeroTitle()
    // (пословную разбивку H1), поэтому отдельный splitHeroTitle() не нужен.
    initLangSwitchers();
    setLang(getStoredLang());
    initScrollAnimations();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Экспорт: window.PrintWellRedesign.refreshHeroTitle() / setLang() / getLang()
  window.PrintWellRedesign = {
    refreshHeroTitle: splitHeroTitle,
    setLang: setLang,
    getLang: getStoredLang
  };
})();
