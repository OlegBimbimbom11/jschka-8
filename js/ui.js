//Интерфейс: поиск элементов страницы, отрисовка разделов и сообщения. Финансовых расчётов и записи в localStorage здесь нет
import { FULFILLMENT_STAGES, ORDER_STATUS } from "./constants.js";
import { TX_LABELS } from "./bank.js";
import { STAGE_LABELS } from "./admin.js";

//Короткая запись поиска элемента по селектору
const q = (selector) => document.querySelector(selector);

//Элементы страницы: ищутся один раз при загрузке модуля
export const elements = {
  //Каталог, фильтры и информация о товаре
  productList: q("#catalog"),
  totalLabel: q("#counter"),
  filterMessage: q("#filter-message"),
  categoryButtons: q("#category-buttons"),
  btnCheapFirst: q("#btn-asc"),
  btnExpensiveFirst: q("#btn-desc"),
  searchInput: q("#search-input"),
  minInput: q("#min-price"),
  maxInput: q("#max-price"),
  btnApply: q("#btn-apply"),
  btnReset: q("#btn-reset"),
  detailsIdInput: q("#details-id"),
  btnDetails: q("#btn-details"),
  detailsInfo: q("#details-info"),
  btnAdd: q("#btn-add"),
  detailsMessage: q("#details-message"),
  //Корзина и оформление заказа
  cartList: q("#cart-list"),
  cartSummary: q("#cart-summary"),
  cartIdInput: q("#cart-id"),
  btnMinus: q("#btn-minus"),
  btnPlus: q("#btn-plus"),
  btnRemove: q("#btn-remove"),
  btnClear: q("#btn-clear"),
  cartMessage: q("#cart-message"),
  btnCheckout: q("#btn-checkout"),
  btnGoLogin: q("#btn-go-login"),
  checkoutMessage: q("#checkout-message"),
  checkoutForm: q("#checkout-form"),
  checkoutItems: q("#checkout-items"),
  checkoutTotal: q("#checkout-total"),
  recipientInput: q("#recipient-name"),
  addressInput: q("#delivery-address"),
  btnBack: q("#btn-back"),
  //Навигация и личный кабинет
  navUserStatus: q("#nav-user-status"),
  navCatalog: q("#nav-catalog"),
  navCart: q("#nav-cart"),
  navAccount: q("#nav-account"),
  navBank: q("#nav-bank"),
  navHistory: q("#nav-history"),
  guestBox: q("#guest-box"),
  userBox: q("#user-box"),
  registerForm: q("#register-form"),
  regNameInput: q("#reg-name"),
  regEmailInput: q("#reg-email"),
  registerMessage: q("#register-message"),
  loginForm: q("#login-form"),
  loginEmailInput: q("#login-email"),
  loginMessage: q("#login-message"),
  googleBtnContainer: q("#google-btn-container"),
  googleMessage: q("#google-message"),
  userInfo: q("#user-info"),
  userOrdersCount: q("#user-orders-count"),
  btnLogout: q("#btn-logout"),
  btnAdminToggle: q("#btn-admin-toggle"),
  adminModeMessage: q("#admin-mode-message"),
  storageMessage: q("#storage-message"),
  //Банк и история заказов
  bankGuestNote: q("#bank-guest-note"),
  btnBankLogin: q("#btn-bank-login"),
  debitBalanceLabel: q("#debit-balance"),
  creditInfo: q("#credit-info"),
  bankOrders: q("#bank-orders"),
  bankHistory: q("#bank-history"),
  historyMessage: q("#history-message"),
  historyList: q("#history-list"),
  topupForm: q("#topup-form"),
  topupInput: q("#topup-amount"),
  topupMessage: q("#topup-message"),
  borrowForm: q("#borrow-form"),
  borrowInput: q("#borrow-amount"),
  borrowMessage: q("#borrow-message"),
  repayForm: q("#repay-form"),
  repayInput: q("#repay-amount"),
  repayMessage: q("#repay-message"),
  //Админ-панель: товары, категории, заказы, аналитика
  adminProductsCount: q("#admin-products-count"),
  adminProductsTable: q("#admin-products-table"),
  adminProductsMessage: q("#admin-products-message"),
  productForm: q("#product-form"),
  productIdInput: q("#product-id"),
  productNameInput: q("#product-name"),
  productCategorySelect: q("#product-category"),
  productPriceInput: q("#product-price"),
  btnProductReset: q("#btn-product-reset"),
  adminCategoriesList: q("#admin-categories-list"),
  adminCategoriesMessage: q("#admin-categories-message"),
  categoryForm: q("#category-form"),
  categoryFormTitle: q("#category-form-title"),
  categoryNameInput: q("#category-name"),
  btnCategorySave: q("#btn-category-save"),
  btnCategoryCancel: q("#btn-category-cancel"),
  orderPaidFilter: q("#order-paid-filter"),
  orderStageFilter: q("#order-stage-filter"),
  adminOrdersMessage: q("#admin-orders-message"),
  adminOrdersList: q("#admin-orders-list"),
  analyticsMessage: q("#analytics-message"),
  analyticsSummary: q("#analytics-summary"),
  analyticsTop: q("#analytics-top"),
  //Разделы страницы и кнопки навигации по ключам
  sections: {
    catalog: q("#section-catalog"),
    cart: q("#section-cart"),
    account: q("#section-account"),
    bank: q("#section-bank"),
    history: q("#section-history"),
    adminProducts: q("#section-admin-products"),
    adminCategories: q("#section-admin-categories"),
    adminOrders: q("#section-admin-orders"),
    adminAnalytics: q("#section-admin-analytics"),
  },
  navButtons: {
    catalog: q("#nav-catalog"),
    cart: q("#nav-cart"),
    account: q("#nav-account"),
    bank: q("#nav-bank"),
    history: q("#nav-history"),
    adminProducts: q("#nav-admin-products"),
    adminCategories: q("#nav-admin-categories"),
    adminOrders: q("#nav-admin-orders"),
    adminAnalytics: q("#nav-admin-analytics"),
  },
};

