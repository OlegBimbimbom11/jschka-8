//Точка входа: запуск приложения, обработчики событий и обновление экрана. Расчёты и запись данных находятся в других модулях

import { GOOGLE_CLIENT_ID, STORAGE_KEYS } from "./constants.js";
import { readFromStorage } from "./storage.js";
import {
  isValidBank,
  isValidOrder,
  isValidOrderAdmin,
  isValidProfile,
  readAmount,
  readId,
  readPrice,
} from "./validators.js";
import { getState } from "./store.js";
import {
  countGoodsByState,
  countProductsInCategory,
  deleteCategory,
  deleteProduct,
  findGood,
  getFilteredGoods,
  getTopProducts,
  loadCatalog,
  saveCategory,
  saveProduct,
  setArchived,
  sortByPrice,
} from "./catalog.js";
import {
  addToCart,
  calculateCartTotal,
  clearCart,
  decreaseQuantity,
  getArchivedCartNames,
  increaseQuantity,
  removePosition,
} from "./cart.js";
import { loginUser, loginWithGooglePayload, logoutUser, registerUser } from "./account.js";
import { getUserOrders, handleCheckoutSubmit } from "./orders.js";
import {
  getAvailableCredit,
  handleBorrow,
  handleRepay,
  handleTopUp,
  isOrderPaid,
  payOrder,
  prepareBank,
} from "./bank.js";
import { canAdminAction, changeStage, getFulfillment } from "./admin.js";
import {
  elements,
  formatPrice,
  renderAdminCategories,
  renderAdminOrders,
  renderAdminProducts,
  renderAnalytics,
  renderBank,
  renderCart,
  renderCatalog,
  renderCategoryButtons,
  renderCategorySelect,
  renderCheckoutItems,
  renderDetails,
  renderHistory,
  setMessage,
  showSection,
} from "./ui.js";

//Ключи админ-разделов (показываются только в режиме администратора)
const ADMIN_NAV_KEYS = ["adminProducts", "adminCategories", "adminOrders", "adminAnalytics"];

//Загрузка сохранённых данных при запуске. Повреждённые данные стартовыми не заменяются, показывается сообщение
function loadSavedData() {
  const s = getState();
  const problems = [];

  //Профиль
  const savedProfile = readFromStorage(STORAGE_KEYS.PROFILE);
  if (savedProfile.status === "ok" && isValidProfile(savedProfile.value)) s.profile = savedProfile.value;
  else if (savedProfile.status !== "empty") problems.push("профиль");

  //Корзина: восстанавливаем только после загрузки каталога (нужна проверка ID); неверные позиции пропускаем
  const savedCart = readFromStorage(STORAGE_KEYS.CART);
  if (s.catalogLoaded && savedCart.status === "ok" && Array.isArray(savedCart.value)) {
    for (const pos of savedCart.value) {
      if (pos && Number.isInteger(pos.productId) && findGood(pos.productId) && Number.isInteger(pos.quantity) && pos.quantity > 0) {
        s.cart.push({ productId: pos.productId, quantity: pos.quantity });
      } else problems.push("позиция корзины");
    }
  } else if (s.catalogLoaded && savedCart.status !== "empty") problems.push("корзина");

  //Заказы: при любой проблеме запрещаем перезапись, чтобы не уничтожить сохранённое
  const savedOrders = readFromStorage(STORAGE_KEYS.ORDERS);
  if (savedOrders.status === "ok" && Array.isArray(savedOrders.value)) {
    for (const o of savedOrders.value) {
      if (isValidOrder(o)) s.orders.push(o);
      else s.ordersBroken = true;
    }
  } else if (savedOrders.status !== "empty") s.ordersBroken = true;
  if (s.ordersBroken) problems.push("история заказов");

  //Банк: пустая запись допустима (счета создаются при первом входе), повреждённую не перезаписываем
  const savedBank = readFromStorage(STORAGE_KEYS.BANK);
  if (savedBank.status === "ok" && isValidBank(savedBank.value)) s.bank = savedBank.value;
  else if (savedBank.status !== "empty") {
    s.bankBroken = true;
    problems.push("банковские счета");
  }

  //Стадии обработки заказов
  const savedAdmin = readFromStorage(STORAGE_KEYS.ORDER_ADMIN);
  if (savedAdmin.status === "ok" && isValidOrderAdmin(savedAdmin.value)) s.orderAdmin = savedAdmin.value;
  else if (savedAdmin.status !== "empty") {
    s.orderAdminBroken = true;
    problems.push("стадии заказов");
  }

  if (s.catalogBroken) problems.push("каталог товаров");
  if (problems.length) setMessage(elements.storageMessage, `Часть сохранённых данных повреждена (${problems.join(", ")}).`, true);
}

