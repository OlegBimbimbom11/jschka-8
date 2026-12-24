Online Shopping v8.0: CSS Refactoring & Design System (ТЗ №8)
Логика, данные и модульный JS из ТЗ №7 сохранены. Изменилась организация стилей, оформление и адаптивность.

Как запустить локально
VS Code:
1. Откройте папку online-shopping в VS Code
2. Установите расширение Live Server
3. ПКМ по index.html - Open with Live Server
Страница должна открываться по HTTP (например, http://127.0.0.1:5500). Запуск через file:// не используется.

Для регистрации
Имя: Алексей Тестовый
Email: studenttest@gmail.com
(для контрольного сценария ТЗ №6: Алексей, student@example.com, адрес «Учебная, 10»)

Банк
Начальные параметры при первом входе: Debit = 10 000 ₽, кредитный лимит = 30 000 ₽, задолженность = 0 ₽, история операций пуста.
Проценты за использование кредита: разовые 10% от суммы.

Режим администратора
Войти, Личный кабинет, кнопка «Режим администратора». Появляются разделы Товары, Категории, Заказы, Аналитика.
Режим сбрасывается при выходе и перезагрузке страницы.

Ключи localStorage (шесть, формат не менялся)
os_profile, os_catalog, os_cart, os_orders, os_bank, os_order_admin


Дерево папок
online-shopping/
  index.html         разметка, одна CSS-точка входа и один JS-модуль main.js
  products.json      начальные товары (читаются только при первом запуске)
  styles/
    main.css         только подключения (@import) в нужном порядке
    tokens.css       дизайн-токены (CSS-переменные)
    base.css         box model, типографика, базовые теги, видимый фокус
    layout.css       контейнер, навигация, сетки, разделители блоков
    components.css   кнопки, формы, карточки, значки, сообщения, таблицы, строки позиций
    pages.css        особенности экранов: каталог, корзина, банк, заказы, админка
    responsive.css   медиа-запросы (сначала узкий экран)
    utilities.css    правило скрытия и малые вспомогательные классы
  js/                модули ТЗ №7 (карта ниже)

Порядок подключения CSS
index.html подключает только ./styles/main.css. Внутри него @import идут от общего к частному:
tokens, base, layout, components, pages, responsive, utilities.
Поздний файл при равной специфичности выигрывает: responsive переопределяет макет, utilities идёт последним.
Старый style.css удалён из проекта и не подключается.

Токены (tokens.css, 40 переменных)
Цвета: --color-bg, --color-surface, --color-surface-raised, --color-field, --color-border, --color-border-strong
  (поверхности и границы); --color-text, --color-text-muted (текст);
  --color-primary (основной цвет, границы и свечение), --color-primary-soft (светлый акцент для текста),
  --color-primary-strong (заливка кнопок, считается от основного цвета), --color-on-primary (текст на заливке);
  --color-success, --color-danger, --color-warning и их фоны *-bg (состояния).
Типографика: --font-family-base, --font-size-sm / md / base / lg / xl, --line-height-base.
Отступы: --space-1 ... --space-6 (4, 8, 12, 16, 24, 32 px).
Размеры и форма: --radius-sm / md / lg / pill, --container-width, --control-height,
  --shadow-glow, --shadow-glow-danger, --focus-ring.
Общий цвет меняется в одном месте: --color-primary в tokens.css обновляет рамки кнопок, активные кнопки и заливку.

Правила имён классов (по роли элемента)
Кнопки: .btn + вариант .btn-primary / .btn-secondary / .btn-danger, размер .btn-sm, группа .btn-group
Навигация: .nav, .nav-link (+ .active у текущего раздела, aria-current), .nav-status
Формы: .form-field (подпись + поле), .form-control, .form-row, .form-inline, .radio-option
Карточки: .card, .card-title, .card-meta, .card-actions; вариации .product-card, .order-card
Состояния: .badge + .badge-success / .badge-warning / .badge-archive; сообщения .status + .status-error / .status-success
Таблицы: .table-wrap, .table, .num (числа), .cell-wrap, .cell-actions, .table-row-archived
Сетки: .grid + .grid-catalog / .grid-stats / .grid-two
Прочее: .line-item (строка корзины), .stat-row / .stat-label / .stat-value, .empty-state, .section-block
Служебные: .pre-line, .text-bold, атрибут hidden.
Классы, которые меняет JS (active, status-error, status-success), и все id сохранены.

Адаптивность
375 px: каталог в 1 колонку, навигация переносится, статус пользователя отдельной строкой, широкие таблицы прокручиваются внутри своей рамки.
768 px: каталог в 2 колонки, банк и кабинет в 2 колонки.
1440 px: контейнер до 1200 px, каталог в 4 колонки (3 колонки от 1024 px).
Между этими ширинами макет работает за счёт гибких сеток и переноса строк, горизонтальной прокрутки всей страницы нет.
Длинные названия без пробелов переносятся (overflow-wrap: anywhere на .container, в таблицах только в столбцах .cell-wrap).

Карта переноса селекторов (старый style.css -> новые файлы)
*, body, h1, h2, h3, label, fieldset legend       -> base.css (общие теги)
.container, .nav, .block                          -> layout.css (.container, .nav, .section-block)
.buttons, .row                                    -> components.css (.btn-group, .form-row, .form-inline)
input, select, input:focus, .field, #search-input, #min-price, #max-price, #details-id, #cart-id
                                                  -> components.css (.form-control, .form-field, .form-control-narrow, .form-control-xs, .form-inline-grow)
button, button.active, button:hover, .order button, td button
                                                  -> components.css (.btn, .btn-primary, .btn-secondary, .btn-danger, .btn.active, .btn:hover, .btn-sm)
label.radio                                       -> components.css (.radio-option)
.message, .message.error, .message.ok             -> components.css (.status, .status-error, .status-success)
#nav-user-status                                  -> components.css (.nav-status)
.order, #history-list, #admin-orders-list         -> components.css (.card) и pages.css (.order-card, .order-head, .order-items)
#checkout-items, #cart-list                       -> components.css (.line-item), pages.css (.cart-summary, .checkout-total)
#catalog, #counter, #details-info                 -> layout.css (.grid-catalog), pages.css (.product-card, .catalog-counter)
.register-row, .register-manual, .register-google, @media (max-width: 640px)
                                                  -> layout.css (.grid-two), pages.css (.auth-card), responsive.css
.bank-grid, .bank-card, .bank-card form, #debit-balance, #credit-info, #bank-orders, #bank-history
                                                  -> layout.css (.grid-two), components.css (.card, .stat-row, .badge-list, .table-wrap), pages.css (.bank-balance, .bank-form)
table, th, td, .table-wrap, .row-archived td      -> components.css (.table, .table th/td, .table-wrap, .table-row-archived)
.category-row, .stage-row, #analytics-summary, #analytics-top
                                                  -> pages.css (.category-row, .stage-row, .rank-list), layout.css (.grid-stats)
[hidden]                                          -> utilities.css
.version                                          -> pages.css
правило переноса длинного текста (#details-info, #history-list, .message, td)
                                                  -> одно правило .container { overflow-wrap: anywhere } в layout.css


Обоснованные исключения
1. utilities.css, правило [hidden] с повышенным приоритетом (единственное в проекте). Компоненты задают display (flex, grid),
   а раздел, скрытый атрибутом hidden, должен оставаться скрытым при любой ширине. Так одинаково скрываются разделы и кнопки.
2. Inline-стилей в HTML и JS нет. Динамические элементы (карточки, строки корзины, таблицы) создаёт ui.js
   с общими классами. Для скрытия по-прежнему используется атрибут hidden.
3. Значения брейкпоинтов (600, 768, 1024, 1280 px), min-width таблицы и отдельные размеры (7rem, 5rem, 18rem)
   оставлены числами, так как это размеры конкретных элементов, а не роли оформления.


Карта JS-модулей (ТЗ №7)
main.js        точка входа: запуск, обработчики событий, обновление экрана
constants.js   ключи localStorage, статусы, параметры банка, исходные данные
validators.js  проверки ввода и данных
storage.js     единственный модуль, который обращается к localStorage
store.js       единое состояние приложения
catalog.js     каталог, категории, поиск, сортировка, архив, рейтинг
cart.js        корзина
account.js     регистрация, вход, выход, вход через Google
orders.js      оформление заказа и история
bank.js        счета, проценты, переводы, погашение, оплата, факт оплаты
admin.js       допуск к изменениям и стадии заказов
ui.js          отрисовка DOM и сообщения
Во всех модулях у функций есть комментарии (//Текст перед функцией).

Что изменилось в ui.js и main.js при переходе на v8.0
Каталог, корзина, заказы, банк и аналитика теперь строятся из карточек, строк и таблиц с общими классами (раньше это был текст с переносами строк).
Карточка товара имеет кнопки «Подробнее» и «В корзину», они нажимают существующие кнопки блока «Информация о товаре».
Финансовая логика и данные не менялись. Формат цены ограничен двумя знаками после запятой (средний чек).

Тестовая копия данных (основные данные не удаляются)
localStorage привязан к адресу страницы (протокол, хост, порт), поэтому тестовая копия делается на другом адресе:
1. Live Server на другом порту, например http://127.0.0.1:5501 вместо http://127.0.0.1:5500, либо приватное окно.
2. Работать на этом адресе: данные основного проекта остаются нетронутыми.
Сохранить копию шести ключей: DevTools, Console, выполнить команду, вставить результат в текстовый файл:
copy(JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith("os_")).map(k => [k, localStorage.getItem(k)]))))
Восстановить копию на тестовом адресе: вставить содержимое файла между обратными кавычками, выполнить, обновить страницу (F5) и войти:
const data = JSON.parse(String.raw`СОДЕРЖИМОЕ ФАЙЛА`); Object.keys(data).forEach(k => localStorage.setItem(k, data[k]));
Проверка повреждённых данных, только на тестовой копии:
localStorage.setItem("os_catalog", "{broken") или localStorage.setItem("os_bank", "{broken"), затем F5.

Контрольный сценарий (ТЗ №6)
Профиль: Алексей, student@example.com, адрес «Учебная, 10».
Заказ №1: ID 7 x 2 и ID 9 x 1, Debit, оплатить: 9 650 ₽, Debit 350 ₽.
Заказ №2: ID 2 x 1, Credit, оплатить: 1 500 ₽, проценты 150 ₽, долг 1 650 ₽, доступно 28 350 ₽.
Заказ №3: ID 3 x 1, Debit, оплата отклоняется (не хватает средств).
Контрольная точка A: 3 заказа, 2 оплачены, 2 операции, продажи 11 150 ₽, средний чек 5 575 ₽, 4 единицы.