//Цена формата "85 000 ₽". Дробная часть (средний чек) показывается не более чем с двумя знаками
export function formatPrice(price) {
  return Number(price).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
}

//Дата заказа в привычном виде. Если дата не читается, показываем исходную строку
function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("ru-RU");
}

//Вспомогательные функции создания DOM: общие классы задаются в одном месте

//Создаёт элемент с классом и текстом (текст вставляется через textContent, разметка не выполняется)
function createElement(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

//Создаёт кнопку с обработчиком клика. Вид задают классы btn / btn-primary / btn-secondary / btn-danger
function createButton(text, className, onClick) {
  const btn = createElement("button", className, text);
  btn.type = "button";
  btn.addEventListener("click", onClick);
  return btn;
}

//Значок состояния. variant: success, warning, archive или пусто. Смысл передаёт текст, цвет его только усиливает
function createBadge(text, variant = "") {
  return createElement("span", variant ? `badge badge-${variant}` : "badge", text);
}

//Таблица с заголовком. columns: [{ title, num }], num = true выравнивает столбец по правому краю
function createTable(columns) {
  const table = createElement("table", "table");
  const head = document.createElement("thead");
  const tr = document.createElement("tr");
  for (const col of columns) {
    const th = createElement("th", col.num ? "num" : "", col.title);
    th.scope = "col";
    tr.appendChild(th);
  }
  head.appendChild(tr);
  table.append(head, document.createElement("tbody"));
  return table;
}

//Ячейка таблицы: число выравнивается по правому краю, пользовательский текст (wrap) переносится по символам
function createCell(value, isNumber = false, wrap = false) {
  return createElement("td", isNumber ? "num" : wrap ? "cell-wrap" : "", String(value));
}

//Строки «название: значение» для блока показателей
function renderStatRows(container, rows) {
  container.textContent = "";
  for (const [label, value] of rows) {
    const row = createElement("div", "stat-row");
    row.append(createElement("span", "stat-label", label), createElement("span", "stat-value", value));
    container.appendChild(row);
  }
}

//Показывает сообщение: isError = true - красным, false - зелёным
export function setMessage(element, text, isError) {
  if (!element) return;
  element.textContent = text;
  element.classList.toggle("status-error", Boolean(isError && text !== ""));
  element.classList.toggle("status-success", Boolean(!isError && text !== ""));
}

//Показывает один раздел, остальные скрывает. Корзина и данные при этом не трогаются
export function showSection(name, { isLoggedIn, isAdmin }) {
  let target = name;
  if ((target === "history" || target === "bank") && !isLoggedIn) target = "account"; //история и банк доступны только после входа
  if (target.startsWith("admin") && !isAdmin) target = "account"; //админ-разделы только в режиме администратора
  for (const key of Object.keys(elements.sections)) {
    const isTarget = key === target;
    elements.sections[key].hidden = !isTarget;
    elements.navButtons[key].classList.toggle("active", isTarget);
    if (isTarget) elements.navButtons[key].setAttribute("aria-current", "page");
    else elements.navButtons[key].removeAttribute("aria-current");
  }
}

//Каталог

//Кнопки категорий строятся из массива categories. Выбранной категории больше нет - переключаемся на «Все товары»
export function renderCategoryButtons(categories, currentCategory, onSelect) {
  const safeCategory = currentCategory !== "Все товары" && !categories.includes(currentCategory) ? "Все товары" : currentCategory;
  elements.categoryButtons.textContent = "";
  for (const name of ["Все товары"].concat(categories)) {
    const btn = createButton(name, "btn btn-secondary", () => onSelect(name));
    btn.classList.toggle("active", name === safeCategory);
    elements.categoryButtons.appendChild(btn);
  }
}

//Список категорий в форме товара. Ранее выбранная категория сохраняется, если она ещё существует
export function renderCategorySelect(categories) {
  const prev = elements.productCategorySelect.value;
  elements.productCategorySelect.textContent = "";
  for (const cat of categories) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    elements.productCategorySelect.appendChild(opt);
  }
  if (categories.includes(prev)) elements.productCategorySelect.value = prev;
}