//Действия карточки товара используют те же кнопки и обработчики, что и блок «Информация о товаре»
const catalogActions = {
  onDetails: (id) => {
    elements.detailsIdInput.value = id;
    elements.btnDetails.click();
  },
  onAdd: (id) => {
    elements.detailsIdInput.value = id;
    elements.btnDetails.click();
    elements.btnAdd.click();
  },
};

//Общий порядок обновления каталога: отбор > сортировка > DOM
function refreshCatalogView() {
  const s = getState();
  renderCategoryButtons(s.categories, s.session.currentCategory, (name) => {
    s.session.currentCategory = name;
    refreshCatalogView();
  });
  renderCategorySelect(s.categories);
  renderCatalog(sortByPrice(getFilteredGoods()), s.session.priceOrder, catalogActions);
}

//Пересчитывает корзину. Если форма заказа открыта, обновляем и её, пустая корзина закрывает форму
function refreshCartView() {
  const s = getState();
  renderCart(s.cart, findGood);
  if (!elements.checkoutForm.hidden) {
    if (s.cart.length === 0) elements.checkoutForm.hidden = true;
    else {
      renderCheckoutItems(s.cart, findGood);
      elements.checkoutTotal.textContent = `Предварительный итог: ${formatPrice(calculateCartTotal())}`;
    }
  }
}

//Обновляет кабинет, историю, банк и админ-разделы после входа, выхода или любой операции
function refreshAccountAndViews() {
  const s = getState();
  const logged = s.session.isLoggedIn && Boolean(s.profile);
  elements.guestBox.hidden = logged;
  elements.userBox.hidden = !logged;
  elements.navHistory.hidden = !logged;
  elements.navBank.hidden = !logged;
  elements.navUserStatus.textContent = logged ? `Пользователь: ${s.profile.name}` : "Гость";

  if (logged) {
    const userOrders = getUserOrders();
    elements.userInfo.textContent = `Имя: ${s.profile.name}\nEmail: ${s.profile.email}`;
    elements.userOrdersCount.textContent = userOrders.length ? `Оформлено заказов: ${userOrders.length}` : "У вас пока нет заказов";
  }

  renderHistory(getUserOrders(), logged, s.bankBroken, isOrderPaid, (orderId) => {
    const out = {};
    const err = payOrder(orderId, out);
    elements.btnBankLogin.hidden = !out.showLogin;
    if (err) setMessage(elements.historyMessage, err, true);
    else {
      setMessage(elements.historyMessage, `Учебная оплата выполнена: заказ №${orderId}.`, false);
      refreshAccountAndViews();
    }
  });

  renderBank({
    isLoggedIn: logged,
    bankBroken: s.bankBroken,
    bank: s.bank,
    profile: s.profile,
    orders: getUserOrders().slice().reverse(),
    isOrderPaid,
    availableCredit: s.bank ? getAvailableCredit(s.bank) : 0,
  });

  renderAdminViews();
}

//Админ-панель: перерисовывает таблицы, списки и аналитику после каждого изменения данных
//Вне режима администратора только скрывает админ-разделы
function renderAdminViews() {
  const s = getState();
  elements.btnAdminToggle.textContent = s.session.isAdmin ? "Выключить режим администратора" : "Режим администратора";
  for (const key of ADMIN_NAV_KEYS) elements.navButtons[key].hidden = !s.session.isAdmin;
  if (!s.session.isAdmin) return;

  //Товары
  renderAdminProducts(s.goods, countGoodsByState(), {
    onEdit: (id) => {
      const g = findGood(id);
      if (!g) return;
      elements.productIdInput.value = g.id;
      elements.productNameInput.value = g.name;
      elements.productCategorySelect.value = g.category;
      elements.productPriceInput.value = g.price;
      setMessage(elements.adminProductsMessage, `Товар ID ${g.id} загружен в форму.`, false);
    },
    onToggleArchive: (id, archive) => {
      const err = setArchived(id, archive);
      if (err) return setMessage(elements.adminProductsMessage, err, true);
      refreshCatalogView();
      refreshCartView();
      renderAdminViews();
      setMessage(elements.adminProductsMessage, archive ? "Товар перенесён в архив." : "Товар восстановлен.", false);
    },
    onDelete: (id) => {
      const g = findGood(id);
      const ok = g ? window.confirm(`Удалить товар «${g.name}» окончательно?`) : false;
      const err = deleteProduct(id, ok);
      if (err) return setMessage(elements.adminProductsMessage, err, true);
      refreshCatalogView();
      refreshCartView();
      renderAdminViews();
      setMessage(elements.adminProductsMessage, "Товар удалён.", false);
    },
  });

  //Категории
  renderAdminCategories(s.categories, countProductsInCategory, {
    onRename: (name) => {
      s.session.editingCategory = name;
      elements.categoryNameInput.value = name;
      elements.categoryFormTitle.textContent = `Переименовать категорию «${name}»`;
      elements.btnCategorySave.textContent = "Переименовать";
      elements.btnCategoryCancel.hidden = false;
    },
    onDelete: (name) => {
      const err = deleteCategory(name);
      if (err) return setMessage(elements.adminCategoriesMessage, err, true);
      if (s.session.editingCategory === name) s.session.editingCategory = null;
      refreshCatalogView();
      renderAdminViews();
      setMessage(elements.adminCategoriesMessage, `Категория «${name}» удалена.`, false);
    },
  });

  //Заказы: при повреждённых данных список отключён, ничего не меняется
  if (s.ordersBroken || s.bankBroken || s.orderAdminBroken) {
    setMessage(elements.adminOrdersMessage, "Данные заказов, банка или стадий повреждены: список отключён.", true);
    elements.adminOrdersList.textContent = "";
  } else {
    const paidMode = elements.orderPaidFilter.value;
    const stageMode = elements.orderStageFilter.value;
    const filtered = s.orders
      .slice()
      .sort((a, b) => a.id - b.id)
      .filter((o) => {
        const paid = isOrderPaid(o.id);
        const stage = getFulfillment(o.id);
        if ((paidMode === "paid" && !paid) || (paidMode === "unpaid" && paid)) return false;
        if (stageMode !== "all" && stage !== stageMode) return false;
        return true;
      });
    renderAdminOrders(filtered, {
      isOrderPaid,
      getFulfillment,
      onChangeStage: (orderId, target) => {
        const accessErr = canAdminAction({
          isLoggedIn: s.session.isLoggedIn,
          profile: s.profile,
          isAdmin: s.session.isAdmin,
          catalogBroken: s.catalogBroken,
          catalogLoaded: s.catalogLoaded,
          needCatalog: false,
        });
        if (accessErr) return setMessage(elements.adminOrdersMessage, accessErr, true);
        const err = changeStage(orderId, target);
        renderAdminViews();
        if (err) return setMessage(elements.adminOrdersMessage, err, true);
        setMessage(elements.adminOrdersMessage, `Заказ №${orderId}: стадия ${target}.`, false);
      },
    });
  }

  //Аналитика: считается по снимкам оплаченных заказов. При повреждённых данных вместо нулей показывается ошибка
  if (s.ordersBroken || s.bankBroken || !s.bank || s.catalogBroken || !s.catalogLoaded) {
    setMessage(elements.analyticsMessage, "Данные заказов, банка или каталога недоступны или повреждены.", true);
    elements.analyticsSummary.textContent = "";
    elements.analyticsTop.textContent = "";
  } else {
    setMessage(elements.analyticsMessage, "", false);
    const counts = countGoodsByState();
    //Оплаченные заказы определяются по банковской истории; проценты, пополнения и погашения в продажи не входят
    const paidIds = new Set(s.orders.filter((o) => isOrderPaid(o.id)).map((o) => o.id));
    const paidOrders = s.orders.filter((o) => paidIds.has(o.id));
    const sales = paidOrders.reduce((sum, o) => sum + o.total, 0);
    const units = paidOrders.reduce((sum, o) => sum + o.items.reduce((a, i) => a + i.quantity, 0), 0);
    renderAnalytics(
      {
        active: counts.active,
        archived: counts.archived,
        total: s.orders.length,
        paid: paidOrders.length,
        unpaid: s.orders.length - paidOrders.length,
        sales,
        average: paidOrders.length ? sales / paidOrders.length : 0,
        units,
      },
      getTopProducts(paidIds)
    );
  }
}