//Вывод списка товаров карточками и количества найденных. Действия карточки вызывают те же обработчики, что и форма ниже
export function renderCatalog(items, priceOrder, { onDetails, onAdd }) {
  elements.btnCheapFirst.classList.toggle("active", priceOrder === "asc");
  elements.btnExpensiveFirst.classList.toggle("active", priceOrder === "desc");
  elements.productList.textContent = ""; //старые карточки заменяются целиком
  if (!items.length) elements.productList.appendChild(createElement("p", "empty-state", "Товары не найдены"));
  for (const item of items) {
    const card = createElement("article", "card product-card");
    card.dataset.id = String(item.id);
    const actions = createElement("div", "card-actions");
    actions.append(
      createButton("Подробнее", "btn btn-secondary btn-sm", () => onDetails(item.id)),
      createButton("В корзину", "btn btn-primary btn-sm", () => onAdd(item.id))
    );
    card.append(
      createElement("p", "card-meta", `ID ${item.id} | ${item.category}`),
      createElement("h3", "card-title", item.name),
      createElement("p", "card-price", formatPrice(item.price)),
      actions
    );
    elements.productList.appendChild(card);
  }
  elements.totalLabel.textContent = `Найдено: ${items.length}`;
}

//Информация о выбранном товаре (null - товар не выбран)
export function renderDetails(good) {
  elements.detailsInfo.textContent = good
    ? `ID ${good.id} | ${good.name} | ${good.category} | ${formatPrice(good.price)}`
    : "Товар не выбран";
}

//Корзина

//Пересчитывает список и итоги по массиву cart: название и цену берём из каталога
export function renderCart(cart, findGood) {
  let units = 0;
  let total = 0;
  elements.cartList.textContent = "";
  if (!cart.length) elements.cartList.appendChild(createElement("p", "empty-state", "Корзина пуста"));
  for (const pos of cart) {
    const good = findGood(pos.productId);
    if (!good) continue;
    const cost = good.price * pos.quantity;
    const row = createElement("div", good.isArchived ? "line-item line-item-archived" : "line-item");
    row.dataset.id = String(good.id);
    const main = createElement("div", "line-item-main");
    main.append(
      createElement("div", "line-item-title", good.name),
      createElement("div", "line-item-meta", `ID ${good.id} | ${formatPrice(good.price)} × ${pos.quantity}`)
    );
    if (good.isArchived) main.appendChild(createBadge("недоступен (архив)", "archive"));
    row.append(main, createElement("strong", "line-item-cost", formatPrice(cost)));
    elements.cartList.appendChild(row);
    units += pos.quantity;
    total += cost;
  }
  elements.cartSummary.textContent = `Позиций: ${cart.length} | Единиц: ${units} | ИТОГО: ${formatPrice(total)}`;
  elements.navCart.textContent = `Корзина (${units})`; //счётчик единиц в навигации
}

//Список позиций в форме оформления заказа (строки такие же, как в корзине)
export function renderCheckoutItems(cart, findGood) {
  elements.checkoutItems.textContent = "";
  for (const pos of cart) {
    const good = findGood(pos.productId);
    if (!good) continue;
    const row = createElement("div", "line-item");
    row.append(
      createElement("div", "line-item-title", `${good.name} × ${pos.quantity}`),
      createElement("strong", "line-item-cost", formatPrice(good.price * pos.quantity))
    );
    elements.checkoutItems.appendChild(row);
  }
}

//Заказы