//Обработчики событий: каждый подключается один раз при запуске
//Обработчик получает ввод, вызывает функцию модуля, показывает результат и обновляет затронутые разделы
function bindEvents() {
  const s = getState();
  //Навигация по разделам
  elements.navCatalog.addEventListener("click", () => showSection("catalog", s.session));
  elements.navCart.addEventListener("click", () => showSection("cart", s.session));
  elements.navAccount.addEventListener("click", () => showSection("account", s.session));
  elements.navBank.addEventListener("click", () => showSection("bank", s.session));
  elements.navHistory.addEventListener("click", () => showSection("history", s.session));
  elements.navButtons.adminProducts.addEventListener("click", () => showSection("adminProducts", s.session));
  elements.navButtons.adminCategories.addEventListener("click", () => showSection("adminCategories", s.session));
  elements.navButtons.adminOrders.addEventListener("click", () => showSection("adminOrders", s.session));
  elements.navButtons.adminAnalytics.addEventListener("click", () => showSection("adminAnalytics", s.session));

  //Сортировка и фильтры
  elements.btnCheapFirst.addEventListener("click", () => { s.session.priceOrder = "asc"; refreshCatalogView(); });
  elements.btnExpensiveFirst.addEventListener("click", () => { s.session.priceOrder = "desc"; refreshCatalogView(); });
  //Кнопка Применить проверяет поля и после меняет состояние
  elements.btnApply.addEventListener("click", () => {
    const min = readPrice(elements.minInput.value);
    const max = readPrice(elements.maxInput.value);
    if (Number.isNaN(min) || Number.isNaN(max)) return setMessage(elements.filterMessage, "Цена должна быть неотрицательным числом.", true);
    if (min !== null && max !== null && min > max) return setMessage(elements.filterMessage, "Минимальная цена больше максимальной.", true);
    s.session.searchText = elements.searchInput.value.trim().toLowerCase();
    s.session.minPrice = min;
    s.session.maxPrice = max;
    setMessage(elements.filterMessage, "", false);
    refreshCatalogView();
  });
  //Кнопка Сбросить фильтры: корзина и выбранный товар не меняются
  elements.btnReset.addEventListener("click", () => {
    elements.searchInput.value = "";
    elements.minInput.value = "";
    elements.maxInput.value = "";
    s.session.searchText = "";
    s.session.minPrice = null;
    s.session.maxPrice = null;
    s.session.currentCategory = "Все товары";
    s.session.priceOrder = "";
    setMessage(elements.filterMessage, "", false);
    refreshCatalogView();
  });

  //Информация о товаре и добавление в корзину
  elements.btnDetails.addEventListener("click", () => {
    const id = readId(elements.detailsIdInput.value);
    const good = id === null ? null : findGood(id);
    if (!good || good.isArchived) {
      s.session.selectedId = null;
      renderDetails(null);
      return setMessage(elements.detailsMessage, "Товар с таким ID не найден.", true);
    }
    s.session.selectedId = good.id;
    renderDetails(good);
    setMessage(elements.detailsMessage, "", false);
  });

  elements.btnAdd.addEventListener("click", () => {
    const out = {};
    const err = addToCart(out);
    if (err) return setMessage(elements.detailsMessage, err, true);
    elements.cartIdInput.value = out.productId;
    setMessage(elements.detailsMessage, `«${out.name}» добавлен в корзину.`, false);
    refreshCartView();
  });

  //Количество позиций в корзине
  elements.btnPlus.addEventListener("click", () => {
    const id = readId(elements.cartIdInput.value);
    if (id === null) return setMessage(elements.cartMessage, "Введите ID позиции корзины (целое число).", true);
    const err = increaseQuantity(id);
    if (err) return setMessage(elements.cartMessage, err, true);
    refreshCartView();
  });
  elements.btnMinus.addEventListener("click", () => {
    const id = readId(elements.cartIdInput.value);
    if (id === null) return setMessage(elements.cartMessage, "Введите ID позиции корзины (целое число).", true);
    const err = decreaseQuantity(id);
    if (err) return setMessage(elements.cartMessage, err, true);
    refreshCartView();
  });
  elements.btnRemove.addEventListener("click", () => {
    const id = readId(elements.cartIdInput.value);
    if (id === null) return setMessage(elements.cartMessage, "Введите ID позиции корзины (целое число).", true);
    const err = removePosition(id);
    if (err) return setMessage(elements.cartMessage, err, true);
    refreshCartView();
  });
  elements.btnClear.addEventListener("click", () => {
    const err = clearCart();
    if (err) return setMessage(elements.cartMessage, err, true);
    refreshCartView();
  });

  //Личный кабинет: регистрация, вход и выход
  elements.registerForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = registerUser(
      { name: elements.regNameInput.value, email: elements.regEmailInput.value, emailValid: elements.regEmailInput.checkValidity() },
      out
    );
    if (err) return setMessage(elements.registerMessage, err, true);
    prepareBank();
    elements.regNameInput.value = "";
    elements.regEmailInput.value = "";
    setMessage(elements.registerMessage, "", false);
    refreshAccountAndViews();
    showSection("account", s.session);
  });

  elements.loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = loginUser(elements.loginEmailInput.value);
    if (err) return setMessage(elements.loginMessage, err, true);
    prepareBank();
    elements.loginEmailInput.value = "";
    setMessage(elements.loginMessage, "", false);
    refreshAccountAndViews();
    showSection("account", s.session);
  });

  elements.btnLogout.addEventListener("click", () => {
    logoutUser();
    elements.checkoutForm.hidden = true;
    refreshAccountAndViews();
    showSection("account", s.session);
  });

  //Оформление заказа
  elements.btnCheckout.addEventListener("click", () => {
    setMessage(elements.checkoutMessage, "", false);
    elements.btnGoLogin.hidden = true;
    if (s.cart.length === 0) return setMessage(elements.checkoutMessage, "Добавьте товары в корзину", true);
    if (!s.session.isLoggedIn) {
      elements.btnGoLogin.hidden = false;
      return setMessage(elements.checkoutMessage, "Для оформления заказа выполните учебный вход.", true);
    }
    const archived = getArchivedCartNames();
    if (archived.length) return setMessage(elements.checkoutMessage, `В корзине есть архивные товары: ${archived.join(", ")}.`, true);
    if (!elements.recipientInput.value.trim() && s.profile) elements.recipientInput.value = s.profile.name;
    refreshCartView();
    elements.checkoutForm.hidden = false;
  });

  elements.btnGoLogin.addEventListener("click", () => showSection("account", s.session));
  elements.btnBack.addEventListener("click", () => { elements.checkoutForm.hidden = true; });

  elements.checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const checked = document.querySelector('input[name="payment"]:checked');
    const out = {};
    const err = handleCheckoutSubmit(
      { recipient: elements.recipientInput.value, address: elements.addressInput.value, paymentMethod: checked ? checked.value : null },
      out
    );
    elements.btnGoLogin.hidden = !out.showLogin;
    if (err) return setMessage(elements.checkoutMessage, err, true);
    elements.checkoutForm.hidden = true;
    refreshCartView();
    refreshAccountAndViews();
    setMessage(elements.checkoutMessage, `Заказ №${out.order.id} на ${formatPrice(out.order.total)}. Учебный заказ создан.`, false);
  });

  //Банк: пополнение, перевод и погашение
  elements.topupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = handleTopUp(readAmount(elements.topupInput.value), out);
    elements.btnBankLogin.hidden = !out.showLogin;
    if (err) return setMessage(elements.topupMessage, err, true);
    elements.topupInput.value = "";
    setMessage(elements.topupMessage, "Debit пополнен.", false);
    refreshAccountAndViews();
  });

  elements.borrowForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = handleBorrow(readAmount(elements.borrowInput.value), out);
    elements.btnBankLogin.hidden = !out.showLogin;
    if (err) return setMessage(elements.borrowMessage, err, true);
    elements.borrowInput.value = "";
    setMessage(elements.borrowMessage, "Перевод в кредит выполнен.", false);
    refreshAccountAndViews();
  });

  elements.repayForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = handleRepay(readAmount(elements.repayInput.value), out);
    elements.btnBankLogin.hidden = !out.showLogin;
    if (err) return setMessage(elements.repayMessage, err, true);
    elements.repayInput.value = "";
    setMessage(elements.repayMessage, "Долг погашен.", false);
    refreshAccountAndViews();
  });

  //Админ-панель: режим, товары, категории и фильтры заказов
  elements.btnAdminToggle.addEventListener("click", () => {
    if (!s.session.isLoggedIn || !s.profile) return setMessage(elements.adminModeMessage, "Для режима администратора выполните учебный вход.", true);
    s.session.isAdmin = !s.session.isAdmin;
    renderAdminViews();
    showSection(s.session.isAdmin ? "adminProducts" : "account", s.session);
  });

  elements.productForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = saveProduct(
      {
        idText: elements.productIdInput.value.trim(),
        name: elements.productNameInput.value,
        category: elements.productCategorySelect.value,
        price: readAmount(elements.productPriceInput.value),
      },
      out
    );
    if (err) return setMessage(elements.adminProductsMessage, err, true);
    elements.productIdInput.value = "";
    elements.productNameInput.value = "";
    elements.productPriceInput.value = "";
    refreshCatalogView();
    refreshCartView();
    renderAdminViews();
    setMessage(elements.adminProductsMessage, out.addedId ? `Товар добавлен, ID ${out.addedId}.` : `Товар ID ${out.editedId} изменён.`, false);
  });

  elements.btnProductReset.addEventListener("click", () => {
    elements.productIdInput.value = "";
    elements.productNameInput.value = "";
    elements.productPriceInput.value = "";
  });

  elements.categoryForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const out = {};
    const err = saveCategory({ name: elements.categoryNameInput.value, editingCategory: s.session.editingCategory }, out);
    if (err) return setMessage(elements.adminCategoriesMessage, err, true);
    if (s.session.editingCategory && s.session.currentCategory === s.session.editingCategory) s.session.currentCategory = out.newName;
    s.session.editingCategory = null;
    elements.categoryNameInput.value = "";
    elements.categoryFormTitle.textContent = "Добавить категорию";
    elements.btnCategorySave.textContent = "Добавить";
    elements.btnCategoryCancel.hidden = true;
    refreshCatalogView();
    renderAdminViews();
    setMessage(elements.adminCategoriesMessage, out.message || "Сохранено.", false);
  });

  elements.btnCategoryCancel.addEventListener("click", () => {
    s.session.editingCategory = null;
    elements.categoryNameInput.value = "";
    elements.categoryFormTitle.textContent = "Добавить категорию";
    elements.btnCategorySave.textContent = "Добавить";
    elements.btnCategoryCancel.hidden = true;
  });

  elements.orderPaidFilter.addEventListener("change", renderAdminViews);
  elements.orderStageFilter.addEventListener("change", renderAdminViews);
}