//Карточка заказа: номер, дата, снимок позиций, итог, способ оплаты. Общая для истории покупателя и админ-списка
function createOrderCard(order, statusText, statusVariant) {
  const card = createElement("article", "card order-card"); //новая карточка для каждого заказа
  card.dataset.id = String(order.id);
  const head = createElement("div", "order-head");
  const badges = createElement("div", "badge-list");
  badges.appendChild(createBadge(statusText, statusVariant));
  head.append(createElement("h3", "card-title", `Заказ №${order.id}`), badges);

  const list = createElement("ul", "order-items");
  for (const item of order.items) {
    list.appendChild(createElement("li", "", `${item.name} × ${item.quantity} по ${formatPrice(item.price)}`));
  }
  card.append(
    head,
    createElement("p", "card-meta", `Дата: ${formatDate(order.createdAt)}`),
    list,
    createElement("p", "order-line text-bold", `Итого: ${formatPrice(order.total)}`),
    createElement("p", "order-line", `Оплата: ${order.paymentMethod}`)
  );
  return card;
}

//История заказов покупателя. Гость историю не видит
export function renderHistory(orders, isLoggedIn, bankBroken, isOrderPaid, onPay) {
  elements.historyList.textContent = "";
  if (!isLoggedIn) return;
  if (!orders.length) {
    elements.historyList.appendChild(createElement("p", "empty-state", "Заказов пока нет"));
    return;
  }
  for (const order of orders) {
    const paid = isOrderPaid(order.id);
    const status = bankBroken ? "статус оплаты неизвестен" : paid ? "DEMO_PAID" : ORDER_STATUS;
    const card = createOrderCard(order, status, paid && !bankBroken ? "success" : "warning");
    //кнопка оплаты только у неоплаченного заказа
    if (!bankBroken && !paid) {
      const actions = createElement("div", "card-actions");
      actions.appendChild(createButton("Оплатить", "btn btn-primary btn-sm", () => onPay(order.id)));
      card.appendChild(actions);
    }
    elements.historyList.appendChild(card);
  }
}

//Банк

//Вывод раздела Банк: счета, заказы и история операций. Для гостя и при ошибках данных показываются прочерки
export function renderBank({ isLoggedIn, bankBroken, bank, profile, orders, isOrderPaid, availableCredit }) {
  const ready = isLoggedIn && !bankBroken && bank && profile && bank.userEmail === profile.email;
  elements.bankGuestNote.hidden = ready;
  elements.bankOrders.textContent = "";
  elements.bankHistory.textContent = "";
  if (!ready) {
    elements.debitBalanceLabel.textContent = "Баланс: —";
    renderStatRows(elements.creditInfo, [["Кредитный лимит", "—"], ["Задолженность", "—"], ["Доступный кредит", "—"]]);
    return;
  }
  elements.debitBalanceLabel.textContent = `Баланс: ${formatPrice(bank.debitBalance)}`;
  renderStatRows(elements.creditInfo, [
    ["Кредитный лимит", formatPrice(bank.creditLimit)],
    ["Задолженность", formatPrice(bank.creditDebt)],
    ["Доступный кредит", formatPrice(availableCredit)],
  ]);

  if (!orders.length) elements.bankOrders.appendChild(createElement("p", "", "Заказов пока нет"));
  for (const o of orders) {
    const paid = isOrderPaid(o.id);
    elements.bankOrders.appendChild(createBadge(`№${o.id} ${paid ? "DEMO_PAID" : ORDER_STATUS}`, paid ? "success" : "warning"));
  }

  if (!bank.transactions.length) {
    elements.bankHistory.appendChild(createElement("p", "empty-state", "Операций пока нет"));
    return;
  }
  const table = createTable([
    { title: "№", num: true },
    { title: "Операция" },
    { title: "Сумма", num: true },
    { title: "Проценты", num: true },
    { title: "Debit после", num: true },
    { title: "Долг после", num: true },
  ]);
  //от новых операций к старым
  for (const tx of bank.transactions.slice().reverse()) {
    const tr = document.createElement("tr");
    tr.append(
      createCell(tx.id, true),
      createCell(TX_LABELS[tx.type] || tx.type, false, true),
      createCell(formatPrice(tx.amount), true),
      createCell(formatPrice(tx.interest), true),
      createCell(formatPrice(tx.debitAfter), true),
      createCell(formatPrice(tx.debtAfter), true)
    );
    table.tBodies[0].appendChild(tr);
  }
  elements.bankHistory.appendChild(table);
}

//Админ-панель