//Кнопка входа через Google: ждём загрузки библиотеки (она подключена асинхронно), затем рисуем кнопку
//Токен здесь только декодируется, подпись проверяет сервер (на будущем Java Backend)
function initGoogleAuth() {
  if (!elements.googleBtnContainer) return;
  if (typeof google === "undefined" || !google.accounts || !google.accounts.id) {
    setTimeout(initGoogleAuth, 250); //библиотека ещё не загрузилась: повторить позже
    return;
  }
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (response) => {
      try {
        //Данные токена Google декодируются с поддержкой кириллицы
        const base64Url = response.credential.split(".")[1];
        const jsonPayload = decodeURIComponent(
          atob(base64Url.replace(/-/g, "+").replace(/_/g, "/"))
            .split("")
            .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
            .join("")
        );
        const err = loginWithGooglePayload(JSON.parse(jsonPayload));
        if (err) return setMessage(elements.googleMessage, err, true);
        prepareBank();
        refreshAccountAndViews();
        showSection("account", getState().session);
      } catch (e) {
        setMessage(elements.googleMessage, "Не удалось обработать ответ от Google.", true);
      }
    },
  });
  google.accounts.id.renderButton(elements.googleBtnContainer, { theme: "filled_black", size: "large", locale: "ru" });
}

//Запуск: сначала грузим каталог, потом восстанавливаем данные, подключаем обработчики один раз и рисуем интерфейс
async function startApp() {
  const s = getState();
  const loadOut = {};
  const loadErr = await loadCatalog(loadOut);
  if (loadErr) elements.productList.textContent = loadErr;
  if (loadOut.storageWarning) setMessage(elements.storageMessage, loadOut.storageWarning, true);
  loadSavedData();
  bindEvents();
  refreshCatalogView();
  refreshCartView();
  refreshAccountAndViews();
  initGoogleAuth();
  showSection("catalog", s.session);
}

startApp();