//Таблица товаров: заголовки, состояние значком, действия кнопками. Сами действия выполняют обработчики из main.js
export function renderAdminProducts(goods, counts, { onEdit, onToggleArchive, onDelete }) {
  elements.adminProductsCount.textContent = `Активных: ${counts.active} | Архивных: ${counts.archived}`;
  elements.adminProductsTable.textContent = "";
  const table = createTable([
    { title: "ID", num: true },
    { title: "Название" },
    { title: "Категория" },
    { title: "Цена", num: true },
    { title: "Состояние" },
    { title: "Действия" },
  ]);
  for (const g of goods) {
    const tr = createElement("tr", g.isArchived ? "table-row-archived" : "");
    const state = createElement("td");
    state.appendChild(createBadge(g.isArchived ? "архив" : "активен", g.isArchived ? "archive" : "success"));
    const actions = createElement("td", "cell-actions");
    actions.append(
      createButton("Изменить", "btn btn-secondary btn-sm", () => onEdit(g.id)),
      createButton(g.isArchived ? "Восстановить" : "В архив", "btn btn-secondary btn-sm", () => onToggleArchive(g.id, !g.isArchived)),
      createButton("Удалить", "btn btn-danger btn-sm", () => onDelete(g.id))
    );
    tr.append(createCell(g.id, true), createCell(g.name, false, true), createCell(g.category, false, true), createCell(formatPrice(g.price), true), state, actions);
    table.tBodies[0].appendChild(tr);
  }
  elements.adminProductsTable.appendChild(table);
}

//Список категорий с количеством товаров (включая архивные) и кнопками переименования и удаления
export function renderAdminCategories(categories, countFn, { onRename, onDelete }) {
  elements.adminCategoriesList.textContent = "";
  for (const name of categories) {
    const row = createElement("div", "category-row");
    row.append(
      createElement("span", "category-name", `${name} — товаров: ${countFn(name)}`),
      createButton("Переименовать", "btn btn-secondary btn-sm", () => onRename(name)),
      createButton("Удалить", "btn btn-danger btn-sm", () => onDelete(name))
    );
    elements.adminCategoriesList.appendChild(row);
  }
}

//Список заказов для администратора: стадия обработки меняется только через выпадающий список и кнопку.
//Статус оплаты здесь только показывается, вручную он не меняется
export function renderAdminOrders(orders, { isOrderPaid, getFulfillment, onChangeStage }) {
  elements.adminOrdersList.textContent = "";
  if (!orders.length) {
    elements.adminOrdersList.appendChild(createElement("p", "empty-state", "Заказов не найдено"));
    return;
  }
  for (const order of orders) {
    const stage = getFulfillment(order.id);
    const paid = isOrderPaid(order.id);
    const card = createOrderCard(order, paid ? "DEMO_PAID" : ORDER_STATUS, paid ? "success" : "warning");
    card.querySelector(".badge-list").appendChild(
      createBadge(`${stage} (${STAGE_LABELS[stage]})`, stage === "COMPLETED" ? "success" : "")
    );
    card.insertBefore(createElement("p", "card-meta", `Покупатель: ${order.userEmail}`), card.querySelector(".order-items"));

    const sel = createElement("select", "form-control");
    sel.setAttribute("aria-label", `Стадия заказа №${order.id}`);
    for (const st of FULFILLMENT_STAGES) {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      sel.appendChild(opt);
    }
    sel.value = stage;
    const controls = createElement("div", "stage-row");
    controls.append(sel, createButton("Сменить стадию", "btn btn-secondary btn-sm", () => onChangeStage(order.id, sel.value)));
    card.appendChild(controls);
    elements.adminOrdersList.appendChild(card);
  }
}

//Аналитика: показатели карточками и рейтинг популярных товаров. Расчёты выполнены раньше, здесь только вывод
export function renderAnalytics(stats, top) {
  elements.analyticsSummary.textContent = "";
  const cards = [
    ["Активные товары", stats.active],
    ["Архивные товары", stats.archived],
    ["Всего заказов", stats.total],
    ["Оплаченных заказов", stats.paid],
    ["Неоплаченных заказов", stats.unpaid],
    ["Сумма продаж", formatPrice(stats.sales)],
    ["Средний чек", formatPrice(stats.average)],
    ["Продано единиц", stats.units],
  ];
  for (const [label, value] of cards) {
    const card = createElement("div", "card");
    card.append(createElement("p", "stat-label", label), createElement("p", "stat-value", String(value)));
    elements.analyticsSummary.appendChild(card);
  }

  elements.analyticsTop.textContent = "";
  if (!top.length) {
    elements.analyticsTop.appendChild(createElement("p", "empty-state", "Продаж пока нет"));
    return;
  }
  const list = createElement("ol", "rank-list");
  for (const r of top) list.appendChild(createElement("li", "", `ID ${r.productId} | ${r.name} | ${r.quantity} шт.`));
  elements.analyticsTop.appendChild(list);
}
